/**
 * Pure domain helpers and validation for managed SSH machines in the web UI
 * (spec 0118, T058, T059).
 */
import { useCallback, useEffect, useState } from "react";
import { api, type ApiError } from "../../lib/api.ts";
import { FOLLOW_MS, isRunning } from "../../lib/operations.ts";
import type { MachineImportPreviewData, MachineImportSource, MachineNextStep, ManagedMachine, OperationView } from "../../lib/types.ts";
import { NEXT_STEP_IDS } from "../../../../shared/machines/next-step.ts";

export const RESERVED_MACHINE_NAMES = new Set(["keys", "import", "new", "tailscale", "runs", "update", "reboot", "ansible-inventory"]);
export const MACHINE_NAME_RE = /^[a-z0-9][a-z0-9-]{0,62}$/;
export const LINUX_USER_RE = /^[a-z_][a-z0-9_.-]{0,31}\$?$/;
const HOST_OR_IPV4_RE = /^[A-Za-z0-9][A-Za-z0-9.-]{0,252}$/;
const IPV6_RE = /^[0-9a-fA-F:]+(?:%[A-Za-z0-9._-]+)?$/;

export const IMPORT_SOURCES: readonly MachineImportSource[] = [
  "ssh-config",
  "tailscale",
  "swarm",
  "ansible",
  "proxmox",
];

export function isImportSource(value: string): value is MachineImportSource {
  return (IMPORT_SOURCES as readonly string[]).includes(value);
}

export function isValidMachineName(raw: string): boolean {
  const name = raw.trim();
  return Boolean(name) && !name.startsWith("-") && !RESERVED_MACHINE_NAMES.has(name) && MACHINE_NAME_RE.test(name);
}

export function isValidAddress(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("-")) return false;
  const bare = trimmed.startsWith("[") && trimmed.endsWith("]") ? trimmed.slice(1, -1) : trimmed;
  if (bare.includes(":")) return IPV6_RE.test(bare);
  return HOST_OR_IPV4_RE.test(bare) && !bare.includes("..");
}

export function isValidUser(raw: string): boolean {
  const user = raw.trim();
  return Boolean(user) && !user.startsWith("-") && LINUX_USER_RE.test(user);
}

export function isValidPort(raw: string): boolean {
  const trimmed = raw.trim();
  if (!/^[1-9]\d{0,4}$/.test(trimmed)) return false;
  const n = Number(trimmed);
  return Number.isInteger(n) && n >= 1 && n <= 65535;
}

export function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function machineSummary(machines: readonly ManagedMachine[]) {
  let up = 0;
  let down = 0;
  let untrusted = 0;
  let withTailscale = 0;
  for (const m of machines) {
    if (m.lastState?.status === "up") up += 1;
    else if (m.lastState?.status && m.lastState.status !== "up") down += 1;
    if (!m.hostFingerprint) untrusted += 1;
    if (
      m.lastState?.tailscale?.state === "Running" ||
      m.origins.some((o) => o.kind === "tailscale") ||
      m.links.some((l) => l.kind === "tailscale")
    ) {
      withTailscale += 1;
    }
  }
  return { total: machines.length, up, down, untrusted, withTailscale };
}

export function machineStateBadge(m: ManagedMachine): { tone: "ok" | "warn" | "error" | "off"; key: string } {
  const status = m.lastState?.status;
  const reason = m.lastState?.reason;
  if (reason === "identity-changed") return { tone: "error", key: "mach.state.changed" };
  if (reason === "needs-key") return { tone: "warn", key: "mach.state.needsKey" };
  if (status === "up") return { tone: "ok", key: "mach.state.up" };
  if (status === "down") return { tone: "error", key: "mach.state.down" };
  if (status === "refused") return { tone: "warn", key: "mach.state.refused" };
  if (status === "failed") return { tone: "error", key: "mach.state.failed" };
  if (status === "cancelled") return { tone: "off", key: "mach.state.cancelled" };
  if (!m.hostFingerprint) return { tone: "warn", key: "mach.state.untrusted" };
  return { tone: "off", key: "mach.state.never" };
}

