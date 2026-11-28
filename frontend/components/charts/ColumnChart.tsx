"use client";

import { useChartTooltip, type TipContent } from "./Tooltip";

export interface ColumnDatum {
  label: string;
  value: number;
  valueLabel: string;
  tip: TipContent;
}

/** Single-series vertical bar chart with a fixed value domain [0, max] */
export function ColumnChart({
  data,
  max,
  ticks,
  height = 240,
}: {
  data: ColumnDatum[];
  max: number;
  ticks: number[];
  height?: number;
}) {
  const { ref, bind, layer } = useChartTooltip();

  return (
    <div ref={ref} className="relative pt-6">
      <div className="flex">
        {/* y axis */}
        <div className="tabular relative w-8 shrink-0 text-right text-xs text-muted" style={{ height }}>
          {ticks.map((tk) => (
            <span key={tk} className="absolute right-2 translate-y-1/2" style={{ bottom: `${(tk / max) * 100}%` }}>
              {tk}
            </span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height }}>
          {/* gridlines */}
          {ticks.map((tk) => (
            <div
              key={tk}
              className={`absolute inset-x-0 border-t ${tk === 0 ? "border-axis" : "border-grid"}`}
              style={{ bottom: `${(tk / max) * 100}%` }}
            />
          ))}
          {/* bars */}
          <div className="absolute inset-0 flex items-end justify-around gap-[2px] px-2">
            {data.map((d) => (
              <div
                key={d.label}
                {...bind(d.tip)}
                className="group relative flex h-full w-full max-w-24 cursor-default items-end justify-center outline-none"
              >
                <div
                  className="relative w-full max-w-16 rounded-t-[4px] bg-series-1 transition-opacity group-hover:opacity-85 group-focus-visible:ring-2 group-focus-visible:ring-accent"
                  style={{ height: `${(d.value / max) * 100}%` }}
                >
                  <span className="tabular absolute -top-6 left-1/2 -translate-x-1/2 text-xs font-semibold text-ink">
                    {d.valueLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* x labels */}
      <div className="ml-8 mt-2 flex justify-around gap-[2px] px-2">
        {data.map((d) => (
          <div key={d.label} className="w-full max-w-24 text-center text-xs text-muted">
            {d.label}
          </div>
        ))}
      </div>
      {layer}
    </div>
  );
}
