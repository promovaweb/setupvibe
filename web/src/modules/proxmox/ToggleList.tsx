/** Several of a list, one toggle each (specs 0100 and 0101); the help and the error are tied to the group. */
import { useId, type ReactNode } from "react";
import { Switch } from "../../components/ui/switch.tsx";
import { cn } from "../../lib/cn.ts";

interface ToggleListProps {
  label: string;
  help?: string;
  error?: string;
  /** Beside the label, such as how many are on. */
  aside?: ReactNode;
  options: ReadonlyArray<{ value: string; label: string; note?: string; /** Shown in place of the label, which stays as the accessible name. */ content?: ReactNode }>;
  value: readonly string[];
  onToggle(value: string, on: boolean): void;
}

export function ToggleList({ label, help, error, aside, options, value, onToggle }: ToggleListProps) {
  const id = useId();
  const said = error ?? help;
  return (
    <div role="group" aria-label={label} aria-describedby={said ? id : undefined} className="flex min-w-0 flex-col gap-1.5">
      <span className="flex items-baseline justify-between gap-3 text-sm font-medium">
        {label}
        {aside ? <span className="font-normal text-ink-2 tabular-nums">{aside}</span> : null}
      </span>
      <ul className={cn("relative rounded-md border", error ? "border-error" : "border-rule-strong")}>
        {options.map((option) => (
          <li key={option.value} className="relative border-b border-rule last:border-b-0">
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well pointer-coarse:min-h-11">
              <Switch size="sm" aria-label={option.label} checked={value.includes(option.value)} onCheckedChange={(on) => onToggle(option.value, on)} />
              <span className="min-w-0 flex-1 wrap-anywhere">{option.content ?? option.label}</span>
              {option.note ? <span className="shrink-0 text-ink-2">{option.note}</span> : null}
            </label>
          </li>
        ))}
      </ul>
      {said ? (
        <p id={id} className={cn("text-sm", error ? "text-error" : "text-ink-2")}>
          {said}
        </p>
      ) : null}
    </div>
  );
}
