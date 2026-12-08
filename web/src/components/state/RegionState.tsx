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
      // The skeleton waits a moment before it shows: a reading that answers at once never flashes one (spec 0045, FR-009).
      <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait">
        {skeleton}
      </div>
    );
  }
  if (empty) return <>{whenEmpty}</>;
  return <>{children}</>;
}

/** What belongs in an empty region and the one action that fills it. */
export function EmptyNote({ title, body, action, className, icon, framed }: { title: string; body?: ReactNode; action?: ReactNode; className?: string; icon?: LucideIcon; framed?: boolean }) {
  return <EmptyState icon={icon} title={title} reason={body} action={action} framed={framed} className={className} />;
}
