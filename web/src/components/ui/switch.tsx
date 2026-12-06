/**
 * Switch, in the shape of the shadcn/ui primitive, on a native checkbox with
 * `role="switch"`: the keyboard, the form and the screen reader get the
 * native behaviour, and the state is drawn by CSS from `:checked`.
 */
import { useId, type InputHTMLAttributes } from "react";
import { cn } from "../../lib/cn.ts";

interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  help?: string;
  /** Word shown beside the track: the state in text, never colour alone. */
  stateText?: string;
}

export function Switch({ label, help, stateText, className, ...props }: SwitchProps) {
  const id = useId();
  const helpId = `${id}-help`;
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="flex min-w-0 flex-col">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {label}
        </label>
        {help ? (
          <span id={helpId} className="text-sm text-ink-2">
            {help}
          </span>
        ) : null}
      </div>
      <span className="flex shrink-0 items-center gap-2 pt-0.5">
        {stateText ? <span className="text-sm text-ink-2">{stateText}</span> : null}
        <span className="relative inline-flex h-6 w-10">
          <input
            id={id}
            type="checkbox"
            role="switch"
            aria-describedby={help ? helpId : undefined}
            // The input is larger than the drawn track, so a finger gets 44px; the track below shows its state.
            className="peer absolute -inset-2.5 z-10 size-[calc(100%+1.25rem)] cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed"
            {...props}
          />
          <span className="pointer-events-none absolute inset-0 rounded-sm border border-muted bg-paper-2 transition-colors duration-(--dur-micro) peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:opacity-50" />
          <span className="pointer-events-none absolute top-1 left-1 size-4 rounded-sm bg-ink-2 transition-transform duration-(--dur-micro) ease-in-out peer-checked:translate-x-4 peer-checked:bg-accent-ink" />
        </span>
      </span>
    </div>
  );
}
