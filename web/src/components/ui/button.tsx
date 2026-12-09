/**
 * Button, the shadcn/ui primitive (registry `button`, style new-york-v4):
 * variants by class-variance-authority, `asChild` by Radix Slot, colours
 * from the theme tokens only (spec 0040).
 *
 * `primary` is the one filled action of a page or dialog; `outline` is every
 * other action; `ghost` is for toolbar and icon buttons; `danger` marks a
 * confirmation that revokes or turns something off. `md` is 36px, `lg` 40px
 * (the entry screens), `icon` a 36px square. A busy button keeps its width
 * and its label, shows a spinner, is `aria-busy` and takes no second click.
 * The focus outline of the base layer appears instantly.
 */
import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import { cn } from "../../lib/cn.ts";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,translate,scale] duration-(--dur-micro) ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px active:scale-[0.98] disabled:active:translate-y-0 disabled:active:scale-100",
  {
    variants: {
      variant: {
        primary: "border-accent-fill bg-accent-fill text-accent-ink hover:border-ink hover:bg-ink hover:text-paper disabled:hover:border-accent-fill disabled:hover:bg-accent-fill disabled:hover:text-accent-ink",
        outline: "border-rule-strong bg-raised text-ink hover:border-ink-2 hover:bg-well",
        ghost: "border-transparent bg-transparent text-ink-2 hover:bg-well hover:text-ink",
        danger: "border-error bg-raised text-error hover:bg-well",
      },
      size: {
        md: "h-9 px-4",
        lg: "h-10 px-4",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** True while the request of this button is in flight. */
  busy?: boolean;
  /** True once the request succeeded, while the screen moves on: a check pops in (spec 0041, FR-004). */
  success?: boolean;
  /** Renders the only child with the button classes, as the shadcn/ui `asChild`. */
  asChild?: boolean;
}

export function Button({ className, variant, size, busy, success, disabled, asChild, type = "button", children, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return (
      <Slot.Root data-slot="button" className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button data-slot="button" data-state={busy ? "busy" : success ? "success" : undefined} type={type} className={classes} aria-busy={busy || undefined} disabled={disabled || busy} {...props}>
      {busy ? <LoaderCircle data-slot="spinner" size={16} aria-hidden="true" className="spinner" /> : null}
      {success && !busy ? <Check data-slot="success" size={16} strokeWidth={2.5} aria-hidden="true" className="pin-pop" /> : null}
      {children}
    </button>
  );
}
