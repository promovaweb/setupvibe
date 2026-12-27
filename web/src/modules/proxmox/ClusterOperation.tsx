/**
 * Plan, confirmation and result of a change in the cluster of Proxmox (spec
 * 0103), on the dialog of the storages. What this connection cannot do comes in
 * the plan with a refusal and the line that does it on the node, which takes the
 * place of the confirmation. To create a cluster and to remove a node, the
 * person types the name before the button turns on.
 */
import { useState, type ReactNode } from "react";
import { CircleX, Info } from "lucide-react";
import { useOperation } from "../../components/operation/useOperation.ts";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { clusterPlan, defaultText, machineName, optionText, planNotes, refusalText, resourceText, type ClusterPlan } from "./cluster.ts";
import type { Translate } from "./network.ts";
import { PlanWarning } from "./NetworkOperation.tsx";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

const WORDS = { allow: "pve.clu.nothing", allowHelp: "pve.clu.nothing", nothing: "pve.clu.nothing" };

/** The warnings of a plan, each in its own line. */
export function ClusterNotes({ notes }: { notes: readonly string[] }) {
  if (!notes.length) return null;
  return (
    <PlanWarning>
      {notes.map((note) => (
        <span key={note} className="block">
          {note}
        </span>
      ))}
    </PlanWarning>
  );
}

export function Machines({ title, guests }: { title: string; guests: NonNullable<ClusterPlan["guests"]> }) {
  if (!guests.length) return null;
  return (
    <Section title={title}>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {guests.map((guest) => (
          <li key={guest.vmid}>{machineName(guest)}</li>
        ))}
      </ul>
    </Section>
  );
}

/** What is done on the node, by its line. `refused` is for what another connection could do; without it, nobody does it by the web. */
export function RootCommand({ plan, reason, refused }: { plan: ClusterPlan; reason: string; refused?: boolean }) {
  const { t } = useI18n();
  const Icon = refused ? CircleX : Info;
  return (
    <>
      <div role={refused ? "alert" : "note"} className={refused ? "rounded-lg border border-error-line bg-error-soft px-4 py-3" : "rounded-lg border border-rule bg-well px-4 py-3"}>
        <p className="flex items-start gap-2">
          <Icon size={18} aria-hidden="true" className={refused ? "mt-0.5 shrink-0 text-error" : "mt-0.5 shrink-0 text-ink-2"} />
          {reason}
        </p>
      </div>
      {plan.command ? (
        <Section title={t("pve.clu.r.run", { name: plan.node ?? "" })}>
          <CopyCommand command={plan.command} label={t("pve.clu.r.run", { name: plan.node ?? "" })} />
        </Section>
      ) : null}
    </>
  );
}

const LABELS: Record<string, string> = { state: "pve.clu.requested", group: "pve.clu.group", maxRestart: "pve.clu.maxRestart", maxRelocate: "pve.clu.maxRelocate", comment: "pve.clu.comment", nodes: "pve.clu.nodes", restricted: "pve.clu.restricted", nofailback: "pve.clu.nofailback" };
function valueText(field: string, value: string | null, t: Translate): string {
  if (value === null) return LABELS[field] ? t("pve.sg.none") : t("pve.clu.isDefault");
  if (field === "state") return resourceText(value, t);
  if (field === "restricted" || field === "nofailback") return t(value === "yes" ? "pve.clu.yes" : "pve.clu.no");
  return LABELS[field] ? value : optionText(field, defaultText(value, t), t);
}

/** Each field that changes, with the present and the new value. */
export function ClusterChanges({ plan }: { plan: ClusterPlan }) {
  const { t } = useI18n();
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
                {t(LABELS[field] ?? `pve.clu.o.${field}`)}
              </th>
              <td className="py-2 pr-3">{valueText(field, current, t)}</td>
              <td className="py-2 font-medium">{valueText(field, next, t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

/** The name typed again, before what cannot be undone. */
export function TypedName({ name, value, onChange }: { name: string; value: string; onChange(value: string): void }) {
  const { t } = useI18n();
  return (
    <Field label={t("pve.clu.typeName", { name })} reserve={false}>
      {(tie) => <Input {...tie} autoComplete="off" autoCapitalize="none" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}

export interface ClusterOperationProps {
  title: string;
  request: OperationRequest;
  body(plan: ClusterPlan): ReactNode;
  /** In place of the confirmation: always, for what the web never sends, or when the plan comes with a refusal. */
  guide?: { reason: string; always?: boolean };
  /** Name to type before confirming. */
  typed?: string;
  /** A refusal with a better form than its message. */
  refusal?(message: string | undefined): ReactNode;
  done: string;
  destructive?: boolean;
  onEnd(end: StorageEnd): void;
}

export function ClusterOperation({ title, request, body, guide, typed, refusal, done, destructive, onEnd }: ClusterOperationProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const op = useOperation(request);
  const plan = clusterPlan(op.planned);
  const guided = guide !== undefined && (guide.always || Boolean(plan?.refusal));
  const phase: StoragePhase =
    op.phase === "plan" ? (guided ? "guide" : plan?.changes?.length === 0 ? "nothing" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message);
  const unchanged = (op.view?.result?.data as { changed?: boolean } | null | undefined)?.changed === false;
  // The line of a guide may have run on the node meanwhile: leaving it reads the server again.
  const end: StorageEnd = phase === "done" || phase === "guide" ? "done" : phase === "failed" ? "failed" : "cancelled";
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      words={WORDS}
      command={request}
      message={refusalText(answered, t)}
      done={unchanged ? t("pve.clu.nothing") : done}
      destructive={destructive}
      gate={typed === undefined ? undefined : { ready: name.trim() === typed, field: <TypedName name={typed} value={name} onChange={setName} /> }}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(end)}
    >
      {phase === "refused" ? (
        refusal?.(answered)
      ) : (phase === "plan" || phase === "guide") && plan ? (
        <>
          <ClusterNotes notes={guide ? [] : planNotes(plan.warning, t)} />
          {body(plan)}
          {phase === "guide" && guide ? <RootCommand plan={plan} reason={guide.reason} refused={!guide.always} /> : null}
        </>
      ) : undefined}
    </StorageOperationView>
  );
}
