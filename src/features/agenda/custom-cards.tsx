import { Dialog } from "radix-ui";
import { useRef, useState, type FormEvent } from "react";
import {
  Check,
  ListTodo,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  cardInput,
  type CustomCard,
  type JournalChange,
} from "@/features/journal/model";
import { type Change, type Day } from "./model";

export type CardEditing =
  | { kind: "card"; card?: CustomCard }
  | {
      kind: "entry";
      card: CustomCard;
      entry?: Day["cards"][number]["entries"][number];
    }
  | { kind: "note"; card: CustomCard; text: string };

export function CustomCardPanel({
  card,
  data,
  disabled,
  saveDay,
  onEdit,
}: {
  card: CustomCard;
  data?: Day["cards"][number];
  disabled: boolean;
  saveDay: (change: Change) => Promise<boolean>;
  onEdit: (editing: CardEditing) => void;
}) {
  const entries = data?.entries ?? [];
  return (
    <section
      className={
        "panel custom-card " + (card.type === "note" ? "custom-note" : "")
      }
      aria-label={card.title}
    >
      <div className="section-head">
        <h2>
          {card.type === "note" ? <NotebookPen /> : <ListTodo />}
          {card.title}
        </h2>
        <div className="custom-actions">
          {card.type === "checklist" && (
            <button
              className="icon"
              disabled={disabled}
              aria-label={"إضافة عنصر إلى " + card.title}
              onClick={() => onEdit({ kind: "entry", card })}
            >
              <Plus />
            </button>
          )}
          <button
            className="icon"
            disabled={disabled}
            aria-label={"تعديل بطاقة " + card.title}
            onClick={() => onEdit({ kind: "card", card })}
          >
            <Pencil />
          </button>
        </div>
      </div>
      {card.type === "note" ? (
        <button
          className="note-paper"
          disabled={disabled}
          aria-label={"تعديل محتوى " + card.title}
          onClick={() => onEdit({ kind: "note", card, text: data?.note ?? "" })}
        >
          {data?.note || "اكتب ملاحظاتك لهذا اليوم…"}
        </button>
      ) : (
        <>
          {entries.length > 0 && (
            <p className="custom-count">
              {entries.filter((e) => e.done).length.toLocaleString("ar-LB")} من{" "}
              {entries.length.toLocaleString("ar-LB")} مكتملة
            </p>
          )}
          {entries.map((entry) => (
            <div
              className={"habit " + (entry.done ? "done" : "")}
              key={entry.id}
            >
              <button
                role="checkbox"
                aria-checked={entry.done}
                aria-label={entry.title}
                className="check round"
                disabled={disabled}
                onClick={() =>
                  saveDay({
                    kind: "card-entry-toggle",
                    cardId: card.id,
                    id: entry.id,
                  })
                }
              >
                {entry.done && <Check size={14} />}
              </button>
              <button
                className="habit-title"
                disabled={disabled}
                aria-label={"تعديل عنصر " + entry.title}
                onClick={() => onEdit({ kind: "entry", card, entry })}
              >
                {entry.title}
              </button>
            </div>
          ))}
          {!entries.length && (
            <p className="empty">أضف أول عنصر لهذه البطاقة اليوم.</p>
          )}
        </>
      )}
    </section>
  );
}

