/**
 * Form of a QEMU action that needs values (spec 0034, FR-010): the fields of
 * the same action in the TUI (`shared/tui/virtual-actions.ts`), with the same
 * starting values. A field with the key `arg` is a positional argument; the
 * others are options, and an optional one left empty is not sent.
 */
import { ListChecks } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";

export interface VmField {
  key: string;
  label: string;
  initial?: string;
  optional?: boolean;
}

export interface VmValues {
  args: string[];
  options: Record<string, string>;
}

export function VmForm({ title, fields, onClose, onPlan }: { title: string; fields: readonly VmField[]; onClose(): void; onPlan(values: VmValues): void }) {
  const { t } = useI18n();
  const [values, setValues] = useState<string[]>(fields.map((field) => field.initial ?? ""));
  const [missing, setMissing] = useState<number[]>([]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const empty = fields.flatMap((field, index) => (!field.optional && !values[index]!.trim() ? [index] : []));
    setMissing(empty);
    if (empty.length) return;
    const result: VmValues = { args: [], options: {} };
    fields.forEach((field, index) => {
      const value = values[index]!.trim();
      if (field.key === "arg") result.args.push(value);
      else if (value || !field.optional) result.options[field.key] = value;
    });
    onPlan(result);
  };

  return (
    <Dialog title={title} onClose={onClose}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-3">
        {fields.map((field, index) => (
          <Field key={field.key + index} label={field.label} error={missing.includes(index) ? t("vm.c.required") : undefined}>
            {(props) => <Input {...props} autoComplete="off" autoCapitalize="none" spellCheck={false} value={values[index]} onChange={(event) => setValues((current) => current.map((value, at) => (at === index ? event.target.value : value)))} />}
          </Field>
        ))}
        <div className="flex justify-end gap-2 pt-1">
          <Button onClick={onClose}>{t("op.cancel")}</Button>
          <Button type="submit" variant="primary">
            <ListChecks size={16} aria-hidden="true" />
            {t("op.review")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
