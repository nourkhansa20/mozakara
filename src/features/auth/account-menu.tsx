"use client";
import { useEffect, useState } from "react";
import { LogOut, UserRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function AccountMenu({ name }: { name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const session = authClient.useSession();
  useEffect(() => {
    if (!session.isPending && !session.error && !session.data) window.location.replace("/login");
  }, [session.isPending, session.error, session.data]);
  return <div className="account-menu">
    <span className="account-name"><UserRound size={16} aria-hidden="true" /><span>{name}</span></span>
    <button type="button" className="signout" disabled={busy} onClick={async () => {
      setBusy(true);
      setError("");
      try {
        const result = await authClient.signOut();
        if (result.error) throw new Error("SIGNOUT_FAILED");
        window.location.replace("/login");
      } catch {
        setError("تعذّر تسجيل الخروج. حاول مجددًا.");
        setBusy(false);
      }
    }}><LogOut size={16} aria-hidden="true" />{busy ? "جارٍ الخروج…" : "تسجيل الخروج"}</button>
    {error && <span role="alert">{error}</span>}
  </div>;
}
