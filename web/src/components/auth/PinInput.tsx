/**
 * PIN field of six digits in the Terminal prompt style (spec 0112; contract
 * of specs 0039 and 0040).
 *
 * Uses the real `InputOTP` primitive (`input-otp` package) so there is one
 * accessible `<input>` for screen readers, number pad, paste and password
 * managers, rendered visually as a Terminal prompt row (`❯ pin` on login, or
 * `❯ <label>` on setup) with six underlined cells, a blinking block caret and
 * an inline Show/Hide button.
 *
 * Typing keeps only digits, at most six; pasting spaces or dashes strips
 * non-digits (`pasteTransformer`); the sixth digit calls `onComplete` once;
 * `shake` remounts the slot row to play `pin-shake` on refusal; and pressing
 * `Escape` clears the input when `clearOnEscape` is enabled.
 */
import { useCallback, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../ui/input-otp.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { PIN_LENGTH, pinDigits } from "../../lib/validate.ts";

export interface PinInputProps {
  /** Accessible label for the PIN input (e.g. "PIN de 6 dígitos"). */
  label: string;
  name: string;
  value: string;
  onChange(value: string): void;
  /** `current-password` to sign in, `new-password` when creating the PIN. */
  autoComplete: "current-password" | "new-password";
  /** Called once when the sixth digit arrives. */
  onComplete?(pin: string): void;
  /** Visual variant: compact login prompt (`❯ pin`) or labeled setup row (`❯ <label>`). */
  variant?: "login" | "setup";
  /** Extra aria-describedby IDs (such as the login status line or footer help). */
  describedBy?: string;
  help?: string;
  error?: string;
  disabled?: boolean;
  /** Keep the help/error line reserved even when empty (default true for setup). */
  reserve?: boolean;
  /** Clear typed digits when Escape is pressed inside the input. */
  clearOnEscape?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  /** Count of refused attempts: each new value shakes the cells once. */
  shake?: number;
}

function assignRef(ref: Ref<HTMLInputElement> | undefined, node: HTMLInputElement | null): void {
  if (!ref) return;
  if (typeof ref === "function") ref(node);
  else (ref as { current: HTMLInputElement | null }).current = node;
}

export function PinInput({
  label,
  name,
  value,
  onChange,
  autoComplete,
  onComplete,
  variant = "login",
  describedBy,
  help,
  error,
  disabled,
  reserve = true,
  clearOnEscape = false,
  inputRef,
  shake = 0,
}: PinInputProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const localRef = useRef<HTMLInputElement | null>(null);
  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      localRef.current = node;
      assignRef(inputRef, node);
    },
    [inputRef],
  );
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  // Keep the error ID last in aria-describedby so assistive tools and tests locate it cleanly.
  const described =
    [describedBy, help && !error ? helpId : undefined, error ? errorId : undefined].filter(Boolean).join(" ") ||
    undefined;

  const isSetup = variant === "setup";
  const showFooterLine = reserve || Boolean(help) || Boolean(error);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (clearOnEscape && event.key === "Escape" && value.length > 0 && !disabled) {
      event.preventDefault();
      onChange("");
    }
  };

  return (
    <div data-slot="field" className={isSetup ? "reg-pin-group" : "flex flex-col gap-1"}>
      <div
        data-term-prompt=""
        data-invalid={error ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        className={cn("term-prompt-box", isSetup && "reg-pin-box")}
        onClick={(event) => {
          if (disabled) return;
          if ((event.target as HTMLElement).closest("button")) return;
          localRef.current?.focus();
        }}
      >
        {isSetup ? (
          <span className="reg-prompt-label">
            <span className="term-chevron" aria-hidden="true">
              ❯
            </span>
            <label htmlFor={id}>{label}</label>
          </span>
        ) : (
          <>
            <label htmlFor={id} className="sr-only">
              {label}
            </label>
            <span className="term-prompt-prefix" aria-hidden="true">
              <span className="term-chevron">❯</span>
              <span>{t("auth.pinPrompt")}</span>
            </span>
          </>
        )}

        <InputOTP
          ref={setRefs}
          id={id}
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
          aria-describedby={described}
          aria-invalid={error ? true : undefined}
          data-pin=""
          pasteTransformer={pinDigits}
          onKeyDown={handleKeyDown}
          onChange={(typed: string) => {
            const digits = pinDigits(typed);
            onChange(digits);
            if (digits.length === PIN_LENGTH && digits !== value) onComplete?.(digits);
          }}
          containerClassName={cn("term-otp-container", isSetup && "reg-otp-container")}
        >
          <InputOTPGroup
            key={shake}
            aria-hidden="true"
            data-pin-group=""
            data-complete={value.length === PIN_LENGTH ? "" : undefined}
            data-shake={shake ? "1" : undefined}
            className={cn("term-cells", isSetup && "reg-cells", shake ? "pin-shake" : "")}
          >
            {Array.from({ length: PIN_LENGTH }, (_, index) => (
              <InputOTPSlot
                key={index}
                index={index}
                variant="terminal"
                mask={!shown}
                invalid={Boolean(error)}
                data-box=""
                className={isSetup ? "reg-cell" : undefined}
                style={{ "--i": index } as CSSProperties}
              />
            ))}
          </InputOTPGroup>
        </InputOTP>

        <button
          type="button"
          disabled={disabled}
          aria-pressed={shown}
          aria-label={t(shown ? "form.hidePin" : "form.showPin")}
          onClick={() => setShown((current) => !current)}
          className={cn("term-vis-btn", isSetup && "reg-vis-btn")}
        >
          {shown ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
          <span className="term-vis-label">{t(shown ? "auth.hideShort" : "auth.showShort")}</span>
        </button>
      </div>

      {showFooterLine ? (
        <p className={cn("reg-field-msg", !reserve && !help && !error && "hidden")} data-tone={error ? "error" : "muted"}>
          {error ? (
            <span id={errorId} data-slot="field-error">
              {error}
            </span>
          ) : help ? (
            <span id={helpId} data-slot="field-help">
              {help}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
