import { redirect } from "next/navigation";
import { AuthForm } from "@/features/auth/auth-form";
import { getSession } from "@/server/session";

export default async function Signup() {
  if (await getSession()) redirect("/");
  return <AuthForm mode="signup" />;
}
