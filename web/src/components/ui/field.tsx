/**
 * Form field primitives, in the shape of the shadcn/ui Input and Label.
 *
 * `Field` ties a label, a control, a help line and an error to each other:
 * the label by `htmlFor`, the help and the error by `aria-describedby`, the
 * error also by `aria-invalid`. The help line keeps its height, so an error
 * replaces it without moving the form. The border never changes width; the
 * focus ring is an inset outline.
 */
import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn.ts";

const control =
  "h-9 w-full min-w-0 rounded-sm border border-muted bg-paper px-3 text-base text-ink outline-2 -outline-offset-2 outline-transparent transition-colors duration-(--dur-micro) placeholder:text-muted hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={cn(control, className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, "pr-8", className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium text-ink", className)} {...props} />;
}

interface FieldProps {
  label: string;
  help?: string;
  error?: string;
  /** Extra element in the label row, such as the show-password button. */
  aside?: ReactNode;
  children: (props: { id: string; "aria-describedby": string | undefined; "aria-invalid": true | undefined }) => ReactNode;
}

export function Field({ label, help, error, aside, children }: FieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const described = [help && !error ? helpId : undefined, error ? errorId : undefined].filter(Boolean).join(" ") || undefined;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      {children({ id, "aria-describedby": described, "aria-invalid": error ? true : undefined })}
      <p className="min-h-[1lh] text-sm text-ink-2">
        {error ? (
          <span id={errorId} className="text-error">
            {error}
          </span>
        ) : help ? (
          <span id={helpId}>{help}</span>
        ) : null}
      </p>
    </div>
  );
}
