/**
 * Mockup data for the Proxmox screens (specs 0090 to 0094): the servers with
 * their nodes, guests and storage, and the detail of one VM with its
 * snapshots, the backups of both and the backup jobs. The pages take the sample through their `load`, so
 * the world only carries the shell; the shell answers the snapshots, the backups, the jobs, the images and the
 * bridges from the page props.
 */
import type { ProxmoxBackupJobsData, ProxmoxBackupsData, ProxmoxBridgesData, ProxmoxData, ProxmoxGuestData, ProxmoxImagesData, ProxmoxSnapshotsData, ProxmoxUncoveredData } from "../../web/src/lib/types.ts";
import { proxmox, proxmoxBackups, proxmoxBridges, proxmoxCluster, proxmoxConnection, proxmoxFailing, proxmoxGuest, proxmoxImages, proxmoxJobs, proxmoxSnapshots, proxmoxUncovered } from "../../web/tests/modules/fixtures.ts";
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
  bridges: ProxmoxBridgesData | null;
}

export function index(rawVariant = "default", context: MockupDataContext = {}): IndexSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox", variant, context);
  if (variant === "empty") return { world, data: { connections: [] }, backups: null, jobs: null, uncovered: null, images: null, bridges: null };
  if (variant === "error") return { world, data: null, backups: null, jobs: null, uncovered: null, images: null, bridges: null };
  return { world, backups: proxmoxBackups(), jobs: proxmoxJobs(), uncovered: proxmoxUncovered(), images: proxmoxImages(), bridges: proxmoxBridges(), data: proxmox(proxmoxConnection({ tlsVerify: false }), proxmoxFailing(), proxmoxFailing("cliente", "forbidden")) };
}

interface GuestSample {
  world: MockupWorldData;
  data: ProxmoxGuestData | null;
  snapshots: ProxmoxSnapshotsData | null;
  backups: ProxmoxBackupsData | null;
  /** Nodes and storages the clone, the restore and the migration offer. */
  places: ProxmoxData;
}

export function guest(rawVariant = "default", context: MockupDataContext = {}): GuestSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox/casa/guests/100", variant, context);
  const places = proxmox(proxmoxCluster());
  if (variant === "error") return { world, data: null, snapshots: null, backups: null, places };
  if (variant === "empty") {
    return { world, places, backups: proxmoxBackups({ backups: [] }), snapshots: proxmoxSnapshots({ snapshots: [] }), data: proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, os: null, description: null, tags: [], disks: [], networks: [] }) };
  }
  return { world, data: proxmoxGuest(), snapshots: proxmoxSnapshots(), backups: proxmoxBackups(), places };
}
