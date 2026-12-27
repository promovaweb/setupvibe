/**
 * One or two series over the same time, as an SVG written for the data (spec
 * 0107, DEC-008). A point without data is a gap: the line stops there and a
 * quiet band marks the stretch, never a zero nor a straight line across it.
 *
 * It does not depend on colour or on a mouse: the second line is dashed, each
 * one has its name, and the value of a point comes with the pointer or with
 * the arrows (`Home`, `End`, `PageUp`, `PageDown`, `Escape`). The lowest, the
 * average, the highest and the last value are text above the plot, and a table
 * with every value opens under it. The three other states, loading, empty and
 * error, are properties, so a chart that fails takes nothing else with it.
 */
import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ChartNoAxesColumn, ChevronDown } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import { bytes, clock, dayMonth, rate } from "../../lib/format.ts";
import { useI18n, type Language } from "../../lib/i18n.tsx";
import { EmptyState } from "../state/EmptyState.tsx";
import { Button } from "../ui/button.tsx";
import { ErrorNote, Skeleton } from "../ui/misc.tsx";

/** `ratio` is a fraction of 1, shown as a percentage. */
export type SeriesUnit = "ratio" | "bytes" | "bytes-per-second" | "count";
export type SeriesRange = "hour" | "day" | "week" | "month" | "year";

export interface SeriesLine {
  id: string;
  label: string;
  /** One for each time; null is a stretch without data. */
  values: ReadonlyArray<number | null>;
  summary: { min: number; average: number; max: number; last: number } | null;
  /** At the end of the row of its name, such as its trend. */
  aside?: ReactNode;
}

/** What the chart says; the module gives it in the language of the page. */
export interface SeriesTexts {
  last: string;
  min: string;
  average: string;
  max: string;
  noData: string;
  time: string;
  total(value: string): string;
  gaps(count: number): string;
  points(name: string): string;
  values(name: string): string;
  /** The button that opens the table; `tableOf` is its full name. */
  table: string;
  tableOf(name: string): string;
}

export interface TimeSeriesProps {
  /** Name of the chart, for the plot and for the table. */
  name: string;
  /** Moment of each point, in seconds. */
  epochs?: readonly number[];
  /** One line, with its area, or two. */
  lines?: readonly SeriesLine[];
  unit?: SeriesUnit;
  range?: SeriesRange;
  /** Size of what is measured, drawn as a reference. */
  total?: number | null;
  /** The size at each point, when it changed. */
  totals?: ReadonlyArray<number | null> | null;
  texts: SeriesTexts;
  /** Lower, for a chart inside a list. */
  compact?: boolean;
  /** The first reading did not come yet. */
  loading?: boolean;
  /** Another reading is on its way: what is here stays, quieter. */
  busy?: boolean;
  empty?: { title: string; reason?: ReactNode };
  error?: { message: string; hint?: string; onRetry(): void };
}

/** A value with its unit: `0.073` as `7,3%`. */
export function seriesValue(value: number, unit: SeriesUnit, language: Language): string {
  const number = (shown: number, digits: number) => shown.toLocaleString(language, { minimumFractionDigits: 0, maximumFractionDigits: digits });
  switch (unit) {
    case "ratio":
      return `${number(value * 100, value < 0.0995 ? 1 : 0)}%`;
    case "bytes":
      return bytes(value, language);
    case "bytes-per-second":
      return rate(value, language);
    case "count":
      return number(value, 2);
  }
}

/** The end of the scale: the first round number over the highest value, whose half is round too. */
export function scaleTop(highest: number, unit: SeriesUnit): number {
  if (unit === "ratio") return [0.05, 0.1, 0.2, 0.5, 1].find((top) => highest <= top) ?? highest;
  const base = unit === "count" ? 10 : 1024;
  const step = base ** Math.max(unit === "count" ? 0 : 1, Math.floor(Math.log(Math.max(highest, 1)) / Math.log(base)));
  return ([1, 2, 3, 4, 6, 8, 10, 20, 30, 40, 60, 80, 100, 200, 300, 400, 600, 800].find((top) => highest <= top * step) ?? 1024) * step;
}

