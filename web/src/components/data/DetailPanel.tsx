/**
 * Detail of the open item (spec 0034, section 10): a column of 400 px at the
 * right of the list from 60rem up, and a sheet over the page below that.
 * The item lives in the address, so closing is a link back to the list.
 * `Esc` closes it before the shell handles the key.
 */
import { cn } from "../../lib/cn.ts";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "../ui/button.tsx";
import { Dialog } from "../ui/dialog.tsx";

const WIDE = "(min-width: 60rem)";

/** True from 60rem up; true as well where the browser cannot answer. */
export function useWide(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = typeof matchMedia === "function" ? matchMedia(WIDE) : undefined;
      query?.addEventListener?.("change", listener);
      return () => query?.removeEventListener?.("change", listener);
    },
    () => (typeof matchMedia === "function" ? matchMedia(WIDE).matches : true),
  );
}

interface DetailPanelProps {
  title: string;
  /** Optional semantic icon beside the detail title. */
  icon?: LucideIcon;
  /** Address of the list without the item. */
  closeHref: string;
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function DetailPanel({ title, icon: Icon, closeHref, closeLabel, children, footer }: DetailPanelProps) {
  const wide = useWide();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!wide) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      event.stopImmediatePropagation();
      navigate(closeHref);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [wide, navigate, closeHref]);

  if (!wide) {
    return (
      <Dialog variant="side" title={title} onClose={() => navigate(closeHref)} closeLabel={closeLabel} footer={footer}>
        {children}
      </Dialog>
    );
  }
  return (
    // Named for the view transition: the panel slides from its edge while the list stays (spec 0045, FR-010).
    <aside aria-label={title} className="vt-detail row-in flex w-[25rem] shrink-0 flex-col self-start rounded-lg border border-rule bg-raised 3xl:w-[30rem]">
      <div className="flex items-center justify-between gap-3 pt-2 pr-2 pl-4">
        <div className="flex min-w-0 items-center gap-2">
          {Icon ? <Icon size={16} aria-hidden="true" className="shrink-0 text-muted" /> : null}
          <h2 className="min-w-0 font-display text-base font-bold break-words">{title}</h2>
        </div>
        <Button variant="ghost" size="icon" aria-label={closeLabel} onClick={() => navigate(closeHref)}>
          <X size={18} aria-hidden="true" />
        </Button>
      </div>
      <div className="flex flex-col gap-4 p-4">{children}</div>
      {footer ? <div className="flex flex-wrap gap-2 border-t border-rule px-4 py-3">{footer}</div> : null}
    </aside>
  );
}

/** Label and value pairs of a detail, as a definition list. */
/** `stack` puts each value under its label on a phone, for values that need the whole line, such as an address. */
export function Facts({ rows, stack, columns, short }: { rows: ReadonlyArray<readonly [label: string, value: ReactNode]>; stack?: boolean; /** Short labels: the value takes three quarters of the line, so an address fits a narrow card in one line. */ short?: boolean; /** A wide card: each fact is a label over its value, in two to four columns, instead of one long list beside an empty half (spec 0045, FR-002). */ columns?: boolean }) {
  return (
    <dl
      data-facts={columns ? "columns" : undefined}
      className={cn("grid text-sm", columns ? "grid-cols-2 gap-x-8 gap-y-4 xl:grid-cols-3 3xl:grid-cols-4" : short ? "grid-cols-[minmax(0,1fr)_minmax(0,3fr)] gap-x-4 gap-y-2" : "grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-4 gap-y-2", stack && !columns && "max-sm:grid-cols-1 max-sm:gap-y-0 max-sm:[&_dd]:mb-2")}
    >
      {rows.map(([label, value]) => (
        <div key={label} className={columns ? "flex min-w-0 flex-col gap-0.5" : "contents"}>
          <dt className="text-ink-2">{label}</dt>
          <dd className="min-w-0 break-words">{value === undefined || value === null || value === "" ? "—" : value}</dd>
        </div>
      ))}
    </dl>
  );
}
