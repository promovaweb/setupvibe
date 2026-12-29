/**
 * The five collections of the Docker module (spec 0034, FR-011): how each is
 * read, its columns, the name of a row and the actions the commands of
 * `shared/commands/docker.ts` accept for it. Services of the Swarm have no
 * action here, as in the TUI. A table keeps up to six data columns: the
 * hash, the second wording of the state and the date of creation of a
 * container live only in the detail of the row (`detail`, spec 0046).
 */
import type { ReactNode } from "react";
import { Box, Boxes, Database, FileCode2, KeySquare, Layers, Network, Package, Server, type LucideIcon } from "lucide-react";
import type { GridColumn } from "../../components/data/DataGrid.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Meter, toneOf } from "../../components/ui/misc.tsx";
import type { Part } from "../../components/viz/Distribution.tsx";
import { api } from "../../lib/api.ts";
import { bytes, dateTime, shortDate } from "../../lib/format.ts";
import type { Language } from "../../lib/i18n.tsx";
import type {
  DockerConfigSummary,
  DockerContainer,
  DockerImage,
  DockerNetwork,
  DockerNodeQuorum,
  DockerSecretSummary,
  DockerService,
  DockerStack,
  DockerSwarmAvailability,
  DockerSwarmNode,
  DockerVolume,
} from "../../lib/types.ts";
import "./swarm-messages.ts";

export const TABS = ["containers", "services", "stacks", "networks", "volumes", "images", "nodes", "secrets", "configs"] as const;
export type Tab = (typeof TABS)[number];
export const isTab = (value: string | null): value is Tab => TABS.includes(value as Tab);

export type Verb = "logs" | "start" | "stop" | "restart" | "scale" | "open" | "edit" | "deploy" | "remove";
type Translate = (key: string, values?: Record<string, string | number>) => string;

/** What the rows of a collection add up to: shares for the bar and totals in text. Only sums and counts of the rows listed. */
export interface Summary {
  parts: Part[];
  figures: Array<[label: string, value: string]>;
}
/** Envelope returned by Swarm manager collections (nodes, secrets, configs). */
export interface SwarmCollectionResult<T> {
  available: boolean;
  swarm_state: DockerSwarmAvailability;
  reason: string | null;
  managers: string[];
  rows: T[];
  quorum?: DockerNodeQuorum;
}

export interface Collection<T> {
  icon: LucideIcon;
  summary?(rows: T[], t: Translate, language: Language, quorum?: DockerNodeQuorum): Summary;
  load(): Promise<T[]>;
  /** Manager-only collections return an availability envelope instead of failing on worker/inactive. */
  loadSwarm?(): Promise<SwarmCollectionResult<T>>;
  /** Kind in the command: `docker <kind> <verb> <id>`. */
  kind?: "container" | "service" | "stack" | "image" | "volume" | "network" | "secret" | "config";
  id(row: T): string;
  /** Route identifier when different from `id` (e.g. name for reserved-segment routing). */
  routeId?(row: T): string;
  name(row: T): string;
  verbs(row: T): Verb[];
  columns(t: Translate, language: Language): GridColumn<T>[];
}

const mono = (text: ReactNode) => <span className="font-mono text-sm">{text}</span>;
/** The name of a service or of a network: whole from 40rem, cut with an ellipsis on a phone, the whole text in the title. */
const name = (value: string) => (
  <span title={value} className="block truncate max-sm:max-w-[16ch]">
    {value}
  </span>
);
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
    <span title={value} className="block max-w-[20ch] truncate font-mono text-sm 3xl:max-w-[24ch]">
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

const sum = (values: Array<number | null | undefined>) => values.reduce<number>((total, value) => total + (value ?? 0), 0);
/** A date in a table: the day in one short line, with the hour in the tooltip (spec 0045, FR-003: no date in two lines at 1366). */
const day = (iso: string | null | undefined, language: Language) => {
  const text = shortDate(iso ?? undefined, language);
  return text ? <time dateTime={iso ?? undefined} title={dateTime(iso ?? undefined, language)}>{text}</time> : "—";
};

