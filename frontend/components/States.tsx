"use client";

import { useI18n } from "@/lib/i18n";

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-muted">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden="true" />
      {label ?? t("loading")}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="rounded-2xl border border-critical/30 bg-critical/5 p-5">
      <p className="font-semibold text-critical-ink">{t("loadError")}</p>
      <p className="mt-1 text-sm text-muted">{error.message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn btn-ghost mt-3">
          {t("retry")}
        </button>
      )}
    </div>
  );
}

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
    </div>
  );
}
