/**
 * The VM where this SetupVibe runs (spec 0121, FR-005 and FR-006).
 *
 * The VM is recognised by the MAC address of its network cards, read from
 * its configuration (`net0: virtio=BC:24:11:..`, `hwaddr=` on a container)
 * and compared with the cards of this machine, which any user can read
 * without privilege. A name alone never counts: two servers may have a VM
 * with the same name. Only guests that run are read, because this machine
 * runs; a local connection (pvesh) runs on the node itself, which is no VM.
 *
 * Shutting down, stopping, rebooting, suspending, rolling back a snapshot,
 * restoring over, migrating with a stop or removing this VM takes the panel
 * down. Alone, on the web, the CLI and the TUI, the command asks its name
 * typed in `--this-machine`; in a batch, in the power of its node, in the
 * high availability and over the MCP, which never sends that option, it is
 * refused. Without reading the configuration none of them goes on. Starting
 * the others does not change.
 */
import { networkInterfaces } from "node:os";
import { error } from "../core/app/errors.ts";
import { configSchema, guestPath, listGuests, networksOf, read, type GuestType, type ProxmoxGuest } from "./resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "./transport.ts";

/** The cards of this machine; replaceable in the tests, which never read the real ones. */
export const localMachine = {
  macs(): string[] {
    return [...new Set(Object.values(networkInterfaces()).flatMap((cards) => (cards ?? []).map((card) => card.mac.toLowerCase())).filter((mac) => mac && mac !== "00:00:00:00:00:00"))];
  },
};

/** Option of the commands that may take this machine down: its name, typed again. */
export const THIS_MACHINE_OPTION = { name: "--this-machine", description: "Name of the VM where SetupVibe runs, typed again, to act on it: the panel goes down and, once off, it only comes back from Proxmox.", argument: { name: "name" } } as const;

/** Every MAC address of the cards of a VM or container, in lower case. */
export function macsOf(config: Record<string, unknown>): string[] {
  return networksOf(config).map((card) => card.mac?.toLowerCase()).filter((mac): mac is string => Boolean(mac));
}

/** The MAC of the card that is also on this machine, or null. */
export function matchOf(config: Record<string, unknown>, macs: readonly string[] = localMachine.macs()): string | null {
  const mine = new Set(macs.map((mac) => mac.toLowerCase()));
  return macsOf(config).find((mac) => mine.has(mac)) ?? null;
}

const isLocal = (transport: ProxmoxTransport) => transport.origin !== undefined && transport.origin.url === null;

/**
 * The MAC that makes this guest this machine, or null; reads its configuration.
 * A failed read throws: an action that may take the panel down does not go on
 * without knowing. Only the lists, where the mark informs, take it as unknown.
 */
export async function thisMachineOf(transport: ProxmoxTransport, guest: Pick<ProxmoxGuest, "node" | "type" | "vmid">): Promise<string | null> {
  if (isLocal(transport)) return null;
  const macs = localMachine.macs();
  if (!macs.length) return null;
  return matchOf(await read(transport, configSchema, `${guestPath(guest)}/config`), macs);
}

const unknownWhenUnread = (e: unknown): null => {
  if (e instanceof ProxmoxError) return null;
  throw e;
};

/**
 * The running guest that is this machine, by vmid with its MAC; reads the
 * configuration of each guest that runs. With `lenient`, for the lists, a
 * guest whose configuration does not come is not marked, and the others are.
 */
export async function findThisMachine(transport: ProxmoxTransport, guests: readonly ProxmoxGuest[], { lenient = false } = {}): Promise<{ vmid: number; mac: string } | null> {
  if (isLocal(transport) || !localMachine.macs().length) return null;
  const running = guests.filter((g) => g.status === "running" && !g.template);
  const found = await Promise.all(running.map(async (g) => ({ vmid: g.vmid, mac: await (lenient ? thisMachineOf(transport, g).catch(unknownWhenUnread) : thisMachineOf(transport, g)) })));
  const hit = found.find((f) => f.mac);
  return hit ? { vmid: hit.vmid, mac: hit.mac! } : null;
}

