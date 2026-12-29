/**
 * One typed-name confirmation field per target machine (spec 0119, T044, AC-027).
 *
 * Each input displays the expected machine name in its label and reports an
 * inline mismatch hint when non-empty and not yet matching.
 */
import { Field, Input } from "../ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import "../../modules/machines/messages.ts";

export interface TypedNamesFieldProps {
  /** Machine names that must be typed verbatim. */
  names: readonly string[];
  /** Current typed value per machine name. */
  values: Readonly<Record<string, string>>;
  /** Called whenever any field changes. */
  onChange: (name: string, value: string) => void;
  /** Disables all inputs while submitting or when refused. */
  disabled?: boolean;
}

/** Returns true when every target name has been typed verbatim. */
export function allNamesMatch(names: readonly string[], values: Readonly<Record<string, string>>): boolean {
  return names.length > 0 && names.every((name) => (values[name] ?? "").trim() === name);
}

export function TypedNamesField({ names, values, onChange, disabled }: TypedNamesFieldProps) {
  const { t } = useI18n();

  return (
    <div className="flex flex-col gap-3">
      {names.map((name) => {
        const current = values[name] ?? "";
        const mismatch = current.length > 0 && current.trim() !== name;
        return (
          <Field
            key={name}
            label={t("mach.reb.fieldLabel", { name })}
            help={t("mach.reb.fieldHelp", { name })}
            error={mismatch ? t("mach.reb.fieldMismatch", { name }) : undefined}
          >
            {(props) => (
              <Input
                {...props}
                value={current}
                onChange={(e) => onChange(name, e.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={disabled}
                placeholder={name}
                className="font-mono"
              />
            )}
          </Field>
        );
      })}
    </div>
  );
}
