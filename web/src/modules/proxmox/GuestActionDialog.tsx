/**
 * Plan, confirmation and outcome of a power action on a VM or a container
 * (spec 0090, T046), over the operation dialog of every module. Stopping by
 * force cuts the power, so it asks the id of the guest typed. The outcome
 * brings what Proxmox answered: the UPID, the end of the task and the state
 * the guest is in now.
 */
import { useMemo } from "react";
import { CirclePause, CirclePlay, CircleStop, OctagonX, Play, RotateCw, type LucideIcon } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { OperationView } from "../../lib/types.ts";
import { guestStateKey, type GuestAction } from "./model.ts";

export const ACTION_ICONS: Record<GuestAction, LucideIcon> = { start: Play, shutdown: CircleStop, reboot: RotateCw, suspend: CirclePause, resume: CirclePlay, stop: OctagonX };

export interface GuestAsk {
  connection: string;
  vmid: number;
  name: string;
  action: GuestAction;
}

interface GuestActionDialogProps extends GuestAsk {
  onClose(changed: boolean): void;
}

export function GuestActionDialog({ connection, vmid, name, action, onClose }: GuestActionDialogProps) {
  const { t } = useI18n();
  const ask = useMemo<OperationAsk>(() => {
    const id = String(vmid);
    const force = action === "stop";
    const summary = (view: OperationView): string[] => {
      const data = view.result?.data as { plan?: { status?: string }; changed?: boolean; upid?: string | null; exitStatus?: string | null; status?: string } | null | undefined;
      if (!data) return [];
      const before = data.plan?.status;
      const after = data.status;
      return [
        ...(data.changed === false ? [t("pve.r.unchanged")] : []),
        ...(data.upid ? [`UPID: ${data.upid}`, t("pve.r.task", { status: data.exitStatus ?? t("pve.r.taskRunning") })] : []),
        ...(after ? [before && before !== after ? t("pve.r.changed", { before: t(guestStateKey(before)), after: t(guestStateKey(after)) }) : t("pve.r.state", { state: t(guestStateKey(after)) })] : []),
      ];
    };
    return {
      title: t("pve.op.title", { action: t(`pve.a.${action}`), name, id }),
      request: { command: ["proxmox", "guest", action], args: [id], options: { connection, ...(force ? { confirm: id } : {}) }, ...(force ? {} : { fixed: ["--yes"] }) },
      ...(force ? { warning: t("pve.w.stop"), alert: true, confirmName: { expected: id, label: t("pve.w.stopType"), help: t("pve.w.stopTypeHelp", { id, name }) } } : {}),
      done: t(`pve.done.${action}`, { name }),
      summary,
    };
  }, [connection, vmid, name, action, t]);
  // The UPID is one long word: it may break anywhere, so a phone never scrolls sideways.
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={onClose} />
    </div>
  );
}
