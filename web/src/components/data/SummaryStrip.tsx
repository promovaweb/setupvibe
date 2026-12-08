/**
 * The summary strip of a view (spec 0046, FR-005): one compact band at the
 * top of a view, with the figures that answer "how is this list" at a
 * glance, and nothing else. A view has at most one. It replaces the summary
 * cards with a title of spec 0045: the figures sit in a row, the number in
 * the compact figure size of the theme (`--text-figure`) with its label
 * above, and an optional part (a distribution, meters) takes the rest of
 * the row. The figures share the width in equal columns (auto-fit, 8.5rem
 * at least), so a strip of four numbers does not crowd the left edge; with a
 * part beside them, figures and part take half the row each from 80rem. On a
 * phone the figures wrap in two columns. A figure with `href`
 * names the view that details it: its label is a link there.
 */
import type { CSSProperties, ReactNode } from "react";
import { Link } from "wouter";
import { cn } from "../../lib/cn.ts";
import type { CardState } from "../../lib/types.ts";

export interface StripFigure {
  label: string;
  value: ReactNode;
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
  className?: string;
  style?: CSSProperties;
}

export function SummaryStrip({ label, figures = [], children, className, style }: SummaryStripProps) {
  return (
    <section data-strip="" aria-label={label} style={style} className={cn("grid items-center gap-x-8 gap-y-3 rounded-lg border border-rule bg-raised px-4 py-3", children && figures.length ? "xl:grid-cols-2" : "", className)}>
      {figures.length ? (
        <dl className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
          {figures.map((figure) => (
            <div key={figure.label} data-strip-figure="" className="flex min-w-0 flex-col">
              <dt className="truncate text-xs text-ink-2">
                {figure.href ? (
                  <Link href={figure.href} className="rounded-sm text-ink-2 underline decoration-rule underline-offset-2 hover:text-ink hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    {figure.label}
                  </Link>
                ) : (
                  figure.label
                )}
              </dt>
              <dd className={cn("num font-display text-figure leading-tight font-bold whitespace-nowrap", figure.tone && TONES[figure.tone])}>{figure.value}</dd>
              {figure.detail ? <dd className="num truncate text-xs text-ink-2">{figure.detail}</dd> : null}
            </div>
          ))}
        </dl>
      ) : null}
      {children ? <div className="min-w-0">{children}</div> : null}
    </section>
  );
}
