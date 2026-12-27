/** What the five forms of the access of Proxmox share (spec 0101, T030): the state, the dialog with its options being read, the fields that repeat and the table of a change. */
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxAccessReads } from "../../lib/types.ts";
import { changeLabel, changeText, type AccessErrors, type AccessItem, type AccessPlaces, type AccessPlan, type Expiry, type ReadAccess } from "./access.ts";
import type { AccessCalls } from "./AccessOperation.tsx";
import type { StorageEnd } from "./StorageOperation.tsx";

export interface AccessFormProps<K extends AccessItem["kind"], V> {
  connection: string;
  places: AccessPlaces;
  /** The line to change; without it, the form creates one. */
  row?: Extract<AccessItem, { kind: K }>["row"];
  /** Values the form opens with, over the ones it starts from; never a password. */
  initial?: Partial<V>;
  read: ReadAccess;
  calls: AccessCalls;
  /** `token` asks for the form of a permission for it. */
  onClose(changed: boolean, token?: string): void;
}

export interface FormState<V> {
  values: V;
  set(change: Partial<V>, field?: string): void;
  /** What the field says: what the service refused or, once it was left, what is wrong. */
  message(field: string): string | undefined;
  leaveField(field: string): void;
  /** No field is wrong. */
  valid: boolean;
  /** The values that were sent to a plan, which takes the place of the form. */
  planned?: V;
  submit(values: V): void;
  back(): void;
  end(how: StorageEnd): void;
  refuse(field: string, message: string): void;
  leave(): void;
  form: RefObject<HTMLFormElement | null>;
}

export function useAccessForm<V>(start: V, check: (values: V) => AccessErrors, onClose: (changed: boolean) => void): FormState<V> {
  const { t } = useI18n();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(start);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [refused, setRefused] = useState<{ field: string; message: string }>();
  const [planned, setPlanned] = useState<V>();
  /** A run that failed may have changed something: leaving the form then reads the access again. */
  const ran = useRef(false);
  useEffect(() => {
    if (refused && !planned) form.current?.querySelector<HTMLElement>(`[name="${refused.field}"]`)?.focus();
  }, [refused, planned]);
  const errors = check(values);
  const back = () => setPlanned(undefined);
  return {
    values,
    set: (change, field) => {
      setValues((current) => ({ ...current, ...change }));
      if (field === refused?.field) setRefused(undefined);
    },
    message: (field) => (refused?.field === field ? refused.message : errors[field] && left.has(field) ? t(errors[field]) : undefined),
    leaveField: (field) => setLeft((current) => new Set(current).add(field)),
    valid: !Object.keys(errors).length && !refused,
    planned,
    submit: setPlanned,
    back,
    end: (how) => {
      if (how === "done") return onClose(true);
      ran.current ||= how === "failed";
      back();
    },
    refuse: (field, message) => {
      setRefused({ field, message });
      back();
    },
    leave: () => onClose(ran.current),
    form,
  };
}

type Lists = { [K in keyof ProxmoxAccessReads]?: ProxmoxAccessReads[K] };
export interface Choices {
  data?: Lists;
  failed: boolean;
  reload(): void;
}
/** The lists a form offers: it does not open without the `needed` ones, and one of the `wished` that cannot be read is left out. */
export function useChoices(read: ReadAccess, connection: string, needed: ReadonlyArray<keyof ProxmoxAccessReads>, wished: ReadonlyArray<keyof ProxmoxAccessReads> = []): Choices {
  const { data, failed, reload } = useResource<Lists>(async () => {
    const lists = await Promise.all([...needed.map(async (key) => [key, await read(connection, key)] as const), ...wished.map(async (key) => [key, await read(connection, key).catch(() => undefined)] as const)]);
    return Object.fromEntries(lists) as Lists;
  }, [connection]);
  return { data, failed, reload };
}

interface FormDialogProps<V> {
  title: string;
  state: FormState<V>;
  editing: boolean;
  /** What is typed can be sent. */
  ready: boolean;
  /** Options that are still being read; without it, the form has none. */
  choices?: Choices;
  /** What is typed may be sensitive: the dialog closes with no copy fading on the page. */
  secret?: boolean;
  onSubmit(): void;
  children: ReactNode;
}
export function FormDialog<V>({ title, state, editing, ready, choices, secret, onSubmit, children }: FormDialogProps<V>) {
  const { t } = useI18n();
  const formId = useId();
  const open = !choices || choices.data !== undefined;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) onSubmit();
  };
  return (
    <Dialog
      variant="wide"
      title={title}
      secret={secret}
      onClose={state.leave}
      footer={
        <>
          <Button onClick={state.leave}>{t("op.cancel")}</Button>
          {open ? (
            <Button type="submit" form={formId} variant="primary" disabled={!ready}>
              <ListChecks size={16} aria-hidden="true" />
              {t(editing ? "pve.update" : "pve.f.plan")}
            </Button>
          ) : null}
        </>
      }
    >
      {open ? (
        <form ref={state.form} id={formId} noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
          {children}
        </form>
      ) : choices.failed ? (
        <ErrorNote message={t("pve.ac.choicesError")} retryLabel={t("app.retry")} onRetry={choices.reload} />
      ) : (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
    </Dialog>
  );
}

interface TextFieldProps<V> {
  state: FormState<V>;
  /** Name of the value, and of the field in a refusal when they are not the same. */
  value: keyof V & string;
  field?: string;
  label: string;
  help?: string;
  type?: string;
  list?: string;
  placeholder?: string;
  autoComplete?: string;
}
export function TextField<V>({ state, value, field = value, label, help, ...input }: TextFieldProps<V>) {
  return (
    <Field label={label} help={help} error={state.message(field)} className="min-w-0">
      {(tie) => (
        <Input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          {...input}
          {...tie}
          name={field}
          value={state.values[value] as string}
          onChange={(event) => state.set({ [value]: event.target.value } as Partial<V>, field)}
          onBlur={() => state.leaveField(field)}
        />
      )}
    </Field>
  );
}

export function ExpiryFields<V extends Expiry>({ state }: { state: FormState<V> }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-2.5">
      <SwitchRow label={t("pve.ac.neverSwitch")} help={t("pve.ac.neverHelp")} checked={state.values.never} onCheckedChange={(never) => state.set({ never } as Partial<V>, "expire")} />
      {state.values.never ? null : <TextField state={state as unknown as FormState<Expiry>} value="day" field="expire" type="date" label={t("pve.ac.expireDay")} help={t("pve.ac.expireHelp")} />}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {children}
    </section>
  );
}

/** Each field that changes, with the present and the new value. */
export function ChangeTable({ plan }: { plan: AccessPlan }) {
  const { t, language } = useI18n();
  return (
    <Section title={t("pve.sg.changes")}>
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-rule text-ink-2">
            {["pve.sg.field", "pve.sg.current", "pve.sg.next"].map((key) => (
              <th key={key} scope="col" className="py-1.5 pr-3 font-medium last:pr-0">
                {t(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {plan.changes?.map(({ field, current, next }) => (
            <tr key={field} className="border-b border-rule align-top last:border-b-0">
              <th scope="row" className="py-2 pr-3 font-normal text-ink-2">
                {changeLabel(field, t)}
              </th>
              <td className="py-2 pr-3">{changeText(field, current, t, language)}</td>
              <td className="py-2 font-medium">{changeText(field, next, t, language)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
