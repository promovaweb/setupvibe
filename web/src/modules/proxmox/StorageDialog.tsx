/**
 * Form of a defined storage (spec 0100, T030): it creates one of the seven
 * types, with only the fields and the contents of the chosen one, or changes
 * the one in `row`, where only what is different is sent.
 *
 * The password leaves the state of the form as it is sent and waits in a ref
 * for the confirmation; a form that comes back asks for it again.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ListChecks } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { Switch, SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxStorageCreated, ProxmoxStorageDefinition, ProxmoxStorageField } from "../../lib/types.ts";
import { PlanWarning } from "./NetworkOperation.tsx";
import { RadioCards } from "./RadioCards.tsx";
import {
  contentName, contentsText, fieldText, fieldValue, KINDS, newStorage, nodesText, NOTED, shownFields, SMB_VERSIONS, storageBody, storageSetRequest, storageValues, takesPassword, TYPES, validateStorage, warningLines, withContent,
  type StoragePlan, type StorageValues,
} from "./storage.ts";
import { CALLS, StorageCreation, StorageOperation, type StorageCalls, type StorageEnd } from "./StorageOperation.tsx";

interface StorageDialogProps {
  connection: string;
  /** Nodes a storage may be limited to. */
  nodes: readonly string[];
  /** Names that are in use. */
  taken: readonly string[];
  /** The storage to change; without it, the form creates one. */
  row?: ProxmoxStorageDefinition;
  onClose(changed: boolean): void;
  /** Values the form opens with, over the ones it starts from; never the password. */
  initial?: Partial<Omit<StorageValues, "password">>;
  calls?: StorageCalls;
}

const PLACEHOLDERS: Partial<Record<ProxmoxStorageField, string>> = {
  path: "/mnt/dados", server: "192.0.2.5", export: "/volume1/pve", share: "pve", datastore: "backups", namespace: "lab/web", mountOptions: "vers=4.2", vgname: "pve", thinpool: "data", pool: "rpool/data", pruneBackups: "keep-last=3,keep-daily=7",
};
const HELPED: readonly ProxmoxStorageField[] = ["server", "fingerprint", "pruneBackups", "mountOptions"];

/** Several of a list, one toggle each; the error and the help are tied to the group. */
function ToggleList({ label, help, error, options, value, onToggle }: { label: string; help: string; error?: string; options: ReadonlyArray<{ value: string; label: string; note?: string }>; value: readonly string[]; onToggle(value: string, on: boolean): void }) {
  const id = useId();
  return (
    <div role="group" aria-label={label} aria-describedby={id} className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <ul className={`relative rounded-md border ${error ? "border-error" : "border-rule-strong"}`}>
        {options.map((option) => (
          <li key={option.value} className="relative border-b border-rule last:border-b-0">
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well pointer-coarse:min-h-11">
              <Switch size="sm" aria-label={option.label} checked={value.includes(option.value)} onCheckedChange={(on) => onToggle(option.value, on)} />
              <span className="min-w-0 flex-1 wrap-anywhere">{option.label}</span>
              {option.note ? <span className="shrink-0 text-ink-2">{option.note}</span> : null}
            </label>
          </li>
        ))}
      </ul>
      <p id={id} className={`text-sm ${error ? "text-error" : "text-ink-2"}`}>
        {error ?? help}
      </p>
    </div>
  );
}