interface Geometry {
  top: number;
  xs: number[];
  y(value: number): number;
  /** The pieces of each line, one for each stretch with data. */
  pieces: Array<Array<{ line: string; area: string; alone: boolean }>>;
  totalLine?: string;
  gaps: Array<{ from: number; to: number }>;
}
/** Where everything goes, in a box of 100 by 100. */
export function seriesGeometry(epochs: readonly number[], lines: readonly Pick<SeriesLine, "values">[], unit: SeriesUnit, total?: number | null, totals?: ReadonlyArray<number | null> | null): Geometry {
  const first = epochs[0] ?? 0;
  const span = (epochs.at(-1) ?? 0) - first;
  const xs = epochs.map((epoch) => (span ? ((epoch - first) / span) * 100 : 50));
  const known = [...lines.flatMap(({ values }) => values), ...(totals ?? []), total ?? null].filter((value): value is number => value !== null);
  const highest = Math.max(0, ...known);
  const top = total ? highest : scaleTop(highest, unit);
  const y = (value: number) => (1 - Math.max(0, Math.min(value, top)) / top) * 100;
  const at = (index: number, value: number) => `${xs[index]!.toFixed(2)} ${y(value).toFixed(2)}`;

  const stretches = (values: ReadonlyArray<number | null>) => {
    const found: number[][] = [];
    values.forEach((value, index) => {
      if (value === null) return;
      if (index > 0 && values[index - 1] !== null && found.length) found.at(-1)!.push(index);
      else found.push([index]);
    });
    return found;
  };
  const pieces = lines.map(({ values }) =>
    stretches(values).map((indexes) => {
      // A point alone is a line without length, which the round cap turns into a dot.
      const line = `M${indexes.map((index) => at(index, values[index]!)).join(" L")}${indexes.length === 1 ? ` L${at(indexes[0]!, values[indexes[0]!]!)}` : ""}`;
      return { line, alone: indexes.length === 1, area: `${line} L${xs[indexes.at(-1)!]!.toFixed(2)} 100 L${xs[indexes[0]!]!.toFixed(2)} 100 Z` };
    }),
  );

  const gaps: Geometry["gaps"] = [];
  const measured = epochs.flatMap((_, index) => (lines.some(({ values }) => values[index] !== null) ? [index] : []));
  if (measured.length) {
    // The last point is often still open in Proxmox: alone, it is not a gap.
    const edges = [-1, ...measured, epochs.length];
    for (let i = 1; i < edges.length; i++) {
      const [before, after] = [edges[i - 1]!, edges[i]!];
      const missing = after - before - 1;
      if (missing < 1 || (after === epochs.length && missing === 1)) continue;
      gaps.push({ from: before < 0 ? 0 : xs[before]!, to: after === epochs.length ? 100 : xs[after]! });
    }
  }
  const totalLine = !total ? undefined : totals ? stretches(totals).map((indexes) => `M${indexes.map((index) => at(index, totals[index]!)).join(" L")}`).join(" ") : `M0 ${y(total).toFixed(2)} L100 ${y(total).toFixed(2)}`;
  return { top, xs, y, pieces, totalLine, gaps };
}

const tickTime = (seconds: number, range: SeriesRange, language: Language) =>
  range === "hour" || range === "day" ? clock(seconds * 1000, language) : range === "year" ? new Date(seconds * 1000).toLocaleDateString(language, { month: "2-digit", year: "numeric" }) : dayMonth(seconds * 1000, language);
const pointTime = (seconds: number, range: SeriesRange, language: Language) =>
  new Date(seconds * 1000).toLocaleString(language, { day: "2-digit", month: "2-digit", ...(range === "year" ? { year: "numeric" } : {}), hour: "2-digit", minute: "2-digit" });

const DASHES = [undefined, "5 4"] as const;
const STROKES = ["stroke-chart-1", "stroke-chart-2"] as const;

/** The stroke of a line, as the plot draws it. */
function Swatch({ line, className }: { line: 0 | 1 | "total"; className?: string }) {
  return (
    <svg viewBox="0 0 20 4" aria-hidden="true" className={cn("h-1 w-5 shrink-0", className)}>
      <line x1="1" x2="19" y1="2" y2="2" strokeWidth={line === "total" ? 1.5 : 2.5} strokeLinecap={line === "total" ? "butt" : "round"} strokeDasharray={line === "total" ? "2 3" : DASHES[line]} className={line === "total" ? "stroke-chart-ref" : STROKES[line]} />
    </svg>
  );
}

