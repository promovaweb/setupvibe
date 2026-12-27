/**
 * One physical disk beside the list (spec 0105, T029): who it is, its
 * partitions and SMART, which is read apart, as a table from a SATA disk and as
 * the text of the program from an NVMe or SAS one. A disk of the system has no
 * action, and one in use keeps them off with its owner.
 */
import { useId } from "react";
import { CircleHelp, Eraser, TableProperties, TriangleAlert } from "lucide-react";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Skeleton, type MeterTone } from "../../components/ui/misc.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxDisk, ProxmoxDiskDetail } from "../../lib/types.ts";
import { Part } from "./AccessParts.tsx";
import { initBlock, wearTone, wipeBlock, type ReadDisks } from "./disks.ts";
import { DiskPath, Health, Serial, SystemMark, Usage } from "./DiskParts.tsx";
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

const METER: Record<string, MeterTone> = { ok: "ok", warn: "warn", error: "error" };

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

interface DiskDetailProps {
  connection: string;
  row: ProxmoxDisk;
  closeHref: string;
  onInit(): void;
  onWipe(): void;
  load?: ReadDisks["disk"];
}

export function DiskDetail({ connection, row, closeHref, onInit, onWipe, load = api.proxmoxDisk }: DiskDetailProps) {
  const { t, language } = useI18n();
  const why = useId();
  // The section reads the disks again after a change: SMART follows.
  const read = useResource(() => load(connection, row.node, row.path), [connection, row]);
  const smart = read.data?.disk.path === row.path && read.data.disk.node === row.node ? read.data.disk.smart : undefined;
  const init = initBlock(row, t);
  const wipe = wipeBlock(row, t);
  // The same reason is said once and tied to both buttons.
  const same = init !== undefined && wipe !== undefined;
  const wear = row.wearoutUsedPercent;
  return (
    <DetailPanel
      title={row.path}
      icon={conceptIcon("disk")}
      closeHref={closeHref}
      closeLabel={t("detail.close")}
      footer={
        row.system ? undefined : (
          <>
            <Button onClick={onInit} disabled={init !== undefined} aria-describedby={init ? `${why}-init` : undefined}>
              <TableProperties size={16} aria-hidden="true" />
              {t("pve.dk.init")}
            </Button>
            <Button variant="danger" onClick={onWipe} disabled={wipe !== undefined} aria-describedby={wipe ? `${why}-${same ? "init" : "wipe"}` : undefined}>
              <Eraser size={16} aria-hidden="true" />
              {t("pve.dk.wipe")}
            </Button>
            {init ? <p id={`${why}-init`} className="w-full text-sm text-ink-2">{t(init.key, init.values)}</p> : null}
            {wipe && !same ? <p id={`${why}-wipe`} className="w-full text-sm text-ink-2">{t(wipe.key, wipe.values)}</p> : null}
          </>
        )
      }
    >
      {/* The panel of a narrow screen gives no space between its children. */}
      <div className="flex flex-col gap-4">
        {row.system ? (
          <div className="flex flex-col gap-2">
            <SystemMark />
            <p className="text-sm text-ink-2">{t("pve.dk.why.system")}</p>
          </div>
        ) : null}
        {row.attention.map((reason) => (
          <PlanWarning key={reason}>{t(`pve.dk.replace.${reason}`)}</PlanWarning>
        ))}
        <Facts
          rows={[
            [t("pve.dk.model"), row.model],
            [t("pve.dk.serial"), <Serial serial={row.serial} bare />],
            [t("pve.dk.size"), row.sizeBytes === null ? null : <span className="num">{bytes(row.sizeBytes, language)}</span>],
            [t("pve.node"), row.node],
            [t("pve.type"), t(`pve.dk.type.${row.type}`)],
            [t("pve.dk.use"), <Usage disk={row} />],
            [t("pve.dk.health"), <Health healthy={row.healthy} />],
            ...(wear === null ? [[t("pve.dk.wear"), t("pve.dk.untold")] as const] : []),
            [t("pve.dk.gpt"), t(row.gpt ? "pve.dk.yes" : "pve.dk.no")],
            ...(row.vendor ? [[t("pve.dk.vendor"), row.vendor] as const] : []),
            ...(row.wwn ? [["WWN", <span className="font-mono text-xs wrap-anywhere">{row.wwn}</span>] as const] : []),
            ...(row.byId ? [[t("pve.dk.byId"), <span className="font-mono text-xs wrap-anywhere">{row.byId}</span>] as const] : []),
          ]}
        />
        {wear === null ? null : <MeterRow label={t("pve.dk.wear")} meterLabel={t("pve.dk.wearOf", { path: row.path })} value={t("pve.dk.used", { n: wear })} percent={wear} tone={METER[wearTone(row)]} bare />}
        <Part title={t("pve.dk.partitions")} empty={row.partitions.length ? undefined : t("pve.dk.noPartitions")}>
          {(id) => <PartitionList disk={row} labelledBy={id} />}
        </Part>
        <Part title={t("pve.dk.smart")}>
          {(id) =>
            smart ? (
              <Smart smart={smart} labelledBy={id} />
            ) : read.failed ? (
              <ErrorNote message={t("pve.dk.smart.error")} retryLabel={t("app.retry")} onRetry={read.reload} />
            ) : (
              <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-2">
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-2/3" />
              </div>
            )
          }
        </Part>
      </div>
    </DetailPanel>
  );
}