const containers: Collection<DockerContainer> = {
  icon: Box,
  summary: (rows, t, language) => ({
    parts: [
      { key: "running", label: t("dk.s.running"), value: rows.filter((row) => row.state === "running").length, tone: "ok" },
      { key: "exited", label: t("dk.s.exited"), value: rows.filter((row) => row.state === "exited").length, tone: "off" },
      { key: "other", label: t("dk.s.other"), value: rows.filter((row) => row.state !== "running" && row.state !== "exited").length, tone: "warn" },
    ],
    figures: [
      [t("dk.s.cpu"), `${sum(rows.map((row) => row.cpu_percent)).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`],
      [t("dk.s.memory"), bytes(sum(rows.map((row) => row.mem_bytes)), language)],
    ],
  }),
  load: api.dockerContainers,
  kind: "container",
  id: (row) => row.id,
  name: (row) => row.name,
  verbs: (row) => (row.state === "running" ? ["logs", "stop", "restart", "remove"] : ["logs", "start", "remove"]),
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "short_id", detail: true, cell: (cell) => mono(cell.row.original.short_id) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (cell) => <span title={cell.row.original.name} className="block max-w-[14ch] truncate sm:max-w-[28ch] 3xl:max-w-[30ch]">{cell.row.original.name}</span> },
    { id: "image", header: t("dk.c.image"), accessorKey: "image", wide: true, cell: (cell) => image(cell.row.original.image) },
    { id: "state", header: t("dk.c.state"), accessorKey: "state", cell: (cell) => <StatusBadge tone={cell.row.original.state === "running" ? "ok" : cell.row.original.state === "exited" ? "off" : "warn"}>{cell.row.original.state}</StatusBadge> },
    { id: "status", header: t("dk.c.status"), accessorKey: "status", detail: true, cell: (cell) => <span className="whitespace-nowrap">{cell.row.original.status}</span> },
    { id: "ports", header: t("dk.c.ports"), accessorFn: ports, wide: true, cell: (cell) => fewPorts(cell.row.original) },
    {
      id: "cpu",
      header: "CPU",
      accessorKey: "cpu_percent",
      numeric: true,
      cell: (cell) =>
        cell.row.original.cpu_percent === null ? (
          "—"
        ) : (
          <span className="flex items-center justify-end gap-2">
            <Meter value={cell.row.original.cpu_percent} label={t("dk.s.cpuOf", { name: cell.row.original.name })} tone={toneOf(cell.row.original.cpu_percent)} className="hidden w-14 2xl:block" />
            <span>{`${cell.row.original.cpu_percent.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`}</span>
          </span>
        ),
    },
    { id: "memory", header: t("dk.c.memory"), accessorKey: "mem_bytes", numeric: true, wide: true, cell: (cell) => (cell.row.original.mem_bytes === null ? "—" : bytes(cell.row.original.mem_bytes, language)) },
    { id: "created", header: t("dk.c.created"), accessorKey: "created", detail: true, nowrap: true, cell: (cell) => day(cell.row.original.created, language) },
  ],
};

const services: Collection<DockerService> = {
  icon: Layers,
  load: api.dockerServices,
  kind: "service",
  id: (row) => row.id,
  name: (row) => row.name,
  verbs: () => ["logs", "scale", "restart", "remove"],
  columns: (t) => [
    { id: "id", header: "ID", accessorKey: "id", wide: true, cell: (cell) => mono(cell.row.original.id.slice(0, 12)) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (cell) => name(cell.row.original.name) },
    { id: "mode", header: t("dk.c.mode"), accessorKey: "mode", wide: true, cell: (cell) => dash(cell.row.original.mode) },
    { id: "replicas", header: t("dk.c.replicas"), accessorKey: "replicas", numeric: true, cell: (cell) => dash(cell.row.original.replicas) },
    { id: "image", header: t("dk.c.image"), accessorKey: "image", wide: true, cell: (cell) => image(cell.row.original.image) },
  ],
};

