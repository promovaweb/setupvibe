/**
 * Docker Swarm networks, volumes, secrets and configs domain module (spec 0114,
 * FR-004 to FR-007).
 *
 * Provides detail and creation for networks and volumes, and full list, detail,
 * create and remove for Swarm secrets and configs. Validates names, labels,
 * drivers, CIDR subnets (including overlap against existing networks) and the
 * 500 KiB payload limit before sending anything to the Engine. Never stores or
 * returns secret values in plans, errors or results.
 */
import type { Database } from "bun:sqlite";
import { latestMeasurements } from "../service/db.ts";
import type { DockerClient } from "../service/sources/docker.ts";
import {
  DockerSwarmError,
  extractEngineMessage,
  inspectSwarmState,
  requireSwarmManagerState,
  validateNodeLabel,
  type SwarmAvailability,
} from "./nodes.ts";

/** Built-in Docker system networks marked in detail views. */
export const SYSTEM_NETWORKS = new Set(["ingress", "bridge", "host", "none", "docker_gwbridge"]);

/** Docker Swarm secret and config payload limit (500 KiB). */
export const MAX_SWARM_OBJECT_BYTES = 500 * 1024;

/** Notice included on every secret read. */
export const SECRET_NO_VALUE_NOTICE = "Docker never returns the value of a secret.";

/** Warning shown whenever a config body is displayed. */
export const CONFIG_SENSITIVE_WARNING = "Config data is stored unencrypted and may contain sensitive information.";

const READ_TIMEOUT_MS = 5000;
const NETWORK_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/;
const VOLUME_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,254}$/;
const SWARM_OBJECT_NAME_RE = /^[A-Za-z0-9]([A-Za-z0-9_.-]{0,62}[A-Za-z0-9])?$/;

export type NetworkDriver = "overlay" | "bridge";

export interface NetworkContainerRef {
  id: string;
  short_id: string;
  name: string;
  ipv4: string | null;
  ipv6: string | null;
}

export interface NetworkServiceRef {
  id: string;
  name: string;
  stack: string | null;
}

export interface NetworkDetailResult {
  id: string;
  short_id: string;
  name: string;
  driver: string | null;
  scope: string | null;
  attachable: boolean;
  internal: boolean;
  system: boolean;
  subnets: string[];
  labels: Record<string, string>;
  containers: NetworkContainerRef[];
  services: NetworkServiceRef[];
}

export interface NetworkCreateInput {
  name: string;
  driver?: string;
  attachable?: boolean;
  internal?: boolean;
  subnet?: string;
  labels?: Record<string, string>;
}

export interface NetworkCreatePlan {
  name: string;
  driver: NetworkDriver;
  attachable: boolean;
  internal: boolean;
  subnet: string | null;
  labels: Record<string, string>;
}

export interface NetworkCreateResult {
  id: string;
  name: string;
  driver: NetworkDriver;
  attachable: boolean;
  internal: boolean;
  subnet: string | null;
  warning: string | null;
}

export interface VolumeContainerRef {
  id: string;
  short_id: string;
  name: string;
  state: string;
  destination: string | null;
}

export interface VolumeDetailResult {
  name: string;
  driver: string | null;
  mountpoint: string | null;
  scope: string | null;
  labels: Record<string, string>;
  created_at: string | null;
  size_bytes: number | null;
  size_measured_at: string | null;
  containers: VolumeContainerRef[];
}

export interface VolumeCreateInput {
  name: string;
  driver?: string;
  labels?: Record<string, string>;
}

export interface VolumeCreatePlan {
  name: string;
  driver: string;
  labels: Record<string, string>;
}

export interface VolumeCreateResult {
  name: string;
  driver: string;
  mountpoint: string | null;
  labels: Record<string, string>;
}

export interface SwarmObjectServiceRef {
  id: string;
  name: string;
  stack: string | null;
  target: string;
}

export interface SecretSummary {
  id: string;
  short_id: string;
  name: string;
  labels: Record<string, string>;
  created_at: string | null;
  updated_at: string | null;
  version: number;
  services_count: number;
}

export interface SecretsListResult {
  available: boolean;
  swarm_state: SwarmAvailability;
  reason: string | null;
  managers: string[];
  secrets: SecretSummary[];
  notice: string;
}

export interface SecretDetailResult {
  available: true;
  swarm_state: "manager";
  secret: Omit<SecretSummary, "services_count">;
  services: SwarmObjectServiceRef[];
  notice: string;
}

export interface ConfigSummary {
  id: string;
  short_id: string;
  name: string;
  labels: Record<string, string>;
  created_at: string | null;
  updated_at: string | null;
  version: number;
  size_bytes: number;
  services_count: number;
}