export function formatUptime(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "—";
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatGbFromKb(kb: number | null | undefined): string {
  if (kb === null || kb === undefined || !Number.isFinite(kb)) return "—";
  return `${(kb / 1_048_576).toFixed(1)} GB`;
}

export function percentUsed(used: number, total: number): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((used / total) * 100)));
}

/** The ssh line that opens a terminal on a machine: its ~/.ssh/config alias, or user, address, port and key. */
export function sshCommand(m: ManagedMachine): string {
  if (m.sshAlias) return `ssh ${m.sshAlias}`;
  return ["ssh", ...(m.port === 22 ? [] : ["-p", String(m.port)]), ...(m.keyPath ? ["-i", m.keyPath] : []), `${m.user}@${m.address}`].join(" ");
}

/** Reads a started run again each second until it ends; an aborted `signal` stops the reading, not the run. */
export async function followToEnd(started: OperationView, signal?: AbortSignal): Promise<OperationView> {
  let view = started;
  while (isRunning(view) && !signal?.aborted) {
    view = await api.follow(view.id);
    if (isRunning(view)) await new Promise((resolve) => setTimeout(resolve, FOLLOW_MS));
  }
  return view;
}

/** What the preview of a source answered: the candidates, a choice the source needs first, or a failure. */
export interface ImportPreviewState {
  preview?: MachineImportPreviewData;
  /** Projects, environments or connections to choose from, each with the path of its page. */
  choices?: { kind: "project" | "environment" | "connection"; items: { name: string; href: string }[] };
  loading: boolean;
  failed: boolean;
  /** Message of the service when it refused the source. */
  message?: string;
}

const names = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

/** The choice the service asked for in the details of a refusal, as paths without a query string. */
function choicesOf(source: MachineImportSource, details: Record<string, unknown> | undefined, scope: string | undefined): ImportPreviewState["choices"] {
  const path = (...parts: string[]) => `/machines/import/${[source, ...parts].map(encodeURIComponent).join("/")}`;
  const project = typeof details?.project === "string" ? details.project : scope;
  const list = (kind: "project" | "environment" | "connection", items: string[], href: (name: string) => string) =>
    items.length ? { kind, items: items.map((name) => ({ name, href: href(name) })) } : undefined;
  if (source === "proxmox") return list("connection", names(details?.connections), (name) => path(name));
  if (source !== "ansible") return undefined;
  return list("project", names(details?.projects), (name) => path(name)) ?? (project ? list("environment", names(details?.environments), (name) => path(project, name)) : undefined);
}

/** Loads the passive preview of a source; `scope` is the Ansible project or the Proxmox connection. */
export function useImportPreview(source: MachineImportSource | null, scope?: string, environment?: string) {
  const [state, setState] = useState<ImportPreviewState>({ loading: true, failed: false });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!source) return;
    let stale = false;
    setState({ loading: true, failed: false });
    api.machineImportPreview(source, source === "proxmox" ? { connection: scope } : { project: scope, environment }).then(
      (preview) => {
        if (!stale) setState({ preview, loading: false, failed: false });
      },
      (cause: Partial<ApiError>) => {
        if (stale) return;
        const choices = choicesOf(source, cause.details, scope);
        setState({ choices, loading: false, failed: !choices, message: cause.status === 404 || cause.status === 409 ? cause.message : undefined });
      },
    );
    return () => {
      stale = true;
    };
  }, [source, scope, environment, turn]);
  return { ...state, reload: useCallback(() => setTurn((value) => value + 1), []) };
}

/** Classifies a machine read failure so 403 and 503/network are never shown as "not found". */
export function readErrorKind(error: unknown): "forbidden" | "not-found" | "unavailable" | null {
  if (!error) return null;
  const err = error as Partial<ApiError> & { status?: number; code?: string };
  if (err.status === 403 || err.code === "forbidden") return "forbidden";
  if (err.status === 404 || err.code === "not_found") return "not-found";
  return "unavailable";
}

