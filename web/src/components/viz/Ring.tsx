/**
 * Progress ring of an indicator (spec 0044, DEC-011): one share from 0 to
 * 100 drawn as an arc, with the icon of what it measures in the middle. The
 * ring is the `meter` of the indicator, with a name and a value; the number
 * stays in text beside it, so the arc is never the only carrier. The arc
 * starts empty and fills to the value once, then follows each reading.
 */
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";

export type RingTone = "accent" | "ok" | "warn" | "error";
const strokes: Record<RingTone, string> = { accent: "stroke-accent", ok: "stroke-ok", warn: "stroke-warn", error: "stroke-error" };

export function Ring({ value, label, tone = "accent", children, className }: { value: number; label: string; tone?: RingTone; children?: ReactNode; className?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  // Drawn empty on the first frame, so the first value fills the arc in view.
  const [drawn, setDrawn] = useState(false);
  useEffect(() => setDrawn(true), []);
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)} className={cn("relative size-14 shrink-0", className)}>
      <svg viewBox="0 0 36 36" aria-hidden="true" className="size-full -rotate-90">
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-chart-grid" />
        <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" strokeLinecap="round" pathLength={100} strokeDasharray="100" strokeDashoffset={drawn ? 100 - clamped : 100} className={cn("ring-arc", strokes[tone])} />
      </svg>
      {children ? <span className="absolute inset-0 flex items-center justify-center text-ink-2">{children}</span> : null}
    </div>
  );
}
