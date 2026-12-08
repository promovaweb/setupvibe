/**
 * Live line of the readings a page received (spec 0044, FR-004): one point
 * per reading, in the order they came, drawn as an SVG written for the data.
 * It rides inside another component, so it has no axis, no grid and one
 * colour (`currentColor`, set by the class of the caller). With fewer than
 * two readings there is no line, only the baseline it will grow from:
 * nothing is drawn before the data exists.
 */
import { cn } from "../../lib/cn.ts";

interface SparklineProps {
  values: readonly number[];
  /** Top of the scale; without it the line scales to its own highest reading. */
  max?: number;
  className?: string;
}

const W = 100;
const H = 32;

export function Sparkline({ values, max, className }: SparklineProps) {
  const top = Math.max(max ?? 0, ...values, 1);
  const step = values.length > 1 ? W / (values.length - 1) : 0;
  const points = values.map((value, index) => [index * step, H - 1 - (Math.max(0, value) / top) * (H - 2)] as const);
  const line = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  return (
    <div data-spark="" data-points={values.length} data-values={values.map((value) => Math.round(value)).join(",")} aria-hidden="true" className={cn("h-8 w-full border-b border-rule", className)}>
      {values.length > 1 ? (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="spark-in block size-full overflow-visible">
          <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="currentColor" opacity="0.1" />
          <path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
    </div>
  );
}
