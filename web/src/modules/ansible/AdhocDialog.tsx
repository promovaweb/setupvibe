/** One command on the machines of an environment, with no playbook (spec 0110, T036): where, the module and its arguments, and the same plan of a playbook. */
import { useState } from "react";
import { useI18n } from "../../lib/i18n.tsx";
import { CALLS, checkModule, checkTimeout, NO_PLACES, scopeOf, targetOptions, type AnsibleCalls, type Target } from "./ansible.ts";
import { FormDialog, ScopeField, TextField, useForm } from "./form.tsx";
import { readPlaces, useRead } from "./parts.tsx";
import { MoreOptions } from "./RunDialog.tsx";
import { RunLaunch } from "./RunLaunch.tsx";

export interface AdhocValues {
  scope: string;
  module: string;
  args: string;
  timeout: string;
}

export function AdhocDialog({ target, calls = CALLS, initial, onClose }: { target: Target; calls?: AnsibleCalls; initial?: Partial<AdhocValues>; onClose(): void }) {
  const { t } = useI18n();
  const [planning, setPlanning] = useState(false);
  const places = useRead(() => readPlaces(calls, target), [target.project, target.environment]);
  const form = useForm<AdhocValues>({ scope: "group:all", module: "command", args: "", timeout: "", ...initial }, (values) => ({
    module: checkModule(values.module.trim()),
    // This module is the command itself: without one there is nothing to run.
    args: values.module.trim() === "command" && !values.args.trim() ? "ans.v.required" : undefined,
    timeout: checkTimeout(values.timeout.trim()),
  }));
  const { values } = form;
  const title = t("ans.r.adhocIn", { env: target.environment });
  if (planning) {
    const module = values.module.trim();
    const args = values.args.trim();
    const timeout = values.timeout.trim();
    return (
      <RunLaunch
        title={title}
        request={{ command: ["ansible", "adhoc"], args: [scopeOf(values.scope).name], options: { ...targetOptions(target), module, ...(args ? { args } : {}), ...(timeout ? { timeout } : {}) } }}
        expected={{ target, kind: "adhoc", file: module }}
        calls={calls}
        confirmLabel={t("ans.p.run")}
        onBack={(field) => {
          if (field === "args") form.set({ args: "" });
          setPlanning(false);
        }}
        onClose={onClose}
      />
    );
  }
  return (
    <FormDialog title={title} ready={form.valid} onSubmit={() => setPlanning(true)} onClose={onClose}>
      <p className="text-ink-2">{t("ans.r.adhocIntro")}</p>
      <ScopeField label={t("ans.r.where")} value={values.scope} places={places.data ?? NO_PLACES} onChange={(scope) => form.set({ scope })} />
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[1fr_2fr]">
        <TextField form={form} name="module" label={t("ans.r.module")} help={t("ans.r.moduleHelp")} />
        <TextField form={form} name="args" label={t("ans.r.args")} help={t("ans.r.argsHelp")} />
      </div>
      <MoreOptions open={values.timeout !== ""}>
        <TextField form={form} name="timeout" label={t("ans.r.timeout")} help={t("ans.r.timeoutHelp")} inputMode="numeric" />
      </MoreOptions>
    </FormDialog>
  );
}
