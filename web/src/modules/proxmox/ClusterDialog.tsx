/**
 * The dialogs that create and change what the cluster of Proxmox has (spec
 * 0103, T030): the form of what was asked and, sent, its plan in its place. To
 * join a cluster is a guide: the web asks only for the plan and shows the
 * `pvecm add` to run on the node, which asks for the credential there.
 */
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxClusterOption, ProxmoxClusterOptionName, ProxmoxHaGroup, ProxmoxHaResource } from "../../lib/types.ts";
import { FormDialog, Section, TextField, useAccessForm } from "./AccessForm.tsx";
import { KEYBOARDS, LANGUAGES, optionsSetOptions, optionValues, validateCreate, validateJoin, validateOptions, type ClusterOptionValues, type CreateValues, type JoinValues } from "./cluster-form.ts";
import { createRequest, defaultText, joinRequest, optionsSetRequest, optionText, type ClusterPlaces, type ClusterPlan, type HaMove } from "./cluster.ts";
import { ClusterGroupForm, ClusterMoveForm, ClusterResourceForm, type ClusterFormProps } from "./ClusterForms.tsx";
import { ClusterChanges, ClusterNotes, ClusterOperation, Machines } from "./ClusterOperation.tsx";

/** What was asked of the section. */
export type ClusterAsk =
  | { action: "resource"; row?: ProxmoxHaResource; /** Machines that are already in the high availability. */ taken?: readonly number[] }
  | { action: "move"; move: HaMove; row: ProxmoxHaResource }
  | { action: "group"; row?: ProxmoxHaGroup }
  | { action: "options"; options: readonly ProxmoxClusterOption[] }
  | { action: "create" }
  | { action: "join" }
  | { action: "joinData" };

export interface ClusterDialogProps extends ClusterFormProps {
  ask: ClusterAsk;
  places: ClusterPlaces;
}

export function ClusterDialog({ ask, places, ...common }: ClusterDialogProps) {
  switch (ask.action) {
    case "resource": return <ClusterResourceForm {...common} places={places} row={ask.row} taken={ask.taken} />;
    case "move": return <ClusterMoveForm {...common} move={ask.move} row={ask.row} />;
    case "group": return <ClusterGroupForm {...common} row={ask.row} />;
    case "options": return <OptionsForm {...common} options={ask.options} />;
    case "create": return <CreateForm {...common} />;
    case "join": return <JoinForm {...common} />;
    case "joinData": return <JoinData {...common} />;
  }
}

/** The options in the order of the form, by subject; `description` closes it on its own line. */
const PARTS: ReadonlyArray<readonly [title: string, names: readonly ProxmoxClusterOptionName[]]> = [
  ["pve.clu.p.migration", ["migrationType", "migrationNetwork", "bwlimit", "haShutdownPolicy"]],
  ["pve.clu.p.interface", ["keyboard", "language", "console", "macPrefix"]],
  ["pve.clu.p.running", ["emailFrom", "httpProxy", "maxWorkers"]],
];
const LISTS: Partial<Record<ProxmoxClusterOptionName, readonly string[]>> = { keyboard: KEYBOARDS, language: LANGUAGES, console: ["html5", "vv", "xtermjs"], migrationType: ["secure", "insecure"], haShutdownPolicy: ["conditional", "failover", "freeze", "migrate"] };
const HELPED: readonly string[] = ["migrationType", "migrationNetwork", "bwlimit", "macPrefix", "emailFrom", "httpProxy", "haShutdownPolicy", "maxWorkers"];