export interface ConfigsListResult {
  available: boolean;
  swarm_state: SwarmAvailability;
  reason: string | null;
  managers: string[];
  configs: ConfigSummary[];
}

export interface ConfigDetailResult {
  available: true;
  swarm_state: "manager";
  config: Omit<ConfigSummary, "services_count">;
  services: SwarmObjectServiceRef[];
  is_binary: boolean;
  content: string | null;
  content_omitted: boolean;
  binary_label: string | null;
  warning: string;
}

export interface SwarmObjectCreatePlan {
  kind: "secret" | "config";
  name: string;
  size_bytes: number;
  labels: Record<string, string>;
  warnings: string[];
}

export interface SwarmObjectRemovePlan {
  kind: "secret" | "config";
  id: string;
  name: string;
}

interface ParsedCidr {
  family: 4 | 6;
  start: bigint;
  end: bigint;
}

/** Parses an IPv4 or IPv6 CIDR string into its address range for validation and overlap checks. */
export function parseCidr(cidr: string): ParsedCidr {
  const parts = cidr.split("/");
  if (parts.length !== 2 || !parts[0] || !/^\d+$/.test(parts[1]!)) {
    throw new DockerSwarmError("invalid_value", `Invalid subnet CIDR "${cidr}".`);
  }
  const [ip, rawPrefix] = parts as [string, string];
  const prefix = Number(rawPrefix);

  if (ip.includes(".")) {
    const octets = ip.split(".");
    if (octets.length !== 4 || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
      throw new DockerSwarmError("invalid_value", `Invalid IPv4 subnet CIDR "${cidr}".`);
    }
    let addr = 0n;
    for (const part of octets) {
      if (!/^\d{1,3}$/.test(part)) throw new DockerSwarmError("invalid_value", `Invalid IPv4 subnet CIDR "${cidr}".`);
      const n = Number(part);
      if (n < 0 || n > 255) throw new DockerSwarmError("invalid_value", `Invalid IPv4 subnet CIDR "${cidr}".`);
      addr = (addr << 8n) | BigInt(n);
    }
    const hostBits = BigInt(32 - prefix);
    const mask = prefix === 0 ? 0n : ((1n << 32n) - 1n) ^ ((1n << hostBits) - 1n);
    const start = addr & mask;
    const end = start | ((1n << hostBits) - 1n);
    return { family: 4, start, end };
  }

  if (ip.includes(":")) {
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128) {
      throw new DockerSwarmError("invalid_value", `Invalid IPv6 subnet CIDR "${cidr}".`);
    }
    const addr = parseIpv6(ip, cidr);
    const hostBits = BigInt(128 - prefix);
    const mask = prefix === 0 ? 0n : ((1n << 128n) - 1n) ^ ((1n << hostBits) - 1n);
    const start = addr & mask;
    const end = start | ((1n << hostBits) - 1n);
    return { family: 6, start, end };
  }

  throw new DockerSwarmError("invalid_value", `Invalid subnet CIDR "${cidr}".`);
}

function parseIpv6(ip: string, raw: string): bigint {
  const halves = ip.split("::");
  if (halves.length > 2) throw new DockerSwarmError("invalid_value", `Invalid IPv6 subnet CIDR "${raw}".`);
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - (left.length + right.length);
  if ((halves.length === 1 && left.length !== 8) || (halves.length === 2 && missing < 0)) {
    throw new DockerSwarmError("invalid_value", `Invalid IPv6 subnet CIDR "${raw}".`);
  }
  const groups = halves.length === 2 ? [...left, ...Array<string>(missing).fill("0"), ...right] : left;
  let value = 0n;
  for (const g of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) throw new DockerSwarmError("invalid_value", `Invalid IPv6 subnet CIDR "${raw}".`);
    value = (value << 16n) | BigInt(parseInt(g, 16));
  }
  return value;
}

/** True when two CIDR ranges overlap. */
export function cidrsOverlap(a: string, b: string): boolean {
  try {
    const pa = parseCidr(a);
    const pb = parseCidr(b);
    if (pa.family !== pb.family) return false;
    return pa.start <= pb.end && pb.start <= pa.end;
  } catch {
    return false;
  }
}

/** Validates a Docker network name. */
export function validateNetworkName(name: string): void {
  if (!NETWORK_NAME_RE.test(name)) {
    throw new DockerSwarmError(
      "invalid_value",
      `Invalid network name "${name}". Use 1-63 letters, digits, "_", "." or "-" starting with a letter or digit.`,
    );
  }
}

/** Validates a Docker volume name. */
export function validateVolumeName(name: string): void {
  if (!VOLUME_NAME_RE.test(name)) {
    throw new DockerSwarmError(
      "invalid_value",
      `Invalid volume name "${name}". Use letters, digits, "_", "." or "-" starting with a letter or digit.`,
    );
  }
}

