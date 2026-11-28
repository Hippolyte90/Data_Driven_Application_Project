"use client";

import { useChartTooltip, type TipContent } from "./Tooltip";

export interface BarDatum {
  label: string;
  value: number;
  valueLabel: string;
  tip: TipContent;
}

/** Single-series horizontal bars (sorted by caller), value label at the bar end */
export function BarList({ data, max }: { data: BarDatum[]; max: number }) {
  const { ref, bind, layer } = useChartTooltip();
  const domain = max > 0 ? max : 1;

  return (
    <div ref={ref} className="relative space-y-2.5">
      {data.map((d) => (
        <div
          key={d.label}
          {...bind(d.tip)}
          className="group grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 outline-none"
        >
          <span className="truncate text-right text-xs text-muted" title={d.label}>
            {d.label}
          </span>
          <div className="flex items-center gap-2 border-l border-axis py-0.5">
            <div
              className="h-5 rounded-r-[4px] bg-series-1 transition-opacity group-hover:opacity-85 group-focus-visible:ring-2 group-focus-visible:ring-accent"
              style={{ width: `${Math.max((d.value / domain) * 85, d.value > 0 ? 0.5 : 0)}%` }}
            />
            <span className="tabular text-xs font-semibold text-ink">{d.valueLabel}</span>
          </div>
        </div>
      ))}
      {layer}
    </div>
  );
}
