/**
 * Mockup data for the Proxmox screens (specs 0090 and 0091): the servers with
 * their nodes, guests and storage, and the detail of one VM with its
 * snapshots. The pages take the sample through their `load`, so the world
 * only carries the shell; the shell answers the snapshots from the page props.
 */
import type { ProxmoxData, ProxmoxGuestData, ProxmoxSnapshotsData } from "../../web/src/lib/types.ts";
import { proxmox, proxmoxConnection, proxmoxFailing, proxmoxGuest, proxmoxSnapshots } from "../../web/tests/modules/fixtures.ts";
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

const shell = (path: string, variant: "default" | "empty" | "error", context: MockupDataContext) =>
  buildWorld("proxmox", path, variant, context.seed ?? DEFAULT_SEED, { edition: "server" });

/** `data` is null when the whole read fails. */
export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData; data: ProxmoxData | null } {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox", variant, context);
  if (variant === "empty") return { world, data: { connections: [] } };
  if (variant === "error") return { world, data: null };
  return { world, data: proxmox(proxmoxConnection({ tlsVerify: false }), proxmoxFailing(), proxmoxFailing("cliente", "forbidden")) };
}

interface GuestSample {
  world: MockupWorldData;
  data: ProxmoxGuestData | null;
  snapshots: ProxmoxSnapshotsData | null;
  /** Nodes and storages the clone offers. */
  places: ProxmoxData;
}

export function guest(rawVariant = "default", context: MockupDataContext = {}): GuestSample {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox/casa/guests/100", variant, context);
  const places = proxmox();
  if (variant === "error") return { world, data: null, snapshots: null, places };
  if (variant === "empty") {
    return { world, places, snapshots: proxmoxSnapshots({ snapshots: [] }), data: proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, os: null, description: null, tags: [], disks: [], networks: [] }) };
  }
  return { world, data: proxmoxGuest(), snapshots: proxmoxSnapshots(), places };
}
