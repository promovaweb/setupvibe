/**
 * Small display primitives, in the shape of their shadcn/ui namesakes:
 * Panel (Card), Badge, Skeleton, Meter (Progress), Alert, Segmented (Tabs)
 * and DropdownMenu. Colours come from the theme tokens only.
 */
import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AlertTriangle, Check, CircleSlash, X } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import type { CardState } from "../../lib/types.ts";
import { Button } from "./button.tsx";

/** A bordered surface for content of one kind. Never placed inside another Panel. */
export function Panel({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn("rounded-md border border-rule bg-paper", className)} {...props} />;
}

/** Heading row of a Panel. */
export function PanelHeader({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-rule px-4 py-2">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      {children}
    </div>
  );
}

const tones: Record<CardState, string> = { ok: "text-ok", warn: "text-warn", error: "text-error", off: "text-ink-2" };
const glyphs: Record<CardState, typeof Check> = { ok: Check, warn: AlertTriangle, error: X, off: CircleSlash };

/** A state as symbol, colour and word together. */
export function StateBadge({ state, children, className }: { state: CardState; children: ReactNode; className?: string }) {
  const Glyph = glyphs[state];
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-medium", tones[state], className)}>
      <Glyph size={14} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Placeholder in the shape of the content that is loading. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("skeleton block", className)} />;
}

/** A value from 0 to 100 as a bar. The fill scales, so nothing reflows. */
export function Meter({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)} className="h-1.5 w-full overflow-hidden rounded-sm bg-paper-3">
      <div className="h-full origin-left bg-accent transition-transform duration-(--dur-short) ease-out" style={{ transform: `scaleX(${clamped / 100})` }} />
    </div>
  );
}

/** What broke and the one action that tries again. */
export function ErrorNote({ message, hint, retryLabel, onRetry, className }: { message: string; hint?: string; retryLabel?: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3", className)}>
      <div>
        <p className="flex items-center gap-2 font-medium text-error">
          <AlertTriangle size={16} aria-hidden="true" />
          {message}
        </p>
        {hint ? <p className="text-sm text-ink-2">{hint}</p> : null}
      </div>
      {onRetry && retryLabel ? <Button onClick={onRetry}>{retryLabel}</Button> : null}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange(value: T): void;
}

/** One choice among a few, as a radio group drawn as a segmented control. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">{label}</legend>
      <div className="flex max-w-full overflow-x-auto rounded-sm border border-muted">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex h-[2.125rem] shrink-0 cursor-pointer items-center px-3 text-sm whitespace-nowrap pointer-coarse:h-11 font-medium text-ink-2 transition-colors duration-(--dur-micro) first:rounded-l-sm last:rounded-r-sm hover:bg-paper-2 has-checked:bg-paper-3 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-focus"
          >
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface MenuProps {
  label: string;
  trigger: ReactNode;
  items: ReadonlyArray<{ label: string; onSelect(): void }>;
}

/** A button that opens a short list of actions; arrows move, Esc and an outside click close. */
export function DropdownMenu({ label, trigger, items }: MenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    (list.current?.querySelector("[role=menuitem]") as HTMLElement | null)?.focus();
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    return () => document.removeEventListener("mousedown", outside);
  }, [open]);

  const move = (step: number) => {
    const entries = [...(list.current?.querySelectorAll("[role=menuitem]") ?? [])] as HTMLElement[];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    entries[(index + step + entries.length) % entries.length]?.focus();
  };

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          event.stopPropagation();
          setOpen(false);
          (root.current?.querySelector("button") as HTMLElement | null)?.focus();
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          move(1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          move(-1);
        }
      }}
    >
      <Button variant="ghost" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {trigger}
      </Button>
      {open ? (
        <div ref={list} role="menu" aria-label={label} className="absolute top-full right-0 z-100 mt-1 flex min-w-44 flex-col rounded-md border border-rule bg-paper p-1">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className="flex h-9 items-center rounded-sm px-3 text-left text-sm text-ink hover:bg-paper-2"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
