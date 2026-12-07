/**
 * Label, the shadcn/ui primitive (registry `label`, style new-york-v4) on
 * Radix Label, with the tokens of the project: 14px, medium, ink. Spec 0040.
 */
import type { ComponentProps } from "react";
import { Label as LabelPrimitive } from "radix-ui";
import { cn } from "../../lib/cn.ts";

export function Label({ className, ...props }: ComponentProps<typeof LabelPrimitive.Root>) {
  return <LabelPrimitive.Root data-slot="label" className={cn("text-sm leading-5 font-medium text-ink select-none peer-disabled:cursor-not-allowed peer-disabled:opacity-55", className)} {...props} />;
}
