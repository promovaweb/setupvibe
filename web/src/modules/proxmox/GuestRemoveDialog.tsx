/**
 * The two removals of a guest (spec 0091, T037): a snapshot, confirmed by
 * its name, and the VM or container itself, confirmed by its id, with the
 * choice to clean what refers to it. Both say what is lost before the button
 * is released.
 */
import { useMemo, useState } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuest } from "../../lib/types.ts";
import { guestRemoveRequest, snapshotRequest, taskLines } from "./model.ts";

interface GuestRemoveDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuest, "vmid" | "name" | "type">;
  /** Name of the snapshot to delete; without it, the guest is what goes away. */
  snapshot?: string;
  /** `removed` is true only when Proxmox confirmed the removal. */
  onClose(changed: boolean, removed: boolean): void;
}

export function GuestRemoveDialog({ connection, guest, snapshot, onClose }: GuestRemoveDialogProps) {
  const { t } = useI18n();
  const [purge, setPurge] = useState(false);
  const { vmid, name, type } = guest;
  const ask = useMemo<OperationAsk>(() => {
    const summary: OperationAsk["summary"] = (view) => taskLines(view, t);
    if (snapshot !== undefined) {
      return {
        title: t("pve.sn.removeTitle", { snapshot }),
        request: snapshotRequest("remove", connection, vmid, snapshot),
        warning: t("pve.sn.removeLoss", { snapshot, name }),
        destructive: true,
        confirmName: { expected: snapshot, label: t("pve.sn.type"), help: t("pve.sn.typeHelp", { snapshot }) },
        done: t("pve.sn.removed", { snapshot }),
        summary,
      };
    }
    const id = String(vmid);
    return {
      title: t("pve.op.title", { action: t("pve.rm.action"), name, id }),
      request: guestRemoveRequest(connection, vmid, purge),
      warning: t(`pve.rm.loss.${type}`, { name }),
      destructive: true,
      planOption: { label: t(`pve.rm.purge.${type}`), help: t("pve.rm.purgeHelp"), checked: purge, onChange: setPurge },
      confirmName: { expected: id, label: t("pve.w.stopType"), help: t("pve.w.stopTypeHelp", { id, name }) },
      done: t("pve.rm.done", { name }),
      summary,
    };
  }, [connection, vmid, name, type, snapshot, purge, t]);
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed, view) => onClose(changed, view?.status === "succeeded")} />
    </div>
  );
}
