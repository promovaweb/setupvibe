/**
 * Small display primitives, in the shape of their shadcn/ui namesakes:
 * Panel (Card), Badge, Skeleton, Meter (Progress), Alert, Segmented (Tabs)
 * and DropdownMenu. Colours come from the theme tokens only.
 *
 * Surfaces follow one ladder (spec 0044, FR-007): the page is `paper`, a
 * Panel is `raised` with a 1px border, and what sits inside a panel (a
 * table head, a meter track, a hovered row) is a `well`. Only what floats
 * over the page, such as the menu below, takes the overlay shadow.
 */
import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AlertTriangle, Check, CircleSlash, RefreshCw, X, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/cn.ts";
import type { CardState } from "../../lib/types.ts";
import { Button } from "./button.tsx";

/**
 * A raised surface for content of one kind, edged by a border. Never placed
 * inside another Panel. It fills the height of its cell, so the cards of one
 * row of a grid end on the same line (spec 0045, FR-001).
 */
export function Panel({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section data-panel="" className={cn("h-full rounded-lg border border-rule bg-raised", className)} {...props} />;
}
/** The one way a section title is written, in every card of every screen (spec 0045, FR-003). */
export const PANEL_TITLE = "font-display text-base leading-6 font-bold";
/** The icon of a section header: a quiet glyph beside the title, which carries the name. The accent of a region belongs to its content. */
export function HeaderIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span data-panel-icon="" aria-hidden="true" className="flex shrink-0 items-center text-muted">
      <Icon size={16} strokeWidth={2} />
    </span>
  );
}
/** Heading row of a Panel: an icon, the title and, at the end, its state or its controls. White space separates it from the content, not a rule. */
export function PanelHeader({ id, title, icon, children }: { id: string; title: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div data-panel-header="" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 pt-4">
      <div className="flex min-w-0 items-center gap-2">
        {icon ? <HeaderIcon icon={icon} /> : null}
        <h2 id={id} data-panel-title="" className={PANEL_TITLE}>
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

/** State pills (spec 0044, DEC-010): the soft fill of the state, its colour on the text and a hairline of the same hue. */
const tones: Record<CardState, string> = { ok: "border-ok-line bg-ok-soft text-ok", warn: "border-warn-line bg-warn-soft text-warn", error: "border-error-line bg-error-soft text-error", off: "border-rule bg-well text-ink-2" };
const glyphs: Record<CardState, typeof Check> = { ok: Check, warn: AlertTriangle, error: X, off: CircleSlash };

/** A state as symbol, colour and word together, drawn as a pill. */
export function StateBadge({ state, children, className }: { state: CardState; children: ReactNode; className?: string }) {
  const Glyph = glyphs[state];
  return (
    <span data-state={state} className={cn("inline-flex w-fit items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap", tones[state], className)}>
      <Glyph size={12} strokeWidth={2.5} aria-hidden="true" />
      {children}
    </span>
  );
}

/** Placeholder in the shape of the content that is loading. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("skeleton block", className)} />;
}

export type MeterTone = "accent" | "ok" | "warn" | "error";
const meterFills: Record<MeterTone, string> = { accent: "bg-accent", ok: "bg-ok", warn: "bg-warn", error: "bg-error" };

/** The tone of a share of use: calm below 75%, a warning from there and an error from 90%. */
export function toneOf(value: number): MeterTone {
  return value >= 90 ? "error" : value >= 75 ? "warn" : "accent";
}

/** A value from 0 to 100 as a bar. The fill scales, so nothing reflows; it grows from zero once and then follows the value. */
export function Meter({ value, label, tone = "accent", className }: { value: number; label: string; tone?: MeterTone; className?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)} className={cn("h-1.5 w-full overflow-hidden rounded-sm bg-paper-3", className)}>
      <div className={cn("bar-grow h-full origin-left transition-transform duration-(--dur-long) ease-out", meterFills[tone])} style={{ transform: `scaleX(${clamped / 100})` }} />
    </div>
  );
}

/** What broke and the one action that tries again. */
export function ErrorNote({ message, hint, retryLabel, onRetry, className }: { message: string; hint?: string; retryLabel?: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-start gap-3", className)}>
      <div className="measure">
        <p className="flex items-center gap-2 font-medium text-error">
          <AlertTriangle size={16} aria-hidden="true" />
          {message}
        </p>
        {hint ? <p className="text-sm text-ink-2">{hint}</p> : null}
      </div>
      {onRetry && retryLabel ? (
        <Button onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon }>;
  onChange(value: T): void;
  /** Shows only the icon of each option; its label stays as the accessible name and the tooltip. */
  iconOnly?: boolean;
}

/** One choice among a few, as a radio group drawn as a segmented control. Without room for one line the options wrap, centred. */
export function Segmented<T extends string>({ label, value, options, onChange, iconOnly }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset role="radiogroup" aria-label={label} className={cn("flex min-w-0 max-w-full items-center gap-2", !iconOnly && "max-sm:w-full max-sm:justify-center")}>
      <div className={cn("flex max-w-full items-center justify-center rounded-track border border-rule", iconOnly ? "gap-1 p-1" : "flex-wrap gap-2 p-2")}>
        {options.map((option) => {
          const Icon = option.icon;
          const active = option.value === value;
          return (
            <label
              key={option.value}
              title={iconOnly ? option.label : undefined}
              className={cn(
                "relative isolate flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-rule-soft text-sm font-medium whitespace-nowrap text-ink-2 transition-colors duration-(--dur-micro) pointer-coarse:h-11 hover:border-rule hover:text-ink has-checked:border-accent-fill has-checked:font-semibold has-checked:text-accent-ink has-checked:hover:border-accent-fill has-checked:hover:text-accent-ink has-focus-visible:outline-2 has-focus-visible:outline-focus",
                iconOnly ? "w-9 justify-center pointer-coarse:w-11" : "px-3.5",
              )}
            >
              <input type="radio" name={name} value={option.value} checked={active} onChange={() => onChange(option.value)} className="sr-only" />
              {/* Only the chosen option carries the accent background (spec 0071). */}
              {active ? <span data-seg-thumb="" aria-hidden="true" className="seg-in absolute inset-0 -z-10 rounded-full bg-accent-fill" /> : null}
              {Icon ? <Icon size={16} aria-hidden="true" className={active ? "text-accent-ink" : "text-muted"} /> : null}
              {iconOnly ? <span className="sr-only">{option.label}</span> : option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface MenuProps {
  label: string;
  trigger: ReactNode;
  items: ReadonlyArray<{ label: string; icon?: LucideIcon; onSelect(): void }>;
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
        <div ref={list} role="menu" aria-label={label} className="page-enter absolute top-full right-0 z-100 mt-1 flex min-w-48 flex-col rounded-md border border-rule bg-raised p-1 shadow-overlay">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="flex h-9 items-center gap-2 rounded-sm px-3 text-left text-sm text-ink hover:bg-well active:bg-paper-3"
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {Icon ? <Icon size={15} aria-hidden="true" className="text-ink-2" /> : null}
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
