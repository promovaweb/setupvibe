/**
 * Filters of a list, kept in `history.state` and out of the address (spec
 * 0034, NFR-004, and spec 0111): a search field bound to one control of the
 * screen and, beside it, whatever choices the module adds. Typing changes the
 * current history entry, so the back
 * button leaves the module instead of undoing one letter at a time. The key
 * `/` focuses the field, as in the TUI.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Search } from "lucide-react";
import { isTextTarget } from "../../lib/shortcuts.ts";
import { useScreenState } from "../../lib/url.ts";
import { Input } from "../ui/field.tsx";

interface FilterBarProps {
  /** Name of the search text in the state of the screen. */
  param?: string;
  label?: string;
  placeholder?: string;
  children?: ReactNode;
  /** Count or note at the end of the bar. */
  aside?: ReactNode;
}

export function FilterBar({ param, label, placeholder, children, aside }: FilterBarProps) {
  const state = useScreenState();
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!param) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target)) return;
      event.preventDefault();
      field.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [param]);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {param ? (
        <div className="relative w-full sm:w-64">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <Input ref={field} type="search" aria-label={label} placeholder={placeholder} value={state.get(param) ?? ""} onChange={(event) => state.set({ [param]: event.target.value })} className="pl-9" />
        </div>
      ) : null}
      {children}
      {aside ? <div className="ml-auto text-sm text-ink-2">{aside}</div> : null}
    </div>
  );
}
