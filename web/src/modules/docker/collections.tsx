/**
 * The five collections of the Docker module (spec 0034, FR-011): how each is
 * read, its columns, the name of a row and the actions the commands of
 * `shared/commands/docker.ts` accept for it. Services of the Swarm have no
 * action here, as in the TUI.
 */
import type { ReactNode } from "react";
import type { GridColumn } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { api } from "../../lib/api.ts";
import { bytes, dateTime } from "../../lib/format.ts";
import type { Language } from "../../lib/i18n.tsx";
import type { DockerContainer, DockerImage, DockerNetwork, DockerService, DockerVolume } from "../../lib/types.ts";

export const TABS = ["containers", "services", "networks", "volumes", "images"] as const;
export type Tab = (typeof TABS)[number];
export const isTab = (value: string | null): value is Tab => TABS.includes(value as Tab);

export type Verb = "start" | "stop" | "restart" | "remove";
type Translate = (key: string, values?: Record<string, string | number>) => string;

export interface Collection<T> {
  load(): Promise<T[]>;
  /** Kind in the command: `docker <kind> <verb> <id>`. */
  kind?: "container" | "image" | "volume" | "network";
  id(row: T): string;
  name(row: T): string;
  verbs(row: T): Verb[];
  columns(t: Translate, language: Language): GridColumn<T>[];
}

const mono = (text: ReactNode) => <span className="font-mono text-sm">{text}</span>;
/** A long value in one line, cut with an ellipsis; the whole text stays in the title and for the screen reader. */
const clip = (value: string | null | undefined, width = "max-w-[32ch]") =>
  value ? (
    <span title={value} className={`block truncate font-mono text-sm ${width}`}>
      {value}
    </span>
  ) : (
    "—"
  );
/** An image reference without the digest the Swarm appends (`name:tag@sha256:…`); the title keeps it. */
const image = (value: string | null | undefined) =>
  value ? (
    <span title={value} className="block max-w-[26ch] truncate font-mono text-sm">
      {value.replace(/@sha256:[0-9a-f]+$/, "")}
    </span>
  ) : (
    "—"
  );
const dash = (value: string | number | null | undefined) => (value === null || value === undefined || value === "" ? "—" : value);
/** The first two ports in one line and how many are left out; the title keeps the whole list. */
const fewPorts = (container: DockerContainer) => {
  const all = ports(container);
  if (!all) return "—";
  const list = all.split(", ");
  return (
    <span title={all} className="num whitespace-nowrap">
      {list.length > 2 ? `${list.slice(0, 2).join(", ")} +${list.length - 2}` : all}
    </span>
  );
};
const ports = (container: DockerContainer) =>
  container.ports
    .filter((port) => port.private !== null)
    .map((port) => `${port.public === null ? "" : `${port.public}→`}${port.private}/${port.type}`)
    .join(", ");

const containers: Collection<DockerContainer> = {
  load: api.dockerContainers,
  kind: "container",
  id: (row) => row.id,
  name: (row) => row.name,
  verbs: (row) => (row.state === "running" ? ["stop", "restart", "remove"] : ["start", "remove"]),
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "short_id", wide: true, cell: (cell) => mono(cell.row.original.short_id) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name", cell: (cell) => <span title={cell.row.original.name} className="block max-w-[20ch] truncate sm:max-w-[28ch]">{cell.row.original.name}</span> },
    { id: "image", header: t("dk.c.image"), accessorKey: "image", wide: true, cell: (cell) => image(cell.row.original.image) },
    { id: "state", header: t("dk.c.state"), accessorKey: "state", cell: (cell) => <StatusBadge tone={cell.row.original.state === "running" ? "ok" : cell.row.original.state === "exited" ? "off" : "warn"}>{cell.row.original.state}</StatusBadge> },
    { id: "status", header: t("dk.c.status"), accessorKey: "status", wide: true, cell: (cell) => <span className="whitespace-nowrap">{cell.row.original.status}</span> },
    { id: "ports", header: t("dk.c.ports"), accessorFn: ports, wide: true, cell: (cell) => fewPorts(cell.row.original) },
    { id: "cpu", header: "CPU", accessorKey: "cpu_percent", numeric: true, cell: (cell) => (cell.row.original.cpu_percent === null ? "—" : `${cell.row.original.cpu_percent.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`) },
    { id: "memory", header: t("dk.c.memory"), accessorKey: "mem_bytes", numeric: true, cell: (cell) => (cell.row.original.mem_bytes === null ? "—" : bytes(cell.row.original.mem_bytes, language)) },
    { id: "created", header: t("dk.c.created"), accessorKey: "created", cell: (cell) => dash(dateTime(cell.row.original.created ?? undefined, language)) },
  ],
};

