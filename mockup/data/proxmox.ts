/**
 * Mockup data for the Proxmox screens (specs 0090 to 0107): the servers with
 * their nodes, guests and storage, the detail of one node, and the detail of
 * one VM with its snapshots, the backups of both and the backup jobs. The pages take the sample through their `load`, so
 * the world only carries the shell; the shell answers the snapshots, the backups, the jobs, the images,
 * the catalog, the bridges, the network, the defined storages, the access, the firewall, the cluster, the files, the disks and the history of use from the page props.
 */
import type { ProxmoxBackupJobsData, ProxmoxBackupsData, ProxmoxBridgesData, ProxmoxCatalogData, ProxmoxCloudInit, ProxmoxCloudInitDump, ProxmoxCloudInitDumpType, ProxmoxData, ProxmoxGuestData, ProxmoxGuestDetail, ProxmoxImagesData, ProxmoxNetworkData, ProxmoxSnapshotsData, ProxmoxStoragesData, ProxmoxUncoveredData } from "../../web/src/lib/types.ts";
import { proxmox, proxmoxAccess, proxmoxBackups, proxmoxBridges, proxmoxCatalog, proxmoxCloudInit, proxmoxCloudInitDump, proxmoxCloudInitNoDrive, proxmoxCluster, proxmoxClusterSample, proxmoxConnection, proxmoxConsole, proxmoxDiskImages, proxmoxDisksSample, proxmoxFailing, proxmoxFiles, proxmoxFirewall, proxmoxGuest, proxmoxImages, proxmoxJobs, proxmoxMetricsEmpty, proxmoxMetricsSample, proxmoxNetwork, proxmoxNodeCalm, proxmoxNodeSample, proxmoxSnapshots, PVE_QUORUM_LOST, proxmoxStorages, proxmoxUncovered, type ProxmoxAccessSample, type ProxmoxClusterSample, type ProxmoxDisksSample, type ProxmoxFilesSample, type ProxmoxFirewallSample, type ProxmoxMetricsSample, type ProxmoxNodeSample } from "../../web/tests/modules/fixtures.ts";
import { proxmoxGroupsEmpty, proxmoxGroupsSample, type ProxmoxGroupsSample } from "../../web/tests/modules/proxmox-groups-fixtures.ts";
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

const shell = (path: string, variant: "default" | "empty" | "error", context: MockupDataContext) =>
  buildWorld("proxmox", path, variant, context.seed ?? DEFAULT_SEED, { edition: "server" });

interface IndexSample {
  world: MockupWorldData;
  /** Null when the whole read fails. */
  data: ProxmoxData | null;
  backups: ProxmoxBackupsData | null;
  jobs: ProxmoxBackupJobsData | null;
  /** Machines in no job, for the notice of the section. */
  uncovered: ProxmoxUncoveredData | null;
  /** ISOs, templates and bridges the creation of a guest offers (spec 0094). */
  images: ProxmoxImagesData | null;
  /** Templates the download of an image offers (spec 0095). */
  catalog: ProxmoxCatalogData | null;
  bridges: ProxmoxBridgesData | null;
  /** Network of the nodes (spec 0099): one with pending changes, one without and one offline. */
  network: ProxmoxNetworkData | null;
  /** Defined storages (spec 0100): the one of the system, one with disks of machines, an NFS a backup job uses, a Proxmox Backup Server with a password, one inactive on a node, one off and one only read. */
  storages: ProxmoxStoragesData | null;
  /** Access (spec 0101): root@pam with the token of the connection, a user with a group, a token and a permission, one off and one that expired. What is in effect of each one is worked out from it. */
  access: ProxmoxAccessSample | null;
  /** Firewall (spec 0102): the one of the datacenter with a rule for the management, a node, a machine that is on and one that is off. */
  firewall: ProxmoxFirewallSample | null;
  /** Cluster (spec 0103): `lab` with quorum and a node offline, a machine that is on, one that is off and one in error in the high availability, a group with priorities and a migration network. */
  cluster: ProxmoxClusterSample | null;
  /** Pools, tags and actions on a group (spec 0108): producao with two machines and a storage, laboratorio, an empty pool and the tag web with a color. */
  groups: ProxmoxGroupsSample | null;
  /** Files (spec 0104): two disk images, a template made from one of them, and three snippets, one used by two machines and one by none. `?mode=local` reads their content. */
  files: ProxmoxFilesSample | null;
  /** Disks (spec 0105): on pve1 one of the system, two in the mirror of ZFS `tank`, one in the group `dados`, a worn SSD and a failing HDD without use and a USB one without SMART; on pve3 a directory. `?mode=local` wipes them. */
  disks: ProxmoxDisksSample | null;
  /** Use of the storages in the last month (spec 0107): `local-lvm` fills in 23 days and `nas` is stable. */
  metrics: ProxmoxMetricsSample | null;
}

