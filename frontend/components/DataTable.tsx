"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { Icon } from "@/components/Icon";

export interface Column<T> {
  key: keyof T & string;
  label: string;
  numeric?: boolean;
  /** custom cell content (sorting and CSV still use the raw value) */
  render?: (row: T) => ReactNode;
}

const PAGE_SIZE = 20;

function toCsv<T>(rows: T[], columns: Column<T>[]) {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map((c) => esc(c.label)).join(","), ...rows.map((r) => columns.map((c) => esc(r[c.key])).join(","))].join("\n");
}

/** Sortable, filterable, paginated table with optional toolbar and CSV export. The ID column links to the profile. */
export function DataTable<T extends { id: number }>({
  rows,
  columns,
  toolbar,
  exportName,
}: {
  rows: T[];
  columns: Column<T>[];
  toolbar?: ReactNode;
  exportName?: string;
}) {
  const { t, fmt } = useI18n();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: keyof T & string; dir: 1 | -1 }>({ key: "id", dir: 1 });
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q ? rows.filter((r) => columns.some((c) => String(r[c.key] ?? "").toLowerCase().includes(q))) : rows;
    return [...base].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av === bv) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return (av > bv ? 1 : -1) * sort.dir;
    });
  }, [rows, columns, query, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const toggleSort = (key: keyof T & string) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  const exportCsv = () => {
    const blob = new Blob(["﻿" + toCsv(filtered, columns)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportName ?? "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            className="input w-64 pl-9"
            placeholder={t("filterRows")}
            aria-label={t("filterRows")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
        {toolbar}
        <div className="ml-auto flex items-center gap-3">
          <span className="tabular text-sm text-muted">
            {fmt(filtered.length)} {t("rows")}
          </span>
          {exportName && (
            <button className="btn btn-ghost py-1.5 text-sm" onClick={exportCsv}>
              <Icon name="download" size={16} />
              {t("exportCsv")}
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="tabular w-full text-sm">
          <thead className="bg-surface-2 text-muted">
            <tr>
              {columns.map((c) => {
                const active = sort.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
                    className={`whitespace-nowrap px-3 py-2.5 font-medium ${c.numeric ? "text-right" : "text-left"}`}
                  >
                    <button onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-ink">
                      {c.label}
                      <span aria-hidden="true" className={active ? "text-ink" : "opacity-30"}>
                        {active && sort.dir === -1 ? "▼" : "▲"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id} className="border-t border-line hover:bg-surface-2">
                {columns.map((c) => {
                  const v = r[c.key];
                  return (
                    <td key={c.key} className={`whitespace-nowrap px-3 py-2 ${c.numeric ? "text-right" : ""}`}>
                      {c.key === "id" ? (
                        <Link href={`/employees/${r.id}`} className="font-semibold text-accent hover:underline">
                          {String(v)}
                        </Link>
                      ) : c.render ? (
                        c.render(r)
                      ) : v == null ? (
                        <span className="text-muted">—</span>
                      ) : typeof v === "number" ? (
                        fmt(v)
                      ) : (
                        String(v)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-muted">
                  {t("noRows")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center justify-end gap-2 text-sm">
        <button className="btn btn-ghost py-1.5" disabled={current === 0} onClick={() => setPage(current - 1)}>
          {t("previous")}
        </button>
        <span className="tabular px-2 text-muted">
          {t("page")} {current + 1} {t("of")} {pages}
        </span>
        <button className="btn btn-ghost py-1.5" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
          {t("next")}
        </button>
      </div>
    </div>
  );
}

/** Active / Left badge (icon + label, never color alone) */
export function AttritionBadge({ value }: { value: string }) {
  const { t } = useI18n();
  const left = value === "Yes";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
        left ? "bg-critical/10 text-critical-ink" : "bg-good/10 text-good-ink"
      }`}
    >
      <span aria-hidden="true">{left ? "×" : "✓"}</span>
      {left ? t("left") : t("active")}
    </span>
  );
}
