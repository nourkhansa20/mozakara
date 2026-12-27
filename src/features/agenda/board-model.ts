import { z } from "zod";

export const builtinIds = [
  "week",
  "tasks",
  "progress",
  "habits",
  "notes",
] as const;
export type BuiltinId = (typeof builtinIds)[number];
export const builtinNames: Record<BuiltinId, string> = {
  week: "التقويم الأسبوعي",
  tasks: "مهام اليوم",
  progress: "تقدّم اليوم",
  habits: "عاداتي اليومية",
  notes: "ملاحظات اليوم",
};
export const boardId = z.union([z.enum(builtinIds), z.uuid()]);
export const breakpointInput = z.enum(["wide", "narrow"]);
export type BoardBreakpoint = z.infer<typeof breakpointInput>;
export const boardItemInput = z.object({
  i: boardId,
  x: z.number().int().min(0).max(11),
  y: z.number().int().min(0).max(2000),
  w: z.number().int().min(1).max(12),
  h: z.number().int().min(7).max(40),
});
export const boardLayoutInput = z
  .array(boardItemInput)
  .max(25)
  .refine(
    (items) => new Set(items.map((item) => item.i)).size === items.length,
    "Duplicate card IDs",
  );
export type BoardItem = z.infer<typeof boardItemInput>;
export type BoardState = {
  hidden: string[];
  layouts: Record<BoardBreakpoint, BoardItem[]>;
};
export const emptyBoard = (): BoardState => ({
  hidden: [],
  layouts: { wide: [], narrow: [] },
});

const defaults: BoardItem[] = [
  { i: "week", x: 0, y: 0, w: 12, h: 8 },
  { i: "tasks", x: 0, y: 8, w: 8, h: 11 },
  { i: "progress", x: 8, y: 8, w: 4, h: 8 },
  { i: "habits", x: 8, y: 16, w: 4, h: 10 },
  { i: "notes", x: 0, y: 19, w: 8, h: 8 },
];

export function boardLayout(
  board: BoardState,
  ids: string[],
  breakpoint: BoardBreakpoint,
): BoardItem[] {
  const visible = ids.filter((id) => !board.hidden.includes(id));
  const saved = board.layouts[breakpoint].filter((item) =>
    visible.includes(item.i),
  );
  const layout = saved.map((item) => ({ ...item }));
  let bottom = Math.max(0, ...layout.map((item) => item.y + item.h));
  for (const id of visible) {
    if (layout.some((item) => item.i === id)) continue;
    const preset = defaults.find((item) => item.i === id);
    const item =
      breakpoint === "wide" && preset && !board.layouts.wide.length
        ? { ...preset }
        : {
            i: id,
            x: 0,
            y: bottom,
            w: breakpoint === "wide" ? 6 : 1,
            h: preset?.h ?? 10,
          };
    if (breakpoint === "narrow") item.w = 1;
    layout.push(item);
    bottom = Math.max(bottom, item.y + item.h);
  }
  return layout;
}

// A click/keyboard alternative to dragging; retain each card's saved dimensions.
export function reorderBoard(
  layout: BoardItem[],
  id: string,
  offset: -1 | 1,
  cols: number,
): BoardItem[] {
  const ordered = layout.toSorted((a, b) => a.y - b.y || a.x - b.x);
  const index = ordered.findIndex((item) => item.i === id);
  const target = index + offset;
  if (index < 0 || target < 0 || target >= ordered.length) return layout;
  [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
  let x = 0,
    y = 0,
    rowHeight = 0;
  return ordered.map((item) => {
    if (x + item.w > cols) {
      x = 0;
      y += rowHeight;
      rowHeight = 0;
    }
    const next = { ...item, x, y };
    x += item.w;
    rowHeight = Math.max(rowHeight, item.h);
    return next;
  });
}