function OptionsForm({ connection, options, onClose }: ClusterFormProps & { options: readonly ProxmoxClusterOption[] }) {
  const { t } = useI18n();
  const now = optionValues(options);
  const state = useAccessForm<ClusterOptionValues>(now, (values) => validateOptions(now, values), onClose);
  const { values, planned } = state;
  const title = t("pve.clu.editOptions");
  if (planned) return <ClusterOperation title={title} request={optionsSetRequest(connection, optionsSetOptions(now, planned) ?? {})} body={(plan) => <ClusterChanges plan={plan} />} done={t("pve.clu.done.options")} onEnd={state.end} />;
  const field = (name: ProxmoxClusterOptionName) => {
    const label = t(`pve.clu.o.${name}`);
    const help = HELPED.includes(name) ? t(`pve.clu.oh.${name}`) : undefined;
    const list = LISTS[name];
    if (!list) return <TextField key={name} state={state} value={name} label={label} help={help} />;
    const fallback = options.find((option) => option.name === name)?.default ?? "";
    return (
      <Field key={name} label={label} help={help} className={name === "console" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
        {(tie) => (
          <Select {...tie} name={name} value={values[name]} onChange={(event) => state.set({ [name]: event.target.value } as Partial<ClusterOptionValues>, name)}>
            <option value="">{t("pve.clu.useDefault", { value: optionText(name, defaultText(fallback, t), t) })}</option>
            {[...new Set([...list, ...(now[name] ? [now[name]] : [])])].map((value) => (
              <option key={value} value={value}>
                {optionText(name, value, t)}
              </option>
            ))}
          </Select>
        )}
      </Field>
    );
  };
  return (
    <FormDialog title={title} state={state} editing ready={state.valid && optionsSetOptions(now, values) !== undefined} onSubmit={() => state.submit(values)}>
      {PARTS.map(([part, names]) => (
        <Section key={part} title={t(part)}>
          <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">{names.map(field)}</div>
        </Section>
      ))}
      <TextField state={state} value="description" label={t("pve.clu.o.description")} help={t(now.description.includes("\n") ? "pve.clu.oh.descriptionLines" : "pve.clu.oh.description")} />
    </FormDialog>
  );
}

export function CreateBody({ plan }: { plan: ClusterPlan }) {
  const { t } = useI18n();
  return (
    <>
      <ClusterNotes notes={[t("pve.clu.w.create")]} />
      <Facts rows={[[t("pve.clu.clusterName"), plan.name], [t("pve.clu.node"), plan.node], [t("pve.clu.link"), plan.links?.length ? <span className="num">{plan.links.join(", ")}</span> : null]]} />
    </>
  );
}

function CreateForm({ connection, onClose }: ClusterFormProps) {
  const { t } = useI18n();
  const state = useAccessForm<CreateValues>({ name: "", link: "" }, validateCreate, onClose);
  const { values, planned } = state;
  const title = t("pve.clu.create");
  if (planned) {
    const name = planned.name.trim();
    return <ClusterOperation title={title} request={createRequest(connection, name, planned.link.trim())} guide={{ reason: t("pve.clu.r.create") }} typed={name} body={(plan) => <CreateBody plan={plan} />} done={t("pve.clu.done.create", { name })} onEnd={state.end} />;
  }
  return (
    <FormDialog title={title} state={state} editing={false} ready={state.valid} onSubmit={() => state.submit(values)}>
      <TextField state={state} value="name" label={t("pve.clu.clusterName")} help={t("pve.clu.clusterNameHelp")} />
      <TextField state={state} value="link" label={t("pve.clu.link")} help={t("pve.clu.linkHelp")} />
    </FormDialog>
  );
}

export function JoinBody({ plan }: { plan: ClusterPlan }) {
  const { t } = useI18n();
  return (
    <>
      <ClusterNotes notes={[t("pve.clu.w.joinEmpty", { name: plan.node ?? "" }), t("pve.clu.w.joinConfig"), t("pve.clu.w.joinDrop")]} />
      <Machines title={t("pve.clu.w.joinGuests")} guests={plan.guests ?? []} />
    </>
  );
}

function JoinForm({ connection, onClose }: ClusterFormProps) {
  const { t } = useI18n();
  const state = useAccessForm<JoinValues>({ hostname: "", fingerprint: "", link: "" }, validateJoin, onClose);
  const { values, planned } = state;
  const title = t("pve.clu.join");
  if (planned) return <ClusterOperation title={title} request={joinRequest(connection, planned.hostname.trim(), planned.fingerprint.trim(), planned.link.trim())} guide={{ reason: t("pve.clu.r.join"), always: true }} body={(plan) => <JoinBody plan={plan} />} done="" onEnd={state.end} />;
  return (
    <FormDialog title={title} state={state} editing={false} ready={state.valid} onSubmit={() => state.submit(values)}>
      <p className="text-sm text-ink-2">{t("pve.clu.joinFrom")}</p>
      <TextField state={state} value="hostname" label={t("pve.clu.hostname")} help={t("pve.clu.hostnameHelp")} />
      <TextField state={state} value="fingerprint" label={t("pve.clu.fingerprint")} help={t("pve.clu.fingerprintHelp")} />
      <TextField state={state} value="link" label={t("pve.clu.link")} help={t("pve.clu.linkHelp")} />
    </FormDialog>
  );
}

/** What another server needs to join this cluster; nothing is changed here. */
function JoinData({ connection, read, onClose }: ClusterFormProps) {
  const { t } = useI18n();
  const { data, failed, reload } = useResource(async () => (await read(connection, "cluster/join-info")).join, [connection]);
  const close = () => onClose(false);
  const value = (label: string, text: string | null) => <Section title={label}>{text ? <CopyCommand command={text} label={label} /> : <p className="text-sm text-ink-2">{t("pve.clu.joinMissing")}</p>}</Section>;
  return (
    <Dialog variant="wide" title={t("pve.clu.joinData")} onClose={close} footer={<Button variant="primary" onClick={close}>{t("op.close")}</Button>}>
      {data ? (
        <div className="flex flex-col gap-4">
          <p className="text-ink-2">{t("pve.clu.joinIntro")}</p>
          {value(t("pve.clu.hostname"), data.address)}
          {value(t("pve.clu.fingerprint"), data.fingerprint)}
          <p className="text-sm text-ink-2">{t("pve.clu.joinNode", { name: data.node })}</p>
        </div>
      ) : failed ? (
        <ErrorNote message={t("pve.clu.joinError")} retryLabel={t("app.retry")} onRetry={reload} />
      ) : (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      )}
    </Dialog>
  );
}
