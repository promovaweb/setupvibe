/**
 * The physical disks of the nodes (spec 0105, T029): a grid of the full width
 * whose whole row opens the detail and, under 40rem, a list of cards with the
 * same link. Under 90rem, or beside an open detail, the columns join two by
 * two; the model, the serial number and the size are in every form of it.
 */
import { useMemo } from "react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxDisk } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { diskKey, healthText, usageText } from "./disks.ts";
import { DiskPath, DiskWho, Health, Serial, SystemMark, Usage, Wear } from "./DiskParts.tsx";
import { usePhone } from "./GuestList.tsx";

interface DiskListProps {
  connection: string;
  rows: readonly ProxmoxDisk[];
  href(row: ProxmoxDisk): string;
  /** The open one, by `diskKey`. */
  activeId?: string;
  /** A detail is open beside the list, which is then narrow. */
  compact?: boolean;
}

export function DiskList({ connection, rows, href, activeId, compact }: DiskListProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const label = t("pve.dk.of", { name: connection });
  const columns = useMemo<GridColumn<ProxmoxDisk>[]>(() => {
    const size = (disk: ProxmoxDisk) => (disk.sizeBytes === null ? "—" : bytes(disk.sizeBytes, language));
    const type = (disk: ProxmoxDisk) => t(`pve.dk.type.${disk.type}`);
    const id: GridColumn<ProxmoxDisk> = {
      id: "path",
      header: "ID",
      accessorFn: (disk) => `${disk.path} ${disk.node}`,
      cell: ({ row: { original } }) => (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="whitespace-nowrap">
            <DiskPath>{original.path}</DiskPath>
          </span>
          {original.system ? <SystemMark /> : null}
        </span>
      ),
    };
    const node: GridColumn<ProxmoxDisk> = { id: "node", header: t("pve.node"), accessorKey: "node", nowrap: true };
    const model: GridColumn<ProxmoxDisk> = {
      id: "model",
      header: t("pve.dk.modelSerial"),
      accessorFn: (disk) => disk.model ?? "",
      grow: true,
      cell: ({ row: { original } }) => (
        <span className="flex min-w-36 flex-col">
          <span>{original.model ?? t("pve.dk.noModel")}</span>
          <span className="text-ink-2">
            <Serial serial={original.serial} bare />
          </span>
        </span>
      ),
    };
    const use: GridColumn<ProxmoxDisk> = { id: "use", header: t("pve.dk.use"), accessorFn: (disk) => usageText(disk, t), cell: ({ row: { original } }) => <span className="block min-w-24"><Usage disk={original} /></span> };
    const health: GridColumn<ProxmoxDisk> = { id: "health", header: t("pve.dk.health"), accessorFn: (disk) => healthText(disk.healthy, t), cell: ({ row: { original } }) => <Health healthy={original.healthy} /> };
    if (compact) {
      const who: GridColumn<ProxmoxDisk> = {
        ...id,
        grow: true,
        cell: ({ row: { original } }) => (
          <span className="flex min-w-40 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <DiskPath>{original.path}</DiskPath>
              {original.system ? <SystemMark /> : null}
            </span>
            <span className="font-normal">
              <DiskWho disk={original} />
            </span>
          </span>
        ),
      };
      return roomy ? [who, node, use, health] : [who, health];
    }
    if (roomy) {
      return [
        id, node, model,
        { id: "size", header: t("pve.dk.size"), accessorFn: (disk) => disk.sizeBytes ?? -1, numeric: true, nowrap: true, cell: ({ row: { original } }) => size(original) },
        { id: "type", header: t("pve.type"), accessorFn: type, nowrap: true },
        use, health,
        { id: "wear", header: t("pve.dk.wear"), accessorFn: (disk) => disk.wearoutUsedPercent ?? -1, cell: ({ row: { original } }) => <Wear disk={original} /> },
      ];
    }
    return [
      {
        ...id,
        cell: ({ row: { original } }) => (
          <span className="flex flex-col items-start gap-0.5">
            <span className="whitespace-nowrap">
              <DiskPath>{original.path}</DiskPath>
            </span>
            <span className="font-normal text-ink-2">{original.node}</span>
            {original.system ? <SystemMark /> : null}
          </span>
        ),
      },
      model,
      {
        id: "size",
        header: t("pve.dk.size"),
        accessorFn: (disk) => disk.sizeBytes ?? -1,
        cell: ({ row: { original } }) => (
          <span className="flex flex-col">
            <span className="num whitespace-nowrap">{size(original)}</span>
            <span className="text-ink-2">{type(original)}</span>
          </span>
        ),
      },
      use,
      {
        ...health,
        cell: ({ row: { original } }) => (
          <span className="flex flex-col gap-1">
            <Health healthy={original.healthy} />
            {original.wearoutUsedPercent === null ? null : <Wear disk={original} />}
          </span>
        ),
      },
    ];
  }, [t, language, compact, roomy]);

  if (!phone) return <DataGrid flush label={label} columns={columns} rows={rows} rowId={(disk) => diskKey(connection, disk)} activeId={activeId} href={href} link="path" className="mt-0" />;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {rows.map((disk) => (
        <li key={diskKey(connection, disk)} className="relative flex flex-col gap-1.5 border-b border-rule px-4 py-3 text-sm last:border-b-0">
          <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            {/* The link covers the whole card. */}
            <Link href={href(disk)} className="text-base font-medium text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
              <DiskPath>{disk.path}</DiskPath>
            </Link>
            {disk.system ? <SystemMark /> : null}
          </span>
          <DiskWho disk={disk} more={t(`pve.dk.type.${disk.type}`)} />
          <span className="text-ink-2">
            {disk.node}, <Usage disk={disk} />
          </span>
          <span className="flex flex-wrap gap-1.5">
            <Health healthy={disk.healthy} />
            {disk.wearoutUsedPercent === null ? null : <Wear disk={disk} />}
          </span>
        </li>
      ))}
    </ul>
  );
}