const services: Collection<DockerService> = {
  load: api.dockerServices,
  id: (row) => row.id,
  name: (row) => row.name,
  verbs: () => [],
  columns: (t) => [
    { id: "id", header: "ID", accessorKey: "id", cell: (cell) => mono(cell.row.original.id.slice(0, 12)) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name" },
    { id: "mode", header: t("dk.c.mode"), accessorKey: "mode", cell: (cell) => dash(cell.row.original.mode) },
    { id: "replicas", header: t("dk.c.replicas"), accessorKey: "replicas", numeric: true, cell: (cell) => dash(cell.row.original.replicas) },
    { id: "image", header: t("dk.c.image"), accessorKey: "image", cell: (cell) => image(cell.row.original.image) },
  ],
};

const networks: Collection<DockerNetwork> = {
  load: api.dockerNetworks,
  kind: "network",
  id: (row) => row.id,
  name: (row) => row.name,
  verbs: () => ["remove"],
  columns: (t) => [
    { id: "id", header: "ID", accessorKey: "id", cell: (cell) => mono(cell.row.original.id.slice(0, 12)) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name" },
    { id: "driver", header: "Driver", accessorKey: "driver", cell: (cell) => dash(cell.row.original.driver) },
    { id: "scope", header: t("dk.c.scope"), accessorKey: "scope", cell: (cell) => dash(cell.row.original.scope) },
    { id: "containers", header: t("dk.containers"), accessorKey: "containers", numeric: true },
  ],
};

const volumes: Collection<DockerVolume> = {
  load: api.dockerVolumes,
  kind: "volume",
  id: (row) => row.name,
  name: (row) => row.name,
  verbs: () => ["remove"],
  columns: (t, language) => [
    { id: "name", header: t("dk.c.name"), accessorKey: "name", cell: (cell) => clip(cell.row.original.name, "max-w-[28ch]") },
    { id: "driver", header: "Driver", accessorKey: "driver", cell: (cell) => dash(cell.row.original.driver) },
    { id: "mountpoint", header: t("dk.c.mountpoint"), accessorKey: "mountpoint", cell: (cell) => clip(cell.row.original.mountpoint) },
    { id: "size", header: t("dk.c.size"), accessorKey: "size_bytes", numeric: true, cell: (cell) => (cell.row.original.size_bytes === null ? t("dk.measuring") : bytes(cell.row.original.size_bytes, language)) },
    { id: "measured", header: t("dk.c.measured"), accessorKey: "size_measured_at", cell: (cell) => dash(dateTime(cell.row.original.size_measured_at ?? undefined, language)) },
  ],
};

const images: Collection<DockerImage> = {
  load: api.dockerImages,
  kind: "image",
  id: (row) => row.id,
  name: (row) => row.tags[0] ?? row.id.replace(/^sha256:/, "").slice(0, 12),
  verbs: () => ["remove"],
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "id", cell: (cell) => mono(cell.row.original.id.replace(/^sha256:/, "").slice(0, 12)) },
    { id: "tags", header: "Tags", accessorFn: (row) => row.tags.join(", "), cell: (cell) => mono(dash(cell.row.original.tags.join(", "))) },
    { id: "size", header: t("dk.c.size"), accessorKey: "size_bytes", numeric: true, cell: (cell) => bytes(cell.row.original.size_bytes, language) },
    { id: "created", header: t("dk.c.created"), accessorKey: "created", cell: (cell) => dash(dateTime(cell.row.original.created ?? undefined, language)) },
    { id: "inUse", header: t("dk.c.inUse"), accessorKey: "in_use", numeric: true },
  ],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COLLECTIONS: Record<Tab, Collection<any>> = { containers, services, networks, volumes, images };
