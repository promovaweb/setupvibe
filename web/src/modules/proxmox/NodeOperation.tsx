/**
 * Plan, confirmation and result of a change in a node of Proxmox (spec 0106),
 * on the dialog of the storages. When the plan comes with a refusal the person
 * may accept, a confirmation adds the option to the request and another plan is
 * read, with the first one still on the screen. The restart and the shutdown
 * also wait for the name of the node typed again.
 */
import { useState, type ReactNode } from "react";
import { useOperation } from "../../components/operation/useOperation.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest } from "../../lib/types.ts";
import { TypedName } from "./ClusterOperation.tsx";
import { shownCommand } from "./disks.ts";
import { nodePlan, nodeRefusal, type NodePlan } from "./node.ts";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

/** What a run answers. */
export interface NodeRun {
  changed?: boolean;
  /** False when the end of the task was not seen. */
  followed?: boolean;
  pending?: number | null;
}

interface NodeOperationProps {
  title: string;
  request: OperationRequest;
  body(plan: NodePlan): ReactNode;
  /** The option that accepts the refusal of the plan, and its words. */
  allow?: { option: string; label: string; help: string };
  /** Name to type before confirming. */
  typed?: string;
  /** Text of the button, when it is not the usual one. */
  action?: string;
  destructive?: boolean;
  /** A plan without anything to send. */
  nothing?: string;
  done(run: NodeRun, plan: NodePlan | undefined): { text: string; more?: string };
  onEnd(end: StorageEnd, plan: NodePlan | undefined): void;
}

export function NodeOperation({ title, request, body, allow, typed, action, destructive, nothing = "pve.nd.nothing", done, onEnd }: NodeOperationProps) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [on, setOn] = useState(false);
  const ask: OperationRequest = allow && on ? { ...request, options: { ...request.options, [allow.option]: true } } : request;
  const op = useOperation(ask);
  const plan = nodePlan(op.planned);
  const asked = allow !== undefined && (on || Boolean(plan?.refusal));
  const replanning = op.phase === "planning" && op.planned?.status === "planned" && asked;
  const phase: StoragePhase =
    op.phase === "plan" || replanning ? (!plan ? "error" : plan.noop || plan.changes?.length === 0 ? "nothing" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message);
  const said = phase === "done" ? done((op.view?.result?.data ?? {}) as NodeRun, plan) : undefined;
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      words={{ allow: allow?.label ?? nothing, allowHelp: allow?.help ?? nothing, nothing }}
      command={shownCommand(ask)}
      message={nodeRefusal(answered, t)}
      done={said?.text}
      more={said?.more}
      destructive={destructive}
      action={action}
      force={asked ? { on, onChange: setOn } : undefined}
      gate={typed === undefined ? undefined : { ready: name.trim() === typed, field: <TypedName name={typed} value={name} onChange={setName} /> }}
      replanning={replanning}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled", plan)}
    >
      {phase === "plan" && plan ? body(plan) : undefined}
    </StorageOperationView>
  );
}
