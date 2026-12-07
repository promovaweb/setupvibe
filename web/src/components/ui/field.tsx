/**
 * Form field primitives on the shadcn/ui `Label` and `Input` (spec 0040),
 * in the shape of the shadcn/ui `field`.
 *
 * `Field` ties a label, a control, a help line and an error to each other:
 * the label by `htmlFor`, the help and the error by `aria-describedby`, the
 * error also by `aria-invalid`. The help line keeps its height, so an error
 * replaces it right under the control without moving the form. The border
 * never changes width; the focus ring is an inset outline.
 */
import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn.ts";
import { Input, inputClass } from "./input.tsx";
import { Label } from "./label.tsx";

export { Input, Label };

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(inputClass, "pr-8", className)} {...props} />;
}

interface FieldProps {
  label: string;
  /** A sentence, or a node when part of it is set apart (a command in `<code>`). */
  help?: ReactNode;
  error?: string;
  /** Extra element in the label row, such as the show-password button. */
  aside?: ReactNode;
  /** The label stays for assistive technology only, when a visible title already names the field. */
  /** Keep the line of the help and the error even when both are empty (default), so an error never moves the form. */
  reserve?: boolean;
  hideLabel?: boolean;
  className?: string;
  children: (props: { id: string; "aria-describedby": string | undefined; "aria-invalid": true | undefined }) => ReactNode;
}

export function Field({ label, help, error, aside, hideLabel, reserve = true, className, children }: FieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const described = [help && !error ? helpId : undefined, error ? errorId : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <div data-slot="field" className={cn("flex flex-col gap-1", className)}>
      {hideLabel && !aside ? (
        <Label htmlFor={id} className="sr-only">
          {label}
        </Label>
      ) : (
        <div className="flex items-end justify-between gap-2">
          <Label htmlFor={id}>{label}</Label>
          {aside}
        </div>
      )}
      {children({ id, "aria-describedby": described, "aria-invalid": error ? true : undefined })}
      <p className={cn("text-sm leading-5 text-ink-2", reserve && "min-h-5", !reserve && !help && !error && "hidden")}>
        {error ? (
          <span id={errorId} data-slot="field-error" className="text-error">
            {error}
          </span>
        ) : help ? (
          <span id={helpId} data-slot="field-help">
            {help}
          </span>
        ) : null}
      </p>
    </div>
  );
}
