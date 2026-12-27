/** Pieces the lists, the details and the dialogs of the disks share (spec 0105): who a disk is, always with its model, serial number and size, and its states with symbol, colour and word. */
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxDisk, ProxmoxDiskIdentity } from "../../lib/types.ts";
import { healthText, healthTone, usageText, wearTone } from "./disks.ts";
import { Meta } from "./Meta.tsx";

export function SystemMark() {
  const { t } = useI18n();
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-sm border border-rule bg-well px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink-2">
      <Lock size={12} strokeWidth={2.5} aria-hidden="true" />
      {t("pve.dk.system")}
    </span>
  );
}

export const DiskPath = ({ children }: { children: string }) => <span className="font-mono wrap-anywhere">{children}</span>;

/** The serial number is what tells a disk apart after a restart; one without it says so. */
export function Serial({ serial, bare }: { serial: string | null; /** The place already says what it is. */ bare?: boolean }) {
  const { t } = useI18n();
  if (serial === null) return <span>{t("pve.dk.noSerial")}</span>;
  const value = <span className="font-mono wrap-anywhere">{serial}</span>;
  return bare ? value : <span>{t("pve.dk.sn")} {value}</span>;
}

/** Model, serial number and size, in one line that wraps by piece. */
export function DiskWho({ disk, more }: { disk: ProxmoxDiskIdentity; more?: ReactNode }) {
  const { t, language } = useI18n();
  return <Meta className="text-ink-2" items={[disk.model ?? t("pve.dk.noModel"), <Serial serial={disk.serial} />, disk.sizeBytes === null ? null : <span className="num">{bytes(disk.sizeBytes, language)}</span>, more]} />;
}

/** The disks of a pool or of a plan. */
export function DiskWhoList({ disks, label, labelledBy }: { disks: readonly ProxmoxDiskIdentity[]; label?: string; labelledBy?: string }) {
  return (
    <ul aria-label={label} aria-labelledby={labelledBy} className="flex flex-col gap-2 text-sm">
      {disks.map((disk) => (
        <li key={disk.path} className="flex min-w-0 flex-col gap-0.5">
          <span className="font-medium">
            <DiskPath>{disk.path}</DiskPath>
          </span>
          <DiskWho disk={disk} />
        </li>
      ))}
    </ul>
  );
}

export function Health({ healthy }: { healthy: boolean | null }) {
  const { t } = useI18n();
  return <StatusBadge tone={healthTone(healthy)}>{healthText(healthy, t)}</StatusBadge>;
}

export function Wear({ disk }: { disk: ProxmoxDisk }) {
  const { t } = useI18n();
  const used = disk.wearoutUsedPercent;
  return <StatusBadge tone={wearTone(disk)}>{used === null ? t("pve.dk.untold") : t("pve.dk.used", { n: used })}</StatusBadge>;
}

export function Usage({ disk }: { disk: ProxmoxDisk }) {
  const { t } = useI18n();
  return <span className={disk.unused ? "font-medium" : undefined}>{usageText(disk, t)}</span>;
}
