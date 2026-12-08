/**
 * Heading of every screen inside the shell: the title, the one-line
 * description of the module (the `sub.<id>` text of the TUI) and the actions
 * of the screen. It is the only `h1` of the page and the one PageHeader of
 * the web: variations come by props. A command between backticks in the
 * description (an inventory item) shows in `<code>` (InlineCode, spec 0043).
 */
import type { ReactNode } from "react";
import { InlineCode } from "../ui/inline-code.tsx";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** A line under the description that belongs to the title (category, id, status), kept above the actions when they wrap on a phone. */
  meta?: ReactNode;
}

export function PageHeader({ title, description, actions, meta }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight font-bold">{title}</h1>
        {description ? (
          <p className="text-ink-2">
            <InlineCode text={description} />
          </p>
        ) : null}
        {meta ? <div className="mt-3">{meta}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
