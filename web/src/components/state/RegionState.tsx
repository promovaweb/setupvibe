/**
 * The four states of a region with data (spec 0034, FR-002): loading, with
 * a skeleton in the shape of what is coming; error, with what failed and the
 * action that tries again; empty, with what belongs there and the action
 * that fills it; and full, the content itself. A reload keeps the content on
 * screen: the skeleton is only for the first reading.
 */
import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { ErrorNote } from "../ui/misc.tsx";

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
export function Titled({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h2 className="text-base font-semibold">{title}</h2>
      {children}
    </div>
  );
}

/** `className` widens it where it stands in for a grid (`max-w-none`), so its edge meets the filters above. */
export function EmptyNote({ title, body, action, className }: { title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex max-w-prose flex-col items-start gap-3 rounded-md border border-dashed border-muted p-6", className)}>
      <div className="flex flex-col gap-1">
        <p className="font-medium">{title}</p>
        {body ? <div className="text-ink-2">{body}</div> : null}
      </div>
      {action}
    </div>
  );
}
