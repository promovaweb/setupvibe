/**
 * Dialogs for Docker Swarm node mutations and token rotation (spec 0114,
 * AC-025, AC-027, NFR-001, NFR-002).
 *
 * Every mutation goes through `POST /api/v1/operations` via `useOperation`:
 * shows the plan, warnings and tasks to evict before confirmation, requires
 * typing the exact node hostname for drain, demote and remove, and handles
 * 409 `plan_mismatch` by explaining the change and offering to plan again.
 */
import { useState } from "react";
import { CircleCheck, CircleX, ListChecks, LoaderCircle, Play, Plus, RefreshCw, Terminal, Trash2, TriangleAlert } from "lucide-react";
import { useApp } from "../../app/state.tsx";
import { useOperation } from "../../components/operation/useOperation.ts";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine, planSteps } from "../../lib/operations.ts";
import type { DockerNodeAvailability, DockerNodeTask, DockerSwarmNode, OperationRequest } from "../../lib/types.ts";
import "./swarm-messages.ts";

export interface SwarmOperationDialogProps {
  title: string;
  request: OperationRequest;
  warning?: string;
  destructive?: boolean;
  alert?: boolean;
  /** When set, the user must type this exact name before confirming. */
  requireConfirmName?: string;
  onBack?(): void;
  onClose(changed: boolean): void;
}

