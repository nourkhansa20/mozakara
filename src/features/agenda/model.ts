import { z } from "zod";
export const categories = ["Personal", "Study", "Work", "Wellness"] as const;
export const taskInput = z.object({
  title: z.string().trim().min(1).max(120),
  category: z.enum(categories),
  time: z.union([z.literal(""), z.iso.time({ precision: 0 })]),
});
export type Task = z.infer<typeof taskInput> & { id: string; done: boolean };
export type Day = {
  cards: { id: string; entries: { id: string; title: string; done: boolean }[]; note: string }[];
  tasks: Task[];
  note: string;
  revision: number;
  checkedHabits: string[];
};
export const emptyDay = (): Day => ({
  cards: [],
  tasks: [],
  note: "",
  revision: 0,
  checkedHabits: [],
});
export const change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("card-entry-add"), cardId: z.uuid(), title: z.string().trim().min(1).max(120) }),
  z.object({ kind: z.literal("card-entry-edit"), cardId: z.uuid(), id: z.uuid(), title: z.string().trim().min(1).max(120) }),
  z.object({ kind: z.literal("card-entry-toggle"), cardId: z.uuid(), id: z.uuid() }),
  z.object({ kind: z.literal("card-entry-remove"), cardId: z.uuid(), id: z.uuid() }),
  z.object({ kind: z.literal("card-note"), cardId: z.uuid(), text: z.string().max(2000) }),
  z.object({ kind: z.literal("add"), task: taskInput }),
  z.object({ kind: z.literal("edit"), id: z.uuid(), task: taskInput }),
  z.object({ kind: z.literal("toggle"), id: z.uuid() }),
  z.object({ kind: z.literal("remove"), id: z.uuid() }),
  z.object({ kind: z.literal("habit"), id: z.uuid() }),
  z.object({ kind: z.literal("note"), text: z.string().max(2000) }),
]);
export type Change = z.infer<typeof change>;
export function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export function starterDay(): Day {
  const rows: [string, Task["category"], string, boolean][] = [
    ["تمارين الصباح", "Wellness", "07:30", true],
    ["مراجعة ملاحظات المحاضرة", "Study", "09:00", false],
    ["تحضير مخطط المشروع", "Work", "11:00", false],
    ["نزهة بعد الظهر", "Personal", "16:30", false],
  ];
  return {
    ...emptyDay(),
    tasks: rows.map(([title, category, time, done]) => ({
      id: crypto.randomUUID(),
      title,
      category,
      time,
      done,
    })),
  };
}
