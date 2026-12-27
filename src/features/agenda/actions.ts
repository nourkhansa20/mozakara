"use server";
import { z } from "zod";
import { getDay, replaceDay, getJournal } from "@/server/agenda";
import { change, type Change, type Day } from "./model";
type Result =
  { ok: true; day: Day } | { ok: false; message: string; day?: Day };
export async function readDay(date: string): Promise<Result> {
  if (!z.iso.date().safeParse(date).success)
    return { ok: false, message: "اختر تاريخًا صالحًا." };
  try {
    return { ok: true, day: (await getDay(date)).day };
  } catch {
    return {
      ok: false,
      message: "تعذّر الاتصال بقاعدة البيانات. أعد المحاولة.",
    };
  }
}
export async function updateDay(
  date: string,
  revision: number,
  input: Change,
): Promise<Result> {
  const parsed = change.safeParse(input);
  if (
    !parsed.success ||
    !z.iso.date().safeParse(date).success ||
    !Number.isSafeInteger(revision)
  )
    return { ok: false, message: "تحقّق من البيانات وأعد المحاولة." };
  try {
    const { id, day } = await getDay(date);
    if (day.revision !== revision)
      return {
        ok: false,
        message: "تغيّر هذا اليوم في نافذة أخرى. راجع البيانات وأعد المحاولة.",
        day,
      };
    const action = parsed.data;
    if ("cardId" in action) {
      const { journal } = await getJournal();
      const definition = journal.cards.find((c) => c.id === action.cardId);
      if (!definition)
        return { ok: false, message: "البطاقة غير موجودة. أعد تحميل الصفحة." };
      if ((action.kind === "card-note") !== (definition.type === "note"))
        return { ok: false, message: "نوع المحتوى غير صالح لهذه البطاقة." };
      day.cards = day.cards.filter((c) => journal.cards.some((d) => d.id === c.id));
      let content = day.cards.find((c) => c.id === action.cardId);
      if (!content) {
        content = { id: action.cardId, entries: [], note: "" };
        day.cards.push(content);
      }
      if (action.kind === "card-note") content.note = action.text;
      else if (action.kind === "card-entry-add") {
        if (content.entries.length >= 100)
          return { ok: false, message: "يمكنك إضافة ١٠٠ عنصر لكل بطاقة في اليوم." };
        content.entries.push({ id: crypto.randomUUID(), title: action.title, done: false });
      } else {
        if (!content.entries.some((e) => e.id === action.id))
          return { ok: false, message: "العنصر غير موجود. أعد تحميل الصفحة." };
        if (action.kind === "card-entry-remove")
          content.entries = content.entries.filter((e) => e.id !== action.id);
        else content.entries = content.entries.map((e) => e.id !== action.id ? e : {
          ...e,
          ...(action.kind === "card-entry-edit" ? { title: action.title } : { done: !e.done }),
        });
      }
    }
    switch (action.kind) {
      case "add":
        if (day.tasks.length >= 100)
          return { ok: false, message: "يمكنك إضافة ١٠٠ مهمة لكل يوم." };
        day.tasks.push({
          ...action.task,
          id: crypto.randomUUID(),
          done: false,
        });
        break;
      case "edit":
        day.tasks = day.tasks.map((t) =>
          t.id === action.id ? { ...t, ...action.task } : t,
        );
        break;
      case "toggle":
        day.tasks = day.tasks.map((t) =>
          t.id === action.id ? { ...t, done: !t.done } : t,
        );
        break;
      case "remove":
        day.tasks = day.tasks.filter((t) => t.id !== action.id);
        break;
      case "habit": {
        const { journal } = await getJournal();
        if (
          !journal.items.some((i) => i.kind === "habit" && i.id === action.id)
        )
          return { ok: false, message: "العادة غير موجودة." };
        day.checkedHabits = day.checkedHabits.includes(action.id)
          ? day.checkedHabits.filter((id) => id !== action.id)
          : [...day.checkedHabits, action.id];
        break;
      }
      case "note":
        day.note = action.text;
        break;
    }
    if (!(await replaceDay(id, day)))
      return {
        ok: false,
        message: "تغيّر هذا اليوم في نافذة أخرى. أعد المحاولة.",
        day: (await getDay(date)).day,
      };
    return { ok: true, day: { ...day, revision: revision + 1 } };
  } catch {
    return { ok: false, message: "تعذّر حفظ التغييرات. أعد المحاولة." };
  }
}
