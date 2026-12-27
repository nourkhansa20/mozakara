import { Planner } from "@/features/agenda/planner";
import { getSession } from "@/server/session";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <Planner key={session.user.id} userName={session.user.name} />;
}
