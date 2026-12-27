"use client";
import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Flower2,
  Image as Picture,
  ListTodo,
  NotebookPen,
  Pencil,
  Plus,
  Sprout,
  Sun,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateKey, emptyDay, type Change } from "./model";
import { readDay, updateDay } from "./actions";
import { readJournal, saveJournal } from "@/features/journal/actions";
import { type Journal, type JournalChange } from "@/features/journal/model";
import { Editor, categoryNames, type Editing } from "./editor";
import { AccountMenu } from "@/features/auth/account-menu";
import { Board } from "./board";
import { emptyBoard } from "./board-model";

const locale = "ar-LB-u-ca-gregory";
const number = (n: number) => n.toLocaleString(locale);
const format = (d: Date, options: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString(locale, options);
const tabs = [
  { id: "day", text: "أجندتي", Icon: BookOpen },
  { id: "goal", text: "أهدافي", Icon: Target },
  { id: "vision", text: "لوحة الرؤية", Icon: Picture },
] as const;
type Tab = (typeof tabs)[number]["id"];
function shift(date: Date, n: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + n);
  return next;
}
async function initial() {
  const key = dateKey(new Date());
  const day = await readDay(key);
  const book = await readJournal();
  return { key, day, book };
}
function Circle({ value }: { value: number }) {
  return (
    <div
      className="ring"
      style={{ background: `conic-gradient(#507457 ${value}%, #e2e8d9 0)` }}
    >
      <span>
        {number(value)}
        <small>٪</small>
      </span>
    </div>
  );
}
export function Planner({ userName }: { userName: string }) {
  const [key, setKey] = useState(""),
    [day, setDay] = useState(emptyDay),
    [book, setBook] = useState<Journal>({
      items: [],
      cards: [],
      board: emptyBoard(),
      revision: 0,
    });
  const [tab, setTab] = useState<Tab>("day"),
    [filter, setFilter] = useState("الكل"),
    [editing, setEditing] = useState<Editing | null>(null);
  const [noteEditing, setNoteEditing] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false),
    [retry, setRetry] = useState(0);
  const startup = useRef<ReturnType<typeof initial> | null>(null),
    locked = useRef(false);
  useEffect(() => {
    let alive = true;
    startup.current ??= initial();
    startup.current
      .then(({ key, day, book }) => {
        if (!alive) return;
        setKey(key);
        if (day.ok && book.ok) {
          setDay(day.day);
          setBook(book.journal);
          setReady(true);
          setError("");
        } else setError(!day.ok ? day.message : !book.ok ? book.message : "");
      })
      .catch(() => {
        if (alive) setError("تعذّر تحميل الأجندة.");
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [retry]);
  async function run(fn: () => Promise<boolean>) {
    if (locked.current || !ready) return false;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      return await fn();
    } catch {
      setError("تعذّر الاتصال. أعد المحاولة.");
      return false;
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  function selectDate(next: string) {
    if (!next || next === key) return;
    void run(async () => {
      const r = await readDay(next);
      if (!r.ok) {
        setError(r.message);
        return false;
      }
      setDay(r.day);
      setKey(next);
      setFilter("الكل");
      return true;
    });
  }
  const saveDay = (a: Change) =>
    run(async () => {
      const r = await updateDay(key, day.revision, a);
      if (r.day) setDay(r.day);
      if (!r.ok) setError(r.message);
      return r.ok;
    });
  const saveBook = (a: JournalChange) =>
    run(async () => {
      const r = await saveJournal(book.revision, a);
      if (r.journal) setBook(r.journal);
      if (!r.ok) setError(r.message);
      return r.ok;
    });
  const date = new Date((key || "2027-01-01") + "T12:00:00");
  const start = shift(date, -date.getDay());
  const habits = book.items.filter((i) => i.kind === "habit");
  const taskCount = day.tasks.filter((t) => t.done).length,
    habitCount = habits.filter((i) => day.checkedHabits.includes(i.id)).length;
  const total = day.tasks.length + habits.length,
    done = taskCount + habitCount;
  const tasks = day.tasks
    .filter(
      (t) => filter === "الكل" || (filter === "مكتملة" ? t.done : !t.done),
    )
    .toSorted((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  const disabled = busy || !ready;
  const month = key ? format(date, { month: "long", year: "numeric" }) : "…";
  return (
    <>
      <header>
        <div className="topbar">
          <button
            className="brand"
            onClick={() => setTab("day")}
            aria-label="ورقة، أجندتي"
          >
            <span className="brand-icon">
              <Sprout size={26} />
            </span>
            ورقة
          </button>
          <nav aria-label="التنقل الرئيسي">
            {tabs.map(({ id, text, Icon }) => (
              <button
                key={id}
                aria-current={tab === id ? "page" : undefined}
                className={tab === id ? "active" : ""}
                onClick={() => setTab(id)}
              >
                <Icon size={17} />
                {text}
              </button>
            ))}
          </nav>
          <AccountMenu name={userName} />
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-inner">
            <div className="hero-date">
              <Sun size={17} />
              {key
                ? format(date, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "… "}
            </div>
            <h1>
              {tab === "day"
                ? "أجندتي اليومية"
                : tab === "goal"
                  ? "أهدافي"
                  : "لوحة الرؤية"}
            </h1>
            <div className="hero-stat">
              {tab === "day" ? (
                <>
                  <CheckCheck size={17} />
                  {number(done)} من {number(total)} مهام وعادات مكتملة
                </>
              ) : tab === "goal" ? (
                <>
                  <Target size={16} />
                  {number(
                    book.items.filter((i) => i.kind === "goal" && i.done)
                      .length,
                  )}{" "}
                  أهداف مكتملة
                </>
              ) : (
                <>
                  <Picture size={16} />
                  {number(
                    book.items.filter((i) => i.kind === "vision").length,
                  )}{" "}
                  رؤى محفوظة
                </>
              )}
            </div>
          </div>
        </section>
        {error && (
          <div className="error" role="alert">
            {error}{" "}
            {!ready && (
              <button
                onClick={() => {
                  startup.current = null;
                  setBusy(true);
                  setRetry((n) => n + 1);
                }}
              >
                إعادة المحاولة
              </button>
            )}
          </div>
        )}
        {tab === "day" ? (
          <Board
            book={book}
            content={day.cards}
            disabled={disabled}
            saveDay={saveDay}
            saveBook={saveBook}
            builtins={{
              week: (
                <section className="week panel" aria-label="اختيار اليوم">
                  <div className="section-head">
                    <h2>
                      <CalendarDays />
                      {month}
                    </h2>
                    <div className="week-actions">
                      <button
                        aria-label="الأسبوع السابق"
                        className="icon"
                        disabled={disabled}
                        onClick={() => selectDate(dateKey(shift(date, -7)))}
                      >
                        <ChevronRight />
                      </button>
                      <button
                        className="today"
                        disabled={disabled}
                        onClick={() => selectDate(dateKey(new Date()))}
                      >
                        اليوم
                      </button>
                      <button
                        aria-label="الأسبوع التالي"
                        className="icon"
                        disabled={disabled}
                        onClick={() => selectDate(dateKey(shift(date, 7)))}
                      >
                        <ChevronLeft />
                      </button>
                      <label className="date-picker" title="اختيار تاريخ">
                        <CalendarDays size={17} />
                        <input
                          type="date"
                          aria-label="اختيار تاريخ"
                          value={key}
                          disabled={disabled}
                          onChange={(e) => selectDate(e.target.value)}
                          onClick={(e) => {
                            try {
                              e.currentTarget.showPicker();
                            } catch {}
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="days">
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = shift(start, i),
                        k = dateKey(d);
                      return (
                        <button
                          disabled={disabled}
                          className={k === key ? "chosen" : ""}
                          aria-pressed={k === key}
                          key={k}
                          onClick={() => selectDate(k)}
                        >
                          <span>
                            {key ? format(d, { weekday: "short" }) : "…"}
                          </span>
                          <b>{key ? number(d.getDate()) : "–"}</b>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ),
              tasks: (
                <section className="panel tasks">
                  <div className="section-head">
                    <h2>
                      <ListTodo />
                      مهام اليوم
                    </h2>
                    <Button
                      disabled={disabled}
                      className="primary"
                      onClick={() => setEditing({ kind: "task" })}
                    >
                      <Plus />
                      إضافة مهمة
                    </Button>
                  </div>
                  <div className="filters" aria-label="تصفية المهام">
                    {["الكل", "قيد الإنجاز", "مكتملة"].map((f) => (
                      <button
                        key={f}
                        aria-pressed={filter === f}
                        className={filter === f ? "selected" : ""}
                        onClick={() => setFilter(f)}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="tasklist">
                    {tasks.map((t) => (
                      <div
                        className={"task " + (t.done ? "done" : "")}
                        key={t.id}
                      >
                        <button
                          role="checkbox"
                          aria-checked={t.done}
                          aria-label={t.title}
                          disabled={disabled}
                          className="check"
                          onClick={() => saveDay({ kind: "toggle", id: t.id })}
                        >
                          {t.done && <Check size={15} />}
                        </button>
                        <div className="task-body">
                          <button
                            className="task-title"
                            disabled={disabled}
                            onClick={() =>
                              setEditing({ kind: "task", task: t })
                            }
                          >
                            {t.title}
                          </button>
                          <div className="meta">
                            <span className={"pill " + t.category}>
                              {categoryNames[t.category]}
                            </span>
                            {t.time && (
                              <span className="time">
                                <Clock3 size={13} />
                                <bdi>{t.time}</bdi>
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          aria-label={"تعديل " + t.title}
                          className="icon edit"
                          disabled={disabled}
                          onClick={() => setEditing({ kind: "task", task: t })}
                        >
                          <Pencil size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                  {!tasks.length && (
                    <p className="empty">
                      {busy
                        ? "جارٍ التحميل…"
                        : filter === "الكل"
                          ? "أضف أول مهمة لهذا اليوم."
                          : "لا توجد مهام ضمن هذا التصنيف."}
                    </p>
                  )}
                </section>
              ),
              progress: (
                <section className="panel progress">
                  <h2>
                    <CircleCheck />
                    تقدّم اليوم
                  </h2>
                  <div className="progress-body">
                    <Circle
                      value={total ? Math.round((done * 100) / total) : 0}
                    />
                    <div className="counts">
                      <p>
                        <span>المهام</span>
                        <b>
                          {number(taskCount)} / {number(day.tasks.length)}
                        </b>
                      </p>
                      <p>
                        <span>العادات</span>
                        <b>
                          {number(habitCount)} / {number(habits.length)}
                        </b>
                      </p>
                    </div>
                  </div>
                </section>
              ),
              habits: (
                <section className="panel habits">
                  <div className="section-head">
                    <h2>
                      <Sprout />
                      عاداتي اليومية
                    </h2>
                    <button
                      className="icon"
                      disabled={disabled}
                      aria-label="إضافة عادة"
                      onClick={() => setEditing({ kind: "habit" })}
                    >
                      <Plus />
                    </button>
                  </div>
                  {habits.map((i) => (
                    <div className="habit" key={i.id}>
                      <button
                        role="checkbox"
                        disabled={disabled}
                        aria-checked={day.checkedHabits.includes(i.id)}
                        aria-label={i.title}
                        className="check round"
                        onClick={() => saveDay({ kind: "habit", id: i.id })}
                      >
                        {day.checkedHabits.includes(i.id) && (
                          <Check size={13} />
                        )}
                      </button>
                      <button
                        className="habit-title"
                        disabled={disabled}
                        onClick={() => setEditing({ kind: "habit", item: i })}
                      >
                        {i.title}
                      </button>
                    </div>
                  ))}
                  {!habits.length && (
                    <p className="empty">أضف عادة لتتابعها كل يوم.</p>
                  )}
                </section>
              ),
              notes: (
                <section className="panel notes">
                  <div className="section-head">
                    <h2>
                      <NotebookPen />
                      ملاحظات اليوم
                    </h2>
                    <button
                      className="icon"
                      aria-label={
                        noteEditing ? "إلغاء تعديل الملاحظة" : "تعديل ملاحظة"
                      }
                      disabled={disabled}
                      onClick={() => {
                        setNoteDraft(day.note);
                        setNoteEditing((current) => !current);
                      }}
                    >
                      <Pencil size={16} />
                    </button>
                  </div>
                  {noteEditing ? (
                    <form
                      onSubmit={async (event) => {
                        event.preventDefault();
                        if (await saveDay({ kind: "note", text: noteDraft }))
                          setNoteEditing(false);
                      }}
                    >
                      <textarea
                        className="note-paper note-editor"
                        aria-label="ملاحظة اليوم"
                        maxLength={2000}
                        autoFocus
                        value={noteDraft}
                        disabled={disabled}
                        onChange={(event) => setNoteDraft(event.target.value)}
                      />
                      <div className="note-actions">
                        <Button className="primary" disabled={disabled}>
                          حفظ
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={disabled}
                          onClick={() => setNoteEditing(false)}
                        >
                          إلغاء
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <button
                      className="note-paper"
                      onClick={() => {
                        setNoteDraft(day.note);
                        setNoteEditing(true);
                      }}
                      disabled={disabled}
                    >
                      {day.note || "اكتب فكرة أو ملاحظة لهذا اليوم…"}
                    </button>
                  )}
                </section>
              ),
            }}
          />
        ) : (
          <section className="panel collection">
            <div className="section-head">
              <h2>
                {tab === "goal" ? <Target /> : <Flower2 />}
                {tab === "goal" ? "قائمة الأهداف" : "رؤيتي للمستقبل"}
              </h2>
              <Button
                className="primary"
                disabled={disabled}
                onClick={() => setEditing({ kind: tab })}
              >
                <Plus />
                {tab === "goal" ? "إضافة هدف" : "إضافة رؤية"}
              </Button>
            </div>
            <div className="cards">
              {book.items
                .filter((i) => i.kind === tab)
                .map((i) => (
                  <article className="journal-card" key={i.id}>
                    {i.image && <img src={i.image} alt="" />}
                    <div className="section-head">
                      <h3>{i.title}</h3>
                      <button
                        className="icon"
                        aria-label={"تعديل " + i.title}
                        disabled={disabled}
                        onClick={() => setEditing({ kind: tab, item: i })}
                      >
                        <Pencil size={16} />
                      </button>
                    </div>
                    <p>{i.detail}</p>
                    {tab === "goal" && (
                      <button
                        className="goal-status"
                        disabled={disabled}
                        aria-pressed={i.done}
                        onClick={() => saveBook({ op: "toggle", id: i.id })}
                      >
                        <CircleCheck size={16} />
                        {i.done ? "مكتمل" : "تحديد كمكتمل"}
                      </button>
                    )}
                  </article>
                ))}
            </div>
            {!book.items.some((i) => i.kind === tab) && (
              <div className="collection-empty">
                {tab === "goal" ? <Target /> : <Picture />}
                <p>
                  {tab === "goal"
                    ? "ما الهدف الذي تريد تحقيقه؟"
                    : "أضف صورة أو فكرة تعبّر عن مستقبلك."}
                </p>
              </div>
            )}
          </section>
        )}
      </main>
      {editing && (
        <Editor
          editing={editing}
          onClose={() => setEditing(null)}
          saveDay={saveDay}
          saveBook={saveBook}
        />
      )}
    </>
  );
}
