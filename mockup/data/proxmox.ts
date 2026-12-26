/**
 * Mockup data for the Proxmox screens (specs 0090 to 0092): the servers with
 * their nodes, guests and storage, and the detail of one VM with its
 * snapshots, and the backups of both. The pages take the sample through their `load`, so the world
 * only carries the shell; the shell answers the snapshots and the backups from the page props.
 */
import type { ProxmoxBackupsData, ProxmoxData, ProxmoxGuestData, ProxmoxSnapshotsData } from "../../web/src/lib/types.ts";
import { proxmox, proxmoxBackups, proxmoxCluster, proxmoxConnection, proxmoxFailing, proxmoxGuest, proxmoxSnapshots } from "../../web/tests/modules/fixtures.ts";
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

const shell = (path: string, variant: "default" | "empty" | "error", context: MockupDataContext) =>
  buildWorld("proxmox", path, variant, context.seed ?? DEFAULT_SEED, { edition: "server" });

/** `data` is null when the whole read fails. */
export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData; data: ProxmoxData | null; backups: ProxmoxBackupsData | null } {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox", variant, context);
  if (variant === "empty") return { world, data: { connections: [] }, backups: null };
  if (variant === "error") return { world, data: null, backups: null };
  return { world, backups: proxmoxBackups(), data: proxmox(proxmoxConnection({ tlsVerify: false }), proxmoxFailing(), proxmoxFailing("cliente", "forbidden")) };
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
