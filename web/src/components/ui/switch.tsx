/**
 * Switch, the shadcn/ui primitive (registry `switch`, style new-york-v4) on
 * Radix Switch, with the tokens of the project (spec 0040). The track is a
 * `button` with `role="switch"` and `aria-checked`; on it is ink and off it
 * is paper-3, so the accent stays on the main action and the focus. A
 * finger gets 44px around the 20px track.
 *
 * `SwitchRow` is the compact row of the ReUI composition `c-field-10`: the
 * label and a short description on the left, the switch on the right, the
 * label tied to the switch (`htmlFor` and `aria-labelledby`, so every
 * reader names the button by it) and the description by `aria-describedby`.
 */
import { useId, type ComponentProps } from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "../../lib/cn.ts";
import { Label } from "./label.tsx";

export function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-muted bg-paper-3 transition-colors duration-(--dur-micro) before:absolute before:-inset-3 hover:border-ink-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus data-[state=checked]:border-ink data-[state=checked]:bg-ink",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb data-slot="switch-thumb" className="pointer-events-none block size-3.5 translate-x-0.5 rounded-full bg-ink-2 transition-transform duration-(--dur-micro) ease-out data-[state=checked]:translate-x-[1.1rem] data-[state=checked]:bg-paper" />
    </SwitchPrimitive.Root>
  );
}

interface SwitchRowProps extends Omit<ComponentProps<typeof SwitchPrimitive.Root>, "id"> {
  label: string;
  help?: string;
  /** Word shown beside the track: the state in text, never colour alone. */
  stateText?: string;
}

export function SwitchRow({ label, help, stateText, className, ...props }: SwitchRowProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const labelId = `${id}-label`;
  return (
    <div data-slot="switch-row" className={cn("flex items-center justify-between gap-4", className)}>
      <div className="flex min-w-0 flex-col">
        <Label id={labelId} htmlFor={id}>
          {label}
        </Label>
        {help ? (
          <span id={helpId} data-slot="field-description" className="text-sm leading-5 text-ink-2">
            {help}
          </span>
        ) : null}
      </div>
      <span className="flex shrink-0 items-center gap-2">
        {stateText ? <span className="text-sm text-ink-2">{stateText}</span> : null}
        <Switch id={id} aria-labelledby={labelId} aria-describedby={help ? helpId : undefined} {...props} />
      </span>
    </div>
  );
}
