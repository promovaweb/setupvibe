/**
 * PIN field of six digits (spec 0037, FR-003; contract of spec 0039), on the
 * shadcn/ui `InputOTP` in the composition of the ReUI `c-field-6` (spec 0040,
 * FR-002).
 *
 * The `input-otp` package keeps one real `<input>` over the slots: it
 * carries the value, the label, the help, the error and the password
 * manager, and a screen reader meets a single field named by its label ("PIN
 * de 6 dígitos"). The six slots are drawn for the eye (`aria-hidden`) and
 * show each digit, or a dot while the PIN is hidden, and the caret of the
 * next digit. They share the width of the field: square, 40 to 52 px each,
 * with equal gaps (`justify-between`). A click or a tap anywhere on them focuses the input.
 *
 * Typing keeps only digits, at most six: a pasted PIN with spaces or dashes
 * fills every slot (`pasteTransformer`), Backspace goes back one slot, and
 * the sixth digit calls `onComplete` once (the login sends itself there).
 * `inputMode="numeric"` and `pattern="[0-9]*"` open the number pad on
 * phones; the pattern accepts any text, so the digits are kept here.
 */
import { useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "../ui/field.tsx";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../ui/input-otp.tsx";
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
  /** Keep the empty line of help and error under the slots (default true). */
  reserve?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

export function PinInput({ label, name, value, onChange, autoComplete, onComplete, help, error, disabled, reserve, inputRef }: PinInputProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);

  return (
    <Field
      label={label}
      help={help}
      error={error}
      reserve={reserve}
      aside={
        <button type="button" aria-pressed={shown} aria-label={t(shown ? "form.hidePin" : "form.showPin")} onClick={() => setShown((current) => !current)} className="relative min-h-0! rounded-sm p-0.5 text-ink-2 before:absolute before:-inset-3 hover:text-ink active:text-accent">
          {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      }
    >
      {(field) => (
        <InputOTP
          {...field}
          ref={inputRef}
          name={name}
          type={shown ? "text" : "password"}
          maxLength={PIN_LENGTH}
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          disabled={disabled}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          aria-required="true"
          data-pin=""
          pasteTransformer={pinDigits}
          onChange={(typed: string) => {
            const digits = pinDigits(typed);
            onChange(digits);
            if (digits.length === PIN_LENGTH && digits !== value) onComplete?.(digits);
          }}
          containerClassName="w-full"
        >
          <InputOTPGroup aria-hidden="true" className="w-full justify-between">
            {Array.from({ length: PIN_LENGTH }, (_, index) => (
              <InputOTPSlot key={index} index={index} mask={!shown} invalid={Boolean(error)} data-box="" />
            ))}
          </InputOTPGroup>
        </InputOTP>
      )}
    </Field>
  );
}