/** The images of the server, with its two disk images. */
const images = (): ProxmoxImagesData => proxmoxImages({ images: [...proxmoxImages().images, ...proxmoxDiskImages()] });

/** The server with the template that came from a disk image. */
function withTemplate() {
  const base = proxmoxConnection({ tlsVerify: false });
  const vm = base.guests.find((entry) => entry.type === "vm")!;
  return { ...base, guests: [...base.guests, { ...vm, vmid: 9000, name: "noble-modelo", node: "pve1", status: "stopped", template: true, cpu: null, memUsedBytes: null, uptimeSeconds: null, tags: [] }] };
}

export function index(rawVariant = "default", context: MockupDataContext = {}): IndexSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox", variant, context);
  if (variant === "empty") return { world, data: { connections: [] }, backups: null, jobs: null, uncovered: null, images: null, catalog: null, bridges: null, network: null, storages: null, access: null, firewall: null, cluster: null, groups: proxmoxGroupsEmpty(), files: null, disks: null, metrics: null };
  if (variant === "error") return { world, data: null, backups: null, jobs: null, uncovered: null, images: null, catalog: null, bridges: null, network: null, storages: null, access: null, firewall: null, cluster: null, groups: null, files: null, disks: null, metrics: null };
  return { world, groups: proxmoxGroupsSample(), backups: proxmoxBackups(), jobs: proxmoxJobs(), uncovered: proxmoxUncovered(), images: images(), files: proxmoxFiles(), disks: proxmoxDisksSample(), metrics: proxmoxMetricsSample(), catalog: proxmoxCatalog(), bridges: proxmoxBridges(), network: proxmoxNetwork(), storages: proxmoxStorages(), access: proxmoxAccess(), firewall: proxmoxFirewall(), cluster: proxmoxClusterSample(), data: proxmox(withTemplate(), proxmoxFailing(), proxmoxFailing("cliente", "forbidden")) };
}

type ConsoleSample = "serial" | "no-serial" | "container" | "container-shell" | "stopped" | "template" | "no-address";

interface GuestSample {
  world: MockupWorldData;
  data: ProxmoxGuestData | null;
  snapshots: ProxmoxSnapshotsData | null;
  backups: ProxmoxBackupsData | null;
  /** Nodes and storages the clone, the restore and the migration offer. */
  places: ProxmoxData;
  /** Bridges a network card offers (spec 0095). */
  bridges: ProxmoxBridgesData | null;
  /** ISOs a CD drive offers (spec 0096). */
  images: ProxmoxImagesData | null;
  /** The states of the cloud-init (specs 0097 and 0104); `?cloudinit=` picks one on the page. */
  cloudInits: Record<"configured" | "no-drive" | "pending" | "own-files", ProxmoxCloudInit>;
  /** The machines of each state of the console (spec 0098); `?console=` picks one on the page. */
  consoles: Record<ConsoleSample, Partial<ProxmoxGuestDetail>>;
  /** The files of cloud-init each part may take (spec 0104). */
  files: ProxmoxFilesSample;
  /** The configuration Proxmox generates, by part. */
  dumps: Record<ProxmoxCloudInitDumpType, ProxmoxCloudInitDump> | null;
  /** Use over time (spec 0107); a machine that stayed off has none. */
  metrics: ProxmoxMetricsSample | null;
}

const cloudInits: GuestSample["cloudInits"] = {
  configured: proxmoxCloudInit(),
  "no-drive": proxmoxCloudInitNoDrive(),
  pending: proxmoxCloudInit({ pending: ["user", "sshKeys", "network:net0"] }),
  "own-files": proxmoxCloudInit({ custom: "user=local:snippets/base-user.yaml,network=local:snippets/rede.yaml", customFiles: { user: { volume: "local:snippets/base-user.yaml", exists: true }, network: { volume: "local:snippets/rede.yaml", exists: true }, meta: null, vendor: null } }),
};
const dumps: GuestSample["dumps"] = { user: proxmoxCloudInitDump("user"), network: proxmoxCloudInitDump("network"), meta: proxmoxCloudInitDump("meta") };

const consoleOf = (options?: Parameters<typeof proxmoxConsole>[1]) => ({ console: proxmoxConsole(proxmoxGuest().guest, options) });
/** Another kind or state of machine, with the console that comes from it. */
function machine(extra: Partial<ProxmoxGuestDetail>): Partial<ProxmoxGuestDetail> {
  return { ...extra, console: proxmoxGuest(extra).guest.console };
}
const off = { status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null };
const sampleContainer: Partial<ProxmoxGuestDetail> = { vmid: 101, name: "banco", type: "lxc", cloudInit: null, bootOrder: null, bootDevices: [] };
const consoles: GuestSample["consoles"] = {
  serial: consoleOf(),
  "no-serial": consoleOf({ serial: false }),
  container: machine(sampleContainer),
  "container-shell": { ...sampleContainer, console: proxmoxConsole(proxmoxGuest(sampleContainer).guest, { mode: "shell" }) },
  stopped: machine(off),
  template: machine({ ...off, vmid: 9000, name: "debian-13-modelo", template: true }),
  "no-address": consoleOf({ address: false }),
};

