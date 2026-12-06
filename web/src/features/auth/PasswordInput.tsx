/**
 * Password field with its label, help, error and the button that shows or
 * hides what was typed. Used by the first run, the login and the Settings.
 */
import { useState, type Ref } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";

interface PasswordInputProps {
  label: string;
  name: string;
  value: string;
  onChange(value: string): void;
  autoComplete: "current-password" | "new-password";
  help?: string;
  error?: string;
  inputRef?: Ref<HTMLInputElement>;
}

export function PasswordInput({ label, name, value, onChange, autoComplete, help, error, inputRef }: PasswordInputProps) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <Field
      label={label}
      help={help}
      error={error}
      aside={
        <button type="button" aria-pressed={shown} aria-label={t(shown ? "form.hide" : "form.show")} onClick={() => setShown((value) => !value)} className="relative min-h-0! rounded-sm p-0.5 text-ink-2 before:absolute before:-inset-3 hover:text-ink">
          {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      }
    >
      {(field) => (
        <Input {...field} ref={inputRef} name={name} type={shown ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} aria-required="true" spellCheck={false} autoCapitalize="none" />
      )}
    </Field>
  );
}
