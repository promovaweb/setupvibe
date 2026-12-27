/** What an old use left on a disk is erased (spec 0105, T031): the path is typed again before the button turns on. By an API token Proxmox refuses it, so the plan ends in the line to run on the node. */
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxDisk } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { wipeCommand, wipeRequest, type DiskPlan } from "./disks.ts";
import { PartitionList } from "./DiskDetail.tsx";
import { DiskNotes, DiskOperation } from "./DiskOperation.tsx";
import { DiskWhoList } from "./DiskParts.tsx";

export function WipeBody({ plan }: { plan: DiskPlan }) {
  const { t } = useI18n();
  const disk = plan.disk;
  if (!disk) return null;
  return (
    <>
      <DiskNotes plan={plan} check={[disk]} />
      <Section title={`${t("pve.dk.disk")}, ${plan.node}`}>
        <DiskWhoList disks={[disk]} />
      </Section>
      {disk.partitions.length ? (
        <Section title={t("pve.dk.partitions")}>
          <PartitionList disk={disk} />
        </Section>
      ) : null}
    </>
  );
}

interface DiskWipeDialogProps {
  connection: string;
  disk: ProxmoxDisk;
  onClose(changed: boolean): void;
}

export function DiskWipeDialog({ connection, disk, onClose }: DiskWipeDialogProps) {
  const { t } = useI18n();
  return (
    <DiskOperation
      title={t("pve.dk.t.wipe", { path: disk.path })}
      request={wipeRequest(connection, disk)}
      body={(plan) => <WipeBody plan={plan} />}
      command={wipeCommand(disk)}
      typed={disk.path}
      action={t("pve.dk.wipeNow")}
      destructive
      done={t("pve.dk.done.wipe", { path: disk.path })}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}