/** Unwraps `plan` data from an `OperationView` dry-run response. */
export function extractPlanData<T>(view: OperationView): T | null {
  const raw = (view.plan as { data?: Record<string, unknown> } | null)?.data;
  if (!raw) return null;
  const layer1 = (raw.plan && typeof raw.plan === "object" ? raw.plan : raw) as Record<string, unknown>;
  const layer2 = (layer1.plan && typeof layer1.plan === "object" ? layer1.plan : layer1) as T;
  return layer2 ?? null;
}

/** Formats duration between two ISO timestamps in a short human string. */
export function formatRunDuration(startedAt: string, finishedAt: string): string {
  const start = Date.parse(startedAt);
  const end = Date.parse(finishedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "—";
  const sec = Math.round((end - start) / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem > 0 ? `${min}m ${rem}s` : `${min}m`;
}

/** Maps a machine run final state to a StatusBadge tone. */
export function runStateTone(state: string): "ok" | "warn" | "error" | "off" {
  if (state === "ok") return "ok";
  if (state === "refused" || state === "timeout") return "warn";
  if (state === "failed") return "error";
  return "off";
}

/** Loads one managed machine while preserving HTTP status classification (403 vs 404 vs 503). */
export function useMachineDetail(name: string) {
  const [state, setState] = useState<{
    machine?: ManagedMachine;
    terminal?: string;
    loading: boolean;
    errorKind: "forbidden" | "not-found" | "unavailable" | null;
  }>({ loading: true, errorKind: null });
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let stale = false;
    setState((prev) => ({ machine: prev.machine, terminal: prev.terminal, loading: true, errorKind: null }));
    api.machineDetail(name).then(
      (res) => {
        if (!stale) {
          setState({
            machine: res.machine,
            terminal: res.terminal ?? `setupvibe machines ssh ${res.machine.name}`,
            loading: false,
            errorKind: null,
          });
        }
      },
      (err) => {
        if (!stale) setState({ loading: false, errorKind: readErrorKind(err) });
      },
    );
    return () => {
      stale = true;
    };
  }, [name, turn]);

  const reload = useCallback(() => setTurn((v) => v + 1), []);
  return { ...state, reload };
}

/* ------------------------------------------------- Spec 0122: next step and use */

/** The order of the steps, from the core (FR-001); the web never computes a step, it only groups and translates them. */
export { NEXT_STEP_IDS };

/** Where the next step of machines leads: a page (with the machines marked in the history state) or a status read. */
export type StepTarget = { kind: "page"; path: string; selected?: string[] } | { kind: "status"; names: string[] };

const machinePath = (name: string, rest = "") => `/machines/${encodeURIComponent(name)}${rest}`;

/** The page that resolves the step of one machine (AC-004). */
export function stepTarget(step: MachineNextStep, name: string): StepTarget {
  switch (step.id) {
    case "identity-changed":
    case "identity-unknown":
      return { kind: "page", path: machinePath(name, "/trust") };
    case "needs-key":
      return { kind: "page", path: machinePath(name, "/keys/install") };
    case "unreachable":
      return { kind: "page", path: machinePath(name, "/edit") };
    case "access-failed":
      return { kind: "page", path: machinePath(name) };
    case "disk-full":
      return { kind: "page", path: machinePath(name, "/terminal") };
    case "updates":
      return { kind: "page", path: machinePath(name, "/update") };
    case "tailscale":
      return { kind: "page", path: machinePath(name, "/tailscale") };
    case "never-read":
    case "ok":
      return { kind: "status", names: [name] };
  }
}

/** The action of a group of "O que fazer agora": the batch pages take every machine; the others open the first one. */
export function groupTarget(id: MachineNextStep["id"], names: readonly string[]): StepTarget {
  if (names.length > 1 && id === "updates") return { kind: "page", path: "/machines/update", selected: [...names] };
  if (names.length > 1 && id === "tailscale") return { kind: "page", path: "/machines/tailscale", selected: [...names] };
  if (id === "never-read" || id === "unreachable" || id === "ok") return { kind: "status", names: [...names] };
  return stepTarget({ id, level: "info", command: "" }, names[0]!);
}

