/**
 * Heading of every screen inside the shell: the title, the one-line
 * description of the module (the `sub.<id>` text of the TUI), in a band with
 * the dotted wash of the kit covers in the hue of the group of the page in the
 * sidebar. The actions of the screen come right under the band. It is the only `h1` of the page and the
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
    {/* Edge to edge: the negative margins undo the padding of the page (AppShell), and the padding gives the title the column of the content. */}
    <div data-page-band={item?.group ?? "home"} style={enter(0)} className="hue-wash enter-rise -mx-4 -mt-4 border-b border-rule px-4 py-5 sm:-mx-6 sm:-mt-6 sm:px-6 sm:py-7 2xl:-mx-8 2xl:px-8">
      <div className="flex min-w-0 items-center gap-4">
        {Icon ? (
          <span data-page-icon="" aria-hidden="true" className="kit-main flex size-12 shrink-0 items-center justify-center self-start rounded-lg border sm:size-14">
            <Icon size={26} strokeWidth={1.8} />
          </span>
        ) : null}
        <div className="min-w-0">
        <h1 className="font-display text-2xl leading-tight font-bold">
          <span className="min-w-0 break-words">{title}</span>
        </h1>
        {description ? (
          <p className="measure mt-0.5 text-ink-2">
            <InlineCode text={description} />
          </p>
        ) : null}
        {meta ? <div className="mt-3">{meta}</div> : null}
        </div>
      </div>
    </div>
    {/* The actions stay out of the band, in a row of their own that only exists when the page has any. */}
    {actions ? (
      <div data-page-actions="" style={enter(0)} className="enter-rise -mt-2 flex max-w-full items-center justify-end gap-2 [&_[data-slot=button]:has([data-action-text])]:max-sm:px-2.5">
        {actions}
      </div>
    ) : null}
    {/* The views of the open module, when the sidebar does not list them (spec 0046, FR-002). */}
    <ViewTabs />
    </>
  );
}
