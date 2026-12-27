/** A GPT on a disk without use (spec 0105, T030): the plan with the whole identity of the disk, and the result. */
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxDisk } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { initRequest, type DiskPlan } from "./disks.ts";
import { DiskNotes, DiskOperation } from "./DiskOperation.tsx";
import { DiskWhoList } from "./DiskParts.tsx";

export function InitBody({ plan }: { plan: DiskPlan }) {
  const { t } = useI18n();
  const disks = plan.disk ? [plan.disk] : [];
  return (
    <>
      <DiskNotes plan={plan} check={disks} />
      <p>{t("pve.dk.initBody")}</p>
      <Section title={`${t("pve.dk.disk")}, ${plan.node}`}>
        <DiskWhoList disks={disks} />
      </Section>
    </>
  );
}

interface DiskInitDialogProps {
  connection: string;
  disk: ProxmoxDisk;
  onClose(changed: boolean): void;
}

export function DiskInitDialog({ connection, disk, onClose }: DiskInitDialogProps) {
  const { t } = useI18n();
  return <DiskOperation title={t("pve.dk.t.init", { path: disk.path })} request={initRequest(connection, disk)} body={(plan) => <InitBody plan={plan} />} done={t("pve.dk.done.init", { path: disk.path })} onEnd={(end) => onClose(end !== "cancelled")} />;
}
