"use client";

import { useI18n } from "@/lib/i18n";
import { useChartTooltip } from "./Tooltip";

/** Ordinal blue ramp (validated light & dark), low -> high */
export const ORDINAL = ["var(--ord-1)", "var(--ord-2)", "var(--ord-3)", "var(--ord-4)"];
/** Ink for labels inside each ordinal fill */
const ORDINAL_INK = ["var(--ord-ink-1)", "#ffffff", "#ffffff", "#ffffff"];

export interface StackedRow {
  label: string;
  counts: number[]; // one count per level, aligned with `levels`
}

/** 100% stacked horizontal bars: distribution of an ordinal 1–4 scale per category */
export function StackedBars({ rows, levels }: { rows: StackedRow[]; levels: string[] }) {
  const { fmt } = useI18n();
  const { ref, bind, layer } = useChartTooltip();

  return (
    <div ref={ref} className="relative space-y-3">
      {rows.map((row) => {
        const total = row.counts.reduce((a, b) => a + b, 0) || 1;
        const first = row.counts.findIndex((c) => c > 0);
        const last = row.counts.findLastIndex((c) => c > 0);
        return (
          <div key={row.label} className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3">
            <span className="truncate text-right text-xs text-muted" title={row.label}>
              {row.label}
            </span>
            <div className="flex h-6 gap-[2px]">
              {row.counts.map((count, i) => {
                if (count === 0) return null;
                const pct = (count / total) * 100;
                return (
                  <div
                    key={i}
                    {...bind({
                      title: row.label,
                      rows: [
                        { label: levels[i], value: `${fmt(pct, 1)} %`, swatch: ORDINAL[i] },
                        { label: "n", value: fmt(count) },
                      ],
                    })}
                    className={`tabular flex items-center justify-center overflow-hidden text-[11px] font-semibold outline-none transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-accent ${
                      i === first ? "rounded-l-[4px]" : ""
                    } ${i === last ? "rounded-r-[4px]" : ""}`}
                    style={{ width: `${pct}%`, background: ORDINAL[i], color: ORDINAL_INK[i] }}
                  >
                    {pct >= 9 ? `${fmt(pct, 0)}%` : ""}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {layer}
    </div>
  );
}
