/**
 * Next step of a managed machine (spec 0122, FR-001, FR-002, DEC-001).
 *
 * One step per machine, computed from what the list already has (the saved
 * fingerprint, the last state and the origins), with no SSH and no network.
 * The CLI, the API, the MCP, the web and the TUI all read this one result:
 * the screens only translate the `id` and open the page that resolves it.
 *
 * The order is the order of FR-001, from the most serious to "in order":
 * identity changed, no identity, needs a key, never read, not answering,
 * refused or failed, disk at 90% or more, pending updates, outside the
 * Tailscale network and in order. A machine with two reasons gets the first.
 *
 * Pure module: no Node import, so the web can share the types.
 */

export const NEXT_STEP_IDS = [
  "identity-changed",
  "identity-unknown",
  "needs-key",
  "never-read",
  "unreachable",
  "access-failed",
  "disk-full",
  "updates",
  "tailscale",
  "ok",
] as const;

export type NextStepId = (typeof NEXT_STEP_IDS)[number];
export type NextStepLevel = "error" | "warn" | "info" | "ok";

export interface NextStep {
  id: NextStepId;
  level: NextStepLevel;
  /** The CLI line that resolves the step, such as `setupvibe server machines trust web-1`. */
  command: string;
}

/** Share of the disk from which the step asks to free space. */
export const DISK_FULL_PERCENT = 90;

/** The fields of a machine the step reads; a full `Machine` of the store fits. */
export interface NextStepMachine {
  name: string;
  address: string;
  port?: number;
  keyPath?: string | null;
  hostFingerprint: string | null;
  lastState: Record<string, unknown> | null;
  lastCheckedAt?: string | null;
  origins?: ReadonlyArray<{ kind: string }>;
  links?: ReadonlyArray<{ kind: string }>;
}

const LEVEL: Record<NextStepId, NextStepLevel> = {
  "identity-changed": "error",
  "identity-unknown": "warn",
  "needs-key": "warn",
  "never-read": "info",
  unreachable: "error",
  "access-failed": "warn",
  "disk-full": "error",
  updates: "warn",
  tailscale: "info",
  ok: "ok",
};

/** A `.ts.net` name or an address of the Tailscale range 100.64.0.0/10. */
export function isTailnetAddress(address: string): boolean {
  const host = address.trim().toLowerCase().replace(/\.$/, "");
  if (host.endsWith(".ts.net")) return true;
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!parts) return false;
  const first = Number(parts[1]);
  const second = Number(parts[2]);
  return first === 100 && second >= 64 && second <= 127;
}

const record = (value: unknown): Record<string, unknown> | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const finite = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** Percent of the disk in use, or null when the reading has no disk. */
export function diskPercent(state: Record<string, unknown> | null): number | null {
  const disk = record(state?.disk);
  const total = finite(disk?.totalKb);
  const used = finite(disk?.usedKb);
  if (total === null || used === null || total <= 0) return null;
  return Math.round((used / total) * 100);
}

function onTailscale(machine: NextStepMachine, state: Record<string, unknown> | null): boolean {
  if (record(state?.tailscale)?.state === "Running") return true;
  if (isTailnetAddress(machine.address)) return true;
  return [...(machine.origins ?? []), ...(machine.links ?? [])].some((item) => item.kind === "tailscale");
}

function stepId(machine: NextStepMachine): NextStepId {
  const state = record(machine.lastState);
  const status = typeof state?.status === "string" ? state.status : null;
  const reason = typeof state?.reason === "string" ? state.reason : null;
  if (reason === "identity-changed") return "identity-changed";
  if (!machine.hostFingerprint || reason === "identity-unknown") return "identity-unknown";
  if (reason === "needs-key") return "needs-key";
  if (!state || !status) return "never-read";
  if (status === "down" || reason === "unreachable") return "unreachable";
  if (status !== "up") return "access-failed";
  const disk = diskPercent(state);
  if (disk !== null && disk >= DISK_FULL_PERCENT) return "disk-full";
  const updates = finite(state.updates);
  if (updates !== null && updates > 0) return "updates";
  if (!onTailscale(machine, state)) return "tailscale";
  return "ok";
}

function commandOf(id: NextStepId, machine: NextStepMachine, cli: string): string {
  const name = machine.name;
  switch (id) {
    case "identity-changed":
    case "identity-unknown":
      return `${cli} trust ${name}`;
    case "needs-key":
      return `${cli} keys install ${name} --key ~/.ssh/id_ed25519.pub`;
    case "access-failed":
      return `${cli} show ${name}`;
    case "disk-full":
      return `${cli} ssh ${name}`;
    case "updates":
      return `${cli} update ${name}`;
    case "tailscale":
      return `${cli} tailscale install ${name}`;
    case "never-read":
    case "unreachable":
    case "ok":
      return `${cli} status ${name}`;
  }
}

/**
 * The next step of one machine. `cli` is the start of the command line, such
 * as `setupvibe server machines`; the command adds the words and the name.
 */
export function nextStep(machine: NextStepMachine, options: { cli?: string } = {}): NextStep {
  const id = stepId(machine);
  return { id, level: LEVEL[id], command: commandOf(id, machine, options.cli ?? "setupvibe machines") };
}
