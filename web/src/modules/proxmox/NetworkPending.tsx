/**
 * What waits to be applied on a node (spec 0099, T031), over its table: the
 * difference and the two ways out of it, each with its own plan. When the
 * connection cannot tell what is pending, it says so and offers neither.
 */
import { useMemo, useState } from "react";
import { Check, CircleHelp, TriangleAlert, Undo2 } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxNodeNetwork } from "../../lib/types.ts";
import { networkOutcome, networkPendingRequest, type Translate } from "./network.ts";
import { NetworkDifference } from "./NetworkDifference.tsx";
import { NetworkOperation, PlanWarning, type NetworkAsk } from "./NetworkOperation.tsx";

type PendingAction = "apply" | "revert";

interface NetworkPendingProps {
  connection: string;
  state: ProxmoxNodeNetwork;
  /** A run ended: the section reads the network again. */
  onChanged(): void;
}

export function pendingAsk(action: PendingAction, connection: string, { node, management }: ProxmoxNodeNetwork, t: Translate): NetworkAsk {
  const apply = action === "apply";
  return {
    title: t(apply ? "pve.nw.applyOf" : "pve.nw.revertOf", { node }),
    node,
    locked: true,
    managementUnknown: !management.length,
    request: networkPendingRequest(action, connection, node),
    body: (plan) => (
      <>
        <PlanWarning>{t(apply ? "pve.nw.applyWarn" : "pve.nw.revertWarn", { node })}</PlanWarning>
        {plan.pending ? <NetworkDifference node={node} text={plan.pending} /> : null}
      </>
    ),
    done: t(apply ? "pve.nw.applied" : "pve.nw.reverted", { node }),
    lines: (view) => {
      const { network } = networkOutcome(view);
      if (!apply || network === undefined) return [];
      return network === null ? [t("pve.nw.appliedUnread")] : network.pending ? [t("pve.nw.appliedMore")] : [];
    },
  };
}

function PendingDialog({ action, connection, state, onClose }: { action: PendingAction; connection: string; state: ProxmoxNodeNetwork; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const ask = useMemo(() => pendingAsk(action, connection, state, t), [action, connection, state, t]);
  return <NetworkOperation ask={ask} onClose={onClose} />;
}

export function NetworkPending({ connection, state, onChanged }: NetworkPendingProps) {
  const { t } = useI18n();
  const [action, setAction] = useState<PendingAction>();
  const { node, pending, pendingKnown } = state;
  const dialog = action ? (
    <PendingDialog
      action={action}
      connection={connection}
      state={state}
      onClose={(changed) => {
        setAction(undefined);
        if (changed) onChanged();
      }}
    />
  ) : null;
  if (!pendingKnown) {
    return (
      <Alert role="note">
        <CircleHelp aria-hidden="true" />
        <AlertDescription>{t("pve.nw.unknown", { node })}</AlertDescription>
      </Alert>
    );
  }
  if (pending === null) {
    return (
      <>
        <p className="text-sm text-ink-2">{t("pve.nw.noPending")}</p>
        {dialog}
      </>
    );
  }
  return (
    <div className="flex flex-col gap-3 rounded-md border border-warn-line bg-warn-soft p-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="flex min-w-0 flex-1 basis-60 items-start gap-2 text-sm text-warn">
          <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t("pve.nw.diffBody")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setAction("revert")}>
            <Undo2 size={16} aria-hidden="true" />
            {t("pve.nw.revert")}
          </Button>
          <Button variant="primary" onClick={() => setAction("apply")}>
            <Check size={16} aria-hidden="true" />
            {t("pve.nw.apply")}
          </Button>
        </div>
      </div>
      <NetworkDifference node={node} text={pending} />
      {dialog}
    </div>
  );
}