/** Validates a Swarm secret or config name. */
export function validateSwarmObjectName(name: string, kind: "secret" | "config"): void {
  if (!SWARM_OBJECT_NAME_RE.test(name)) {
    throw new DockerSwarmError(
      "invalid_value",
      `Invalid ${kind} name "${name}". Use 1-64 letters, digits, "_", "." or "-" starting and ending with a letter or digit.`,
    );
  }
}

/** Validates a label map using the same key/value rules as node labels. */
export function validateLabelsRecord(labels: Record<string, string>): void {
  for (const [k, v] of Object.entries(labels)) {
    validateNodeLabel(k, v);
  }
}

/** Parses repeatable `--label key=value` option values (newline-joined by the CLI parser). */
export function parseLabelsOption(raw: string | boolean | undefined): Record<string, string> {
  if (typeof raw !== "string" || !raw.trim()) return {};
  const labels: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) {
      throw new DockerSwarmError("invalid_label", `Invalid label "${line}". Expected "key=value".`);
    }
    const key = line.slice(0, eq);
    const value = line.slice(eq + 1);
    validateNodeLabel(key, value);
    labels[key] = value;
  }
  return labels;
}

/** Validates secret/config payload byte size (1 byte to 500 KiB). */
export function validatePayloadSize(byteLength: number, kind: "secret" | "config"): void {
  if (byteLength < 1) {
    throw new DockerSwarmError("payload_empty", `${kind[0]!.toUpperCase()}${kind.slice(1)} content cannot be empty.`);
  }
  if (byteLength > MAX_SWARM_OBJECT_BYTES) {
    throw new DockerSwarmError(
      "payload_too_large",
      `${kind[0]!.toUpperCase()}${kind.slice(1)} content is ${byteLength} bytes, exceeding the 500 KiB (${MAX_SWARM_OBJECT_BYTES} bytes) Docker Swarm limit.`,
      { size_bytes: byteLength, max_bytes: MAX_SWARM_OBJECT_BYTES },
    );
  }
}

/** Decodes UTF-8 strictly; returns null if the buffer contains invalid UTF-8 or NUL bytes. */
export function decodeUtf8Text(bytes: Uint8Array): string | null {
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0) return null;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

const iso = (seconds: number | undefined | null) =>
  typeof seconds === "number" && seconds > 0 ? new Date(seconds * 1000).toISOString() : null;

interface RawService {
  ID: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string>;
    Networks?: Array<{ Target?: string }>;
    TaskTemplate?: {
      Networks?: Array<{ Target?: string }>;
      ContainerSpec?: {
        Secrets?: Array<{ SecretID?: string; SecretName?: string; File?: { Name?: string } }>;
        Configs?: Array<{ ConfigID?: string; ConfigName?: string; File?: { Name?: string } }>;
      };
    };
  };
}

/** Services of the Swarm, empty outside of one; a failed read is an error, since "nobody uses it" would be a guess. */
async function fetchRawServices(client: DockerClient): Promise<RawService[]> {
  const state = await inspectSwarmState(client);
  if (!state.available) return [];
  const answer = await client.send("GET", "/services", READ_TIMEOUT_MS);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { status: answer.status }, answer.status);
  }
  return Array.isArray(answer.body) ? (answer.body as RawService[]) : [];
}

/* --------------------------------------------------------------- Networks */

interface RawNetwork {
  Id: string;
  Name?: string;
  Driver?: string;
  Scope?: string;
  Attachable?: boolean;
  Internal?: boolean;
  IPAM?: { Config?: Array<{ Subnet?: string }> | null };
  Labels?: Record<string, string> | null;
  Containers?: Record<string, { Name?: string; IPv4Address?: string; IPv6Address?: string }> | null;
}

