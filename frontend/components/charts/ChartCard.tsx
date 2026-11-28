"use client";

import { useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";

export interface TableView {
  columns: string[];
  rows: (string | number)[][];
}

/** Card wrapping a chart, with a Chart / Table switch for an accessible data view */
export function ChartCard({
  title,
  subtitle,
  legend,
  table,
  children,
}: {
  title: string;
  subtitle?: string;
  legend?: ReactNode;
  table?: TableView;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [view, setView] = useState<"chart" | "table">("chart");

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {table && (
          <div className="inline-flex shrink-0 rounded-lg border border-line p-0.5 text-xs font-semibold">
            {(["chart", "table"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`rounded-md px-2 py-1 ${view === v ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"}`}
              >
                {v === "chart" ? t("showChart") : t("showTable")}
              </button>
            ))}
          </div>
        )}
      </header>

      {view === "chart" ? (
        <>
          {legend && <div className="mb-4">{legend}</div>}
          {children}
        </>
      ) : (
        table && (
          <div className="overflow-x-auto">
            <table className="tabular w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  {table.columns.map((c, i) => (
                    <th key={c} className={`py-2 pr-3 font-medium ${i > 0 ? "text-right" : ""}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, ri) => (
                  <tr key={ri} className="border-b border-line last:border-0">
                    {row.map((cell, ci) => (
                      <td key={ci} className={`py-2 pr-3 ${ci > 0 ? "text-right" : ""}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </section>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: i.color }} aria-hidden="true" />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
