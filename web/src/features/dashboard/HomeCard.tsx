/**
 * Base card of the Home (Painel) sections (spec 0057, DEC-005).
 *
 * Renders with content-driven spans on the max-3-column grid (`"1"`, `"2"`,
 * `"3"`), row-matched height (`h-full`) with compact internal flow, and
 * explicit handling of all four states: loading (skeleton), empty, error
 * (with retry), and full.
 *
 * Accessibility: when there is no error retry button, the whole card is a
 * single `<Link>` (`<a>`) to the target module; in error state it renders as
 * `<article>` with a `<Link>` on the title and a separate retry `<button>`,
 * avoiding nested interactive elements.
 */
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Link } from "wouter";
import { ErrorNote, Skeleton, StateBadge } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import type { CardState } from "../../lib/types.ts";
import { CARD_SPAN, type HomeCardSize } from "./homeSections.ts";

export interface HomeCardProps {
  /** Stable identifier for tests and inspection (`data-home-card`). */
  id: string;
  size: HomeCardSize;
  href: string;
  icon: LucideIcon;
  title: string;
  /** Optional TUI shortcut key. */
  shortcut?: string;
  /** Optional semantic state badge. */
  state?: CardState;
  stateLabel?: string;
  /** Loading skeleton state. */
  loading?: boolean;
  /** Error state with retry action. */
  error?: string;
  retryLabel?: string;
  onRetry?: () => void;
  /** Empty state message when the API returned no rows. */
  empty?: string;
  /** Main body content when loaded and non-empty. */
  children?: ReactNode;
  style?: CSSProperties;
  className?: string;
}

const SURFACE =
  "enter-rise group flex h-full min-w-0 flex-col gap-2.5 rounded-lg border border-rule bg-raised p-4 text-ink no-underline transition-[border-color,background-color] duration-(--dur-short) ease-out";

export function HomeCard({
  id,
  size,
  href,
  icon: Icon,
  title,
  shortcut,
  state,
  stateLabel,
  loading,
  error,
  retryLabel,
  onRetry,
  empty,
  children,
  style,
  className,
}: HomeCardProps) {
  const headerContent = (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
      <span
        data-cell-icon=""
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-well text-ink-2 transition-transform duration-(--dur-short) ease-out motion-safe:group-hover:scale-105"
      >
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1 font-display text-base leading-tight font-bold text-ink">{title}</span>
      {shortcut ? <kbd className="num shrink-0 text-xs text-muted">{shortcut}</kbd> : null}
      {state && stateLabel ? <StateBadge state={state}>{stateLabel}</StateBadge> : null}
      <ArrowUpRight
        size={15}
        aria-hidden="true"
        className="shrink-0 text-muted opacity-0 transition-opacity duration-(--dur-micro) group-hover:opacity-100 group-focus-visible:opacity-100"
      />
    </div>
  );

  const body = loading ? (
    <div aria-busy="true" className="flex flex-col gap-2 pt-0.5">
      <Skeleton className="h-5 w-2/5" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-3/5" />
    </div>
  ) : error ? (
    <div className="flex items-center pt-0.5">
      <ErrorNote message={error} retryLabel={retryLabel ?? "Tentar de novo"} onRetry={onRetry} />
    </div>
  ) : empty ? (
    <p data-card-empty="" className="text-sm text-ink-2">
      {empty}
    </p>
  ) : (
    <div className="flex min-w-0 flex-col gap-2">{children}</div>
  );

  if (error) {
    return (
      <article
        data-home-card={id}
        data-card-size={size}
        style={style}
        className={cn(SURFACE, CARD_SPAN[size], className)}
      >
        <Link href={href} className="rounded-sm text-ink no-underline hover:text-accent focus-visible:text-accent">
          {headerContent}
        </Link>
        {body}
      </article>
    );
  }

  const horizontalStrip = size === "3" && Boolean(empty) && !loading && !error;

  if (horizontalStrip) {
    return (
      <Link
        href={href}
        data-home-card={id}
        data-card-size={size}
        data-card-strip=""
        data-hit
        style={style}
        className={cn(
          SURFACE,
          CARD_SPAN[size],
          "flex-row flex-wrap items-center gap-x-3 gap-y-1.5 py-3 hover:border-accent focus-visible:border-accent active:bg-well",
          className,
        )}
      >
        <span
          data-cell-icon=""
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-md bg-well text-ink-2 transition-transform duration-(--dur-short) ease-out motion-safe:group-hover:scale-105"
        >
          <Icon size={16} />
        </span>
        <span className="shrink-0 font-display text-base leading-tight font-bold text-ink">{title}</span>
        <p data-card-empty="" className="min-w-0 flex-1 text-sm text-ink-2">
          {empty}
        </p>
        {shortcut ? <kbd className="num shrink-0 text-xs text-muted">{shortcut}</kbd> : null}
        {state && stateLabel ? <StateBadge state={state}>{stateLabel}</StateBadge> : null}
        <ArrowUpRight
          size={15}
          aria-hidden="true"
          className="shrink-0 text-muted opacity-0 transition-opacity duration-(--dur-micro) group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      </Link>
    );
  }

  return (
    <Link
      href={href}
      data-home-card={id}
      data-card-size={size}
      data-hit
      aria-busy={loading || undefined}
      style={style}
      className={cn(
        SURFACE,
        CARD_SPAN[size],
        "hover:border-accent focus-visible:border-accent active:bg-well",
        className,
      )}
    >
      {headerContent}
      {body}
    </Link>
  );
}