/** Reads one Docker network with attached containers and Swarm services using it. */
export async function getNetworkDetail(client: DockerClient, ref: string): Promise<NetworkDetailResult> {
  const answer = await client.send("GET", `/networks/${encodeURIComponent(ref)}`, READ_TIMEOUT_MS);
  if (answer.status === 404) throw new DockerSwarmError("not_found", `No network "${ref}" on this Docker.`, { ref });
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { ref, status: answer.status }, answer.status);
  }
  const raw = answer.body as RawNetwork;
  const name = raw.Name ?? raw.Id;
  const containers: NetworkContainerRef[] = Object.entries(raw.Containers ?? {}).map(([id, c]) => ({
    id,
    short_id: id.slice(0, 12),
    name: (c.Name ?? id.slice(0, 12)).replace(/^\//, ""),
    ipv4: c.IPv4Address?.trim() || null,
    ipv6: c.IPv6Address?.trim() || null,
  }));

  const rawServices = await fetchRawServices(client);
  const services: NetworkServiceRef[] = [];
  for (const s of rawServices) {
    const nets = [...(s.Spec?.TaskTemplate?.Networks ?? []), ...(s.Spec?.Networks ?? [])];
    const uses = nets.some((n) => n.Target === raw.Id || n.Target === name);
    if (uses) {
      services.push({
        id: s.ID,
        name: s.Spec?.Name ?? s.ID.slice(0, 12),
        stack: s.Spec?.Labels?.["com.docker.stack.namespace"]?.trim() || null,
      });
    }
  }

  const subnets = (raw.IPAM?.Config ?? [])
    .map((cfg) => cfg.Subnet?.trim() ?? "")
    .filter(Boolean);

  return {
    id: raw.Id,
    short_id: raw.Id.slice(0, 12),
    name,
    driver: raw.Driver ?? null,
    scope: raw.Scope ?? null,
    attachable: raw.Attachable === true,
    internal: raw.Internal === true,
    system: SYSTEM_NETWORKS.has(name),
    subnets,
    labels: { ...(raw.Labels ?? {}) },
    containers,
    services,
  };
}

/** Validates and plans creating an `overlay` or `bridge` Docker network. */
export async function planNetworkCreate(client: DockerClient, input: NetworkCreateInput): Promise<NetworkCreatePlan> {
  validateNetworkName(input.name);
  const driver = input.driver ?? "overlay";
  if (driver !== "overlay" && driver !== "bridge") {
    throw new DockerSwarmError("invalid_value", `Unsupported network driver "${driver}". Only "overlay" and "bridge" are supported.`);
  }
  const attachable = input.attachable === true;
  if (attachable && driver !== "overlay") {
    throw new DockerSwarmError("invalid_value", `Option --attachable is only valid for "overlay" networks, not "${driver}".`);
  }
  const labels = input.labels ?? {};
  validateLabelsRecord(labels);

  const subnet = input.subnet?.trim() || null;
  if (subnet) parseCidr(subnet);

  if (driver === "overlay") {
    const state = await inspectSwarmState(client);
    if (state.local_node_state !== "active") {
      throw new DockerSwarmError(
        "swarm_inactive",
        `Cannot create an "overlay" network because Docker is not in a Swarm (${state.local_node_state}).`,
      );
    }
  }

  const listAns = await client.send("GET", "/networks", READ_TIMEOUT_MS);
  if (listAns.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(listAns.body, listAns.status), { status: listAns.status }, listAns.status);
  }
  const existing = Array.isArray(listAns.body) ? (listAns.body as RawNetwork[]) : [];
  if (existing.some((n) => n.Name === input.name)) {
    throw new DockerSwarmError("already_exists", `Network "${input.name}" already exists.`, { name: input.name });
  }
  if (subnet) {
    for (const net of existing) {
      for (const cfg of net.IPAM?.Config ?? []) {
        if (cfg.Subnet && cidrsOverlap(subnet, cfg.Subnet)) {
          throw new DockerSwarmError(
            "invalid_value",
            `Subnet "${subnet}" overlaps with existing network "${net.Name ?? net.Id}" (${cfg.Subnet}).`,
            { subnet, conflict_network: net.Name ?? net.Id, conflict_subnet: cfg.Subnet },
          );
        }
      }
    }
  }

  return {
    name: input.name,
    driver,
    attachable,
    internal: input.internal === true,
    subnet,
    labels,
  };
}

/** Creates a planned Docker network. */
export async function createNetwork(client: DockerClient, plan: NetworkCreatePlan): Promise<NetworkCreateResult> {
  const payload: Record<string, unknown> = {
    Name: plan.name,
    Driver: plan.driver,
    Attachable: plan.attachable,
    Internal: plan.internal,
  };
  if (plan.subnet) {
    payload.IPAM = { Config: [{ Subnet: plan.subnet }] };
  }
  if (Object.keys(plan.labels).length > 0) {
    payload.Labels = plan.labels;
  }
  const answer = await client.send("POST", "/networks/create", undefined, payload);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name: plan.name, status: answer.status }, answer.status);
  }
  const body = (answer.body ?? {}) as { Id?: string; Warning?: string };
  return {
    id: body.Id ?? "",
    name: plan.name,
    driver: plan.driver,
    attachable: plan.attachable,
    internal: plan.internal,
    subnet: plan.subnet,
    warning: body.Warning?.trim() || null,
  };
}

/* ---------------------------------------------------------------- Volumes */

interface RawVolume {
  Name: string;
  Driver?: string;
  Mountpoint?: string;
  Scope?: string;
  CreatedAt?: string;
  Labels?: Record<string, string> | null;
}

