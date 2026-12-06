/**
 * Button, in the shape of the shadcn/ui primitive: variants by
 * class-variance-authority, colours from the theme tokens only.
 *
 * `primary` is the one filled action of a page or dialog; `outline` is every
 * other action; `ghost` is for toolbar and icon buttons; `danger` marks a
 * confirmation that revokes or turns something off. A busy button keeps its
 * width and its label readable.
 */
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn.ts";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border text-sm font-medium whitespace-nowrap transition-colors duration-(--dur-micro) ease-out active:translate-y-px",
  {
    variants: {
      variant: {
        primary: "border-accent bg-accent text-accent-ink hover:bg-ink hover:border-ink hover:text-paper",
        outline: "border-muted bg-paper text-ink hover:bg-paper-2",
        ghost: "border-transparent bg-transparent text-ink-2 hover:bg-paper-3 hover:text-ink",
        danger: "border-error bg-paper text-error hover:bg-paper-2",
      },
      size: {
        md: "h-9 px-4",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** True while the request of this button is in flight. */
  busy?: boolean;
}

export function Button({ className, variant, size, busy, disabled, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} aria-busy={busy || undefined} disabled={disabled || busy} {...props} />;
}
