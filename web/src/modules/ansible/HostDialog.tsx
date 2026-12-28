/** The form of a machine of an environment (spec 0109, T040): name, address, user, port and groups. Changing one sends only what is different. */
import { useState } from "react";
import { Switch } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { AnsibleHost } from "../../lib/types.ts";
import { checkAddress, checkHost, checkPort, checkUser, targetOptions, type Target } from "./ansible.ts";
import { AnsibleOperation } from "./AnsibleOperation.tsx";
import { FormDialog, TextField, useForm } from "./form.tsx";

interface HostDialogProps {
  target: Target;
  groups: readonly string[];
  /** The machine to change; without it, the form adds one. */
  host?: AnsibleHost & { /** Groups the machine is written in; the ones above come by them. */ direct?: string[] };
  /** Group the new machine starts in. */
  group?: string;
  onClose(changed: boolean): void;
}

const text = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : "");

export function HostDialog({ target, groups, host, group, onClose }: HostDialogProps) {
  const { t } = useI18n();
  const [planned, setPlanned] = useState(false);
  const start = { name: host?.name ?? "", address: text(host?.address), user: text(host?.user), port: text(host?.port) };
  const before = host ? (host.direct ?? host.groups) : [];
  const [chosen, setChosen] = useState<readonly string[]>(host ? before : group ? [group] : []);
  // A value that exists is changed, never emptied: the commands have no way to take one out.
  const form = useForm(start, (values) => ({
    name: host ? undefined : checkHost(values.name),
    address: checkAddress(values.address, start.address === ""),
    user: checkUser(values.user, start.user === ""),
    port: checkPort(values.port, start.port === ""),
  }));
  const { values } = form;
  const changed = Object.fromEntries((["address", "user", "port"] as const).filter((field) => values[field] !== start[field]).map((field) => [field, values[field]]));
  const entered = chosen.filter((name) => !before.includes(name));
  const left = before.filter((name) => !chosen.includes(name));
  const options = { ...changed, ...(entered.length ? { group: entered.join("\n") } : {}), ...(left.length ? { "remove-group": left.join("\n") } : {}) };
  const homeless = Boolean(before.length && !chosen.length);
  const title = host ? t("ans.f.editHost", { name: host.name }) : t("ans.newHost");

  if (planned) {
    return (
      <AnsibleOperation
        ask={{ title, locked: true, request: { command: ["ansible", "host", host ? "set" : "add"], args: [values.name], options: { ...targetOptions(target), ...options } }, done: t("ans.d.hostSaved", { name: values.name }) }}
        onBack={() => setPlanned(false)}
        onClose={onClose}
      />
    );
  }
  return (
    <FormDialog title={title} ready={form.valid && !homeless && (!host || Object.keys(options).length > 0)} onSubmit={() => setPlanned(true)} onClose={() => onClose(false)}>
      {host ? null : <TextField form={form} name="name" label={t("ans.f.name")} help={t("ans.f.hostHelp")} />}
      <TextField form={form} name="address" label={t("ans.address")} help={t("ans.f.addressHelp")} />
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <TextField form={form} name="user" label={t("ans.user")} help={t("ans.f.optional")} />
        <TextField form={form} name="port" label={t("ans.port")} help={t("ans.f.optional")} inputMode="numeric" />
      </div>
      <fieldset className="flex min-w-0 flex-col gap-1" aria-describedby={homeless ? "ans-homeless" : undefined}>
        <legend className="mb-1 text-sm font-medium">{t("ans.f.inGroups")}</legend>
        {groups.length ? (
          <div className="grid max-h-48 gap-x-6 overflow-y-auto rounded-md border border-rule px-3 py-1.5 sm:grid-cols-2">
            {groups.map((name) => (
              <label key={name} className="flex min-h-9 cursor-pointer items-center justify-between gap-3 text-sm">
                <span className="font-mono text-code wrap-anywhere">{name}</span>
                <Switch size="sm" aria-label={name} checked={chosen.includes(name)} onCheckedChange={(on) => setChosen(on ? [...chosen, name] : chosen.filter((entry) => entry !== name))} />
              </label>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-2">{t("ans.f.noGroups")}</p>
        )}
        {homeless ? (
          <p id="ans-homeless" role="alert" className="text-sm text-error">
            {t("ans.f.oneGroup")}
          </p>
        ) : null}
      </fieldset>
    </FormDialog>
  );
}
