"use client";

import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

export type Status = "good" | "warning" | "critical";

const STATUS_STYLE: Record<Status, { bar: string; ink: string; icon: ReactNode }> = {
  good: { bar: "bg-good", ink: "text-good-ink", icon: <path d="M5 12.5l4.5 4.5L19 7.5" /> },
  warning: { bar: "bg-warning", ink: "text-warning-ink", icon: <path d="M12 8v5M12 16.5v.01" /> },
  critical: { bar: "bg-critical", ink: "text-critical-ink", icon: <path d="M8 8l8 8M16 8l-8 8" /> },
};

/** KPI tile: label, big value, optional status (icon + label, never color alone) */
export function StatTile({ label, value, hint, status }: { label: string; value: string; hint?: string; status?: Status }) {
  const { t } = useI18n();
  const s = status ? STATUS_STYLE[status] : null;
  const statusLabel = status === "good" ? t("statusGood") : status === "warning" ? t("statusWarning") : t("statusCritical");

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-sm">
      {s && <div className={`absolute inset-x-0 top-0 h-1 ${s.bar}`} aria-hidden="true" />}
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 text-4xl font-bold tracking-tight">{value}</p>
      <div className="mt-3 flex min-h-4 items-center justify-between gap-2 text-xs">
        {hint && <span className="text-muted">{hint}</span>}
        {s && (
          <span className={`inline-flex items-center gap-1 font-semibold ${s.ink}`}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {s.icon}
            </svg>
            {statusLabel}
          </span>
        )}
      </div>
    </div>
  );
}

/** Attrition: ≤10% healthy, ≤15% watch, above critical (same thresholds as the former Streamlit app) */
export const attritionStatus = (pct: number): Status => (pct > 15 ? "critical" : pct > 10 ? "warning" : "good");
/** Satisfaction (1–4): <2 critical, <3 watch, else healthy */
export const satisfactionStatus = (v: number): Status => (v < 2 ? "critical" : v < 3 ? "warning" : "good");
