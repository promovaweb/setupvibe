/** Removal of a pool (spec 0105, T031): first what else goes with it, then the plan, where the name is typed again. A pool with disks of machines is refused with them, and there is no way on. */
import { useId, useRef, useState, type FormEvent } from "react";
import { ListChecks } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxDiskPool } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { poolRemoveRequest, type Cleanup, type DiskPlan } from "./disks.ts";
import { DiskNotes, DiskOperation } from "./DiskOperation.tsx";
import { DiskWhoList } from "./DiskParts.tsx";

export function PoolRemovalBody({ plan }: { plan: DiskPlan }) {
  const { t } = useI18n();
  const yes = (on: boolean | undefined) => t(on ? "pve.dk.yes" : "pve.dk.no");
  return (
    <>
      <DiskNotes plan={plan} />
      <Facts
        rows={[
          [t("pve.type"), plan.kind && t(`pve.dk.kind.${plan.kind}`)],
          [t("pve.node"), plan.node],
          ...(plan.volumeGroup ? [[t("pve.dk.volumeGroup"), plan.volumeGroup] as const] : []),
          [t("pve.dk.storage"), plan.storages?.map((storage) => storage.name).join(", ") || t("pve.dk.noStorage")],
          [t("pve.dk.takeStorage"), yes(plan.cleanupConfig)],
          [t("pve.dk.eraseDisks"), yes(plan.cleanupDisks)],
        ]}
      />
      {plan.disks?.length ? (
        <Section title={t("pve.dk.disks")}>
          <DiskWhoList disks={plan.disks} />
        </Section>
      ) : null}
    </>
  );
}

interface DiskPoolRemoveDialogProps {
  connection: string;
  pool: ProxmoxDiskPool;
  onClose(changed: boolean): void;
}

export function DiskPoolRemoveDialog({ connection, pool, onClose }: DiskPoolRemoveDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const names = pool.storages?.map((storage) => storage.name) ?? [];
  // A storage without its pool only gives errors, so it goes along unless the person says no.
  const [cleanup, setCleanup] = useState<Cleanup>({ config: names.length > 0, disks: false });
  const [planned, setPlanned] = useState(false);
  /** A run that failed may have changed something: leaving the form reads the pools again. */
  const ran = useRef(false);
  const title = t("pve.dk.t.remove", { name: pool.name });
  if (planned) {
    return (
      <DiskOperation
        title={title}
        request={poolRemoveRequest(connection, pool, cleanup)}
        body={(plan) => <PoolRemovalBody plan={plan} />}
        typed={pool.name}
        destructive
        done={t("pve.dk.done.remove", { name: pool.name })}
        onEnd={(end) => {
          if (end === "done") return onClose(true);
          ran.current ||= end === "failed";
          setPlanned(false);
        }}
      />
    );
  }
  const leave = () => onClose(ran.current);
  return (
    <Dialog
      variant="wide"
      title={title}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary">
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          setPlanned(true);
        }}
        className="flex flex-col gap-4"
      >
        <p>{t("pve.dk.removeIntro")}</p>
        {pool.disks.length ? (
          <Section title={t("pve.dk.disks")}>
            <DiskWhoList disks={pool.disks} />
          </Section>
        ) : null}
        {names.length ? <SwitchRow label={t("pve.dk.takeStorage")} help={t("pve.dk.takeStorageHelp", { names: names.join(", ") })} checked={cleanup.config} onCheckedChange={(config) => setCleanup((current) => ({ ...current, config }))} /> : null}
        <SwitchRow label={t("pve.dk.eraseDisks")} help={t(pool.kind === "directory" ? "pve.dk.eraseDirectoryHelp" : "pve.dk.eraseDisksHelp")} checked={cleanup.disks} onCheckedChange={(disks) => setCleanup((current) => ({ ...current, disks }))} />
      </form>
    </Dialog>
  );
}
