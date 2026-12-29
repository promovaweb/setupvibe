/**
 * Filters of a list, kept in the address (spec 0034, NFR-004): a search
 * field bound to one query parameter and, beside it, whatever choices the
 * module adds. Typing replaces the current history entry, so the back
 * button leaves the module instead of undoing one letter at a time. The key
 * `/` focuses the field, as in the TUI.
 */
import { useEffect, useRef, type ReactNode } from "react";
import { Search } from "lucide-react";
import { useLocation } from "wouter";
import { isTextTarget } from "../../lib/shortcuts.ts";
import { isDeferredQueryPath, useScreenState, useUrlState } from "../../lib/url.ts";
import { Input } from "../ui/field.tsx";

interface FilterBarProps {
  /** Query parameter of the search text. */
  param?: string;
  label?: string;
  placeholder?: string;
  children?: ReactNode;
  /** Count or note at the end of the bar. */
  aside?: ReactNode;
}

export function FilterBar({ param, label, placeholder, children, aside }: FilterBarProps) {
  const [path] = useLocation();
  const screen = useScreenState();
  // Kept for Proxmox (batch U3); all migrated screens read/write history.state via useScreenState.
  const url = useUrlState();
  const state = isDeferredQueryPath(path) ? url : screen;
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
          <Input ref={field} type="search" aria-label={label} placeholder={placeholder} value={state.get(param) ?? ""} onChange={(event) => state.set({ [param]: event.target.value }, { replace: true })} className="pl-9" />
        </div>
      ) : null}
      {children}
      {aside ? <div className="ml-auto text-sm text-ink-2">{aside}</div> : null}
    </div>
  );
}
