import { Dialog } from "radix-ui";
import { useState, useRef, type FormEvent } from "react";
import { X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories, type Task, type Change } from "./model";
import {
  type Item,
  type JournalChange,
} from "@/features/journal/model";
export const categoryNames = {
  Personal: "شخصي",
  Study: "دراسة",
  Work: "عمل",
  Wellness: "صحة",
};
export type Editing =
  | { kind: "task"; task?: Task }
  | { kind: "habit" | "vision" | "goal"; item?: Item }
  | { kind: "note"; text: string };
const labels = {
  task: "مهمة",
  habit: "عادة",
  goal: "هدف",
  vision: "رؤية",
  note: "ملاحظة",
};
async function picture(file: File) {
  if (
    file.size > 12_000_000 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("اختر صورة JPG أو PNG أو WebP أصغر من ١٢ ميغابايت.");
  const bitmap = await createImageBitmap(file);
  const factor = Math.min(1, 660 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * factor));
  canvas.height = Math.max(1, Math.round(bitmap.height * factor));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const data = canvas.toDataURL("image/webp", 0.68);
  if (data.length > 240000) throw Error("اختر صورة أصغر.");
  return data;
}
export function Editor({
  editing,
  onClose,
  saveDay,
  saveBook,
}: {
  editing: Editing;
  onClose: () => void;
  saveDay: (a: Change) => Promise<boolean>;
  saveBook: (a: JournalChange) => Promise<boolean>;
}) {
  const trigger = useRef(
    typeof document === "undefined" ? null : document.activeElement,
  );
  const task = editing.kind === "task" ? editing.task : undefined;
  const item = "item" in editing ? editing.item : undefined;
  const [title, setTitle] = useState(task?.title ?? item?.title ?? "");
  const [detail, setDetail] = useState(
    editing.kind === "note" ? editing.text : (item?.detail ?? ""),
  );
  const [time, setTime] = useState(task?.time ?? "");
  const [category, setCategory] = useState<Task["category"]>(
    task?.category ?? "Personal",
  );
  const [photo, setPhoto] = useState(item?.image ?? "");
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    let success = false;
    if (editing.kind === "note")
      success = await saveDay({ kind: "note", text: detail });
    else if (editing.kind === "task") {
      const input = { title: title.trim(), category, time };
      success = await saveDay(
        task
          ? { kind: "edit", id: task.id, task: input }
          : { kind: "add", task: input },
      );
    } else {
      const input = {
        kind: editing.kind,
        title: title.trim(),
        detail,
        image: photo,
      };
      success = await saveBook(
        item
          ? { op: "edit", id: item.id, item: input }
          : { op: "add", item: input },
      );
    }
    setBusy(false);
    if (success) onClose();
    else setMessage("تعذّر الحفظ. راجع البيانات وأعد المحاولة.");
  }
  async function remove() {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    const ok = task
      ? await saveDay({ kind: "remove", id: task.id })
      : item
        ? await saveBook({ op: "remove", id: item.id })
        : false;
    setBusy(false);
    if (ok) onClose();
    else setMessage("تعذّر الحذف. أعد المحاولة.");
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (trigger.current instanceof HTMLElement) trigger.current.focus();
          }}
          dir="rtl"
          aria-describedby={undefined}
          className="modal"
        >
          <div className="section-head">
            <Dialog.Title>
              {task || item || editing.kind === "note" ? "تعديل" : "إضافة"}{" "}
              {labels[editing.kind]}
            </Dialog.Title>
            <button
              className="icon"
              aria-label="إغلاق"
              onClick={onClose}
              disabled={busy}
            >
              <X />
            </button>
          </div>
          <form onSubmit={submit}>
            {editing.kind !== "note" && (
              <label>
                العنوان
                <input
                  autoFocus
                  required
                  maxLength={editing.kind === "task" ? 120 : 100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
            )}
            {editing.kind === "task" && (
              <div className="fields">
                <label>
                  التصنيف
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as Task["category"])
                    }
                  >
                    {categories.map((c) => (
                      <option value={c} key={c}>
                        {categoryNames[c]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  الوقت (اختياري)
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                  />
                </label>
              </div>
            )}
            {(editing.kind === "note" ||
              editing.kind === "goal" ||
              editing.kind === "vision") && (
              <label>
                {editing.kind === "note" ? "ملاحظتي" : "تفاصيل (اختياري)"}
                <textarea
                  rows={4}
                  maxLength={editing.kind === "note" ? 2000 : 400}
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                />
              </label>
            )}
            {editing.kind === "vision" && (
              <label>
                صورة (اختياري)
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setBusy(true);
                    try {
                      setPhoto(await picture(file));
                      setMessage("");
                    } catch (e) {
                      setMessage(
                        e instanceof Error ? e.message : "تعذّر تحميل الصورة.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
                {photo && (
                  <img className="preview" src={photo} alt="معاينة الرؤية" />
                )}
              </label>
            )}
            {message && <p role="alert">{message}</p>}
            <div className="dialog-actions">
              <Button
                className="primary"
                disabled={busy || (editing.kind !== "note" && !title.trim())}
              >
                {busy ? "جارٍ الحفظ…" : "حفظ"}
              </Button>
              {(task || item) && (
                <button
                  type="button"
                  onClick={remove}
                  disabled={busy}
                  className="delete"
                >
                  <Trash2 size={15} />
                  {confirm ? "تأكيد الحذف" : "حذف"}
                </button>
              )}
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
