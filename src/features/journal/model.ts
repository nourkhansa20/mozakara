import { z } from "zod";
import {
  boardId,
  boardLayoutInput,
  breakpointInput,
  emptyBoard,
  type BoardState,
} from "@/features/agenda/board-model";
export const itemSchema = z.object({
  kind: z.enum(["habit", "goal", "vision"]),
  title: z.string().trim().min(1).max(100),
  detail: z.string().trim().max(400),
  image: z
    .string()
    .max(240000)
    .regex(/^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/)
    .or(z.literal("")),
});
export type Item = z.infer<typeof itemSchema> & { id: string; done: boolean };
export const cardInput = z.object({
  title: z.string().trim().min(1).max(80),
  type: z.enum(["checklist", "note"]),
});
export type CustomCard = z.infer<typeof cardInput> & { id: string };
export type Journal = {
  items: Item[];
  cards: CustomCard[];
  board: BoardState;
  revision: number;
};
export const journalChange = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("board-layout"),
    breakpoint: breakpointInput,
    layout: boardLayoutInput,
  }),
  z.object({
    op: z.literal("board-visibility"),
    id: boardId,
    hidden: z.boolean(),
  }),
  z.object({ op: z.literal("card-add"), card: cardInput }),
  z.object({
    op: z.literal("card-edit"),
    id: z.uuid(),
    title: cardInput.shape.title,
  }),
  z.object({ op: z.literal("card-remove"), id: z.uuid() }),
  z.object({ op: z.literal("add"), item: itemSchema }),
  z.object({ op: z.literal("edit"), id: z.uuid(), item: itemSchema }),
  z.object({ op: z.literal("remove"), id: z.uuid() }),
  z.object({ op: z.literal("toggle"), id: z.uuid() }),
]);
export type JournalChange = z.infer<typeof journalChange>;
export function starterJournal(): Journal {
  return {
    board: emptyBoard(),
    cards: [],
    revision: 0,
    items: ["شرب الماء", "قراءة عشر صفحات", "المشي نصف ساعة"].map((title) => ({
      id: crypto.randomUUID(),
      title,
      detail: "",
      image: "",
      done: false,
      kind: "habit",
    })),
  };
}