const networks: Collection<DockerNetwork> = {
  icon: Network,
  load: api.dockerNetworks,
  kind: "network",
  id: (row) => row.id,
  name: (row) => row.name,
  verbs: () => ["remove"],
  columns: (t) => [
    { id: "id", header: "ID", accessorKey: "id", wide: true, cell: (cell) => mono(cell.row.original.id.slice(0, 12)) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (cell) => name(cell.row.original.name) },
    { id: "driver", header: "Driver", accessorKey: "driver", wide: true, cell: (cell) => dash(cell.row.original.driver) },
    { id: "scope", header: t("dk.c.scope"), accessorKey: "scope", wide: true, cell: (cell) => dash(cell.row.original.scope) },
    { id: "containers", header: t("dk.containers"), accessorKey: "containers", numeric: true },
  ],
};

const volumes: Collection<DockerVolume> = {
  icon: Database,
  summary: (rows, t, language) => ({
    parts: [
      { key: "measured", label: t("dk.s.measured"), value: rows.filter((row) => row.size_bytes !== null).length, tone: "accent" },
      { key: "pending", label: t("dk.s.unmeasured"), value: rows.filter((row) => row.size_bytes === null).length, tone: "off" },
    ],
    figures: [[t("dk.s.size"), bytes(sum(rows.map((row) => row.size_bytes)), language)]],
  }),
  load: api.dockerVolumes,
  kind: "volume",
  id: (row) => row.name,
  name: (row) => row.name,
  verbs: () => ["remove"],
  columns: (t, language) => [
    { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (cell) => clip(cell.row.original.name, "max-w-[16ch] sm:max-w-[28ch] 2xl:max-w-[44ch]") },
    { id: "driver", header: "Driver", accessorKey: "driver", wide: true, cell: (cell) => dash(cell.row.original.driver) },
    { id: "mountpoint", header: t("dk.c.mountpoint"), accessorKey: "mountpoint", wide: true, cell: (cell) => clip(cell.row.original.mountpoint) },
    { id: "size", header: t("dk.c.size"), accessorKey: "size_bytes", numeric: true, cell: (cell) => (cell.row.original.size_bytes === null ? t("dk.measuring") : bytes(cell.row.original.size_bytes, language)) },
    { id: "measured", header: t("dk.c.measured"), accessorKey: "size_measured_at", wide: true, nowrap: true, cell: (cell) => day(cell.row.original.size_measured_at, language) },
  ],
};

const images: Collection<DockerImage> = {
  icon: Package,
  summary: (rows, t, language) => ({
    parts: [
      { key: "used", label: t("dk.s.used"), value: rows.filter((row) => row.in_use > 0).length, tone: "ok" },
      { key: "unused", label: t("dk.s.unused"), value: rows.filter((row) => !(row.in_use > 0)).length, tone: "off" },
    ],
    figures: [[t("dk.s.size"), bytes(sum(rows.map((row) => row.size_bytes)), language)]],
  }),
  load: api.dockerImages,
  kind: "image",
  id: (row) => row.id,
  name: (row) => row.tags[0] ?? row.id.replace(/^sha256:/, "").slice(0, 12),
  verbs: () => ["remove"],
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "id", detail: true, cell: (cell) => mono(cell.row.original.id.replace(/^sha256:/, "").slice(0, 12)) },
    { id: "tags", header: "Tags", accessorFn: (row) => row.tags.join(", "), grow: true, cell: (cell) => clip(cell.row.original.tags.join(", "), "max-w-[13ch] sm:max-w-[44ch] 2xl:max-w-[64ch]") },
    { id: "size", header: t("dk.c.size"), accessorKey: "size_bytes", numeric: true, cell: (cell) => bytes(cell.row.original.size_bytes, language) },
    { id: "created", header: t("dk.c.created"), accessorKey: "created", wide: true, nowrap: true, cell: (cell) => day(cell.row.original.created, language) },
    { id: "inUse", header: t("dk.c.inUse"), accessorKey: "in_use", numeric: true },
  ],
};

