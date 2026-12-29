/**
 * Shared sub-components for physical disk details: SMART attributes table and
 * partition list (spec 0105, spec 0111).
 */
import { CircleHelp } from "lucide-react";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxDisk, ProxmoxDiskDetail } from "../../lib/types.ts";
import { DiskPath } from "./DiskParts.tsx";
import { Meta } from "./Meta.tsx";
import { PlanWarning } from "./NetworkOperation.tsx";

/** What SMART answered of a disk. */
export function Smart({ smart, labelledBy }: { smart: ProxmoxDiskDetail["smart"]; labelledBy: string }) {
  const { t } = useI18n();
  if (smart.reason) return <PlanWarning>{t("pve.dk.smart.reason", { reason: smart.reason })}</PlanWarning>;
  if (!smart.available) {
    return (
      <p className="flex items-start gap-2 text-sm text-ink-2">
        <CircleHelp size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        {t("pve.dk.smart.none")}
      </p>
    );
  }
  if (!smart.attributes.length) {
    return (
      <pre aria-labelledby={labelledBy} tabIndex={0} className="max-h-96 overflow-auto rounded-sm bg-paper-2 px-3 py-2 font-mono text-xs leading-5 whitespace-pre-wrap text-ink">
        {smart.text}
      </pre>
    );
  }
  return (
    <table aria-labelledby={labelledBy} className="w-full border-collapse text-left text-xs">
      <thead>
        <tr className="border-b border-rule text-ink-2">
          <th scope="col" className="py-1.5 pr-2 font-medium">{t("pve.dk.attribute")}</th>
          {["value", "worst", "limit", "raw"].map((key) => (
            <th key={key} scope="col" className="py-1.5 pl-2 text-right font-medium">{t(`pve.dk.${key}`)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {smart.attributes.map((entry) => (
          <tr key={`${entry.id}-${entry.name}`} className="border-b border-rule align-top last:border-b-0">
            <th scope="row" className="py-1.5 pr-2 font-normal">
              <span className="block font-mono wrap-anywhere">{entry.name}</span>
              {entry.failed ? <StatusBadge tone="error">{t("pve.dk.failed")}</StatusBadge> : null}
            </th>
            {[entry.value, entry.worst, entry.threshold, entry.raw].map((value, index) => (
              <td key={index} className="num py-1.5 pl-2 text-right wrap-anywhere">{value ?? "—"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PartitionList({ disk, labelledBy }: { disk: ProxmoxDisk; labelledBy?: string }) {
  const { t, language } = useI18n();
  return (
    <ul aria-labelledby={labelledBy} className="flex flex-col gap-1.5 text-sm">
      {disk.partitions.map((partition) => (
        <li key={partition.path} className="flex flex-col">
          <DiskPath>{partition.path}</DiskPath>
          <Meta className="text-ink-2" items={[partition.sizeBytes === null ? null : <span className="num">{bytes(partition.sizeBytes, language)}</span>, partition.used, partition.mounted ? t("pve.dk.mounted") : null]} />
        </li>
      ))}
    </ul>
  );
}
