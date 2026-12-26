/**
 * Mockup data for the Proxmox screens (spec 0090): the servers with their
 * nodes, guests and storage, and the detail of one VM. The pages take the
 * sample through their `load`, so the world only carries the shell.
 */
import type { ProxmoxData, ProxmoxGuestData } from "../../web/src/lib/types.ts";
import { proxmox, proxmoxConnection, proxmoxFailing, proxmoxGuest } from "../../web/tests/modules/fixtures.ts";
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

export function guest(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData; data: ProxmoxGuestData | null } {
  const variant = normalizeVariant(rawVariant);
  const world = shell("/proxmox/casa/guests/100", variant, context);
  if (variant === "error") return { world, data: null };
  if (variant === "empty") {
    return { world, data: proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, os: null, description: null, tags: [], disks: [], networks: [] }) };
  }
  return { world, data: proxmoxGuest() };
}
