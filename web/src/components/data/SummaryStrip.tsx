/**
 * The summary strip of a view (spec 0046, FR-005): one compact band at the
 * top of a view, with the figures that answer "how is this list" at a
 * glance, and nothing else. A view has at most one. It replaces the summary
 * cards with a title of spec 0045: the figures sit in a row, the number in
 * the compact figure size of the theme (`--text-figure`) with its label
 * above, and an optional part (a distribution, meters) takes the rest of
 * the row. The figures share the width in equal columns (auto-fit, 8.5rem
 * at least), so a strip of four numbers does not crowd the left edge; with a
 * part beside them, figures and part take half the row each from 80rem. While
 * the band is narrower than 56rem (phone and tablet) the figures sit in two
 * columns, and a long value (an address, an email) wraps inside its own. A figure with `href`
 * names the view that details it: its label is a link there.
 *
 * Spec 0053: `aside` sits at the right of the figures (a badge, a toggle) and
 * `after` takes the whole width below them (an explanation that opens), for
 * a strip of figures with no visual part beside them.
 */
import type { CSSProperties, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Link } from "wouter";
import { cn } from "../../lib/cn.ts";
import type { CardState } from "../../lib/types.ts";

export interface StripFigure {
  label: string;
  value: ReactNode;
  /** Semantic icon beside the metric label. */
  icon?: LucideIcon;
  /** A short line under the number, such as "de 16 GB". */
  detail?: ReactNode;
  tone?: CardState;
  /** The view that details the figure: the label becomes a link to it. */
  href?: string;
}

const TONES: Record<CardState, string> = { ok: "text-ok", warn: "text-warn", error: "text-error", off: "text-ink-2" };

interface SummaryStripProps {
  /** Accessible name of the band. */
  label: string;
  figures?: readonly StripFigure[];
  /** A visual part beside the figures, such as a Distribution. */
  children?: ReactNode;
  /** Controls at the right of the figures, such as a badge and a toggle. */
  aside?: ReactNode;
  /** A block on the whole width under the figures, such as an explanation. */
  after?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function SummaryStrip({ label, figures = [], children, aside, after, className, style }: SummaryStripProps) {
  return (
    <section data-strip="" aria-label={label} style={style} className={cn("@container grid items-center gap-x-8 gap-y-3 rounded-lg border border-rule bg-raised px-4 py-3", children && figures.length ? "xl:grid-cols-2" : aside && figures.length ? "lg:grid-cols-[minmax(0,1fr)_auto]" : "", className)}>
      {figures.length ? (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 @4xl:gap-x-8 @4xl:gap-y-2 @4xl:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
          {figures.map((figure) => {
            const Icon = figure.icon;
            return (
            <div key={figure.label} data-strip-figure="" className="flex min-w-0 flex-col">
              <dt className="flex items-center gap-1.5 truncate text-xs text-ink-2">
                {Icon ? (
                  <span data-figure-icon="" aria-hidden="true" className="flex shrink-0 items-center text-muted">
                    <Icon size={13} strokeWidth={2} />
                  </span>
                ) : null}
                {figure.href ? (
                  <Link href={figure.href} className="truncate rounded-sm text-ink-2 underline decoration-rule underline-offset-2 hover:text-ink hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    {figure.label}
                  </Link>
                ) : (
                  <span className="truncate">{figure.label}</span>
                )}
              </dt>
              <dd className={cn("num text-base leading-tight @md:text-figure font-semibold wrap-anywhere", figure.tone && TONES[figure.tone])}>{figure.value}</dd>
              {figure.detail ? <dd className="num text-xs text-ink-2 wrap-anywhere">{figure.detail}</dd> : null}
            </div>
            );
          })}
        </dl>
      ) : null}
      {children ? <div className="min-w-0">{children}</div> : null}
      {aside ? <div data-strip-aside="" className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 lg:justify-end">{aside}</div> : null}
      {/* A closed explanation (hidden) takes no row of the grid. */}
      {after ? <div className="min-w-0 has-[>[hidden]]:hidden lg:col-span-full">{after}</div> : null}
    </section>
  );
}
