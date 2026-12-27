import "server-only";
import { emptyDay, type Day } from "@/features/agenda/model";
import { type Journal, starterJournal } from "@/features/journal/model";
import { db } from "./db";
import { requireUser } from "./session";
import { emptyBoard } from "@/features/agenda/board-model";

export async function getDay(date: string) {
  const { id: owner } = await requireUser();
  const id = owner + "." + date;
  const initial = emptyDay();
  const row = await db()
    .collection<Day & { _id: string; owner: string }>("accountDays")
    .findOneAndUpdate(
      { _id: id, owner },
      { $setOnInsert: { ...initial, owner } },
      { upsert: true, returnDocument: "after" },
    );
  const { tasks, note, revision, checkedHabits = [], cards = [] } = row!;
  return { id, day: { tasks, note, revision, checkedHabits, cards } };
}
export async function replaceDay(id: string, day: Day) {
  const { id: owner } = await requireUser();
  const result = await db()
    .collection<Day & { _id: string; owner: string }>("accountDays")
    .updateOne(
      { _id: id, owner, revision: day.revision },
      {
        $set: {
          tasks: day.tasks,
          cards: day.cards,
          note: day.note,
          checkedHabits: day.checkedHabits,
        },
        $inc: { revision: 1 },
      },
    );
  return result.modifiedCount === 1;
}
export async function getJournal() {
  const { id: owner } = await requireUser();
  const row = await db()
    .collection<Journal & { _id: string }>("accountJournals")
    .findOneAndUpdate(
      { _id: owner },
      { $setOnInsert: starterJournal() },
      { upsert: true, returnDocument: "after" },
    );
  return {
    owner,
    journal: {
      items: row!.items,
      cards: row!.cards ?? [],
      board: row!.board ?? emptyBoard(),
      revision: row!.revision,
    },
  };
}
export async function replaceJournal(journal: Journal) {
  const { id: owner } = await requireUser();
  const result = await db()
    .collection<Journal & { _id: string }>("accountJournals")
    .updateOne(
      { _id: owner, revision: journal.revision },
      {
        $set: {
          items: journal.items,
          cards: journal.cards,
          board: journal.board,
        },
        $inc: { revision: 1 },
      },
    );
  return result.modifiedCount === 1;
}
