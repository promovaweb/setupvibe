/** The forms of Ansible (spec 0109, T040): the state of the fields, the dialog around them and the hidden field, which never puts what was typed in the state of the page. */
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleScope } from "../../lib/types.ts";
import { scopeValue, type FieldErrors, type Places } from "./ansible.ts";

export interface FormState<V> {
  values: V;
  set(change: Partial<V>): void;
  /** What is wrong with a field, once it was left. */
  message(field: string): string | undefined;
  leave(field: string): void;
  /** No field is wrong. */
  valid: boolean;
}

export function useForm<V extends object>(start: V, check: (values: V) => FieldErrors): FormState<V> {
  const { t } = useI18n();
  const [values, setValues] = useState(start);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const errors = check(values);
  return {
    values,
    set: (change) => setValues((current) => ({ ...current, ...change })),
    message: (field) => (errors[field] && left.has(field) ? t(errors[field]) : undefined),
    leave: (field) => setLeft((current) => new Set(current).add(field)),
    valid: Object.values(errors).every((error) => !error),
  };
}

interface FormDialogProps {
  title: string;
  /** What is typed can be sent. */
  ready: boolean;
  busy?: boolean;
  /** The words of the button; without them, "See the plan". */
  action?: string;
  /** In the place of the button that sends. */
  instead?: ReactNode;
  /** It was sent and it worked: this takes the place of the fields, in the same dialog. */
  result?: ReactNode;
  onSubmit(): void;
  onClose(): void;
  children: ReactNode;
}

/** The fields and the button that sends them. It closes at once, with no copy fading on the page: a hidden field may be in it. */
export function FormDialog({ title, ready, busy, action, instead, result, onSubmit, onClose, children }: FormDialogProps) {
  const { t } = useI18n();
  const id = useId();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready && !busy) onSubmit();
  };
  return (
    <Dialog
      variant="wide"
      secret
      title={title}
      onClose={onClose}
      footer={
        result ? (
          <Button variant="primary" onClick={onClose}>
            {t("op.close")}
          </Button>
        ) : (
        <>
          <Button onClick={onClose}>{t("op.cancel")}</Button>
          <Button type="submit" form={id} variant={instead ? "outline" : "primary"} disabled={!ready} busy={busy}>
            {busy || action ? null : <ListChecks size={16} aria-hidden="true" />}
            {action ?? t("ans.f.plan")}
          </Button>
          {instead}
        </>
        )
      }
    >
      {result ?? (
        <form id={id} noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
          {children}
        </form>
      )}
    </Dialog>
  );
}

interface TextFieldProps<V> {
  form: FormState<V>;
  name: keyof V & string;
  label: string;
  help?: string;
  inputMode?: "numeric";
  className?: string;
}
export function TextField<V>({ form, name, label, help, inputMode, className }: TextFieldProps<V>) {
  return (
    <Field label={label} help={help} error={form.message(name)} className={className ?? "min-w-0"}>
      {(tie) => (
        <Input
          {...tie}
          name={name}
          inputMode={inputMode}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={form.values[name] as string}
          onChange={(event) => form.set({ [name]: event.target.value } as Partial<V>)}
          onBlur={() => form.leave(name)}
        />
      )}
    </Field>
  );
}

/** A value that is typed and never seen: it lives in the field and, once taken, only in the hand of who sends it. */
export interface HiddenInput {
  ref: RefObject<HTMLInputElement | null>;
  /** How much was typed, never what. */
  length: number;
  /** True when what is typed is the same as in the other field. */
  equals(other: HiddenInput): boolean;
  /** Takes what was typed and empties the field. */
  take(): string;
  clear(): void;
  update(): void;
}
export function useHidden(): HiddenInput {
  const ref = useRef<HTMLInputElement>(null);
  const [length, setLength] = useState(0);
  const clear = () => {
    if (ref.current) ref.current.value = "";
    setLength(0);
  };
  return {
    ref,
    length,
    equals: (other) => (ref.current?.value ?? "") === (other.ref.current?.value ?? ""),
    take: () => {
      const typed = ref.current?.value ?? "";
      clear();
      return typed;
    },
    clear,
    update: () => setLength(ref.current?.value.length ?? 0),
  };
}

interface HiddenFieldProps {
  hidden: HiddenInput;
  name: string;
  label: string;
  help?: string;
  error?: string;
  /** A text of several lines was pasted: a field of one line would join them and spoil it, so it is not taken. */
  onLines?(): void;
}
export function HiddenField({ hidden, name, label, help, error, onLines }: HiddenFieldProps) {
  // Closing the form empties the field before it leaves the page.
  useEffect(() => {
    const field = hidden.ref.current;
    return () => {
      if (field) field.value = "";
    };
  }, [hidden.ref]);
  return (
    <Field label={label} help={help} error={error} className="min-w-0">
      {(tie) => (
        // Not controlled by React, which would write what is typed in the `value` attribute of the page.
        <Input
          {...tie}
          ref={hidden.ref}
          type="password"
          name={name}
          autoComplete="new-password"
          autoCapitalize="none"
          spellCheck={false}
          data-1p-ignore=""
          data-lpignore="true"
          onChange={hidden.update}
          onPaste={(event) => {
            if (!onLines || !/[^\r\n][\r\n]+[^\r\n]/.test(event.clipboardData.getData("text"))) return;
            event.preventDefault();
            onLines();
          }}
        />
      )}
    </Field>
  );
}

/** Every machine, a group or one machine. */
export function ScopeField({ value, places, onChange, help, label }: { value: string; places: Places; onChange(value: string): void; help?: string; label?: string }) {
  const { t } = useI18n();
  const known = (kind: AnsibleScope["kind"], names: string[]) => names.map((name) => ({ value: scopeValue({ kind, name }), name }));
  const groups = known("group", places.groups.filter((name) => name !== "all"));
  const hosts = known("host", places.hosts);
  // A scope that is not in the inventory, such as the one of a file left behind, is still what the form is about.
  const other = value !== "group:all" && ![...groups, ...hosts].some((option) => option.value === value);
  return (
    <Field label={label ?? t("ans.scope")} help={help} className="min-w-0">
      {(tie) => (
        <Select {...tie} name="scope" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="group:all">{t("ans.scope.all")}</option>
          {other ? <option value={value}>{t(`ans.scope.${value.startsWith("host:") ? "host" : "group"}`, { name: value.slice(value.indexOf(":") + 1) })}</option> : null}
          {([["ans.scope.groups", groups], ["ans.scope.hosts", hosts]] as const).map(([label, options]) =>
            options.length ? (
              <optgroup key={label} label={t(label)}>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.name}
                  </option>
                ))}
              </optgroup>
            ) : null,
          )}
        </Select>
      )}
    </Field>
  );
}

/** The name typed again, before something that has no way back. */
export function TypedName({ name, value, onChange }: { name: string; value: string; onChange(value: string): void }) {
  const { t } = useI18n();
  return (
    <Field label={t("ans.w.typeName", { name })} reserve={false}>
      {(tie) => <Input {...tie} name="confirm-name" autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}