export interface StepGroup {
  id: MachineNextStep["id"];
  level: MachineNextStep["level"];
  names: string[];
}

/** The machines grouped by next step, in the order of the core; machines in order are left out. */
export function stepGroups(machines: readonly ManagedMachine[]): StepGroup[] {
  const groups = new Map<MachineNextStep["id"], StepGroup>();
  for (const m of machines) {
    const step = m.nextStep;
    if (!step || step.id === "ok") continue;
    const group = groups.get(step.id) ?? { id: step.id, level: step.level, names: [] };
    group.names.push(m.name);
    groups.set(step.id, group);
  }
  return NEXT_STEP_IDS.flatMap((id) => (groups.has(id) ? [groups.get(id)!] : []));
}

/** One share of use, or why it has none: the reason the reading gave, never a zero. */
export type Share = { percent: number } | { percent: null; reason?: string };

/** CPU (load of one minute over the cores), memory and disk in use, from the last reading. */
export function machineUsage(m: ManagedMachine): { cpu: Share; mem: Share; disk: Share } | null {
  const s = m.lastState;
  if (!s || s.status !== "up") return null;
  const missing = s.missing ?? {};
  const cores = s.cpu?.cores ?? null;
  const load = s.cpu?.load?.[0] ?? null;
  const cpu: Share = cores && load !== null ? { percent: Math.min(100, Math.round((load / cores) * 100)) } : { percent: null, reason: missing.cpu };
  const mem: Share = s.memory && s.memory.totalKb > 0 ? { percent: percentUsed(s.memory.totalKb - s.memory.availableKb, s.memory.totalKb) } : { percent: null, reason: missing.memory };
  const disk: Share = s.disk && s.disk.totalKb > 0 ? { percent: percentUsed(s.disk.usedKb, s.disk.totalKb) } : { percent: null, reason: missing.disk };
  return { cpu, mem, disk };
}

const SYSTEM_NAMES: Record<string, string> = { debian: "Debian", ubuntu: "Ubuntu", arch: "Arch Linux", fedora: "Fedora", rhel: "RHEL", rocky: "Rocky Linux", almalinux: "AlmaLinux", alpine: "Alpine", centos: "CentOS", opensuse: "openSUSE" };

/** A short name of the system, such as "Debian 12", or null before the first reading. */
export function systemShort(m: ManagedMachine): string | null {
  const sys = m.lastState?.system;
  if (!sys) return null;
  const id = sys.id?.toLowerCase() ?? "";
  const base = SYSTEM_NAMES[id] ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : sys.name);
  if (!base) return null;
  return sys.version && id !== "arch" ? `${base} ${sys.version}` : base;
}

/** A reading older than one day shows as old, without changing the state (edge cases of the spec). */
export const STALE_MS = 24 * 3600 * 1000;

export function isStale(iso: string | null | undefined, now = Date.now()): boolean {
  if (!iso) return false;
  const at = Date.parse(iso);
  return Number.isFinite(at) && now - at > STALE_MS;
}

/** "há 5 minutos" / "5 minutes ago". */
export function relativeTime(iso: string, language: string, now = Date.now()): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "—";
  const seconds = Math.round((at - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(language, { numeric: "always" });
  const abs = Math.abs(seconds);
  if (abs < 60) return rtf.format(Math.min(-1, Math.round(seconds / 60) || -1), "minute");
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), "hour");
  return rtf.format(Math.round(seconds / 86400), "day");
}

/** Machines already on the list with the same address, for the warning of the form (FR-008). */
export function sameAddress(machines: readonly ManagedMachine[], address: string, except?: string): ManagedMachine[] {
  const wanted = address.trim().toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  if (!wanted) return [];
  return machines.filter((m) => m.name !== except && m.address.toLowerCase().replace(/\.$/, "") === wanted);
}