export function StorageDialog({ connection, nodes, taken, row, onClose, initial, calls = CALLS }: StorageDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<StorageValues>(() => ({ ...(row ? storageValues(row) : newStorage(initial?.type)), ...initial, password: "" }));
  // A field says what is wrong once it was left.
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [refused, setRefused] = useState<{ field: string; message: string }>();
  const [planned, setPlanned] = useState<StorageValues>();
  const [again, setAgain] = useState(false);
  const secret = useRef<string | undefined>(undefined);
  /** A run that failed may have changed something: leaving the form reads the storages again. */
  const ran = useRef(false);

  // A closed dialog keeps no password.
  useEffect(() => () => void (secret.current = undefined), []);
  useEffect(() => {
    if (refused && !planned) form.current?.querySelector<HTMLElement>(`[name="${refused.field}"]`)?.focus();
  }, [refused, planned]);

  const { type } = values;
  const rules = TYPES[type];
  const errors = validateStorage(values, taken, row);
  const request = row && storageSetRequest(connection, row, values);
  const ready = !Object.keys(errors).length && !refused && (!row || request !== undefined || values.password !== "");

  const back = () => {
    secret.current = undefined;
    setPlanned(undefined);
  };
  const end = (how: StorageEnd) => {
    if (how === "done") return onClose(true);
    ran.current ||= how === "failed";
    back();
  };

  if (planned) {
    const changesPassword = secret.current !== undefined;
    if (row) {
      return (
        <StorageOperation
          title={t("pve.sg.changeOf", { name: row.name })}
          connection={connection}
          name={row.name}
          request={storageSetRequest(connection, row, planned)}
          secret={secret}
          body={(plan) => <ChangeBody plan={plan} password={changesPassword} />}
          done={t("pve.sg.changed", { name: row.name })}
          onEnd={end}
          calls={calls}
        />
      );
    }
    const storage = storageBody(planned);
    return (
      <StorageCreation
        title={t("pve.sg.createOf", { name: storage.name })}
        connection={connection}
        storage={storage}
        secret={secret}
        body={(plan) => <CreationBody plan={plan} />}
        done={t("pve.sg.created", { name: storage.name })}
        more={t("pve.sg.createdMore")}
        onField={(field, message) => {
          if (!["name", "content", "nodes", ...rules.fixed, ...shownFields(planned), ...(takesPassword(type) ? ["password"] : [])].includes(field)) return false;
          setRefused({ field, message });
          back();
          return true;
        }}
        onEnd={end}
        calls={calls}
      />
    );
  }

  const set = (change: Partial<StorageValues>, field?: string) => {
    setValues((current) => ({ ...current, ...change }));
    if (field === refused?.field) setRefused(undefined);
  };
  const leaveField = (field: string) => setLeft((current) => new Set(current).add(field));
  const message = (field: string) => (refused?.field === field ? refused.message : errors[field] && left.has(field) ? t(errors[field].key, errors[field].values) : undefined);
  const leave = () => onClose(ran.current);

  const own = (field: ProxmoxStorageField) => {
    const help = field === "username" ? t(`pve.sg.h.username.${type}`) : HELPED.includes(field) ? t(`pve.sg.h.${field}`) : undefined;
    const value = values.fields[field] ?? "";
    const change = (next: string) => set({ fields: { ...values.fields, [field]: next } }, field);
    return (
      <Field key={field} label={fieldText(field, t)} help={help} error={message(field)} className={field === "fingerprint" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
        {(tie) =>
          field === "smbVersion" ? (
            <Select {...tie} name={field} value={value || "default"} onChange={(event) => change(event.target.value)}>
              {SMB_VERSIONS.map((version) => (
                <option key={version} value={version}>
                  {fieldValue(field, version, t)}
                </option>
              ))}
            </Select>
          ) : (
            <Input {...tie} name={field} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={PLACEHOLDERS[field]} value={value} onChange={(event) => change(event.target.value)} onBlur={() => leaveField(field)} />
          )
        }
      </Field>
    );
  };
  const password = (
    <Field key="password" label={t(row ? "pve.sg.f.newPassword" : "pve.sg.f.password")} help={again ? t("pve.sg.h.again") : row ? t("pve.sg.h.keepPassword") : undefined} error={message("password")} className="min-w-0">
      {(tie) => <Input {...tie} name="password" type="password" autoComplete="new-password" value={values.password} onChange={(event) => set({ password: event.target.value }, "password")} onBlur={() => (again && !values.password ? undefined : leaveField("password"))} />}
    </Field>
  );
  // A CIFS without a user takes neither here: the user and its password would have to go together.
  const guest = row?.type === "cifs" && !row.fields.username;
  const optional = shownFields(values).filter((field) => field !== "pruneBackups" && !(guest && field === "username"));
  const contents = [...rules.contents, ...values.contents.filter((content) => !rules.contents.includes(content))];
  const places = [...new Set([...nodes, ...values.nodes])];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    secret.current = values.password || undefined;
    setAgain(values.password !== "");
    setValues((current) => ({ ...current, password: "" }));
    setPlanned({ ...values, password: "" });
  };
  return (
    <Dialog
      variant="wide"
      title={row ? t("pve.sg.editOf", { name: row.name }) : t("pve.sg.new")}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!ready}>
            <ListChecks size={16} aria-hidden="true" />
            {t(row ? "pve.update" : "pve.f.plan")}
          </Button>
        </>
      }
    >
      <form ref={form} id={formId} noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-4">
        {row ? (
          <div className="flex flex-col gap-2">
            <Facts rows={[[t("pve.type"), t(`pve.sg.type.${type}`)], ...rules.fixed.map((field) => [fieldText(field, t), values.fields[field]] as const)]} />
            <p className="text-sm text-ink-2">{t("pve.sg.fixed")}</p>
          </div>
        ) : (
          <>
            <RadioCards
              pairs
              label={t("pve.sg.kind")}
              value={type}
              options={KINDS.map((value) => ({ value, label: t(`pve.sg.type.${value}`), help: t(`pve.sg.kind.${value}`) }))}
              onChange={(next) => {
                setLeft(new Set());
                setRefused(undefined);
                setAgain(false);
                // What both types have stays, such as the server.
                set({ type: next, contents: [...TYPES[next].defaults], password: "" });
              }}
            />
            <Field label={t("pve.sg.name")} help={t("pve.sg.nameHelp")} error={message("name")} className="min-w-0">
              {(tie) => <Input {...tie} name="name" autoComplete="off" autoCapitalize="none" spellCheck={false} value={values.name} onChange={(event) => set({ name: event.target.value }, "name")} onBlur={() => leaveField("name")} />}
            </Field>
          </>
        )}
        {!row && NOTED.includes(type) ? <PlanWarning>{t(`pve.sg.note.${type}`)}</PlanWarning> : null}
        {!row || optional.length || (takesPassword(type) && !guest) ? (
          <div className="grid gap-x-4 gap-y-2.5 sm:grid-cols-2">
            {row ? null : rules.fixed.map(own)}
            {optional.includes("username") ? own("username") : null}
            {takesPassword(type) && !guest ? password : null}
            {optional.filter((field) => field !== "username").map(own)}
          </div>
        ) : null}
        {guest ? <p className="text-sm text-ink-2">{t("pve.sg.guestAccess")}</p> : null}
        <ToggleList
          label={t("pve.sg.contents")}
          help={t("pve.sg.contentsHelp")}
          error={message("content")}
          options={contents.map((content) => ({ value: content, label: contentName(content, t), note: rules.defaults.includes(content) ? t("pve.sg.default") : undefined }))}
          value={values.contents}
          onToggle={(content, on) => {
            leaveField("content");
            set({ contents: withContent(values.contents, content, on) }, "content");
          }}
        />
        {shownFields(values).includes("pruneBackups") ? own("pruneBackups") : null}
        {row?.system ? null : (
          <>
            <SwitchRow label={t("pve.sg.everyNode")} help={t("pve.sg.everyNodeHelp")} checked={values.everyNode} onCheckedChange={(everyNode) => set({ everyNode }, "nodes")} />
            {values.everyNode ? null : (
              <ToggleList
                label={t("pve.sg.nodes")}
                help={t("pve.sg.nodesHelp")}
                error={message("nodes")}
                options={places.map((node) => ({ value: node, label: node }))}
                value={values.nodes}
                onToggle={(node, on) => {
                  leaveField("nodes");
                  set({ nodes: on ? [...values.nodes, node] : values.nodes.filter((name) => name !== node) }, "nodes");
                }}
              />
            )}
          </>
        )}
        <SwitchRow label={t("pve.sg.enabled")} help={t(row?.system ? "pve.sg.enabledSystem" : "pve.sg.enabledHelp")} checked={values.enabled} disabled={row?.system} onCheckedChange={(enabled) => set({ enabled })} />
      </form>
    </Dialog>
  );
}