export function TimeSeries({ name, epochs = [], lines = [], unit = "count", range = "day", total, totals, texts, compact, loading, busy, empty, error }: TimeSeriesProps) {
  const { t, language } = useI18n();
  const id = useId().replace(/[^\w-]/g, "");
  const [active, setActive] = useState<number>();
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const geometry = useMemo(() => seriesGeometry(epochs, lines, unit, total, totals), [epochs, lines, unit, total, totals]);
  const height = compact ? "h-28" : "h-44 lg:h-52";

  if (error) return <ErrorNote message={error.message} hint={error.hint} retryLabel={t("app.retry")} onRetry={error.onRetry} className="py-2" />;
  if (loading) {
    return (
      <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait flex flex-col gap-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className={cn("w-full", height)} />
      </div>
    );
  }
  if (empty || !geometry.pieces.some((pieces) => pieces.length)) return <EmptyState framed={false} icon={ChartNoAxesColumn} title={empty?.title ?? texts.noData} reason={empty?.reason} className="py-2" />;

  const value = (shown: number | null | undefined) => (shown === null || shown === undefined ? texts.noData : seriesValue(shown, unit, language));
  const last = epochs.length - 1;
  const point = active === undefined ? undefined : Math.min(active, last);
  const x = point === undefined ? 0 : geometry.xs[point]!;
  const moves: Record<string, (from: number) => number> = { ArrowRight: (from) => from + 1, ArrowLeft: (from) => from - 1, PageUp: (from) => from + 10, PageDown: (from) => from - 10, Home: () => 0, End: () => last };
  const onKeyDown = (event: KeyboardEvent) => {
    const move = moves[event.key];
    if (!move && (event.key !== "Escape" || point === undefined)) return;
    event.preventDefault();
    // Outside the chart, Escape leaves the page: here it only closes the value.
    event.stopPropagation();
    setActive(move ? Math.max(0, Math.min(last, move(point ?? last))) : undefined);
  };
  const onPointer = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    const asked = ((event.clientX - box.left) / box.width) * 100;
    setActive(geometry.xs.reduce((best, at, index) => (Math.abs(at - asked) < Math.abs(geometry.xs[best]! - asked) ? index : best), 0));
  };
  const parts = compact ? 2 : 3;
  const ticks = Array.from({ length: parts + 1 }, (_, index) => tickTime(epochs[0]! + ((epochs[last]! - epochs[0]!) * index) / parts, range, language));

  return (
    <div aria-busy={busy || undefined} className={cn("flex min-w-0 flex-col gap-4 transition-opacity duration-(--dur-short) motion-reduce:transition-none", busy && "opacity-60")}>
      <div id={`${id}-summary`} className={cn("grid gap-x-8 gap-y-3", lines.length > 1 && "sm:grid-cols-2")}>
        {lines.map((line, index) => (
          <div key={line.id} className="flex min-w-0 flex-col gap-1">
            <span className="flex items-center gap-2 text-sm text-ink-2">
              <Swatch line={index ? 1 : 0} />
              {line.label}
              {line.aside ? <span className="ml-auto">{line.aside}</span> : null}
            </span>
            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className={cn("num leading-tight font-bold", compact ? "text-lg" : "text-2xl")}>{line.summary ? value(line.summary.last) : "—"}</span>
              <span className="text-xs text-ink-2">{texts.last}</span>
            </span>
            {line.summary ? (
              <span data-meta="" className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-ink-2">
                {(["min", "average", "max"] as const).map((key) => (
                  <span key={key} className="whitespace-nowrap">
                    {texts[key]} <span className="num text-ink">{value(line.summary![key])}</span>
                  </span>
                ))}
              </span>
            ) : null}
          </div>
        ))}
      </div>

      <div className="num grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-2 pt-1 text-xs text-ink-2">
        <div aria-hidden="true" className={cn("flex flex-col justify-between", height)}>
          {[1, 0.5, 0].map((part) => (
            <span key={part} className="flex h-0 items-center justify-end leading-none whitespace-nowrap">
              {seriesValue(geometry.top * part, unit, language)}
            </span>
          ))}
        </div>
        <div
          tabIndex={0}
          role="group"
          aria-label={texts.points(name)}
          aria-describedby={`${id}-summary`}
          data-chart-interactive=""
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => focused || setActive(undefined)}
          onFocus={() => {
            setFocused(true);
            setActive((current) => current ?? last);
          }}
          onBlur={() => {
            setFocused(false);
            setActive(undefined);
          }}
          onKeyDown={onKeyDown}
          className={cn("chart-plot relative rounded-sm outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", height)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="spark-in block size-full overflow-visible">
            {geometry.gaps.map(({ from, to }) => (
              <rect key={from} data-gap="" x={from} width={to - from} y="0" height="100" className="fill-chart-grid" opacity="0.45" />
            ))}
            {[0, 50, 100].map((line) => (
              <line key={line} x1="0" x2="100" y1={line} y2={line} className="stroke-chart-grid" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            {geometry.totalLine ? <path data-total="" d={geometry.totalLine} fill="none" className="stroke-chart-ref" strokeWidth="1.5" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" /> : null}
            <clipPath id={`${id}-draw`}>
              <rect x="-2" y="-6" width="104" height="112" className="draw-in" />
            </clipPath>
            <g clipPath={`url(#${id}-draw)`}>
              {lines.length === 1 ? geometry.pieces[0]!.map(({ area }, index) => <path key={index} data-area={lines[0]!.id} d={area} className="fill-chart-1" opacity="0.1" />) : null}
              {/* The first line is the one the chart is about: it goes over the other. */}
              {lines.map((_, index) => lines.length - 1 - index).map((index) =>
                geometry.pieces[index]!.map(({ line, alone }, piece) => (
                  <path key={`${index}-${piece}`} data-series={lines[index]!.id} d={line} fill="none" className={STROKES[index ? 1 : 0]} strokeWidth={alone ? 6 : 2} strokeDasharray={DASHES[index ? 1 : 0]} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                )),
              )}
            </g>
          </svg>
          {point === undefined ? null : (
            <>
              <span aria-hidden="true" style={{ left: `${x}%` }} className="pointer-events-none absolute inset-y-0 w-px -translate-x-1/2 bg-rule-strong" />
              {lines.map(({ id: line, values }, index) =>
                typeof values[point] === "number" ? <span key={line} aria-hidden="true" style={{ left: `${x}%`, top: `${geometry.y(values[point])}%` }} className={cn("pointer-events-none absolute size-2.5 -translate-1/2 rounded-full border-2", index ? "border-chart-2 bg-raised" : "border-raised bg-chart-1")} /> : null,
              )}
              <div role="tooltip" style={x > 50 ? { right: `calc(${100 - x}% + 12px)` } : { left: `calc(${x}% + 12px)` }} className="pointer-events-none absolute top-0 z-20 flex w-max flex-col gap-1 rounded-md border border-rule-strong bg-raised px-2.5 py-1.5 text-ink">
                <span className="text-ink-2">{pointTime(epochs[point]!, range, language)}</span>
                {lines.map((line, index) => (
                  <span key={line.id} className="flex items-center gap-2">
                    <Swatch line={index ? 1 : 0} />
                    <span className="font-body">{line.label}</span>
                    <span className="ml-auto pl-2 font-bold">{value(line.values[point])}</span>
                  </span>
                ))}
              </div>
            </>
          )}
          <span className="sr-only" aria-live="polite">
            {focused && point !== undefined ? `${pointTime(epochs[point]!, range, language)}: ${lines.map((line) => `${line.label} ${value(line.values[point])}`).join(", ")}` : ""}
          </span>
        </div>
        <div aria-hidden="true" className="relative col-start-2 h-4 leading-none">
          {ticks.map((label, index) =>
            label === ticks[index - 1] ? null : (
              <span key={index} style={index === parts ? { right: 0 } : { left: `${(index / parts) * 100}%` }} className={cn("absolute top-0 whitespace-nowrap", index > 0 && index < parts && "-translate-x-1/2")}>
                {label}
              </span>
            ),
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-ink-2">
        <span className="flex flex-wrap gap-x-4 gap-y-1 empty:hidden">
          {total ? (
            <span className="inline-flex items-center gap-2">
              <Swatch line="total" />
              {texts.total(value(total))}
            </span>
          ) : null}
          {geometry.gaps.length ? <span>{texts.gaps(geometry.gaps.length)}</span> : null}
        </span>
        <Button variant="ghost" aria-label={texts.tableOf(name)} aria-expanded={open} aria-controls={open ? `${id}-table` : undefined} onClick={() => setOpen(!open)} className="-mr-3 ml-auto px-3">
          <ChevronDown size={16} aria-hidden="true" className={cn("transition-transform duration-(--dur-short) motion-reduce:transition-none", open && "rotate-180")} />
          {texts.table}
        </Button>
      </div>
      {open ? (
        <div id={`${id}-table`} tabIndex={0} role="region" aria-label={texts.tableOf(name)} className="max-h-72 overflow-auto rounded-md border border-rule focus-visible:outline-2 focus-visible:outline-focus">
          <table aria-label={texts.values(name)} className="w-full text-xs sm:text-sm">
            <thead className="sticky top-0 bg-well text-left text-ink-2">
              <tr>
                {[texts.time, ...lines.map((line) => line.label)].map((label, index) => (
                  <th key={label} scope="col" className={cn("px-2 py-2 font-medium sm:px-3", index > 0 && "text-right")}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {epochs.map((epoch, index) => (
                <tr key={epoch} className="border-t border-rule">
                  <th scope="row" className="num px-2 py-1.5 text-left font-normal whitespace-nowrap text-ink-2 sm:px-3">
                    {pointTime(epoch, range, language)}
                  </th>
                  {lines.map((line) => (
                    <td key={line.id} className={cn("px-2 py-1.5 text-right sm:px-3 whitespace-nowrap", typeof line.values[index] === "number" ? "num" : "text-ink-2")}>
                      {value(line.values[index])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
