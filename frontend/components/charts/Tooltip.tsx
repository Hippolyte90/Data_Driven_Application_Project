"use client";

import { useCallback, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from "react";

export interface TipContent {
  title: string;
  rows: { label: string; value: string; swatch?: string }[];
}

interface TipState extends TipContent {
  x: number;
  y: number;
}

/**
 * Hover/focus tooltip for HTML charts.
 * Put `ref` on the (relative) chart container, spread `bind(content)` on each mark, render `layer`.
 */
export function useChartTooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);

  const place = useCallback((content: TipContent, clientX: number, clientY: number) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    setTip({ ...content, x: clientX - box.left, y: clientY - box.top });
  }, []);

  const bind = useCallback(
    (content: TipContent) => ({
      onMouseMove: (e: MouseEvent) => place(content, e.clientX, e.clientY),
      onMouseLeave: () => setTip(null),
      onFocus: (e: FocusEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        place(content, r.left + r.width / 2, r.top);
      },
      onBlur: () => setTip(null),
      tabIndex: 0,
      "aria-label": `${content.title}: ${content.rows.map((r) => `${r.label} ${r.value}`).join(", ")}`,
    }),
    [place],
  );

  const layer: ReactNode = tip ? (
    <div
      role="presentation"
      className="pointer-events-none absolute z-20 min-w-36 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg"
      style={{ left: tip.x, top: tip.y }}
    >
      <div className="mb-1 font-semibold text-ink">{tip.title}</div>
      {tip.rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-4 text-muted">
          <span className="flex items-center gap-1.5">
            {r.swatch && <span className="inline-block size-2.5 rounded-sm" style={{ background: r.swatch }} />}
            {r.label}
          </span>
          <span className="tabular font-semibold text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  ) : null;

  return { ref, bind, layer };
}