export function CardEditor({
  editing,
  onClose,
  fallbackFocus,
  saveDay,
  saveBook,
}: {
  editing: CardEditing;
  onClose: () => void;
  fallbackFocus: () => void;
  saveDay: (change: Change) => Promise<boolean>;
  saveBook: (change: JournalChange) => Promise<boolean>;
}) {
  const trigger = useRef(
    typeof document === "undefined" ? null : document.activeElement,
  );
  const pending = useRef(false);
  const [title, setTitle] = useState(
    editing.kind === "card"
      ? (editing.card?.title ?? "")
      : editing.kind === "entry"
        ? (editing.entry?.title ?? "")
        : "",
  );
  const [type, setType] = useState<CustomCard["type"]>(
    editing.card?.type ?? "checklist",
  );
  const [text, setText] = useState(editing.kind === "note" ? editing.text : "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(false);
  const removable =
    (editing.kind === "card" && editing.card) ||
    (editing.kind === "entry" && editing.entry);
  async function commit(remove: boolean) {
    if (pending.current) return;
    if (remove && !confirm) {
      setConfirm(true);
      return;
    }
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      let ok: boolean;
      if (editing.kind === "card") {
        const input = cardInput.safeParse({ title, type });
        if (!remove && !input.success) {
          setMessage("أدخل عنوانًا من ١ إلى ٨٠ حرفًا.");
          return;
        }
        ok = editing.card
          ? await saveBook(
              remove
                ? { op: "card-remove", id: editing.card.id }
                : { op: "card-edit", id: editing.card.id, title: title.trim() },
            )
          : await saveBook({
              op: "card-add",
              card: { title: title.trim(), type },
            });
      } else if (editing.kind === "note") {
        ok = await saveDay({
          kind: "card-note",
          cardId: editing.card.id,
          text,
        });
      } else {
        if (!remove && (!title.trim() || title.trim().length > 120)) {
          setMessage("أدخل عنوانًا من ١ إلى ١٢٠ حرفًا.");
          return;
        }
        ok = editing.entry
          ? await saveDay(
              remove
                ? {
                    kind: "card-entry-remove",
                    cardId: editing.card.id,
                    id: editing.entry.id,
                  }
                : {
                    kind: "card-entry-edit",
                    cardId: editing.card.id,
                    id: editing.entry.id,
                    title: title.trim(),
                  },
            )
          : await saveDay({
              kind: "card-entry-add",
              cardId: editing.card.id,
              title: title.trim(),
            });
      }
      if (ok) onClose();
      else
        setMessage(
          "تعذّر الحفظ. راجع رسالة الأجندة وأعد المحاولة؛ مدخلاتك محفوظة هنا.",
        );
    } catch {
      setMessage("تعذّر الاتصال. أعد المحاولة.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    void commit(false);
  }
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !pending.current) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="modal custom-modal"
          dir="rtl"
          aria-describedby="card-editor-description"
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (
              trigger.current instanceof HTMLElement &&
              trigger.current.isConnected
            )
              trigger.current.focus();
            else fallbackFocus();
          }}
        >
          <div className="section-head">
            <Dialog.Title>
              {editing.kind === "card"
                ? editing.card
                  ? "تعديل بطاقة"
                  : "إضافة بطاقة"
                : editing.kind === "entry"
                  ? editing.entry
                    ? "تعديل عنصر"
                    : "إضافة عنصر"
                  : "تعديل محتوى البطاقة"}
            </Dialog.Title>
            <button
              className="icon"
              aria-label="إغلاق"
              disabled={busy}
              onClick={onClose}
            >
              <X />
            </button>
          </div>
          <Dialog.Description
            id="card-editor-description"
            className="custom-description"
          >
            {editing.kind === "card"
              ? "تظهر البطاقة كل يوم، وتُحفظ عناصرها وملاحظاتها بشكل مستقل لكل تاريخ."
              : "تُحفظ هذه التغييرات لليوم المحدّد فقط."}
          </Dialog.Description>
          <form onSubmit={submit}>
            {editing.kind === "note" ? (
              <label>
                المحتوى
                <textarea
                  autoFocus
                  rows={5}
                  maxLength={2000}
                  value={text}
                  disabled={busy}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
            ) : (
              <label>
                العنوان
                <input
                  autoFocus
                  required
                  maxLength={editing.kind === "card" ? 80 : 120}
                  value={title}
                  disabled={busy}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
            )}
            {editing.kind === "card" && !editing.card && (
              <label>
                نوع البطاقة
                <select
                  value={type}
                  disabled={busy}
                  onChange={(e) =>
                    setType(e.target.value === "note" ? "note" : "checklist")
                  }
                >
                  <option value="checklist">قائمة إنجاز</option>
                  <option value="note">ملاحظات</option>
                </select>
              </label>
            )}
            {confirm && editing.kind === "card" && (
              <p role="alert">
                ستُحذف البطاقة من جميع الأيام ولن يعود محتواها متاحًا.
              </p>
            )}
            {message && <p role="alert">{message}</p>}
            <div className="dialog-actions">
              <Button
                className="primary"
                disabled={busy || (editing.kind !== "note" && !title.trim())}
              >
                {busy ? "جارٍ الحفظ…" : "حفظ"}
              </Button>
              {removable && (
                <button
                  type="button"
                  className="delete"
                  disabled={busy}
                  onClick={() => void commit(true)}
                >
                  <Trash2 size={16} />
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
