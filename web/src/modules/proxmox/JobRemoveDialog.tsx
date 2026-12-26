/**
 * Removal of a backup job (spec 0093, T039), confirmed by its id typed. It
 * names the machines that lose this automatic backup and says that the
 * backups already made stay.
 */
import { useMemo } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackupJob } from "../../lib/types.ts";
import type { LoadJob } from "./JobList.tsx";
import { guestNames, jobRemoveRequest, taskLines } from "./model.ts";

interface JobRemoveDialogProps {
  connection: string;
  job: Pick<ProxmoxBackupJob, "id">;
  onClose(changed: boolean): void;
  load?: LoadJob;
}

export function JobRemoveDialog({ connection, job, onClose, load = api.proxmoxBackupJob }: JobRemoveDialogProps) {
  const { t } = useI18n();
  const { id } = job;
  const detail = useResource(() => load(connection, id), [connection, id]);
  // Until the machines are read, and when they cannot be, the loss is told without their names.
  const guests = detail.data?.job.guests;
  const loss = !guests ? t("pve.jb.removeLossAny") : guests.length ? t("pve.jb.removeLoss", { names: guestNames(guests, t, 30) }) : t("pve.jb.coversNone");
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.jb.remove"),
      request: jobRemoveRequest(connection, id),
      warning: `${loss} ${t("pve.jb.removeKept")}`,
      destructive: true,
      confirmName: { expected: id, label: t("pve.jb.type"), help: t("pve.bk.typeHelp", { id }) },
      done: t("pve.jb.removed"),
      summary: (view) => taskLines(view, t),
    }),
    [connection, id, loss, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}
