/**
 * Interactive data-point overlay for inline SVG time-series charts (spec 0059).
 *
 * Renders circular markers positioned by percentage over a `preserveAspectRatio="none"`
 * SVG plot so dots never stretch into ellipses at 390, 1366 or 1920 px:
 * - History points: solid filled dots (`bg-chart-1` with a `border-raised` cutout).
 * - Forecast points: hollow ring dots (`bg-raised` with `border-chart-2`),
 *   visually distinct without relying solely on color.
 * - Sampling control: above `SAMPLE_THRESHOLD` (60) samples per kind, selects up to
 *   `MAX_STATIC_MARKERS` (48) evenly spaced points (always including first, last,
 *   min and max) so long periods (24 h, 48 h, 72 h, 7 d, 6 h) never turn into a
 *   blob, while every single aggregated sample remains reachable via pointer or
 *   keyboard (`ArrowLeft`, `ArrowRight`, `PageUp`, `PageDown`, `Home`, `End`, `Escape`).
 * - Vertical guide line + active point ring + accessible tooltip (`role="tooltip"`)
 *   with item name, formatted value with unit, optional range and timestamp.
 */
import { useCallback, useMemo, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";

export type PointKind = "history" | "forecast";

export interface ChartDataPoint {
  /** Horizontal position in 0–100 (% of plot width). */
  x: number;
  /** Vertical position in 0–100 (% of plot height). */
  y: number;
  /** Formatted value with unit (e.g. "42%", "1,25", "12,4 MB/s"). */
  valueText: string;
  /** Optional uncertainty or bucket min–max range text. */
  rangeText?: string;
  /** Formatted timestamp in the browser locale. */
  timeText: string;
  /** Series / item label (e.g. "CPU %", "Disco /", "eth0 (RX)", "postgres (CPU %)"). */
  seriesLabel: string;
  /** Solid historical sample or hollow forecast projection point. */
  kind: PointKind;
}

export const SAMPLE_THRESHOLD = 60;
export const MAX_STATIC_MARKERS = 48;
export const MAX_FORECAST_STATIC_MARKERS = 24;

/** Chooses visible static marker indices per kind to avoid visual blobbing on long series. */
export function selectVisiblePoints(
  points: readonly ChartDataPoint[],
  sampleThreshold = SAMPLE_THRESHOLD,
  maxStatic = MAX_STATIC_MARKERS,
): { visibleIndices: Set<number>; sampling: "all" | "sampled" } {
  const byKind: Record<PointKind, number[]> = { history: [], forecast: [] };
  for (let i = 0; i < points.length; i++) {
    byKind[points[i]!.kind].push(i);
  }

  const visibleIndices = new Set<number>();
  let sampling: "all" | "sampled" = "all";

  for (const kind of ["history", "forecast"] as const) {
    const indices = byKind[kind];
    if (indices.length === 0) continue;
    const kindThreshold = kind === "forecast" ? MAX_FORECAST_STATIC_MARKERS : sampleThreshold;
    const kindMax = kind === "forecast" ? Math.min(maxStatic, MAX_FORECAST_STATIC_MARKERS) : maxStatic;
    if (indices.length <= kindThreshold) {
      for (const idx of indices) visibleIndices.add(idx);
      continue;
    }

    if (kind === "history") sampling = "sampled";
    const firstIdx = indices[0]!;
    const lastIdx = indices[indices.length - 1]!;
    let minYIdx = firstIdx;
    let maxYIdx = firstIdx;
    for (const idx of indices) {
      if (points[idx]!.y < points[minYIdx]!.y) minYIdx = idx;
      if (points[idx]!.y > points[maxYIdx]!.y) maxYIdx = idx;
    }

    const picked = new Set<number>([firstIdx, lastIdx, minYIdx, maxYIdx]);
    const budget = Math.max(2, kindMax - picked.size);
    const step = (indices.length - 1) / Math.max(1, budget - 1);
    for (let k = 0; k < budget; k++) {
      const pos = Math.min(indices.length - 1, Math.round(k * step));
      picked.add(indices[pos]!);
    }

    // Trim if min/max + stride exceeded kindMax
    const sorted = [...picked].sort((a, b) => a - b);
    if (sorted.length > kindMax) {
      const keep = new Set<number>([firstIdx, lastIdx, minYIdx, maxYIdx]);
      const rest = sorted.filter((idx) => !keep.has(idx));
      const trimStep = rest.length / Math.max(1, kindMax - keep.size);
      for (let k = 0; keep.size < kindMax && k < rest.length; k++) {
        const idx = rest[Math.min(rest.length - 1, Math.floor(k * trimStep))];
        if (idx !== undefined) keep.add(idx);
      }
      for (const idx of keep) visibleIndices.add(idx);
    } else {
      for (const idx of sorted) visibleIndices.add(idx);
    }
  }

  return { visibleIndices, sampling };
}

export interface SeriesPointsProps {
  points: readonly ChartDataPoint[];
  ariaLabel: string;
  historyLabel: string;
  forecastLabel: string;
  className?: string;
  children: ReactNode;
}

export function SeriesPoints({ points, ariaLabel, historyLabel, forecastLabel, className, children }: SeriesPointsProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [keyboardFocused, setKeyboardFocused] = useState(false);

  const { visibleIndices, sampling } = useMemo(() => selectVisiblePoints(points), [points]);

  const safeIndex = activeIndex !== null && activeIndex >= 0 && activeIndex < points.length ? activeIndex : null;
  const active = safeIndex !== null ? points[safeIndex] : undefined;

  const defaultIndex = useMemo(() => {
    for (let i = points.length - 1; i >= 0; i--) {
      if (points[i]!.kind === "history") return i;
    }
    return points.length ? points.length - 1 : null;
  }, [points]);

  const pickNearest = useCallback(
    (clientX: number, rect: DOMRect) => {
      if (!points.length || rect.width <= 0) return;
      const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
      let best = 0;
      let bestDist = Math.abs(points[0]!.x - pct);
      for (let i = 1; i < points.length; i++) {
        const dist = Math.abs(points[i]!.x - pct);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      }
      setActiveIndex(best);
    },
    [points],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      pickNearest(event.clientX, event.currentTarget.getBoundingClientRect());
    },
    [pickNearest],
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      pickNearest(event.clientX, event.currentTarget.getBoundingClientRect());
    },
    [pickNearest],
  );

  const handlePointerLeave = useCallback(() => {
    if (!keyboardFocused) setActiveIndex(null);
  }, [keyboardFocused]);

  const handleFocus = useCallback(() => {
    setKeyboardFocused(true);
    setActiveIndex((prev) => (prev !== null && prev < points.length ? prev : defaultIndex));
  }, [defaultIndex, points.length]);

  const handleBlur = useCallback(() => {
    setKeyboardFocused(false);
    setActiveIndex(null);
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (!points.length) return;
      const current = safeIndex ?? defaultIndex ?? 0;
      switch (event.key) {
        case "ArrowRight":
          event.preventDefault();
          setActiveIndex(Math.min(points.length - 1, current + 1));
          break;
        case "ArrowLeft":
          event.preventDefault();
          setActiveIndex(Math.max(0, current - 1));
          break;
        case "PageUp":
          event.preventDefault();
          setActiveIndex(Math.min(points.length - 1, current + 10));
          break;
        case "PageDown":
          event.preventDefault();
          setActiveIndex(Math.max(0, current - 10));
          break;
        case "Home":
          event.preventDefault();
          setActiveIndex(0);
          break;
        case "End":
          event.preventDefault();
          setActiveIndex(points.length - 1);
          break;
        case "Escape":
          event.preventDefault();
          setActiveIndex(null);
          break;
      }
    },
    [defaultIndex, points.length, safeIndex],
  );

  const compactDots = sampling === "sampled" || points.length > 36;
  const dotSizeClass = compactDots ? "size-[5px]" : "size-1.5";

  const tooltipStyle = useMemo<CSSProperties | undefined>(() => {
    if (!active) return undefined;
    const alignRight = active.x > 66;
    const alignLeft = active.x < 34;
    const placeBelow = active.y < 38;
    const horizontal: CSSProperties = alignRight
      ? { right: `${Math.max(0, 100 - active.x).toFixed(2)}%`, transform: "translateX(0)" }
      : alignLeft
        ? { left: `${Math.max(0, active.x).toFixed(2)}%`, transform: "translateX(0)" }
        : { left: `${active.x.toFixed(2)}%`, transform: "translateX(-50%)" };
    const vertical: CSSProperties = placeBelow
      ? { top: `calc(${active.y.toFixed(2)}% + 12px)` }
      : { bottom: `calc(${(100 - active.y).toFixed(2)}% + 12px)` };
    return { ...horizontal, ...vertical };
  }, [active]);

  const activeKindLabel = active ? (active.kind === "history" ? historyLabel : forecastLabel) : "";

  return (
    <div
      tabIndex={0}
      role="group"
      aria-label={ariaLabel}
      data-chart-interactive=""
      data-chart-sampling={sampling}
      data-chart-total-points={points.length}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      className={cn(
        "chart-plot relative select-none rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        className,
      )}
    >
      {children}

      {/* Static data-point markers positioned by % so circles stay round at every viewport width */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {points.map((pt, index) => {
          if (!visibleIndices.has(index)) return null;
          const isHistory = pt.kind === "history";
          return (
            <span
              key={index}
              data-point-kind={pt.kind}
              data-point-style={isHistory ? "solid" : "hollow"}
              data-point-index={index}
              style={{ left: `${pt.x.toFixed(2)}%`, top: `${pt.y.toFixed(2)}%` }}
              className={cn(
                "chart-point absolute -translate-x-1/2 -translate-y-1/2 rounded-full",
                dotSizeClass,
                isHistory
                  ? "border border-raised bg-chart-1"
                  : "border-[1.5px] border-chart-2 bg-raised",
              )}
            />
          );
        })}

        {active ? (
          <>
            <span
              data-chart-guide=""
              style={{ left: `${active.x.toFixed(2)}%` }}
              className="chart-guide absolute top-0 bottom-0 w-px -translate-x-1/2 bg-rule-strong opacity-80"
            />
            <span
              data-chart-active-point=""
              data-point-kind={active.kind}
              data-point-style={active.kind === "history" ? "solid" : "hollow"}
              style={{ left: `${active.x.toFixed(2)}%`, top: `${active.y.toFixed(2)}%` }}
              className={cn(
                "chart-active-point absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-focus",
                active.kind === "history"
                  ? "border border-raised bg-chart-1"
                  : "border-2 border-chart-2 bg-raised",
              )}
            />
          </>
        ) : null}
      </div>

      {active && tooltipStyle ? (
        <div
          role="tooltip"
          data-chart-tooltip=""
          style={tooltipStyle}
          className="chart-tooltip pointer-events-none absolute z-20 min-w-[10.5rem] max-w-[16rem] rounded-md border border-rule-strong bg-raised px-2.5 py-1.5 text-left text-xs text-ink"
        >
          <div className="flex items-center gap-1.5 text-[11px] text-ink-2">
            <span
              aria-hidden="true"
              className={cn(
                "inline-block size-2 shrink-0 rounded-full",
                active.kind === "history" ? "bg-chart-1" : "border-[1.5px] border-chart-2 bg-raised",
              )}
            />
            <span className="truncate font-medium text-ink">{active.seriesLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{activeKindLabel}</span>
          </div>
          <div className="num mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-sm font-bold text-ink">{active.valueText}</span>
            {active.rangeText ? <span className="text-[11px] text-ink-2">{active.rangeText}</span> : null}
          </div>
          <div className="num mt-0.5 text-[11px] text-ink-2">{active.timeText}</div>
        </div>
      ) : null}

      <span className="sr-only" aria-live="polite">
        {keyboardFocused && active ? `${active.seriesLabel}, ${activeKindLabel}: ${active.valueText}, ${active.timeText}` : ""}
      </span>
    </div>
  );
}
