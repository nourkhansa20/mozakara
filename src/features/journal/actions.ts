"use server";
import { getJournal, replaceJournal } from "@/server/agenda";
import { builtinIds } from "@/features/agenda/board-model";
import {
  journalChange,
  type Journal,
  type JournalChange,
} from "@/features/journal/model";
type Result =
  | { ok: true; journal: Journal }
  | { ok: false; message: string; journal?: Journal };
export async function readJournal(): Promise<Result> {
  try {
    return { ok: true, journal: (await getJournal()).journal };
  } catch {
    return { ok: false, message: "تعذّر تحميل الأجندة. حاول مجدّدًا." };
  }
}
export async function saveJournal(
  revision: number,
  input: JournalChange,
): Promise<Result> {
  const parsed = journalChange.safeParse(input);
  if (!parsed.success || !Number.isSafeInteger(revision) || revision < 0)
    return { ok: false, message: "تحقّق من المعلومات المدخلة." };
  try {
    const { journal } = await getJournal();
    if (revision !== journal.revision)
      return {
        ok: false,
        message: "تغيّرت البيانات في نافذة أخرى. أعد المحاولة.",
        journal,
      };
    const a = parsed.data;
    const ownedIds = new Set<string>([
      ...builtinIds,
      ...journal.cards.map((c) => c.id),
    ]);
    if (a.op === "board-layout") {
      const cols = a.breakpoint === "wide" ? 12 : 1;
      if (
        a.layout.some(
          (item) =>
            !ownedIds.has(item.i) ||
            item.x + item.w > cols ||
            (cols === 12 && item.w < 4),
        )
      )
        return { ok: false, message: "ترتيب البطاقات غير صالح. أعد المحاولة." };
      journal.board.layouts[a.breakpoint] = a.layout;
    } else if (a.op === "board-visibility") {
      if (!ownedIds.has(a.id))
        return {
          ok: false,
          message: "البطاقة غير موجودة. أعد تحميل الصفحة.",
          journal,
        };
      journal.board.hidden = a.hidden
        ? [...new Set([...journal.board.hidden, a.id])]
        : journal.board.hidden.filter((id) => id !== a.id);
    } else if (a.op === "card-add") {
      if (journal.cards.length >= 20)
        return { ok: false, message: "يمكنك إضافة ٢٠ بطاقة مخصّصة كحد أقصى." };
      journal.cards.push({ ...a.card, id: crypto.randomUUID() });
    } else if (a.op === "card-edit" || a.op === "card-remove") {
      if (!journal.cards.some((c) => c.id === a.id))
        return {
          ok: false,
          message: "البطاقة غير موجودة. أعد تحميل الصفحة.",
          journal,
        };
      journal.cards =
        a.op === "card-remove"
          ? journal.cards.filter((c) => c.id !== a.id)
          : journal.cards.map((c) =>
              c.id === a.id ? { ...c, title: a.title } : c,
            );
      if (a.op === "card-remove") {
        journal.board.hidden = journal.board.hidden.filter((id) => id !== a.id);
        for (const breakpoint of ["wide", "narrow"] as const)
          journal.board.layouts[breakpoint] = journal.board.layouts[
            breakpoint
          ].filter((item) => item.i !== a.id);
      }
    } else if (a.op === "add") {
      if (
        journal.items.length >= 60 ||
        (a.item.kind === "vision" &&
          journal.items.filter((i) => i.kind === "vision").length >= 12)
      )
        return { ok: false, message: "وصلت إلى الحد الأقصى للعناصر." };
      journal.items.push({ ...a.item, id: crypto.randomUUID(), done: false });
    } else if (a.op === "edit")
      journal.items = journal.items.map((i) =>
        i.id === a.id ? { ...i, ...a.item, kind: i.kind } : i,
      );
    else if (a.op === "remove")
      journal.items = journal.items.filter((i) => i.id !== a.id);
    else
      journal.items = journal.items.map((i) =>
        i.id === a.id && i.kind === "goal" ? { ...i, done: !i.done } : i,
      );
    if (!(await replaceJournal(journal)))
      return {
        ok: false,
        message: "تغيّرت البيانات. راجعها وأعد المحاولة.",
        journal: (await getJournal()).journal,
      };
    return { ok: true, journal: { ...journal, revision: revision + 1 } };
  } catch {
    return { ok: false, message: "تعذّر الحفظ. حاول مجدّدًا." };
  }
}