function CreationBody({ plan }: { plan: ProxmoxStorageCreated["plan"] }) {
  const { t } = useI18n();
  const fields = (Object.keys(plan.fields) as ProxmoxStorageField[]).filter((field) => plan.fields[field]);
  return (
    <>
      {NOTED.includes(plan.type) ? <PlanWarning>{t(`pve.sg.note.${plan.type}`)}</PlanWarning> : null}
      {plan.warning ? <PlanWarning>{plan.warning}</PlanWarning> : null}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">{t("pve.sg.values")}</h3>
        <Facts
          rows={[
            [t("pve.type"), t(`pve.sg.type.${plan.type}`)],
            ...fields.map((field) => [fieldText(field, t), fieldValue(field, plan.fields[field], t)] as const),
            ...(takesPassword(plan.type) ? [[t("pve.sg.f.password"), t(plan.password ? "pve.sg.passwordSet" : "pve.sg.passwordNone")] as const] : []),
            [t("pve.sg.contents"), contentsText(plan.content, t)],
            [t("pve.sg.nodes"), nodesText(plan.nodes, t)],
            [t("pve.sg.state"), t(plan.enabled ? "pve.sg.on" : "pve.sg.off")],
          ]}
        />
      </section>
    </>
  );
}

function ChangeBody({ plan, password }: { plan: StoragePlan; password: boolean }) {
  const { t } = useI18n();
  return (
    <>
      {warningLines(plan.warning, t).map((line) => (
        <PlanWarning key={line}>{line}</PlanWarning>
      ))}
      {plan.changes?.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{t("pve.sg.changes")}</h3>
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
              {plan.changes.map(({ field, current, next }) => (
                <tr key={field} className="border-b border-rule align-top last:border-b-0">
                  <th scope="row" className="py-2 pr-3 font-normal text-ink-2">{fieldText(field, t)}</th>
                  <td className="py-2 pr-3">{fieldValue(field, current, t)}</td>
                  <td className="py-2 font-medium">{fieldValue(field, next, t)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      {password ? <p>{t("pve.sg.passwordChanges")}</p> : null}
    </>
  );
}
