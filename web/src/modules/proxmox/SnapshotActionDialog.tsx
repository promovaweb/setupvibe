/**
 * Going back to a snapshot (spec 0091, T036): the loss the plan announces,
 * the name of the snapshot typed and then the plan, the run and the state
 * the guest is in now.
 *
 * The loss is the `warning` of the plan. The operation dialog does not hand
 * its plan over, so the warning comes from a dry run of the same request;
 * until it answers, and if it fails, the sentence of this action is shown,
 * so the button is never released without a loss in sight.
 */
import { useMemo } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { plan } from "../../lib/operations.ts";
import type { OperationRequest, OperationView } from "../../lib/types.ts";
import { planField, snapshotRequest, taskLines } from "./model.ts";

interface SnapshotActionDialogProps {
  connection: string;
  vmid: number;
  /** Name of the guest. */
  name: string;
  snapshot: string;
  onClose(changed: boolean): void;
  /** The dry run that brings the warning; the stories give their own. */
  readPlan?(request: OperationRequest): Promise<OperationView>;
}

export function SnapshotActionDialog({ connection, vmid, name, snapshot, onClose, readPlan = plan }: SnapshotActionDialogProps) {
  const { t } = useI18n();
  const warning = useResource(async () => planField(await readPlan(snapshotRequest("rollback", connection, vmid, snapshot)), "warning"), [connection, vmid, snapshot]).data;
  // The command writes in English: the loss it always announces has its translation, and any other is shown as it came.
  const known = `Everything that changed after "${snapshot}" will be lost.`;
  const loss = typeof warning === "string" && warning && warning !== known ? warning : t("pve.sn.rollbackLoss", { snapshot });
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.sn.rollbackTitle", { name, snapshot }),
      request: snapshotRequest("rollback", connection, vmid, snapshot),
      warning: loss,
      alert: true,
      confirmName: { expected: snapshot, label: t("pve.sn.type"), help: t("pve.sn.typeHelp", { snapshot }) },
      done: t("pve.sn.rolledBack", { name, snapshot }),
      summary: (view) => taskLines(view, t),
    }),
    [connection, vmid, name, snapshot, loss, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={onClose} />
    </div>
  );
}
