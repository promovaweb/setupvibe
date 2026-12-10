/**
 * Heading of every screen inside the shell: the title, the one-line
 * description of the module (the `sub.<id>` text of the TUI) and, at the
 * right, the actions of the screen, over a hairline that separates it from
 * the content (spec 0044, DEC-010). It is the only `h1` of the page and the
 * one PageHeader of the web: variations come by props. It is the first
 * block of the orchestrated entry of a page (`--enter: 0`). A command
 * between backticks in the description (an inventory item) shows in
 * `<code>` (InlineCode, spec 0043). The title is `text-2xl` since spec 0046
 * (NFR-004): the content starts higher and a view fits 1366 x 768.
 */
import { useContext, type CSSProperties, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { InlineCode } from "../ui/inline-code.tsx";
import { ShellViewContext, ViewTabs } from "./ViewTabs.tsx";

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Semantic icon beside the heading; defaults to the active module icon from ShellViewContext. */
  icon?: LucideIcon;
  actions?: ReactNode;
  /** A line under the description that belongs to the title (category, id, status), kept above the actions when they wrap on a phone. */
  meta?: ReactNode;
}

/** Step of the orchestrated entry of a page: each block rises in its turn (spec 0044, FR-003). */
export const enter = (step: number) => ({ "--enter": step }) as CSSProperties;

/** The words of a secondary action of the header: on a phone the button keeps its icon and its name, and the row of actions stays on one line (spec 0045, NFR-003). */
export function ActionText({ children }: { children: ReactNode }) {
  return (
    <span data-action-text="" className="max-sm:sr-only">
      {children}
    </span>
  );
}

export function PageHeader({ title, description, icon, actions, meta }: PageHeaderProps) {
  const { item } = useContext(ShellViewContext);
  const Icon = icon ?? item?.icon;
  return (
    <>
    <div style={enter(0)} className="enter-rise flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 font-display text-2xl leading-tight font-bold">
          {Icon ? (
            <span data-page-icon="" aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-md border border-rule bg-well text-accent">
              <Icon size={18} strokeWidth={2} />
            </span>
          ) : null}
          <span className="min-w-0 break-words">{title}</span>
        </h1>
        {description ? (
          <p className="measure mt-0.5 text-ink-2">
            <InlineCode text={description} />
          </p>
        ) : null}
        {meta ? <div className="mt-3">{meta}</div> : null}
      </div>
      {actions ? (
        <div data-page-actions="" className="flex max-w-full items-center gap-2 [&_[data-slot=button]:has([data-action-text])]:max-sm:px-2.5">
          {actions}
        </div>
      ) : null}
    </div>
    {/* Edge-to-edge hairline separating the title bar from the tabs or page content (spec 0071). */}
    <hr data-page-divider="" aria-hidden="true" className="border-0 border-t border-rule" />
    {/* The views of the open module, when the sidebar does not list them (spec 0046, FR-002). */}
    <ViewTabs />
    </>
  );
}
