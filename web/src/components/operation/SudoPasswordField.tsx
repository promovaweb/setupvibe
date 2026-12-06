/**
 * The sudo password of one operation (spec 0036, T026 and T027).
 *
 * Shown by the operation dialog when the plan says the command needs root
 * and the sudo of the service user asks a password. The value lives in the
 * state of the dialog only until the confirmation sends it; it is never
 * written to the URL nor to the storage of the browser. Above the field, a
 * note warns when the session does not travel protected (plain HTTP outside
 * the machine and the tailnet).
 */
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { Field, Input } from "../ui/field.tsx";

export interface SudoPasswordFieldProps {
  value: string;
  onChange(value: string): void;
  /** The message under the field: required, refused or limit. */
  error?: string;
  /** Changes when the field has to take the focus again, such as after a refusal. */
  focusKey: number;
  /** The run ended asking the password: says why the plan came back. */
  again?: boolean;
  disabled?: boolean;
  /** Enter in the field confirms the plan. */
  onSubmit(): void;
}

export function SudoPasswordField({ value, onChange, error, focusKey, again, disabled, onSubmit }: SudoPasswordFieldProps) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [insecure, setInsecure] = useState(false);

  useEffect(() => {
    let stale = false;
    // An older service does not report the connection: no warning then.
    api.settings().then(
      (settings) => {
        if (!stale) setInsecure(settings.connection?.secure === false);
      },
      () => undefined,
    );
    return () => {
      stale = true;
    };
  }, []);

  useEffect(() => {
    input.current?.focus();
  }, [focusKey]);

  return (
    <div className="flex flex-col gap-3 border-t border-rule pt-4">
      {again ? <p>{t("op.sudo.again")}</p> : null}
      {insecure ? (
        <p role="note" className="rounded-sm border border-warn px-3 py-2 text-warn">
          {t("op.sudo.insecure")}
        </p>
      ) : null}
      <Field label={t("op.sudo.label")} help={t("op.sudo.help")} error={error}>
        {(props) => (
          <Input
            {...props}
            ref={input}
            type="password"
            name="sudo-password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            required
            disabled={disabled}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              onSubmit();
            }}
            className="max-w-sm"
          />
        )}
      </Field>
      {/* The field shows the message; this line announces it when it arrives. */}
      {error ? (
        <p role="alert" className="sr-only">
          {error}
        </p>
      ) : null}
    </div>
  );
}