interface RawContainer {
  Id: string;
  Names?: string[];
  State?: string;
  Mounts?: Array<{ Type?: string; Name?: string; Destination?: string }>;
}

/** Reads one Docker volume with measured size (when `db` is provided) and containers using it. */
export async function getVolumeDetail(client: DockerClient, name: string, db?: Database): Promise<VolumeDetailResult> {
  const answer = await client.send("GET", `/volumes/${encodeURIComponent(name)}`, READ_TIMEOUT_MS);
  if (answer.status === 404) throw new DockerSwarmError("not_found", `No volume "${name}" on this Docker.`, { name });
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name, status: answer.status }, answer.status);
  }
  const raw = answer.body as RawVolume;
  const filterParam = encodeURIComponent(JSON.stringify({ volume: [name] }));
  const ctrAns = await client.send("GET", `/containers/json?all=1&filters=${filterParam}`, READ_TIMEOUT_MS);
  const rawContainers = ctrAns.status < 400 && Array.isArray(ctrAns.body) ? (ctrAns.body as RawContainer[]) : [];
  const containers: VolumeContainerRef[] = rawContainers.map((c) => {
    const mount = (c.Mounts ?? []).find((m) => m.Name === name);
    return {
      id: c.Id,
      short_id: c.Id.slice(0, 12),
      name: (c.Names?.[0] ?? c.Id.slice(0, 12)).replace(/^\//, ""),
      state: c.State ?? "unknown",
      destination: mount?.Destination ?? null,
    };
  });

  let sizeBytes: number | null = null;
  let sizeMeasuredAt: string | null = null;
  if (db) {
    const measured = latestMeasurements(db).find((m) => m.kind === "docker_volume" && m.name === raw.Name);
    if (measured) {
      sizeBytes = measured.size_bytes;
      sizeMeasuredAt = iso(measured.measured_at);
    }
  }

  return {
    name: raw.Name,
    driver: raw.Driver ?? null,
    mountpoint: raw.Mountpoint ?? null,
    scope: raw.Scope ?? null,
    labels: { ...(raw.Labels ?? {}) },
    created_at: raw.CreatedAt ?? null,
    size_bytes: sizeBytes,
    size_measured_at: sizeMeasuredAt,
    containers,
  };
}

/** Validates and plans creating a Docker volume. */
export async function planVolumeCreate(client: DockerClient, input: VolumeCreateInput): Promise<VolumeCreatePlan> {
  validateVolumeName(input.name);
  const driver = input.driver?.trim() || "local";
  const labels = input.labels ?? {};
  validateLabelsRecord(labels);

  const listAns = await client.send("GET", "/volumes", READ_TIMEOUT_MS);
  if (listAns.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(listAns.body, listAns.status), { status: listAns.status }, listAns.status);
  }
  const existing = ((listAns.body as { Volumes?: RawVolume[] | null } | null)?.Volumes ?? []);
  if (existing.some((v) => v.Name === input.name)) {
    throw new DockerSwarmError("already_exists", `Volume "${input.name}" already exists.`, { name: input.name });
  }

  return { name: input.name, driver, labels };
}

/** Creates a planned Docker volume; forwards Engine driver errors verbatim. */
export async function createVolume(client: DockerClient, plan: VolumeCreatePlan): Promise<VolumeCreateResult> {
  const payload = { Name: plan.name, Driver: plan.driver, Labels: plan.labels };
  const answer = await client.send("POST", "/volumes/create", undefined, payload);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name: plan.name, status: answer.status }, answer.status);
  }
  const body = (answer.body ?? {}) as RawVolume;
  return {
    name: body.Name ?? plan.name,
    driver: body.Driver ?? plan.driver,
    mountpoint: body.Mountpoint ?? null,
    labels: { ...(body.Labels ?? plan.labels) },
  };
}

/* ---------------------------------------------------------------- Secrets */

interface RawSecret {
  ID: string;
  Version?: { Index?: number };
  CreatedAt?: string;
  UpdatedAt?: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string> | null;
  };
}

async function fetchRawSecrets(client: DockerClient): Promise<RawSecret[]> {
  const answer = await client.send("GET", "/secrets", READ_TIMEOUT_MS);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { status: answer.status }, answer.status);
  }
  return Array.isArray(answer.body) ? (answer.body as RawSecret[]) : [];
}

