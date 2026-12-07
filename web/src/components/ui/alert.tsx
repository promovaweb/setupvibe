/**
 * Alert, the shadcn/ui primitive (registry `alert`, style new-york-v4) with
 * the tokens of the project: an icon column and the text, a border in the
 * colour of the variant (`warn` for a warning), never colour alone because
 * the text says what happens. Spec 0040.
 */
import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/cn.ts";

const alertVariants = cva("grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 rounded-sm border px-3 py-2 text-sm [&>svg]:mt-0.5 [&>svg]:size-4", {
  variants: {
    variant: {
      default: "border-rule bg-paper-2 text-ink",
      warning: "border-warn text-warn",
    },
  },
  defaultVariants: { variant: "default" },
});

export function Alert({ className, variant, ...props }: ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return <div data-slot="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

export function AlertDescription({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="alert-description" className={cn("col-start-2", className)} {...props} />;
}
