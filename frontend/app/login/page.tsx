"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Logo } from "@/components/Logo";

export default function LoginPage() {
  const { t } = useI18n();
  const { user, ready, signIn } = useAuth();
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) router.replace("/dashboard");
  }, [ready, user, router]);

  const switchMode = (next: "login" | "signup") => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim() || !password) {
      setError(t("fillAllFields"));
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        await api.register(email.trim(), password);
        setPassword("");
        setMode("login");
        setNotice(t("accountCreated"));
      } else {
        const res = await api.login(email.trim(), password);
        if (res.status === "success") {
          signIn(email.trim());
          router.replace("/dashboard");
        } else {
          setError(res.message ?? t("incorrectCredentials"));
        }
      }
    } catch (err) {
      setError(err instanceof ApiError && err.message ? err.message : t("registrationError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="absolute right-4 top-4">
        <LanguageToggle />
      </div>

      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <Logo size={48} />
        <h1 className="text-2xl font-bold">{t("appName")}</h1>
        <p className="text-muted">{t("appTagline")}</p>
      </div>

      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div role="tablist" className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={`rounded-md py-2 text-sm font-semibold transition ${
                mode === m ? "bg-surface shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {m === "login" ? t("logIn") : t("signUp")}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="field-label">
              {t("email")}
            </label>
            <input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="field-label">
              {t("password")}
            </label>
            <input
              id="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-critical/10 px-3 py-2 text-sm text-critical-ink">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="rounded-lg bg-good/10 px-3 py-2 text-sm text-good-ink">
              {notice}
            </p>
          )}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? t("loading") : mode === "login" ? t("logIn") : t("signUp")}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-muted">
          {mode === "login" ? t("notRegistered") : t("alreadyRegistered")}{" "}
          <button className="font-semibold text-accent hover:underline" onClick={() => switchMode(mode === "login" ? "signup" : "login")}>
            {mode === "login" ? t("signUp") : t("logIn")}
          </button>
        </p>
      </div>
    </main>
  );
}