export function SwarmOperationDialog({
  title,
  request,
  warning,
  destructive,
  alert,
  requireConfirmName,
  onBack,
  onClose,
}: SwarmOperationDialogProps) {
  const { t } = useI18n();
  const { system } = useApp();
  const op = useOperation(request);
  const [typedName, setTypedName] = useState("");

  const edition = system?.edition ?? "";
  const command = commandLine(edition, request);
  const steps = planSteps(op.planned);
  const working = op.phase === "starting" || op.phase === "running";
  const isMismatch = op.phase === "error" && op.error?.status === 409 && op.error?.code === "plan_mismatch";
  const succeeded = op.phase === "done" && op.view?.status === "succeeded";
  const nameMatches = !requireConfirmName || typedName.trim() === requireConfirmName;

  const planData = op.planned?.plan?.data as
    | { warnings?: unknown; tasks_to_evict?: unknown; plan?: { warnings?: unknown; tasks_to_evict?: unknown } }
    | undefined;
  const rawWarnings = planData?.warnings ?? planData?.plan?.warnings;
  const planWarnings: string[] = Array.isArray(rawWarnings)
    ? rawWarnings.filter((item): item is string => typeof item === "string" && item.length > 0)
    : [];
  const rawTasks = planData?.tasks_to_evict ?? planData?.plan?.tasks_to_evict;
  const tasksToEvict: DockerNodeTask[] = Array.isArray(rawTasks) ? (rawTasks as DockerNodeTask[]) : [];

  const close = () => {
    if (!working) onClose(op.phase === "done" && succeeded);
  };

  const footer =
    op.phase === "plan" ? (
      <>
        {onBack ? <Button onClick={onBack}>{t("dk.sw.backToForm")}</Button> : null}
        <Button onClick={close}>{t("op.cancel")}</Button>
        <Button
          variant={destructive || alert ? "danger" : "primary"}
          disabled={!nameMatches}
          onClick={() => op.confirm()}
        >
          {destructive || alert ? <TriangleAlert size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          {t(destructive ? "op.confirmRemoval" : "op.confirm")}
        </Button>
      </>
    ) : isMismatch ? (
      <>
        <Button onClick={close}>{t("op.cancel")}</Button>
        <Button
          variant="primary"
          onClick={() => {
            setTypedName("");
            op.retry();
          }}
        >
          <RefreshCw size={16} aria-hidden="true" />
          {t("dk.sw.planAgain")}
        </Button>
      </>
    ) : working ? (
      <Button disabled>
        <LoaderCircle size={16} aria-hidden="true" className="spinner" />
        {t("op.runningLabel")}
      </Button>
    ) : (
      <Button variant="primary" onClick={close}>
        {t("op.close")}
      </Button>
    );

  return (
    <Dialog
      variant="wide"
      role={destructive || alert ? "alertdialog" : "dialog"}
      title={title}
      onClose={close}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        {op.phase === "planning" ? (
          <div role="status" aria-busy="true" className="flex flex-col gap-2">
            <p className="text-ink-2">{t("op.planning")}</p>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : null}

        {op.phase === "plan" ? (
          <>
            {warning ? (
              <p role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="min-w-0">{warning}</span>
              </p>
            ) : null}
            {planWarnings.map((item) => (
              <p key={item} role="note" className="flex items-start gap-2 rounded-md border border-warn-line bg-warn-soft px-3 py-2 text-sm text-warn">
                <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="min-w-0">{item}</span>
              </p>
            ))}
            {tasksToEvict.length ? (
              <section className="flex flex-col gap-1.5 rounded-md border border-rule bg-well p-3">
                <h3 className="text-sm font-medium text-ink">
                  {t("dk.sw.node.tasksEvicted", { count: tasksToEvict.length })}
                </h3>
                <ul className="flex flex-wrap gap-2 text-xs">
                  {tasksToEvict.map((task) => (
                    <li key={task.id} className="rounded-sm border border-rule bg-raised px-2 py-0.5 font-mono">
                      {task.replica}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <section aria-label={t("op.plan")} className="flex flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                <ListChecks size={14} aria-hidden="true" />
                {t("op.plan")}
              </h3>
              {steps.length ? (
                <ol className="flex flex-col gap-1">
                  {steps.map((step, index) => (
                    <li key={step.id} className="flex items-baseline gap-2 text-sm">
                      <span className="num text-xs font-semibold text-ink-2">{index + 1}.</span>
                      <span className="min-w-0 break-words">{step.description ?? step.id}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-ink-2">{t("op.nothing")}</p>
              )}
            </section>
            {requireConfirmName ? (
              <Field label={t("dk.sw.node.typeName", { name: requireConfirmName })} help={t("dk.sw.node.typeNameHelp")}>
                {(props) => (
                  <Input
                    {...props}
                    value={typedName}
                    placeholder={requireConfirmName}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(event) => setTypedName(event.target.value)}
                  />
                )}
              </Field>
            ) : null}
            <section className="flex flex-col gap-1">
              <h3 className="flex items-center gap-1.5 text-sm font-medium text-ink-2">
                <Terminal size={14} aria-hidden="true" />
                {t("op.command")}
              </h3>
              <CopyCommand command={command} label={t("op.command")} />
            </section>
          </>
        ) : null}

        {working ? (
          <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-ink-2">
            <LoaderCircle size={16} aria-hidden="true" className="spinner shrink-0" />
            <span>{t("op.running")}</span>
          </div>
        ) : null}

        {op.phase === "done" ? (
          <div
            role="status"
            data-result={succeeded ? "ok" : "error"}
            className={`flex flex-col gap-2 rounded-lg border px-4 py-3 ${
              succeeded ? "border-ok-line bg-ok-soft text-ok" : "border-error-line bg-error-soft text-error"
            }`}
          >
            <p className="flex items-center gap-2 font-semibold">
              {succeeded ? <CircleCheck size={18} aria-hidden="true" /> : <CircleX size={18} aria-hidden="true" />}
              {succeeded ? t("op.succeeded") : op.view?.result?.error?.message ?? t("op.failed", { code: op.view?.exit_code ?? "?" })}
            </p>
          </div>
        ) : null}

        {op.phase === "refused" ? (
          <div role="alert" className="flex flex-col gap-2 rounded-lg border border-error-line bg-error-soft px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-error">
              <CircleX size={18} aria-hidden="true" className="shrink-0" />
              {t("op.refused")}
            </p>
            {op.planned?.result?.error?.message ? <p className="text-sm break-words">{op.planned.result.error.message}</p> : null}
            <CopyCommand command={command} label={t("op.command")} />
          </div>
        ) : null}

        {isMismatch ? (
          <div role="alert" className="flex flex-col gap-2 rounded-lg border border-warn-line bg-warn-soft px-4 py-3">
            <p className="flex items-center gap-2 font-semibold text-warn">
              <TriangleAlert size={18} aria-hidden="true" className="shrink-0" />
              {t("dk.sw.planMismatch")}
            </p>
            {op.error?.message ? <p className="text-sm text-ink-2">{op.error.message}</p> : null}
          </div>
        ) : op.phase === "error" ? (
          <ErrorNote message={t("op.error")} hint={op.error?.message || undefined} retryLabel={t("app.retry")} onRetry={op.retry} />
        ) : null}
      </div>
    </Dialog>
  );
}

const AVAILABILITIES: readonly DockerNodeAvailability[] = ["active", "pause", "drain"];

/** Dialog to choose a new availability (active, pause, drain) and confirm its plan. */
export function NodeAvailabilityDialog({ node, onClose }: { node: DockerSwarmNode; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<DockerNodeAvailability>(node.availability);
  const [planning, setPlanning] = useState(false);

  if (planning) {
    const isDrain = selected === "drain";
    return (
      <SwarmOperationDialog
        title={t("dk.sw.node.availabilityTitle", { name: node.hostname })}
        request={{
          command: ["docker", "node", "availability"],
          args: [node.id, selected],
          options: isDrain ? { "confirm-name": node.hostname } : {},
        }}
        alert={isDrain}
        requireConfirmName={isDrain ? node.hostname : undefined}
        onBack={() => setPlanning(false)}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog
      title={t("dk.sw.node.availabilityTitle", { name: node.hostname })}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button variant="primary" disabled={selected === node.availability} onClick={() => setPlanning(true)}>
            <ListChecks size={16} aria-hidden="true" />
            {t("dk.sw.plan")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-ink-2">{t("dk.sw.node.availabilityHelp")}</p>
        <div role="radiogroup" aria-label={t("dk.c.availability")} className="flex flex-col gap-2">
          {AVAILABILITIES.map((value) => {
            const active = selected === value;
            return (
              <label
                key={value}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors ${
                  active ? "border-accent bg-well" : "border-rule bg-raised hover:border-rule-strong"
                }`}
              >
                <input
                  type="radio"
                  name="node-availability"
                  value={value}
                  checked={active}
                  onChange={() => setSelected(value)}
                  className="mt-1"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-ink">
                    {t(`dk.sw.avail.${value}`)} ({value})
                  </span>
                  <span className="text-xs text-ink-2">{t(`dk.sw.node.avail.${value}Desc`)}</span>
                </span>
              </label>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}

/** Dialog to promote a worker or demote a manager (demote requires typed hostname). */
export function NodeRoleDialog({
  node,
  action,
  onClose,
}: {
  node: DockerSwarmNode;
  action: "promote" | "demote";
  onClose(changed: boolean): void;
}) {
  const { t } = useI18n();
  const isDemote = action === "demote";
  return (
    <SwarmOperationDialog
      title={t(isDemote ? "dk.sw.node.demoteTitle" : "dk.sw.node.promoteTitle", { name: node.hostname })}
      request={{
        command: ["docker", "node", action],
        args: [node.id],
        options: isDemote ? { "confirm-name": node.hostname } : {},
      }}
      alert={isDemote}
      requireConfirmName={isDemote ? node.hostname : undefined}
      onClose={onClose}
    />
  );
}

/** Dialog to add or remove node labels with plan confirmation. */
export function NodeLabelsDialog({ node, onClose }: { node: DockerSwarmNode; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");
  const [pending, setPending] = useState<{ kind: "add"; key: string; value: string } | { kind: "remove"; key: string }>();
  const entries = Object.entries(node.labels);

  if (pending) {
    return (
      <SwarmOperationDialog
        title={
          pending.kind === "add"
            ? t("dk.sw.node.labelAddTitle", { name: node.hostname })
            : t("dk.sw.node.labelRemoveTitle", { key: pending.key, name: node.hostname })
        }
        request={{
          command: ["docker", "node", "label", pending.kind],
          args: pending.kind === "add" ? [node.id, `${pending.key}=${pending.value}`] : [node.id, pending.key],
          options: {},
        }}
        onBack={() => setPending(undefined)}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog
      variant="wide"
      title={t("dk.sw.node.labelsTitle", { name: node.hostname })}
      onClose={() => onClose(false)}
      footer={<Button onClick={() => onClose(false)}>{t("op.close")}</Button>}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-ink-2">{t("dk.sw.node.labels")}</h3>
          {entries.length ? (
            <ul className="flex flex-col divide-y divide-rule rounded-lg border border-rule">
              {entries.map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="font-mono break-all">
                    {k}={v}
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => setPending({ kind: "remove", key: k })}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    {t("dk.sw.node.act.removeLabel")}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{t("dk.sw.node.noLabels")}</p>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 border-t border-rule pt-4 sm:grid-cols-2">
          <Field label={t("dk.sw.node.labelKey")} reserve={false}>
            {(props) => <Input {...props} value={key} placeholder="zone" onChange={(e) => setKey(e.target.value)} />}
          </Field>
          <Field label={t("dk.sw.node.labelValue")} reserve={false}>
            {(props) => <Input {...props} value={value} placeholder="br-sp" onChange={(e) => setValue(e.target.value)} />}
          </Field>
        </div>
        <div className="flex justify-end">
          <Button
            variant="primary"
            disabled={!key.trim()}
            onClick={() => setPending({ kind: "add", key: key.trim(), value: value.trim() })}
          >
            <Plus size={16} aria-hidden="true" />
            {t("dk.sw.node.act.addLabel")}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/** Dialog to remove a down worker node with typed hostname confirmation. */
export function NodeRemoveDialog({ node, onClose }: { node: DockerSwarmNode; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  return (
    <SwarmOperationDialog
      title={t("dk.sw.node.removeTitle", { name: node.hostname })}
      request={{
        command: ["docker", "node", "remove"],
        args: [node.id],
        options: { "confirm-name": node.hostname },
      }}
      destructive
      requireConfirmName={node.hostname}
      onClose={onClose}
    />
  );
}