/** The guests with `thisMachine` and `mac` on each one. */
export async function markThisMachine<G extends ProxmoxGuest>(transport: ProxmoxTransport, guests: readonly G[]): Promise<Array<G & { thisMachine: boolean; mac: string | null }>> {
  const found = await findThisMachine(transport, guests, { lenient: true });
  return guests.map((g) => ({ ...g, thisMachine: found?.vmid === g.vmid, mac: found?.vmid === g.vmid ? found.mac : null }));
}

/** What each guarded action does to the panel, in the words of the refusal. */
const EFFECT: Record<string, string> = {
  shutdown: "shutting it down takes the panel down, and it only comes back when it is started from Proxmox",
  stop: "stopping it cuts the panel at once, and it only comes back when it is started from Proxmox",
  reboot: "rebooting it takes the panel down until the VM is back",
  suspend: "suspending it freezes the panel until it is resumed from Proxmox",
  rollback: "rolling it back restarts it in the state of the snapshot and takes the panel down",
  restore: "restoring over it replaces its disks and takes the panel down",
  migrate: "migrating it with a stop takes the panel down until it starts on the other node",
  remove: "removing it deletes the machine where SetupVibe runs",
  "node-power": "taking its node down takes the panel down with it",
  "ha-off": "the high availability would turn it off, and the panel with it",
  "ha-move": "the high availability would turn it off to move it, and the panel with it",
};

export interface ThisMachineTarget {
  vmid: number;
  name: string;
  type: GuestType;
  mac: string;
}

/** The text the person types: the name, or the vmid of a guest without one. */
export const typedNameOf = (target: Pick<ThisMachineTarget, "name" | "vmid">) => target.name || String(target.vmid);

/** Refuses an action on this machine unless its name was typed; `batch` refuses it whatever was typed. */
export function requireThisMachine(target: ThisMachineTarget, action: string, typed: string | undefined, { batch = false } = {}): void {
  const label = `${target.type} ${target.vmid} (${target.name || "no name"})`;
  const effect = EFFECT[action] ?? "it takes the panel down";
  const details = { reason: "this-machine", option: "--this-machine", vmid: target.vmid, mac: target.mac };
  if (batch) throw error.usage(`${label} is the VM where SetupVibe runs (card ${target.mac}): ${effect}. It is left out of actions on many guests and of the MCP; do it alone, from the web, the CLI or the TUI, typing its name.`, details);
  if (typed?.trim() !== typedNameOf(target)) {
    throw error.usage(`${label} is the VM where SetupVibe runs (card ${target.mac}): ${effect}. To go on, type its name: --this-machine ${typedNameOf(target)}.`, details);
  }
}

/** Refuses an action that would take down any of these guests when one of them is this machine: a node, or the high availability. */
export async function refuseThisMachine(transport: ProxmoxTransport, guests: readonly ProxmoxGuest[], action: string): Promise<void> {
  const mine = await findThisMachine(transport, guests);
  const guest = guests.find((g) => g.vmid === mine?.vmid);
  if (!mine || !guest) return;
  throw error.usage(`${guest.type} ${guest.vmid} (${guest.name || "no name"}) is the VM where SetupVibe runs (card ${mine.mac}): ${EFFECT[action] ?? "it takes the panel down"}. SetupVibe does not do it: use the panel or the shell of the Proxmox server.`, { reason: "this-machine", vmid: guest.vmid, mac: mine.mac });
}

/** The guest of this vmid when it is this machine and runs, with its MAC; null otherwise. */
export async function thisMachineByVmid(transport: ProxmoxTransport, connection: string, vmid: number): Promise<ThisMachineTarget | null> {
  if (isLocal(transport) || !localMachine.macs().length) return null;
  const guest = (await listGuests(transport)).find((g) => g.vmid === vmid);
  if (!guest || guest.status !== "running") return null;
  const mac = await thisMachineOf(transport, guest);
  void connection;
  return mac ? { vmid, name: guest.name, type: guest.type, mac } : null;
}
