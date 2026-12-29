/**
 * InputOTP, the shadcn/ui primitive (registry `input-otp`, style
 * new-york-v4) on the `input-otp` package, with the tokens of the project
 * (spec 0040).
 *
 * The package puts one real `<input>` over the slots: the label, the
 * password manager, the number pad and a paste reach a single field. On its
 * first effect it would add a `<style id="input-otp-style">` to the head,
 * which the `style-src 'self'` policy of the service refuses; it skips that
 * when an element with the id already exists. `InputOTP` places that marker
 * (a `<meta>`, not a style) before the package looks for it, and the rules
 * of the package live in `web/src/styles/app.css`. The badge strategy of
 * password managers is off: it measures the page every second.
 */
import { useContext, useLayoutEffect, type ComponentProps } from "react";
import { OTPInput, OTPInputContext } from "input-otp";
import { cn } from "../../lib/cn.ts";

const MARKER = "input-otp-style";

/** The `<meta>` that tells `input-otp` its stylesheet is already there. */
export function markInputOtpStyle(): void {
  if (typeof document === "undefined" || document.getElementById(MARKER)) return;
  const meta = document.createElement("meta");
  meta.id = MARKER;
  meta.name = MARKER;
  meta.content = "rules in app.css";
  document.head.appendChild(meta);
}

export function InputOTP({ className, containerClassName, ...props }: ComponentProps<typeof OTPInput> & { containerClassName?: string }) {
  // Layout effects of a parent run before the passive effect in which the package looks for its style.
  useLayoutEffect(markInputOtpStyle, []);
  return (
    <OTPInput
      data-slot="input-otp"
      pushPasswordManagerStrategy="none"
      noScriptCSSFallback={null}
      containerClassName={cn("flex items-center gap-2 has-disabled:opacity-55", containerClassName)}
      className={cn("disabled:cursor-not-allowed", className)}
      {...(props as ComponentProps<typeof OTPInput>)}
    />
  );
}

export function InputOTPGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="input-otp-group" className={cn("flex items-center gap-2", className)} {...props} />;
}

/**
 * One slot: the digit, or a dot when `mask` is set, and the caret on the
 * active empty slot. Supports the classic box style and the underlined
 * Terminal prompt cell (`variant="terminal"`, spec 0112).
 */
export function InputOTPSlot({
  index,
  mask,
  invalid,
  variant = "box",
  className,
  ...props
}: ComponentProps<"div"> & { index: number; mask?: boolean; invalid?: boolean; variant?: "box" | "terminal" }) {
  const context = useContext(OTPInputContext);
  const { char, hasFakeCaret, isActive } = context?.slots[index] ?? {};

  if (variant === "terminal") {
    return (
      <div
        data-slot="input-otp-slot"
        data-active={isActive || undefined}
        data-filled={char ? "true" : undefined}
        data-invalid={invalid ? "true" : undefined}
        className={cn("term-cell", className)}
        {...props}
      >
        {char ? (
          <span data-pin-fill="" className="pin-pop flex items-center justify-center">
            {mask ? <span className="term-pin-dot rounded-full" /> : char}
          </span>
        ) : null}
        {hasFakeCaret ? (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="term-block-cursor pin-caret" />
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-slot="input-otp-slot"
      data-active={isActive || undefined}
      className={cn(
        // Square slots that grow with the field, between 40 and 52 px (review of spec 0040).
        "relative flex aspect-square min-w-10 max-w-13 flex-1 items-center justify-center rounded-sm border bg-paper font-display text-lg font-bold text-ink transition-colors duration-(--dur-micro)",
        invalid ? "border-error" : char ? "border-ink-2" : "border-rule-strong",
        isActive && "z-10 border-focus",
        className,
      )}
      {...props}
    >
      {/* The digit or its dot enters with a short pop (spec 0041, FR-004; still under reduced motion). */}
      {char ? (
        <span data-pin-fill="" className="pin-pop flex items-center justify-center">
          {mask ? <span className="size-2 rounded-full bg-ink" /> : char}
        </span>
      ) : null}
      {hasFakeCaret ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="pin-caret h-4 w-px bg-ink" />
        </span>
      ) : null}
    </div>
  );
}
