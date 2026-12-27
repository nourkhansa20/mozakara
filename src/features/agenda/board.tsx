import { useRef, useState, type ReactNode } from "react";
import GridLayout, {
  useContainerWidth,
  verticalCompactor,
  type Layout,
} from "react-grid-layout";
import { DropdownMenu } from "radix-ui";
import {
  ArrowDown,
  ArrowUp,
  Check,
  EyeOff,
  GripHorizontal,
  LayoutGrid,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Journal, type JournalChange } from "@/features/journal/model";
import { type Change, type Day } from "./model";
import {
  boardLayout,
  builtinIds,
  builtinNames,
  reorderBoard,
  type BoardBreakpoint,
  type BoardItem,
  type BuiltinId,
} from "./board-model";
import { CardEditor, CustomCardPanel, type CardEditing } from "./custom-cards";

export function Board({
  book,
  content,
  builtins,
  disabled,
  saveDay,
  saveBook,
}: {
  book: Journal;
  content: Day["cards"];
  builtins: Record<BuiltinId, ReactNode>;
  disabled: boolean;
  saveDay: (change: Change) => Promise<boolean>;
  saveBook: (change: JournalChange) => Promise<boolean>;
}) {
  const { width, containerRef, mounted } = useContainerWidth({
    measureBeforeMount: true,
  });
  const [editing, setEditing] = useState<CardEditing | null>(null);
  const [draft, setDraft] = useState<{
    breakpoint: BoardBreakpoint;
    items: BoardItem[];
  } | null>(null);
  const [status, setStatus] = useState("");
  const pending = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const managerButton = useRef<HTMLButtonElement>(null);
  const breakpoint: BoardBreakpoint = width < 760 ? "narrow" : "wide";
  const cols = breakpoint === "wide" ? 12 : 1;
  const cards = [
    ...builtinIds.map((id) => ({
      id,
      title: builtinNames[id],
      node: builtins[id],
    })),
    ...book.cards.map((card) => ({
      id: card.id,
      title: card.title,
      node: (
        <CustomCardPanel
          card={card}
          data={content.find((c) => c.id === card.id)}
          disabled={disabled}
          saveDay={saveDay}
          onEdit={setEditing}
        />
      ),
    })),
  ];
  const layout =
    draft?.breakpoint === breakpoint
      ? draft.items
      : boardLayout(
          book.board,
          cards.map((c) => c.id),
          breakpoint,
        );
  const ordered = layout.toSorted((a, b) => a.y - b.y || a.x - b.x);

  async function persistLayout(next: Layout) {
    if (disabled || pending.current) return;
    const items = verticalCompactor
      .compact(next, cols)
      .map(({ i, x, y, w, h }) => ({ i, x, y, w, h }));
    pending.current = true;
    setDraft({ breakpoint, items });
    setStatus("جارٍ حفظ ترتيب البطاقات…");
    try {
      const ok = await saveBook({
        op: "board-layout",
        breakpoint,
        layout: items,
      });
      setStatus(
        ok
          ? "تم حفظ ترتيب البطاقات."
          : "لم يُحفظ الترتيب. أُعيد آخر ترتيب محفوظ؛ أعد المحاولة.",
      );
    } finally {
      pending.current = false;
      setDraft(null);
    }
  }
  async function visibility(id: string, hidden: boolean) {
    if (disabled || pending.current) return;
    pending.current = true;
    try {
      const ok = await saveBook({ op: "board-visibility", id, hidden });
      setStatus(
        ok
          ? hidden
            ? ""
            : "أُعيدت البطاقة."
          : "تعذّر حفظ ظهور البطاقة. أعد المحاولة.",
      );
      if (ok && hidden) managerButton.current?.focus();
    } finally {
      pending.current = false;
    }
  }
  function move(id: string, offset: -1 | 1) {
    void persistLayout(reorderBoard(layout, id, offset, cols));
  }
  function size(id: string, values: Partial<Pick<BoardItem, "w" | "h">>) {
    void persistLayout(
      layout.map((item) =>
        item.i === id
          ? {
              ...item,
              ...values,
              x: Math.min(item.x, cols - (values.w ?? item.w)),
            }
          : item,
      ),
    );
  }
  return (
    <section className="dashboard" aria-label="بطاقات الأجندة">
      <div className="board-toolbar">
        <div className="board-title">
          <LayoutGrid size={20} />
          <div>
            <h2>أجندتي على طريقتي</h2>
            <p>اسحب البطاقات لترتيبها، أو استخدم قائمة الخيارات.</p>
          </div>
        </div>
        <div className="board-buttons">
          <DropdownMenu.Root dir="rtl">
            <DropdownMenu.Trigger asChild>
              <button
                ref={managerButton}
                className="board-manage"
                disabled={disabled}
              >
                <LayoutGrid size={17} /> إدارة البطاقات
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                className="board-menu"
                align="end"
                sideOffset={6}
              >
                <DropdownMenu.Label className="board-menu-label">
                  إظهار وإخفاء البطاقات
                </DropdownMenu.Label>
                {cards.map((card) => (
                  <DropdownMenu.CheckboxItem
                    key={card.id}
                    className="board-menu-item"
                    disabled={disabled}
                    checked={!book.board.hidden.includes(card.id)}
                    onSelect={(event) => event.preventDefault()}
                    onCheckedChange={(checked) =>
                      void visibility(card.id, !checked)
                    }
                  >
                    <span className="board-menu-check">
                      <DropdownMenu.ItemIndicator>
                        <Check size={16} />
                      </DropdownMenu.ItemIndicator>
                    </span>
                    {card.title}
                  </DropdownMenu.CheckboxItem>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <Button
            ref={addButton}
            className="primary"
            disabled={disabled || book.cards.length >= 20}
            onClick={() => setEditing({ kind: "card" })}
          >
            <Plus size={18} /> إضافة بطاقة
          </Button>
        </div>
      </div>
      <p className="board-status" role="status">
        {status}
      </p>
      <div
        ref={containerRef}
        className="board-container"
        data-board-breakpoint={breakpoint}
      >
        {!mounted ? (
          <p className="empty">جارٍ تجهيز البطاقات…</p>
        ) : !layout.length ? (
          <div className="board-empty">
            <LayoutGrid />
            <p>المساحة إلك. أضف بطاقة أو أظهر بطاقاتك من «إدارة البطاقات».</p>
          </div>
        ) : (
          <GridLayout
            key={breakpoint}
            width={width}
            className="agenda-grid"
            layout={ordered.map((item) => ({
              ...item,
              minW: cols === 1 ? 1 : 4,
              maxW: cols,
              minH: 7,
              maxH: 40,
            }))}
            gridConfig={{
              cols,
              rowHeight: 16,
              margin: [16, 16],
              containerPadding: [0, 0],
              direction: "rtl",
              maxRows: 2040,
            }}
            dragConfig={{
              enabled: !disabled,
              handle: ".board-drag",
              allowMobileScroll: true,
            }}
            resizeConfig={{ enabled: !disabled, handles: ["nw", "ne", "sw", "se"] }}
            onDragStop={(next) => void persistLayout(next)}
            onResizeStop={(next) => void persistLayout(next)}
          >
            {ordered.map((item, index) => {
              const card = cards.find((c) => c.id === item.i)!;
              return (
                <div
                  key={card.id}
                  className="dashboard-tile"
                  data-card-id={card.id}
                >
                  <div className="tile-tools">
                    <button
                      className="board-drag"
                      disabled={disabled}
                      aria-label={"تحريك بطاقة " + card.title}
                      title="اسحب للتحريك، أو استخدم سهم الأعلى والأسفل"
                      onKeyDown={(event) => {
                        if (
                          event.key === "ArrowUp" ||
                          event.key === "ArrowDown"
                        ) {
                          event.preventDefault();
                          move(card.id, event.key === "ArrowUp" ? -1 : 1);
                        }
                      }}
                    >
                      <GripHorizontal size={19} />
                      <span>تحريك</span>
                    </button>
                    <DropdownMenu.Root dir="rtl">
                      <DropdownMenu.Trigger asChild>
                        <button
                          className="icon"
                          disabled={disabled}
                          aria-label={"خيارات بطاقة " + card.title}
                        >
                          <MoreHorizontal size={19} />
                        </button>
                      </DropdownMenu.Trigger>
                      <DropdownMenu.Portal>
                        <DropdownMenu.Content
                          className="board-menu"
                          align="end"
                          sideOffset={5}
                        >
                          <DropdownMenu.Item
                            className="board-menu-item"
                            disabled={disabled || index === 0}
                            onSelect={() => move(card.id, -1)}
                          >
                            <ArrowUp size={16} /> نقل للأعلى
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            className="board-menu-item"
                            disabled={disabled || index === ordered.length - 1}
                            onSelect={() => move(card.id, 1)}
                          >
                            <ArrowDown size={16} /> نقل للأسفل
                          </DropdownMenu.Item>
                          {cols > 1 && (
                            <>
                              <DropdownMenu.Item
                                className="board-menu-item"
                                disabled={disabled}
                                onSelect={() => size(card.id, { w: 12 })}
                              >
                                عرض كامل
                              </DropdownMenu.Item>
                              <DropdownMenu.Item
                                className="board-menu-item"
                                disabled={disabled}
                                onSelect={() => size(card.id, { w: 6 })}
                              >
                                نصف العرض
                              </DropdownMenu.Item>
                            </>
                          )}
                          <DropdownMenu.Item
                            className="board-menu-item"
                            disabled={disabled || item.h >= 40}
                            onSelect={() =>
                              size(card.id, { h: Math.min(40, item.h + 2) })
                            }
                          >
                            زيادة الارتفاع
                          </DropdownMenu.Item>
                          <DropdownMenu.Item
                            className="board-menu-item"
                            disabled={disabled || item.h <= 7}
                            onSelect={() =>
                              size(card.id, { h: Math.max(7, item.h - 2) })
                            }
                          >
                            تقليل الارتفاع
                          </DropdownMenu.Item>
                          <DropdownMenu.Separator className="board-menu-separator" />
                          <DropdownMenu.Item
                            className="board-menu-item"
                            disabled={disabled}
                            onSelect={() => void visibility(card.id, true)}
                          >
                            <EyeOff size={16} /> إخفاء البطاقة
                          </DropdownMenu.Item>
                        </DropdownMenu.Content>
                      </DropdownMenu.Portal>
                    </DropdownMenu.Root>
                  </div>
                  {card.node}
                </div>
              );
            })}
          </GridLayout>
        )}
      </div>
      {editing && (
        <CardEditor
          editing={editing}
          onClose={() => setEditing(null)}
          fallbackFocus={() => addButton.current?.focus()}
          saveDay={saveDay}
          saveBook={saveBook}
        />
      )}
    </section>
  );
}
