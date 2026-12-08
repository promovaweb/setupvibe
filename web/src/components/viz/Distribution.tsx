/**
 * Parts of a whole as one stacked horizontal bar with a legend in text
 * (spec 0044, FR-004): how many rows of the screen are in each state. The
 * values are counts of rows the screen itself lists, never a new datum. The
 * state colours carry a word and a number beside them, so colour is never
 * the only signal; a part with zero rows stays in the legend and leaves the
 * bar.
 */
import type { CSSProperties } from "react";
import { cn } from "../../lib/cn.ts";

export type PartTone = "ok" | "warn" | "error" | "off" | "accent";

export interface Part {
  key: string;
  label: string;
  value: number;
  tone: PartTone;
}

const fills: Record<PartTone, string> = { ok: "bg-ok", warn: "bg-warn", error: "bg-error", off: "bg-muted", accent: "bg-accent" };

/** `legend={false}` draws only the bar, where the figures beside it already name each part (the bento of the Painel, spec 0046). */
export function Distribution({ label, parts, className, legend = true }: { label: string; parts: readonly Part[]; className?: string; legend?: boolean }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const summary = `${label}: ${parts.map((part) => `${part.value} ${part.label}`).join(", ")}`;
  return (
    <div data-chart="distribution" data-total={total} className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div role="img" aria-label={summary} className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-sm bg-well">
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span key={part.key} data-segment={part.key} data-value={part.value} className={cn("bar-grow h-full origin-left first:rounded-l-sm last:rounded-r-sm", fills[part.tone])} style={{ flexGrow: part.value, flexBasis: 0 } as CSSProperties} />
          ))}
      </div>
      {legend ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {parts.map((part) => (
            <li key={part.key} data-legend-item={part.key} className="flex items-center gap-1.5 text-ink-2">
              <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-[2px]", fills[part.tone])} />
              <span className="num font-medium text-ink">{part.value}</span>
              <span>{part.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
