/**
 * Plan, confirmation and result of a change in the firewall of Proxmox (spec
 * 0102), on the dialog of the storages. A change that may close port 8006 is
 * shown as refused, with a way to create the rule that is missing and a switch
 * that sends it anyway. A rule is only its position: when the list is no longer
 * the one that was read, nothing is sent, and closing reads it again.
 */
import { useState, type ReactNode } from "react";
import { CircleX, Plus } from "lucide-react";
import { useOperation } from "../../components/operation/useOperation.ts";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationRequest } from "../../lib/types.ts";
import { changesNothing, firewallPlan, isStaleMessage, managementScope, placeText, planNotes, reasonText, type FirewallPlan, type FirewallScope } from "./firewall.ts";
import { PlanWarning } from "./NetworkOperation.tsx";
import { StorageOperationView, type StorageEnd, type StoragePhase } from "./StorageOperation.tsx";

export const LOCKOUT_WORDS = { allow: "pve.fw.allow", allowHelp: "pve.fw.allowHelp", nothing: "pve.fw.nothing" };
export const FORCE_WORDS = { allow: "pve.fw.force", allowHelp: "pve.fw.forceHelp", nothing: "pve.fw.nothing" };

/** Why the change is refused as it is, and the rule that would let it through. */
export function FirewallLockout({ plan, onManagement }: { plan: FirewallPlan; onManagement?(scope: FirewallScope): void }) {
  const { t } = useI18n();
  if (!plan.managementCommand) return null;
  const reason = plan.management?.reason ? t("pve.fw.lockoutWhy", { reason: reasonText(plan.management.reason, t) }) : undefined;
  if (!plan.needsAllowLockout) {
    return (
      <PlanWarning>
        <span className="block">{t("pve.fw.lockoutLocal")}</span>
        {reason ? <span className="block">{reason}</span> : null}
      </PlanWarning>
    );
  }
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-error-line bg-error-soft px-4 py-3">
      <p className="flex items-start gap-2 font-semibold text-error">
        <CircleX size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        {t("pve.fw.refused")}
      </p>
      <p>{t("pve.fw.lockout")}</p>
      {reason ? <p className="text-sm text-ink-2">{reason}</p> : null}
      {onManagement ? (
        <Button onClick={() => onManagement(managementScope(plan.managementCommand))}>
          <Plus size={16} aria-hidden="true" />
          {t("pve.fw.createManagement")}
        </Button>
      ) : null}
    </div>
  );
}

export function FirewallNotices({ plan }: { plan: FirewallPlan }) {
  const { t } = useI18n();
  const notes = planNotes(plan, t);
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

/** Where what would go is used, or what could not be read to tell. */
export function FirewallInUse({ name, plan }: { name: string; plan: Pick<FirewallPlan, "usedBy" | "notRead"> }) {
  const { t } = useI18n();
  const used = plan.usedBy?.length ? plan.usedBy.map(({ place }) => place) : undefined;
  return (
    <>
      <p>{t(used ? "pve.fw.inUse" : "pve.fw.maybeUsed", { name })}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {(used ?? plan.notRead ?? []).map((place) => (
          <li key={place}>{placeText(place, t)}</li>
        ))}
      </ul>
    </>
  );
}

export interface FirewallOperationProps {
  title: string;
  request: OperationRequest;
  body(plan: FirewallPlan): ReactNode;
  done: string;
  destructive?: boolean;
  /** What the removal is of, for the places that use it. */
  name?: string;
  /** Option the extra confirmation sends: only the removal of an IP set with entries uses `force`. */
  sends?: "allow-lockout" | "force";
  /** Opens the form of the rule that lets in who manages the server. */
  onManagement?(scope: FirewallScope): void;
  onEnd(end: StorageEnd): void;
}

export function FirewallOperation({ title, request, body, done, destructive, name = "", sends = "allow-lockout", onManagement, onEnd }: FirewallOperationProps) {
  const { t } = useI18n();
  const [allow, setAllow] = useState(false);
  const ask: OperationRequest = allow ? { ...request, options: { ...request.options, [sends]: true } } : request;
  const op = useOperation(ask);
  const plan = firewallPlan(op.planned);
  const asked = Boolean(sends === "force" ? plan?.needsForce : plan?.needsAllowLockout);
  // The confirmation is part of the request, so turning it asks another plan: what was read stays on the screen.
  const replanning = op.phase === "planning" && op.planned?.status === "planned" && asked;
  const reading = op.phase === "plan" || replanning;
  const expect = request.options?.expect;
  const moved = reading && typeof expect === "string" && plan !== undefined && plan.digest !== expect;
  const inUse = reading && Boolean(plan?.usedBy?.length || plan?.notRead?.length);
  const phase: StoragePhase =
    moved || inUse ? "refused"
    : reading ? (changesNothing(plan) ? "nothing" : "plan")
    : op.phase === "starting" || op.phase === "running" ? "working"
    : op.phase !== "done" ? op.phase
    : op.view?.status === "succeeded" ? "done"
    : "failed";
  const answered = op.phase === "refused" ? op.planned?.result?.error?.message : (op.view?.result?.error?.message ?? op.error?.message);
  const stale = moved || (phase === "failed" && isStaleMessage(answered));
  const unchanged = (op.view?.result?.data as { changed?: boolean } | null | undefined)?.changed === false;
  // What was read is no longer there: the form goes too, and the section reads again.
  const end: StorageEnd = stale || phase === "done" ? "done" : phase === "failed" ? "failed" : "cancelled";
  return (
    <StorageOperationView
      title={title}
      phase={phase}
      words={sends === "force" ? FORCE_WORDS : LOCKOUT_WORDS}
      command={ask}
      message={answered}
      done={unchanged ? t("pve.fw.nothing") : done}
      destructive={destructive}
      force={asked ? { on: allow, onChange: setAllow } : undefined}
      replanning={replanning}
      seconds={op.seconds}
      onConfirm={() => op.confirm()}
      onRetry={op.retry}
      onClose={() => onEnd(end)}
    >
      {stale ? (
        <p>{t(expect ? "pve.fw.stale" : "pve.fw.staleItem")}</p>
      ) : inUse && plan ? (
        <FirewallInUse name={name} plan={plan} />
      ) : phase === "plan" && plan ? (
        <>
          <FirewallLockout plan={plan} onManagement={onManagement} />
          <FirewallNotices plan={plan} />
          {body(plan)}
        </>
      ) : undefined}
    </StorageOperationView>
  );
}
