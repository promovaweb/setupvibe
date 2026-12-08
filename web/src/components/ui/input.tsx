/**
 * Input, the shadcn/ui primitive (registry `input`, style new-york-v4) with
 * the tokens of the project. Rest: the control border (rule-strong, 3:1, spec 0047) on paper; hover: paper-2;
 * focus: the inset focus outline, instantly; error: `aria-invalid` turns the
 * border to the error colour; disabled: the base rule dims it. The border
 * never changes width. Spec 0040.
 */
import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";

export const inputClass =
  "h-9 w-full min-w-0 rounded-md border border-rule-strong bg-paper px-3 text-base text-ink outline-2 -outline-offset-2 outline-transparent transition-colors duration-(--dur-micro) placeholder:text-muted hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error disabled:hover:bg-paper";

export function Input({ className, type, ...props }: ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(inputClass, className)} {...props} />;
}
