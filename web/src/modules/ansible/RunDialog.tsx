/**
 * Simulate and run a playbook (spec 0110, T036): the form, which asks only
 * the environment and keeps the rest under "More options", and the plan. A
 * secret refused by the service is taken out of the form, and what is typed
 * here never goes to the address or to the state of the browser.
 */
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Field, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest } from "../../lib/types.ts";
import { CALLS, checkTimeout, checkVariables, lineList, targetOptions, type AnsibleCalls, type Target } from "./ansible.ts";
import { FormDialog, TextField, useForm } from "./form.tsx";
import { useRead } from "./parts.tsx";
import { RunLaunch } from "./RunLaunch.tsx";

export type RunMode = "run" | "simulate";
export interface RunValues {
  environment: string;
  limit: string;
  tags: string;
  skipTags: string;
  vars: string;
  startAt: string;
  timeout: string;
  diff: boolean;
}

const words = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))].join("\n");
/** The options of the command: only what was filled in. */
export function runOptions(mode: RunMode, project: string, values: RunValues): NonNullable<OperationRequest["options"]> {
  const filled = {
    limit: values.limit.split(/[\s,]+/).filter(Boolean).join(","),
    tag: words(values.tags),
    "skip-tag": words(values.skipTags),
    var: lineList(values.vars).join("\n"),
    "start-at": values.startAt,
    timeout: values.timeout.trim(),
  };
  return { ...targetOptions({ project, environment: values.environment }), ...Object.fromEntries(Object.entries(filled).filter(([, value]) => value !== "")), ...(mode === "run" && values.diff ? { diff: true as const } : {}) };
}

/** What a run of the history was asked with, to ask it again. */
export function valuesOf(options: Record<string, unknown>): Partial<RunValues> {
  const list = (value: unknown) => (Array.isArray(value) ? value.join(", ") : "");
  return {
    limit: typeof options.limit === "string" ? options.limit : "",
    tags: list(options.tags),
    skipTags: list(options.skipTags),
    vars: Object.entries((options.vars as Record<string, string>) ?? {}).map(([name, value]) => `${name}=${value}`).join("\n"),
    startAt: typeof options.startAt === "string" ? options.startAt : "",
    diff: options.diff === true,
  };
}

/** What few people need, closed until they ask; an error in it opens it. */
export function MoreOptions({ open, children }: { open?: boolean; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <details className="group min-w-0" open={open || undefined}>
      <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-sm text-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
        {t("ans.r.more")}
        <ChevronDown size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 pt-3">{children}</div>
    </details>
  );
}

interface RunDialogProps {
  mode: RunMode;
  target: Target;
  file: string;
  calls?: AnsibleCalls;
  /** What to start from, when a run is asked again. */
  initial?: Partial<RunValues>;
  onClose(): void;
}

export function RunDialog({ mode, target, file, calls = CALLS, initial, onClose }: RunDialogProps) {
  const { t } = useI18n();
  const [planning, setPlanning] = useState(false);
  const form = useForm<RunValues>({ environment: target.environment, limit: "", tags: "", skipTags: "", vars: "", startAt: "", timeout: "", diff: false, ...initial }, (values) => ({ vars: checkVariables(values.vars), timeout: checkTimeout(values.timeout.trim()) }));
  const { values } = form;
  const project = useRead(() => calls.read(target.project, "project"), [target.project]);
  const playbook = useRead(() => calls.read(target.project, "playbook", { file, env: values.environment }), [target.project, file, values.environment]);
  const environments = project.data?.project.environments.map((entry) => entry.name) ?? [target.environment];
  const tasks = [...new Set((playbook.data?.tasks ?? []).map((task) => task.name))];
  const title = t(mode === "run" ? "ans.r.runOf" : "ans.r.simulateOf", { file });
  if (planning) {
    return (
      <RunLaunch
        title={title}
        request={{ command: ["ansible", "playbook", mode], args: [file], options: runOptions(mode, target.project, values) }}
        expected={{ target: { project: target.project, environment: values.environment }, kind: mode, file }}
        calls={calls}
        confirmLabel={t(mode === "run" ? "ans.p.run" : "ans.p.simulate")}
        onBack={(field) => {
          if (field === "var") form.set({ vars: "" });
          setPlanning(false);
        }}
        onClose={onClose}
      />
    );
  }
  const typed = Boolean(values.limit || values.tags || values.skipTags || values.vars || values.startAt || values.timeout);
  return (
    <FormDialog title={title} ready={form.valid} onSubmit={() => setPlanning(true)} onClose={onClose}>
      <p className="text-ink-2">{t(mode === "run" ? "ans.r.runIntro" : "ans.r.simulateIntro")}</p>
      <Field label={t("ans.environment")} reserve={false}>
        {(tie) => (
          <Select {...tie} name="environment" value={values.environment} onChange={(event) => form.set({ environment: event.target.value, startAt: "" })}>
            {environments.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <MoreOptions open={typed}>
        <TextField form={form} name="limit" label={t("ans.r.limit")} help={t("ans.r.limitHelp")} />
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <TextField form={form} name="tags" label={t("ans.r.tags")} help={t("ans.r.commas")} />
          <TextField form={form} name="skipTags" label={t("ans.r.skipTags")} help={t("ans.r.commas")} />
        </div>
        <Field label={t("ans.r.vars")} help={t("ans.r.varsHelp")} error={form.message("vars")}>
          {(tie) => (
            <textarea
              {...tie}
              name="vars"
              rows={3}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={values.vars}
              onChange={(event) => form.set({ vars: event.target.value })}
              onBlur={() => form.leave("vars")}
              className="w-full min-w-0 rounded-md border border-rule-strong bg-paper px-3 py-2 font-mono text-code text-ink outline-2 -outline-offset-2 outline-transparent hover:bg-paper-2 focus-visible:outline-focus aria-invalid:border-error"
            />
          )}
        </Field>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label={t("ans.r.startAt")} help={t("ans.r.startAtHelp")} className="min-w-0">
            {(tie) => (
              <Select {...tie} name="startAt" value={values.startAt} onChange={(event) => form.set({ startAt: event.target.value })}>
                <option value="">{t("ans.r.startAtFirst")}</option>
                {(values.startAt && !tasks.includes(values.startAt) ? [values.startAt, ...tasks] : tasks).map((task) => (
                  <option key={task} value={task}>
                    {task}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <TextField form={form} name="timeout" label={t("ans.r.timeout")} help={t("ans.r.timeoutHelp")} inputMode="numeric" />
        </div>
        {mode === "run" ? <SwitchRow label={t("ans.r.diff")} checked={values.diff} onCheckedChange={(diff) => form.set({ diff })} /> : null}
      </MoreOptions>
    </FormDialog>
  );
}

/** The run again on the machines that failed: there is nothing to fill in, only the plan to read. */
export function RetryDialog({ run, calls = CALLS, onClose }: { run: { id: string; project: string; environment: string; kind: "run" | "simulate"; target: string }; calls?: AnsibleCalls; onClose(): void }) {
  const { t } = useI18n();
  return (
    <RunLaunch
      title={t("ans.r.retryOf", { file: run.target })}
      request={{ command: ["ansible", "playbook", "retry"], args: [run.id], options: {} }}
      expected={{ target: { project: run.project, environment: run.environment }, kind: run.kind, file: run.target }}
      calls={calls}
      confirmLabel={t(run.kind === "run" ? "ans.p.run" : "ans.p.simulate")}
      onClose={onClose}
    />
  );
}