function resolveByIdOrName<T extends { ID: string; Spec?: { Name?: string } }>(items: T[], ref: string, kind: "secret" | "config"): T {
  const exact = items.find((item) => item.ID === ref || item.Spec?.Name === ref);
  if (exact) return exact;
  const prefix = items.filter((item) => item.ID.startsWith(ref));
  if (prefix.length === 1) return prefix[0]!;
  if (prefix.length > 1) {
    const names = prefix.map((item) => `${item.Spec?.Name ?? item.ID.slice(0, 12)} (${item.ID.slice(0, 12)})`);
    throw new DockerSwarmError("ambiguous_ref", `${kind} reference "${ref}" matches multiple items: ${names.join(", ")}.`, { ref, matches: names });
  }
  throw new DockerSwarmError("not_found", `No Swarm ${kind} "${ref}" found.`, { ref });
}

function secretReferencingServices(secretId: string, secretName: string, services: RawService[]): SwarmObjectServiceRef[] {
  const refs: SwarmObjectServiceRef[] = [];
  for (const s of services) {
    const list = s.Spec?.TaskTemplate?.ContainerSpec?.Secrets ?? [];
    for (const entry of list) {
      if (entry.SecretID === secretId || entry.SecretName === secretName) {
        refs.push({
          id: s.ID,
          name: s.Spec?.Name ?? s.ID.slice(0, 12),
          stack: s.Spec?.Labels?.["com.docker.stack.namespace"]?.trim() || null,
          target: entry.File?.Name ?? secretName,
        });
      }
    }
  }
  return refs;
}

/** Lists Swarm secrets with metadata and referencing service counts, or explains non-manager state. */
export async function listSecrets(client: DockerClient, bin?: string, edition?: string): Promise<SecretsListResult> {
  const state = await inspectSwarmState(client, bin, edition);
  if (!state.available) {
    return {
      available: false,
      swarm_state: state.state,
      reason: state.reason,
      managers: state.managers,
      secrets: [],
      notice: SECRET_NO_VALUE_NOTICE,
    };
  }
  const [rawSecrets, services] = await Promise.all([fetchRawSecrets(client), fetchRawServices(client)]);
  const secrets: SecretSummary[] = rawSecrets.map((s) => {
    const name = s.Spec?.Name ?? s.ID;
    return {
      id: s.ID,
      short_id: s.ID.slice(0, 12),
      name,
      labels: { ...(s.Spec?.Labels ?? {}) },
      created_at: s.CreatedAt ?? null,
      updated_at: s.UpdatedAt ?? null,
      version: typeof s.Version?.Index === "number" ? s.Version.Index : 0,
      services_count: secretReferencingServices(s.ID, name, services).length,
    };
  });
  return {
    available: true,
    swarm_state: "manager",
    reason: null,
    managers: state.managers,
    secrets,
    notice: SECRET_NO_VALUE_NOTICE,
  };
}

/** Reads metadata and referencing services of one Swarm secret (never any value). */
export async function getSecretDetail(client: DockerClient, ref: string): Promise<SecretDetailResult> {
  await requireSwarmManagerState(client);
  const [rawSecrets, services] = await Promise.all([fetchRawSecrets(client), fetchRawServices(client)]);
  const s = resolveByIdOrName(rawSecrets, ref, "secret");
  const name = s.Spec?.Name ?? s.ID;
  return {
    available: true,
    swarm_state: "manager",
    secret: {
      id: s.ID,
      short_id: s.ID.slice(0, 12),
      name,
      labels: { ...(s.Spec?.Labels ?? {}) },
      created_at: s.CreatedAt ?? null,
      updated_at: s.UpdatedAt ?? null,
      version: typeof s.Version?.Index === "number" ? s.Version.Index : 0,
    },
    services: secretReferencingServices(s.ID, name, services),
    notice: SECRET_NO_VALUE_NOTICE,
  };
}

/** Validates secret name, labels, Swarm manager state and duplicate name BEFORE reading the payload. */
export async function checkSecretNameAvailable(client: DockerClient, name: string, labels: Record<string, string> = {}): Promise<void> {
  validateSwarmObjectName(name, "secret");
  validateLabelsRecord(labels);
  await requireSwarmManagerState(client);
  const rawSecrets = await fetchRawSecrets(client);
  if (rawSecrets.some((s) => s.Spec?.Name === name)) {
    throw new DockerSwarmError("already_exists", `Secret "${name}" already exists.`, { name });
  }
}

/** Builds a secret creation plan with byte size and labels only (never the secret value). */
export function buildSecretCreatePlan(
  name: string,
  bytes: Uint8Array,
  labels: Record<string, string> = {},
): SwarmObjectCreatePlan {
  validateSwarmObjectName(name, "secret");
  validateLabelsRecord(labels);
  validatePayloadSize(bytes.byteLength, "secret");
  const warnings: string[] = [];
  if (bytes.byteLength > 0 && bytes[bytes.byteLength - 1] === 0x0a) {
    warnings.push("The input ends with a trailing newline, which will be preserved in the secret value.");
  }
  return { kind: "secret", name, size_bytes: bytes.byteLength, labels, warnings };
}

