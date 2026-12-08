/**
 * Vertical bars that compare a few values of the same kind, such as the use
 * of each core (spec 0044, FR-004). Each bar is a `meter` with its own name
 * and value, so the chart reads without sight; the bars start at zero and
 * grow by `transform`, never by height. One colour: the accent.
 */
import type { CSSProperties } from "react";
import { cn } from "../../lib/cn.ts";

export interface BarItem {
  /** Accessible name of the bar. */
  label: string;
  /** Short text under the bar. */
  tick: string;
  /** 0 to 100. */
  value: number;
}

export function Bars({ chart, items, className }: { chart: string; items: readonly BarItem[]; className?: string }) {
  return (
    <div data-chart={chart} className={cn("flex h-32 items-stretch gap-1.5", className)}>
      {items.map((item) => {
        const value = Math.max(0, Math.min(100, item.value));
        return (
          <div key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="num text-xs text-ink-2">{Math.round(value)}%</span>
            <div role="meter" aria-label={item.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} className="relative w-full max-w-6 flex-1 overflow-hidden rounded-sm bg-well">
              <div className="bar-grow absolute inset-0 origin-bottom rounded-t-sm bg-chart-1 transition-transform duration-(--dur-long) ease-out" style={{ transform: `scaleY(${value / 100})`, "--grow-x": 1, "--grow-y": 0 } as CSSProperties} />
            </div>
            <span className="num text-xs text-muted">{item.tick}</span>
          </div>
        );
      })}
    </div>
  );
}
