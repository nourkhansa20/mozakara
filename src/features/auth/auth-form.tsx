"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Leaf, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  const locked = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim().toLowerCase();
    const password = String(form.get("password") || "");
    try {
      const result = signup
        ? await authClient.signUp.email({
            name: String(form.get("name") || "").trim(), email, password,
          })
        : await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(result.error.status === 429
          ? "محاولات كثيرة. انتظر قليلًا قبل المحاولة مجددًا."
          : signup
            ? "تعذّر إنشاء الحساب. تحقق من المعلومات أو جرّب تسجيل الدخول."
            : "البريد الإلكتروني أو كلمة المرور غير صحيحة.");
      } else {
        // A full navigation clears the previous account's client state.
        window.location.replace("/");
        return;
      }
    } catch {
      setError("تعذّر الاتصال. تحقق من اتصالك وحاول مجددًا.");
    }
    locked.current = false;
    setBusy(false);
    requestAnimationFrame(() => errorRef.current?.focus());
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand"><span className="brand-icon"><Sprout aria-hidden="true" size={28} /></span>ورقة</div>
        <h1 id="auth-title">{signup ? "مساحة جديدة، بداية جميلة" : "أهلًا بعودتك"}</h1>
        <p className="auth-intro">{signup ? "أنشئ حسابك واجمع أيامك وأهدافك في مكان واحد." : "سجّل دخولك لتكمل يومك في مساحتك الخاصة."}</p>
        <form onSubmit={submit} aria-busy={busy}>
          {signup && <div className="auth-field">
            <label htmlFor="name">الاسم</label>
            <input id="name" name="name" autoComplete="name" required minLength={1} maxLength={80} disabled={busy} />
          </div>}
          <div className="auth-field">
            <label htmlFor="email">البريد الإلكتروني</label>
            <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required maxLength={254} disabled={busy} />
          </div>
          <div className="auth-field">
            <label htmlFor="password">كلمة المرور</label>
            <input id="password" name="password" type="password" dir="ltr" autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 12 : 1} maxLength={128} disabled={busy} aria-describedby={signup ? "password-help" : undefined} />
            {signup && <small id="password-help">استخدم ١٢ حرفًا على الأقل. يمكنك استخدام عبارة طويلة.</small>}
          </div>
          {error && <p className="auth-error" role="alert" tabIndex={-1} ref={errorRef}>{error}</p>}
          <Button className="auth-submit" type="submit" disabled={busy}>{busy ? "جارٍ المتابعة…" : signup ? "إنشاء حساب" : "تسجيل الدخول"}</Button>
        </form>
        <p className="auth-switch">{signup ? "عندك حساب؟" : "جديد على ورقة؟"} <Link href={signup ? "/login" : "/signup"}>{signup ? "تسجيل الدخول" : "إنشاء حساب"}</Link></p>
        <p className="auth-privacy"><Leaf size={16} aria-hidden="true" />مهامك وملاحظاتك وأهدافك خاصة بحسابك.</p>
      </section>
    </main>
  );
}
