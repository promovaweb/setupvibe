/**
 * An empty region that explains itself (spec 0044, FR-006): an icon, what
 * belongs here, why it is empty and the next action, in a dashed box, the
 * shape of the reference panel (DEC-010). With room, the action sits right after
 * the text, never across the box; on a narrow region it drops under it. `framed={false}`
 * leaves the box out, for a region that already has its own frame.
 */
import type { ReactNode } from "react";
import { Inbox, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn.ts";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  /** Why the region is empty, in the words of the module. */
  reason?: ReactNode;
  /** The one action that fills it or leads on. */
  action?: ReactNode;
  framed?: boolean;
  className?: string;
}

export function EmptyState({ icon: Icon = Inbox, title, reason, action, framed = true, className }: EmptyStateProps) {
  return (
    <div data-empty="" className={cn("flex flex-wrap items-center gap-x-4 gap-y-3", framed && "rounded-lg border border-dashed border-muted p-5", className)}>
      <span data-empty-icon="" aria-hidden="true" className="empty-in flex size-10 shrink-0 items-center justify-center self-start rounded-md bg-well text-ink-2">
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <div className="flex max-w-[68ch] min-w-0 flex-1 basis-64 flex-col gap-0.5">
        <p data-empty-title="" className="font-display text-base font-bold">
          {title}
        </p>
        {reason ? (
          <div data-empty-reason="" className="measure text-sm text-ink-2">
            {reason}
          </div>
        ) : null}
      </div>
      {action ? (
        <div data-empty-action="" className="flex flex-wrap items-center gap-2">
          {action}
        </div>
      ) : null}
    </div>
  );
}
