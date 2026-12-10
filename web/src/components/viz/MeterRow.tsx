/**
 * One line of a list of shares (spec 0044, DEC-010): the name at the left,
 * the value and its percent at the right and the bar under them. The bar is
 * the `meter`; the number is text, so the bar is never read alone.
 */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import { Meter, toneOf, type MeterTone } from "../ui/misc.tsx";

interface MeterRowProps {
  label: string;
  /** Optional semantic icon beside the label. */
  icon?: LucideIcon;
  /** Accessible name of the meter, when it differs from the visible label. */
  meterLabel?: string;
  /** The amount in its own unit, such as "6,1 GB de 16 GB". */
  value?: ReactNode;
  /** 0 to 100. */
  percent: number;
  /** Without it the tone follows the share: calm, a warning from 75% and an error from 90%. */
  tone?: MeterTone;
  /** Hides the percent, when the value already is one. */
  bare?: boolean;
  className?: string;
}

export function MeterRow({ label, icon: Icon, meterLabel, value, percent, tone, bare, className }: MeterRowProps) {
  const share = Math.max(0, Math.min(100, percent));
  return (
    <div data-meter-row="" className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
        <span className="inline-flex items-center gap-1.5 font-medium">
          {Icon ? <Icon size={14} aria-hidden="true" className="shrink-0 text-muted" /> : null}
          {label}
        </span>
        <span className="num text-ink-2">
          {value ? <span className="font-medium text-ink">{value}</span> : null}
          {bare ? null : <span className={value ? "ml-2" : undefined}>{Math.round(share)}%</span>}
        </span>
      </div>
      <Meter value={share} label={meterLabel ?? label} tone={tone ?? toneOf(share)} />
    </div>
  );
}
