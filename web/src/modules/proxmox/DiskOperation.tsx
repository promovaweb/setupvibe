/**
 * Plan, confirmation and result of a write to a disk or to a pool (spec 0105),
 * on the dialog of the storages. Every plan names each disk by its path, model,
 * serial number and size, and says when one of them has no serial number to be
 * checked. What cannot be undone waits for the path or the name typed again.
 */
import { useState, type ReactNode } from "react";
import { useOperation } from "../../components/operation/useOperation.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest, ProxmoxDiskIdentity } from "../../lib/types.ts";
import { ClusterNotes, RootCommand, TypedName } from "./ClusterOperation.tsx";
import { diskPlan, diskRefusal, planNotes, shownCommand, type DiskPlan } from "./disks.ts";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

/** The warnings of a plan, before anything else; `check` are the disks whose serial number the service compares. */
export function DiskNotes({ plan, check = [], first = [] }: { plan: DiskPlan; check?: readonly ProxmoxDiskIdentity[]; first?: readonly string[] }) {
  const { t } = useI18n();
  return <ClusterNotes notes={[...first, ...planNotes(plan.warning, t), ...check.filter((disk) => !disk.serial).map((disk) => t("pve.dk.noCheck", { path: disk.path }))]} />;
}

/** Why the plan was refused, with the machines when they are the reason. */
export function DiskRefusal({ message }: { message: string | undefined }) {
  const { t } = useI18n();
  const { text, machines } = diskRefusal(message, t);
  return (
    <>
      <p>{text}</p>
      {machines ? (
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {machines.map((machine) => (
            <li key={machine}>{machine}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/** A write only root@pam itself does: the line for the node takes the place of the button. */
export function NodeCommand({ node, command }: { node: string; command: string }) {
  const { t } = useI18n();
  return <RootCommand refused plan={{ node, command }} reason={t("pve.dk.rootOnly")} />;
}

interface DiskOperationProps {
  title: string;
  request: OperationRequest;
  /** What the person reads before confirming; the notes are part of it. */
  body(plan: DiskPlan): ReactNode;
  /** The line for the node, when the plan comes with what this connection cannot do. */
  command?: string;
  /** Path or name to type before confirming. */
  typed?: string;
  /** Text of the button, when it is not the usual one. */
  action?: string;
  destructive?: boolean;
  done: string;
  onEnd(end: StorageEnd): void;
}

export function DiskOperation({ title, request, body, command, typed, action, destructive, done, onEnd }: DiskOperationProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const op = useOperation(request);
  const plan = diskPlan(op.planned);
  const guided = command !== undefined && Boolean(plan?.refusal);
  const phase: StoragePhase =
    op.phase === "plan" ? (!plan ? "error" : guided ? "guide" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message);
  // A refusal may come from a disk that changed, and the line of the node may have run meanwhile: leaving them reads the server again.
  const end: StorageEnd = phase === "done" || phase === "guide" ? "done" : phase === "failed" || phase === "refused" ? "failed" : "cancelled";
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      command={shownCommand(request)}
      message={diskRefusal(answered, t).text}
      done={done}
      destructive={destructive}
      action={action}
      gate={typed === undefined ? undefined : { ready: name.trim() === typed, field: <TypedName name={typed} value={name} onChange={setName} /> }}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(end)}
    >
      {phase === "refused" ? (
        <DiskRefusal message={answered} />
      ) : (phase === "plan" || phase === "guide") && plan ? (
        <>
          {body(plan)}
          {phase === "guide" ? <NodeCommand node={plan.node} command={command!} /> : null}
        </>
      ) : undefined}
    </StorageOperationView>
  );
}
