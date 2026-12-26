/**
 * Removal of a backup (spec 0092, T037), confirmed by its volume typed. A
 * protected backup never gets here: its buttons are disabled in the list and
 * in the detail, with the reason beside them.
 */
import { useMemo } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackup } from "../../lib/types.ts";
import { backupRemoveRequest, taskLines } from "./model.ts";

interface BackupRemoveDialogProps {
  connection: string;
  backup: Pick<ProxmoxBackup, "volid">;
  /** Name of the guest of the backup. */
  name: string;
  onClose(changed: boolean): void;
}

export function BackupRemoveDialog({ connection, backup, name, onClose }: BackupRemoveDialogProps) {
  const { t } = useI18n();
  const { volid } = backup;
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.bk.removeOf", { name }),
      request: backupRemoveRequest(connection, volid),
      warning: t("pve.bk.removeLoss"),
      destructive: true,
      confirmName: { expected: volid, label: t("pve.bk.type"), help: t("pve.bk.typeHelp", { id: volid }) },
      done: t("pve.bk.removed"),
      summary: (view) => taskLines(view, t),
    }),
    [connection, volid, name, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}