/** Creates a Swarm secret from raw bytes; returns only ID, name and byte size. */
export async function createSecret(
  client: DockerClient,
  plan: SwarmObjectCreatePlan,
  bytes: Uint8Array,
): Promise<{ id: string; name: string; size_bytes: number }> {
  const payload = {
    Name: plan.name,
    Data: Buffer.from(bytes).toString("base64"),
    Labels: plan.labels,
  };
  const answer = await client.send("POST", "/secrets/create", undefined, payload);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name: plan.name, status: answer.status }, answer.status);
  }
  const body = (answer.body ?? {}) as { ID?: string; Id?: string };
  return { id: body.ID ?? body.Id ?? "", name: plan.name, size_bytes: bytes.byteLength };
}

/** Plans removing a Swarm secret; refuses if any service references it. */
export async function planSecretRemove(client: DockerClient, ref: string): Promise<SwarmObjectRemovePlan> {
  await requireSwarmManagerState(client);
  const [rawSecrets, services] = await Promise.all([fetchRawSecrets(client), fetchRawServices(client)]);
  const s = resolveByIdOrName(rawSecrets, ref, "secret");
  const name = s.Spec?.Name ?? s.ID;
  const users = secretReferencingServices(s.ID, name, services);
  if (users.length > 0) {
    throw new DockerSwarmError(
      "in_use",
      `Secret "${name}" is in use by service(s): ${users.map((u) => u.name).join(", ")}.`,
      { name, services: users.map((u) => u.name) },
    );
  }
  return { kind: "secret", id: s.ID, name };
}

/** Removes a planned unused Swarm secret. */
export async function removeSecret(client: DockerClient, plan: SwarmObjectRemovePlan): Promise<void> {
  const answer = await client.send("DELETE", `/secrets/${encodeURIComponent(plan.id)}`);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name: plan.name, status: answer.status }, answer.status);
  }
}

/* ---------------------------------------------------------------- Configs */

interface RawConfig {
  ID: string;
  Version?: { Index?: number };
  CreatedAt?: string;
  UpdatedAt?: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string> | null;
    Data?: string;
  };
}

async function fetchRawConfigs(client: DockerClient): Promise<RawConfig[]> {
  const answer = await client.send("GET", "/configs", READ_TIMEOUT_MS);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { status: answer.status }, answer.status);
  }
  return Array.isArray(answer.body) ? (answer.body as RawConfig[]) : [];
}

function configReferencingServices(configId: string, configName: string, services: RawService[]): SwarmObjectServiceRef[] {
  const refs: SwarmObjectServiceRef[] = [];
  for (const s of services) {
    const list = s.Spec?.TaskTemplate?.ContainerSpec?.Configs ?? [];
    for (const entry of list) {
      if (entry.ConfigID === configId || entry.ConfigName === configName) {
        refs.push({
          id: s.ID,
          name: s.Spec?.Name ?? s.ID.slice(0, 12),
          stack: s.Spec?.Labels?.["com.docker.stack.namespace"]?.trim() || null,
          target: entry.File?.Name ?? configName,
        });
      }
    }
  }
  return refs;
}

/** Lists Swarm configs with decoded byte size and referencing service counts. */
export async function listConfigs(client: DockerClient, bin?: string, edition?: string): Promise<ConfigsListResult> {
  const state = await inspectSwarmState(client, bin, edition);
  if (!state.available) {
    return {
      available: false,
      swarm_state: state.state,
      reason: state.reason,
      managers: state.managers,
      configs: [],
    };
  }
  const [rawConfigs, services] = await Promise.all([fetchRawConfigs(client), fetchRawServices(client)]);
  const configs: ConfigSummary[] = rawConfigs.map((c) => {
    const name = c.Spec?.Name ?? c.ID;
    const rawBytes = c.Spec?.Data ? Buffer.from(c.Spec.Data, "base64") : Buffer.alloc(0);
    return {
      id: c.ID,
      short_id: c.ID.slice(0, 12),
      name,
      labels: { ...(c.Spec?.Labels ?? {}) },
      created_at: c.CreatedAt ?? null,
      updated_at: c.UpdatedAt ?? null,
      version: typeof c.Version?.Index === "number" ? c.Version.Index : 0,
      size_bytes: rawBytes.byteLength,
      services_count: configReferencingServices(c.ID, name, services).length,
    };
  });
  return {
    available: true,
    swarm_state: "manager",
    reason: null,
    managers: state.managers,
    configs,
  };
}