const stacks: Collection<DockerStack> = {
  icon: Boxes,
  summary: (rows, t) => ({
    parts: [
      { key: "running", label: t("dk.s.runningStacks"), value: rows.filter((row) => row.status === "running").length, tone: "ok" },
      { key: "stopped", label: t("dk.s.stoppedStacks"), value: rows.filter((row) => row.status !== "running").length, tone: "off" },
    ],
    figures: [
      [t("dk.c.services"), String(sum(rows.map((row) => row.services)))],
      [t("dk.c.replicas"), `${sum(rows.map((row) => row.runningReplicas))}/${sum(rows.map((row) => row.desiredReplicas))}`],
    ],
  }),
  load: api.dockerStacks,
  kind: "stack",
  id: (row) => row.name,
  name: (row) => row.name,
  verbs: (row) => (row.origin === "none" || row.source?.missing ? ["open", "remove"] : ["open", "edit", "deploy", "remove"]),
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "name", grow: true, cell: (cell) => name(cell.row.original.name) },
    {
      id: "status",
      header: t("dk.c.state"),
      accessorKey: "status",
      cell: (cell) => (
        <StatusBadge tone={cell.row.original.status === "running" ? "ok" : "off"}>
          {t(`dk.stack.status.${cell.row.original.status}`)}
        </StatusBadge>
      ),
    },
    { id: "services", header: t("dk.c.services"), accessorKey: "services", numeric: true },
    {
      id: "replicas",
      header: t("dk.c.replicas"),
      accessorFn: (row) => `${row.runningReplicas}/${row.desiredReplicas}`,
      numeric: true,
      cell: (cell) => <span className="num">{`${cell.row.original.runningReplicas}/${cell.row.original.desiredReplicas}`}</span>,
    },
    {
      id: "origin",
      header: t("dk.c.origin"),
      accessorKey: "origin",
      wide: true,
      cell: (cell) => t(`dk.stack.origin.${cell.row.original.origin}`),
    },
    { id: "updatedAt", header: t("dk.c.updatedAt"), accessorKey: "updatedAt", wide: true, nowrap: true, cell: (cell) => day(cell.row.original.updatedAt, language) },
  ],
};

const nodes: Collection<DockerSwarmNode> = {
  icon: Server,
  summary: (rows, t, _language, quorum) => ({
    parts: [
      { key: "active", label: t("dk.sw.avail.active"), value: rows.filter((row) => row.availability === "active").length, tone: "ok" },
      { key: "pause", label: t("dk.sw.avail.pause"), value: rows.filter((row) => row.availability === "pause").length, tone: "warn" },
      { key: "drain", label: t("dk.sw.avail.drain"), value: rows.filter((row) => row.availability === "drain").length, tone: "off" },
    ],
    figures: quorum
      ? [
          [t("dk.sw.managers"), `${quorum.reachable_managers}/${quorum.managers}`],
          [t("dk.sw.activeNodes"), `${quorum.active_nodes}/${quorum.total_nodes}`],
          [t("dk.sw.quorum"), quorum.has_quorum ? t("dk.sw.quorumOk") : t("dk.sw.quorumLost")],
        ]
      : [],
  }),
  load: async () => (await api.dockerNodes()).nodes,
  loadSwarm: async () => {
    const res = await api.dockerNodes();
    return { available: res.available, swarm_state: res.swarm_state, reason: res.reason, managers: res.managers, rows: res.nodes, quorum: res.summary };
  },
  id: (row) => row.id,
  name: (row) => row.hostname,
  verbs: () => [],
  columns: (t) => [
    { id: "id", header: "ID", accessorKey: "short_id", cell: (cell) => mono(cell.row.original.short_id) },
    {
      id: "name",
      header: t("dk.c.name"),
      accessorKey: "hostname",
      grow: true,
      cell: (cell) => (
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="whitespace-nowrap">{name(cell.row.original.hostname)}</span>
          {cell.row.original.leader ? <span className="hidden shrink-0 rounded-sm bg-well px-1.5 py-0.5 text-xs text-ink-2 sm:inline-flex">{t("dk.sw.leader")}</span> : null}
          {cell.row.original.local ? <span className="hidden shrink-0 rounded-sm bg-well px-1.5 py-0.5 text-xs text-ink-2 sm:inline-flex">{t("dk.sw.local")}</span> : null}
        </span>
      ),
    },
    { id: "role", header: t("dk.c.role"), accessorKey: "role", cell: (cell) => t(`dk.sw.role.${cell.row.original.role}`) },
    {
      id: "availability",
      header: t("dk.c.availability"),
      accessorKey: "availability",
      cell: (cell) => (
        <StatusBadge tone={cell.row.original.availability === "active" ? "ok" : cell.row.original.availability === "pause" ? "warn" : "off"}>
          {t(`dk.sw.avail.${cell.row.original.availability}`)}
        </StatusBadge>
      ),
    },
    {
      id: "state",
      header: t("dk.c.state"),
      accessorKey: "state",
      cell: (cell) => <StatusBadge tone={cell.row.original.state === "ready" ? "ok" : "error"}>{cell.row.original.state}</StatusBadge>,
    },
    { id: "version", header: t("dk.c.version"), accessorKey: "engine_version", wide: true, cell: (cell) => mono(dash(cell.row.original.engine_version)) },
    { id: "addr", header: t("dk.c.addr"), accessorKey: "addr", detail: true, cell: (cell) => mono(dash(cell.row.original.addr)) },
    { id: "reachability", header: t("dk.c.reachability"), accessorKey: "reachability", detail: true, cell: (cell) => dash(cell.row.original.reachability) },
  ],
};

