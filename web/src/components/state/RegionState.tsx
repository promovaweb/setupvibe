/**
 * The four states of a region with data (spec 0034, FR-002): loading, with
 * a skeleton in the shape of what is coming; error, with what failed and the
 * action that tries again; empty, with what belongs there and the action
 * that fills it; and full, the content itself. A reload keeps the content on
 * screen: the skeleton is only for the first reading.
 */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { useI18n } from "../../lib/i18n.tsx";
import { ErrorNote } from "../ui/misc.tsx";
import { EmptyState } from "./EmptyState.tsx";

interface RegionStateProps {
  loading: boolean;
  failed: boolean;
  /** True once there is a reading to show. */
  ready: boolean;
  empty?: boolean;
  skeleton: ReactNode;
  /** What failed, in the words of the module. */
  error: string;
  errorHint?: string;
  onRetry(): void;
  /** Shown when the reading has nothing in it. */
  whenEmpty?: ReactNode;
  children: ReactNode;
}

export function RegionState({ loading, failed, ready, empty, skeleton, error, errorHint, onRetry, whenEmpty, children }: RegionStateProps) {
  const { t } = useI18n();
  if (!ready && failed) return <ErrorNote message={error} hint={errorHint} retryLabel={t("app.retry")} onRetry={onRetry} className="py-4" />;
  if (!ready || (loading && !ready)) {
    return (
      <div role="status" aria-label={t("app.loading")} aria-busy="true">
        {skeleton}
      </div>
    );
  }
  if (empty) return <>{whenEmpty}</>;
  return <>{children}</>;
}

/** What belongs in an empty region and the one action that fills it. */
/** A table with its visible title; the table keeps the same words as its accessible name. */
export function Titled({ title, icon: Icon, aside, children }: { title: string; icon?: LucideIcon; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 font-display text-base font-bold">
          {Icon ? (
            <span data-panel-icon="" aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
              <Icon size={15} strokeWidth={2} />
            </span>
          ) : null}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </div>
  );
}

/** `className` widens it where it stands in for a grid (`max-w-none`), so its edge meets the filters above. */
export function EmptyNote({ title, body, action, className, icon, framed }: { title: string; body?: ReactNode; action?: ReactNode; className?: string; icon?: LucideIcon; framed?: boolean }) {
  return <EmptyState icon={icon} title={title} reason={body} action={action} framed={framed} className={className} />;
}
