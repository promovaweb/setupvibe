/**
 * PIN field of six digits (spec 0037, FR-003; contract of spec 0039).
 *
 * One real `<input>` carries the value, the label, the help, the error and
 * the password manager: a screen reader meets a single field named by its
 * label ("PIN de 6 dígitos"). Over it, six boxes drawn for the eye
 * (`aria-hidden`) show each digit, or a mark while the PIN is hidden, and
 * the place of the next digit. The input covers the boxes, so a click or a
 * tap anywhere on them focuses it; it is transparent, never removed.
 *
 * Typing keeps only digits, at most six: a pasted PIN with spaces or dashes
 * fills every box, Backspace goes back one box, and the sixth digit calls
 * `onComplete` once (the login sends itself there). `inputMode="numeric"`
 * and `pattern="[0-9]*"` open the number pad on phones.
 */
import { useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "../ui/field.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { PIN_LENGTH, pinDigits } from "../../lib/validate.ts";

export interface PinInputProps {
  label: string;
  name: string;
  value: string;
  onChange(value: string): void;
  /** `current-password` to sign in, `new-password` when the PIN is created. */
  autoComplete: "current-password" | "new-password";
  /** Called when the sixth digit arrives. */
  onComplete?(pin: string): void;
  help?: string;
  error?: string;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

export function PinInput({ label, name, value, onChange, autoComplete, onComplete, help, error, disabled, inputRef }: PinInputProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const next = Math.min(value.length, PIN_LENGTH - 1);

  return (
    <Field
      label={label}
      help={help}
      error={error}
      aside={
        <button type="button" aria-pressed={shown} aria-label={t(shown ? "form.hidePin" : "form.showPin")} onClick={() => setShown((current) => !current)} className="relative min-h-0! rounded-sm p-0.5 text-ink-2 before:absolute before:-inset-3 hover:text-ink active:text-accent">
          {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      }
    >
      {(field) => (
        <div className="relative w-full">
          <input
            {...field}
            ref={inputRef}
            name={name}
            type={shown ? "text" : "password"}
            inputMode="numeric"
            pattern="[0-9]*"
            value={value}
            disabled={disabled}
            autoComplete={autoComplete}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-required="true"
            data-pin=""
            onChange={(event) => {
              const digits = pinDigits(event.target.value);
              onChange(digits);
              if (digits.length === PIN_LENGTH && digits !== value) onComplete?.(digits);
            }}
            onFocus={(event) => {
              setFocused(true);
              const input = event.currentTarget;
              // The caret stays after the last digit: the boxes show no other place to type.
              requestAnimationFrame(() => {
                try {
                  input.setSelectionRange(input.value.length, input.value.length);
                } catch {
                  /* a field type without selection */
                }
              });
            }}
            onBlur={() => setFocused(false)}
            className="absolute inset-0 z-10 h-full w-full cursor-text text-base opacity-0 disabled:cursor-not-allowed"
          />
          <div aria-hidden="true" className={cn("grid grid-cols-6 gap-2", disabled && "opacity-55")}>
            {Array.from({ length: PIN_LENGTH }, (_, index) => {
              const digit = value[index];
              const current = focused && index === next;
              return (
                <span
                  key={index}
                  data-box=""
                  className={cn(
                    "pin-box num flex h-12 min-w-0 sm:h-14 items-center justify-center rounded-sm border bg-paper font-display text-xl font-bold text-ink transition-colors duration-(--dur-micro)",
                    error ? "border-error" : digit ? "border-ink-2" : "border-muted",
                    current && "outline-2 -outline-offset-2 outline-focus",
                  )}
                >
                  {digit ? shown ? digit : <span className="size-2.5 rounded-full bg-ink" /> : current && value.length < PIN_LENGTH ? <span className="pin-caret h-5 w-px bg-ink" /> : null}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </Field>
  );
}