const secrets: Collection<DockerSecretSummary> = {
  icon: KeySquare,
  summary: (rows, t) => ({
    parts: [
      { key: "used", label: t("dk.s.used"), value: rows.filter((row) => row.services_count > 0).length, tone: "ok" },
      { key: "unused", label: t("dk.s.unused"), value: rows.filter((row) => row.services_count === 0).length, tone: "off" },
    ],
    figures: [],
  }),
  load: async () => (await api.dockerSecrets()).secrets,
  loadSwarm: async () => {
    const res = await api.dockerSecrets();
    return { available: res.available, swarm_state: res.swarm_state, reason: res.reason, managers: res.managers, rows: res.secrets };
  },
  id: (row) => row.id,
  routeId: (row) => (row.name === "new" || row.name === "item" ? row.name : row.id),
  name: (row) => row.name,
  verbs: () => [],
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "short_id", cell: (cell) => mono(cell.row.original.short_id) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (cell) => name(cell.row.original.name) },
    { id: "usedBy", header: t("dk.c.usedBy"), accessorKey: "services_count", numeric: true },
    { id: "updated", header: t("dk.c.updated"), accessorKey: "updated_at", wide: true, nowrap: true, cell: (cell) => day(cell.row.original.updated_at, language) },
  ],
};

const configs: Collection<DockerConfigSummary> = {
  icon: FileCode2,
  summary: (rows, t, language) => ({
    parts: [
      { key: "used", label: t("dk.s.used"), value: rows.filter((row) => row.services_count > 0).length, tone: "ok" },
      { key: "unused", label: t("dk.s.unused"), value: rows.filter((row) => row.services_count === 0).length, tone: "off" },
    ],
    figures: [[t("dk.s.size"), bytes(sum(rows.map((row) => row.size_bytes)), language)]],
  }),
  load: async () => (await api.dockerConfigs()).configs,
  loadSwarm: async () => {
    const res = await api.dockerConfigs();
    return { available: res.available, swarm_state: res.swarm_state, reason: res.reason, managers: res.managers, rows: res.configs };
  },
  id: (row) => row.id,
  routeId: (row) => (row.name === "new" || row.name === "item" ? row.name : row.id),
  name: (row) => row.name,
  verbs: () => [],
  columns: (t, language) => [
    { id: "id", header: "ID", accessorKey: "short_id", cell: (cell) => mono(cell.row.original.short_id) },
    { id: "name", header: t("dk.c.name"), accessorKey: "name", grow: true, cell: (cell) => name(cell.row.original.name) },
    { id: "size", header: t("dk.c.size"), accessorKey: "size_bytes", numeric: true, cell: (cell) => bytes(cell.row.original.size_bytes, language) },
    { id: "usedBy", header: t("dk.c.usedBy"), accessorKey: "services_count", numeric: true },
    { id: "updated", header: t("dk.c.updated"), accessorKey: "updated_at", wide: true, nowrap: true, cell: (cell) => day(cell.row.original.updated_at, language) },
  ],
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const COLLECTIONS: Record<Tab, Collection<any>> = { containers, services, stacks, networks, volumes, images, nodes, secrets, configs };