/** The cluster with a second storage for disks on pve1, so that a disk has where to go (spec 0096), and with disk images turned on in the `local` of pve1 (spec 0104). */
function movable(): ProxmoxData {
  const base = proxmoxCluster();
  const lvm = base.storage.find((entry) => entry.name === "local-lvm")!;
  return proxmox({ ...base, storage: [...base.storage.map((entry) => (entry.name === "local" && entry.node === "pve1" ? { ...entry, content: [...entry.content, "import"] } : entry)), { ...lvm, name: "ssd" }] });
}

export function guest(rawVariant = "default", context: MockupDataContext = {}): GuestSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox/casa/guests/100", variant, context);
  const places = movable();
  if (variant === "error") return { world, data: null, snapshots: null, backups: null, places, bridges: null, images: null, files: proxmoxFiles(), cloudInits, consoles, dumps: null, metrics: null };
  if (variant === "empty") {
    return { world, places, files: proxmoxFiles(), cloudInits, consoles, dumps, metrics: proxmoxMetricsEmpty(), bridges: proxmoxBridges(), images: proxmoxImages({ images: [] }), backups: proxmoxBackups({ backups: [] }), snapshots: proxmoxSnapshots({ snapshots: [] }), data: proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, os: null, description: null, tags: [], disks: [], networks: [], cloudInit: proxmoxCloudInitNoDrive({ networks: [] }) }) };
  }
  const { disks, networks } = proxmoxGuest().guest;
  const data = proxmoxGuest({
    disks: [...disks, { id: "scsi1", source: "local-lvm:vm-100-disk-1", storage: "local-lvm", sizeBytes: 50 * 1024 ** 3, cdrom: false, mountPoint: null }],
    unusedDisks: [{ id: "unused0", volume: "local-lvm:vm-100-disk-7" }],
    bootDisk: "scsi0",
    networks,
    cloudInit: cloudInits.configured,
  });
  return { world, data, files: proxmoxFiles(), cloudInits, consoles, dumps, metrics: proxmoxMetricsSample(), bridges: proxmoxBridges(), images: proxmoxImages(), snapshots: proxmoxSnapshots(), backups: proxmoxBackups(), places };
}

interface NodeSample {
  world: MockupWorldData;
  /** Null when the node does not answer. */
  node: ProxmoxNodeSample | null;
  /** The node the connection goes through, in a cluster that loses the quorum without it; `?through=1` shows it. */
  through: ProxmoxNodeSample | null;
  /** Use over time and top consumers (spec 0107): a day with the processor busy at night and half an hour without data. */
  metrics: ProxmoxMetricsSample | null;
  /** The plans of Start all, Shut down all and Migrate all (spec 0108). */
  groups: ProxmoxGroupsSample | null;
}

/** One node (spec 0106): `pve1` with a kernel that waits for a restart, six updates, a failed service and a certificate near its end; empty, up to date and without tasks. */
interface ConnectionEditSample {
  world: MockupWorldData;
  /** The servers the page reads; the edited one is `casa`, with an expired certificate in the error variant. */
  data: ProxmoxData | null;
}

/** The page that edits a server (spec 0120): filled in, with the certificate of the server expired, and without the server. */
export function connectionEdit(rawVariant = "default", context: MockupDataContext = {}): ConnectionEditSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox/casa/connection/edit", variant, context);
  if (variant === "empty") return { world, data: { connections: [] } };
  if (variant === "error") return { world, data: proxmox(proxmoxConnection({ tlsVerify: true, nodes: [], guests: [], storage: [], error: { kind: "tls", reason: "expired", message: "The certificate of pve.casa.lan expired." } })) };
  return { world, data: proxmox(proxmoxConnection()) };
}

export function node(rawVariant = "default", context: MockupDataContext = {}): NodeSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox/casa/node/pve1", variant, context);
  if (variant === "error") return { world, node: null, through: null, metrics: null, groups: null };
  const through = { throughNode: true, quorum: PVE_QUORUM_LOST };
  return variant === "empty"
    ? { world, groups: proxmoxGroupsEmpty(), metrics: proxmoxMetricsEmpty(), node: proxmoxNodeCalm({ tasks: [], log: [] }), through: proxmoxNodeCalm({ tasks: [], log: [], ...through }) }
    : { world, groups: proxmoxGroupsSample(), metrics: proxmoxMetricsSample(), node: proxmoxNodeSample(), through: proxmoxNodeSample(through) };
}