/** Reads metadata, referencing services and optional decoded UTF-8 content of one Swarm config. */
export async function getConfigDetail(
  client: DockerClient,
  ref: string,
  opts: { includeContent?: boolean } = {},
): Promise<ConfigDetailResult> {
  await requireSwarmManagerState(client);
  const [rawConfigs, services] = await Promise.all([fetchRawConfigs(client), fetchRawServices(client)]);
  const c = resolveByIdOrName(rawConfigs, ref, "config");
  const name = c.Spec?.Name ?? c.ID;
  const rawBytes = c.Spec?.Data ? new Uint8Array(Buffer.from(c.Spec.Data, "base64")) : new Uint8Array(0);
  const includeContent = opts.includeContent !== false;
  const decoded = decodeUtf8Text(rawBytes);
  const isBinary = decoded === null;
  const binaryLabel = isBinary ? `binary, ${rawBytes.byteLength} bytes` : null;

  return {
    available: true,
    swarm_state: "manager",
    config: {
      id: c.ID,
      short_id: c.ID.slice(0, 12),
      name,
      labels: { ...(c.Spec?.Labels ?? {}) },
      created_at: c.CreatedAt ?? null,
      updated_at: c.UpdatedAt ?? null,
      version: typeof c.Version?.Index === "number" ? c.Version.Index : 0,
      size_bytes: rawBytes.byteLength,
    },
    services: configReferencingServices(c.ID, name, services),
    is_binary: isBinary,
    content: includeContent && !isBinary ? decoded : null,
    content_omitted: !includeContent,
    binary_label: binaryLabel,
    warning: CONFIG_SENSITIVE_WARNING,
  };
}

/** Validates config name, labels, Swarm manager state and duplicate name BEFORE reading the payload. */
export async function checkConfigNameAvailable(client: DockerClient, name: string, labels: Record<string, string> = {}): Promise<void> {
  validateSwarmObjectName(name, "config");
  validateLabelsRecord(labels);
  await requireSwarmManagerState(client);
  const rawConfigs = await fetchRawConfigs(client);
  if (rawConfigs.some((c) => c.Spec?.Name === name)) {
    throw new DockerSwarmError("already_exists", `Config "${name}" already exists.`, { name });
  }
}

/** Builds a config creation plan with byte size and labels only (never the config body). */
export function buildConfigCreatePlan(
  name: string,
  bytes: Uint8Array,
  labels: Record<string, string> = {},
): SwarmObjectCreatePlan {
  validateSwarmObjectName(name, "config");
  validateLabelsRecord(labels);
  validatePayloadSize(bytes.byteLength, "config");
  const warnings: string[] = [];
  if (bytes.byteLength > 0 && bytes[bytes.byteLength - 1] === 0x0a) {
    warnings.push("The input ends with a trailing newline, which will be preserved in the config content.");
  }
  return { kind: "config", name, size_bytes: bytes.byteLength, labels, warnings };
}

/** Creates a Swarm config from raw bytes; returns only ID, name and byte size. */
export async function createConfig(
  client: DockerClient,
  plan: SwarmObjectCreatePlan,
  bytes: Uint8Array,
): Promise<{ id: string; name: string; size_bytes: number }> {
  const payload = {
    Name: plan.name,
    Data: Buffer.from(bytes).toString("base64"),
    Labels: plan.labels,
  };
  const answer = await client.send("POST", "/configs/create", undefined, payload);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name: plan.name, status: answer.status }, answer.status);
  }
  const body = (answer.body ?? {}) as { ID?: string; Id?: string };
  return { id: body.ID ?? body.Id ?? "", name: plan.name, size_bytes: bytes.byteLength };
}

/** Plans removing a Swarm config; refuses if any service references it. */
export async function planConfigRemove(client: DockerClient, ref: string): Promise<SwarmObjectRemovePlan> {
  await requireSwarmManagerState(client);
  const [rawConfigs, services] = await Promise.all([fetchRawConfigs(client), fetchRawServices(client)]);
  const c = resolveByIdOrName(rawConfigs, ref, "config");
  const name = c.Spec?.Name ?? c.ID;
  const users = configReferencingServices(c.ID, name, services);
  if (users.length > 0) {
    throw new DockerSwarmError(
      "in_use",
      `Config "${name}" is in use by service(s): ${users.map((u) => u.name).join(", ")}.`,
      { name, services: users.map((u) => u.name) },
    );
  }
  return { kind: "config", id: c.ID, name };
}

/** Removes a planned unused Swarm config. */
export async function removeConfig(client: DockerClient, plan: SwarmObjectRemovePlan): Promise<void> {
  const answer = await client.send("DELETE", `/configs/${encodeURIComponent(plan.id)}`);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { name: plan.name, status: answer.status }, answer.status);
  }
}
