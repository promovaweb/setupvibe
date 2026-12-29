/**
 * Passive import sources and deduplication (spec 0118, FR-003, FR-004, FR-014,
 * AC-005..AC-010).
 *
 * Reads candidates from `~/.ssh/config` (read-only), Tailscale (injectable
 * 0117 `listDevices` with fallback to local `tailscale status --json`), Docker
 * Swarm nodes, Ansible project inventories (without opening encrypted vaults),
 * and Proxmox VE VMs/containers (including QEMU guest agent IPs, S-003).
 * Never opens an SSH connection to any remote machine.
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { readProjectFile } from "../ansible/files.ts";
import { inventoryEntries, resolveEnvironment, resolveProject, type AnsibleProject } from "../ansible/projects.ts";
import { isVaultText } from "../ansible/run.ts";
import { readIniInventory } from "../ansible/source-ini.ts";
import { expandRange, readYamlInventory } from "../ansible/source-yaml.ts";
import { AppError, error } from "../core/app/errors.ts";
import { listNodes, type NodesListResult } from "../docker/nodes.ts";
import { openTransport, resolveConnection } from "../proxmox/connections.ts";
import { cloudInitOf, configSchema, guestPath, listGuests, networksOf, read as readProxmox } from "../proxmox/resources.ts";
import { DockerClient } from "../service/sources/docker.ts";
import { homedir } from "../system/home.ts";
import { collect as collectLocalTailscale, type TailscaleSnapshot } from "../tailscale/status.ts";
import { sshConfigWarnings, sshRunnerOf, type SshDeps } from "./ssh.ts";
import {
  addMachine,
  addMachineOrigin,
  listMachines,
  normalizeAddress,
  RESERVED_MACHINE_NAMES,
  validateAddress,
  validateMachineName,
  type Machine,
  type OriginKind,
} from "./store.ts";

export const IMPORT_SOURCES = ["ssh-config", "tailscale", "swarm", "ansible", "proxmox"] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

export interface TailscaleDeviceRecord {
  id: string;
  name: string;
  dnsName: string;
  addresses: string[];
  isSelf?: boolean;
}

export interface AnsibleHostRecord {
  host: string;
  address: string | null;
  user: string | null;
  port: number | null;
}

export interface ProxmoxGuestImportRecord {
  vmid: number;
  name: string;
  type: "vm" | "lxc";
  node: string;
  status: string;
  template: boolean;
  configuredIp: string | null;
  agentIp: string | null;
}

export interface SourcesDeps extends SshDeps {
  /** Injectable hook for spec 0117 `listDevices`; return `null` when no API credential is configured. */
  listTailscaleDevices?: () => Promise<TailscaleDeviceRecord[] | null>;
  collectTailscaleStatus?: () => Promise<TailscaleSnapshot>;
  listSwarmNodes?: () => Promise<NodesListResult>;
  resolveAnsibleProject?: (name?: string) => Pick<AnsibleProject, "name" | "path">;
  readAnsibleHosts?: (project: string, environment: string) => Promise<AnsibleHostRecord[]>;
  listProxmoxGuests?: (connection?: string) => Promise<{ connection: string; guests: ProxmoxGuestImportRecord[] } | ProxmoxGuestImportRecord[]>;
  defaultUser?: string;
}

export interface ImportOptions {
  project?: string;
  environment?: string;
  connection?: string;
}

export interface ImportCandidate {
  name: string;
  originalName: string;
  address: string | null;
  addressSource?: string;
  user: string | null;
  port: number;
  keyPath: string | null;
  sshAlias: string | null;
  originKind: OriginKind;
  originRef: string;
  tailscaleNodeId?: string | null;
  tailscaleAddresses?: string[];
  tailscaleDnsName?: string | null;
  role?: string;
  vmid?: number;
  node?: string;
  jumpHost?: boolean;
  warnings: string[];
  status: "new" | "existing" | "no-address" | "name-conflict";
  matchedMachine?: string;
}

export interface ImportPreview {
  source: ImportSource;
  available: boolean;
  reason: string | null;
  warnings: string[];
  candidates: ImportCandidate[];
}

export interface ApplyImportOptions {
  pick?: string[];
  all?: boolean;
  addresses?: Record<string, string>;
  renames?: Record<string, string>;
  defaultUser?: string;
}

export interface ApplyImportResult {
  added: string[];
  existing: string[];
  linked: number;
  skipped: Array<{ name: string; reason: string }>;
}

/* ----------------------------------------------------- Name normalization */

export function sanitizeMachineName(raw: string): string {
  let clean = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);
  if (!clean) clean = "machine";
  if (RESERVED_MACHINE_NAMES.has(clean)) clean = `${clean}-host`;
  return clean;
}

function uniqueSuggestedName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const suffix = `-${i}`;
    const candidate = `${base.slice(0, 63 - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, 55)}-${Date.now() % 100000}`;
}

function firstIpv4(addresses: readonly string[]): string | null {
  return addresses.find((ip) => /^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) ?? addresses[0] ?? null;
}

function stripCidr(ip: string | null | undefined): string | null {
  if (!ip) return null;
  const trimmed = ip.trim();
  if (!trimmed || /^(dhcp|auto|manual|none)$/i.test(trimmed)) return null;
  return trimmed.split("/")[0] ?? null;
}

function stripPort(addr: string | null | undefined): string | null {
  if (!addr) return null;
  const trimmed = addr.trim();
  if (!trimmed) return null;
  // IPv4:port
  const m = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(trimmed);
  return m ? m[1]! : trimmed;
}

/* ----------------------------------------------------- Deduplication FR-004 */

/**
 * Matches a candidate against existing machines in exact FR-004 order:
 * 1. Same Tailscale node ID.
 * 2. Normalized address (case-insensitive, no trailing dot) + port.
 * 3. Address matches a Tailscale IP or MagicDNS name of the node.
 */
function findMatchingMachine(candidate: Omit<ImportCandidate, "status" | "matchedMachine">, existing: readonly Machine[]): Machine | undefined {
  // 1. Tailscale node ID
  if (candidate.tailscaleNodeId) {
    const byNode = existing.find((m) =>
      m.origins.some((o) => o.kind === "tailscale" && o.ref === candidate.tailscaleNodeId),
    );
    if (byNode) return byNode;
  }

  // 2. Normalized address + port
  if (candidate.address) {
    const normAddr = normalizeAddress(candidate.address);
    const byAddrPort = existing.find(
      (m) => normalizeAddress(m.address) === normAddr && m.port === candidate.port,
    );
    if (byAddrPort) return byAddrPort;
  }

  // 3. Existing machine address matches any Tailscale IP or MagicDNS name of candidate
  const tsRefs = new Set<string>();
  for (const ip of candidate.tailscaleAddresses ?? []) tsRefs.add(normalizeAddress(ip));
  if (candidate.tailscaleDnsName) tsRefs.add(normalizeAddress(candidate.tailscaleDnsName));
  if (tsRefs.size > 0) {
    const byTsAddr = existing.find((m) => tsRefs.has(normalizeAddress(m.address)));
    if (byTsAddr) return byTsAddr;
  }

  return undefined;
}

function classifyCandidates(
  raw: Array<Omit<ImportCandidate, "status" | "matchedMachine">>,
  existing: readonly Machine[],
): ImportCandidate[] {
  const takenNames = new Set(existing.map((m) => m.name));
  // Track synthetic machines for earlier candidates in the same batch so duplicate
  // entries in one source deduplicate against each other too (FR-004).
  const pool: Machine[] = [...existing];
  const result: ImportCandidate[] = [];

  for (const item of raw) {
    const matched = findMatchingMachine(item, pool);
    if (matched) {
      result.push({ ...item, status: "existing", matchedMachine: matched.name });
      continue;
    }
    if (!item.address) {
      const name = takenNames.has(item.name) ? uniqueSuggestedName(item.name, takenNames) : item.name;
      takenNames.add(name);
      result.push({ ...item, name, status: "no-address" });
      continue;
    }
    let assignedName = item.name;
    let status: ImportCandidate["status"] = "new";
    if (takenNames.has(item.name)) {
      assignedName = uniqueSuggestedName(item.name, takenNames);
      status = "name-conflict";
    }
    takenNames.add(assignedName);
    result.push({ ...item, name: assignedName, status });
    pool.push({
      name: assignedName,
      address: item.address,
      user: item.user ?? "root",
      port: item.port,
      keyPath: item.keyPath,
      sshAlias: item.sshAlias,
      tags: [],
      hostFingerprint: null,
      previousAddress: null,
      lastState: null,
      lastCheckedAt: null,
      createdAt: "",
      updatedAt: "",
      origins: [{ machine: assignedName, kind: item.originKind, ref: item.originRef, importedAt: "" }],
      links: [],
    });
  }
  return result;
}

/* ----------------------------------------------------- Source: ssh-config */

const MAX_SSH_CONFIG_FILES = 16;
const MAX_SSH_CONFIG_BYTES = 1024 * 1024;

function expandGlobPattern(baseDir: string, pattern: string): string[] {
  const full = isAbsolute(pattern) ? pattern : resolve(baseDir, pattern);
  if (!pattern.includes("*") && !pattern.includes("?")) {
    return existsSync(full) ? [full] : [];
  }
  const dir = dirname(full);
  const filePattern = basename(full);
  if (!existsSync(dir)) return [];
  const regex = new RegExp(`^${filePattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
  try {
    return readdirSync(dir)
      .filter((name) => regex.test(name))
      .sort()
      .map((name) => join(dir, name));
  } catch {
    return [];
  }
}

interface ParsedSshConfig {
  aliases: string[];
  warnings: string[];
  limitWarning?: string;
}

/** Read-only parser of `~/.ssh/config` with `Include`, loop guard, wildcard & `Match` skip. */
function parseSshConfigTree(configPath: string, sshDir: string): ParsedSshConfig {
  const visited = new Set<string>();
  const aliases = new Set<string>();
  const warnings: string[] = [];
  let totalBytes = 0;
  let limitWarning: string | undefined;

  const visit = (filePath: string) => {
    if (limitWarning || !existsSync(filePath)) return;
    let real: string;
    try {
      real = realpathSync(filePath);
    } catch {
      return;
    }
    if (visited.has(real)) return;
    if (visited.size >= MAX_SSH_CONFIG_FILES) {
      limitWarning = `Stopped reading ~/.ssh/config after ${MAX_SSH_CONFIG_FILES} included files.`;
      return;
    }
    const stat = statSync(real);
    if (!stat.isFile()) return;
    totalBytes += stat.size;
    if (totalBytes > MAX_SSH_CONFIG_BYTES) {
      limitWarning = `Stopped reading ~/.ssh/config after exceeding ${MAX_SSH_CONFIG_BYTES} bytes.`;
      return;
    }
    visited.add(real);

    const content = readFileSync(real, "utf8");
    for (const w of sshConfigWarnings(content, filePath)) {
      warnings.push(w.message);
    }

    let inMatchBlock = false;
    for (const rawLine of content.split(/\r?\n/)) {
      const trimmed = rawLine.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const matchDirective = /^Match\b/i.exec(trimmed);
      if (matchDirective) {
        // Never execute Match blocks (e.g. Match exec)
        inMatchBlock = true;
        continue;
      }

      const hostDirective = /^Host(?:\s+|=)(.+)$/i.exec(trimmed);
      if (hostDirective) {
        inMatchBlock = false;
        const patterns = hostDirective[1]!.trim().split(/\s+/);
        for (const pattern of patterns) {
          if (!pattern || /[*?!]/.test(pattern) || pattern.startsWith("-")) continue;
          aliases.add(pattern);
        }
        continue;
      }

      if (inMatchBlock) continue;

      const includeDirective = /^Include(?:\s+|=)(.+)$/i.exec(trimmed);
      if (includeDirective) {
        const globs = includeDirective[1]!.trim().split(/\s+/);
        for (const glob of globs) {
          for (const included of expandGlobPattern(sshDir, glob)) {
            visit(included);
          }
        }
      }
    }
  };

  visit(configPath);
  return { aliases: [...aliases], warnings, limitWarning };
}

function parseSshGOutput(stdout: string): {
  hostname?: string;
  user?: string;
  port?: number;
  identityFile?: string;
  jumpHost: boolean;
} {
  let hostname: string | undefined;
  let user: string | undefined;
  let port: number | undefined;
  let identityFile: string | undefined;
  let jumpHost = false;

  for (const line of stdout.split(/\r?\n/)) {
    const idx = line.indexOf(" ");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (!value || value === "none") continue;
    if (key === "hostname" && !hostname) hostname = value;
    else if (key === "user" && !user) user = value;
    else if (key === "port" && !port) {
      const n = Number(value);
      if (Number.isInteger(n) && n >= 1 && n <= 65535) port = n;
    } else if (key === "identityfile" && !identityFile) {
      identityFile = value;
    } else if (key === "proxyjump" || key === "proxycommand") {
      jumpHost = true;
    }
  }
  return { hostname, user, port, identityFile, jumpHost };
}

async function previewSshConfig(deps: SourcesDeps): Promise<ImportPreview> {
  const home = deps.home ?? homedir();
  const sshDir = join(home, ".ssh");
  const configPath = join(sshDir, "config");
  if (!existsSync(configPath)) {
    return { source: "ssh-config", available: false, reason: `No SSH config found at ${configPath}.`, warnings: [], candidates: [] };
  }

  const parsed = parseSshConfigTree(configPath, sshDir);
  const warnings = [...parsed.warnings, ...(parsed.limitWarning ? [parsed.limitWarning] : [])];
  const raw: Array<Omit<ImportCandidate, "status" | "matchedMachine">> = [];

  for (const alias of parsed.aliases) {
    const res = await sshRunnerOf(deps)({
      argv: ["ssh", "-G", "-F", configPath, "--", alias],
      timeoutMs: 5000,
    });
    const resolved = res.code === 0 ? parseSshGOutput(res.stdout) : { jumpHost: false };
    const keyCandidate = resolved.identityFile ? resolved.identityFile.replace(/^~\//, `${home}/`) : null;
    const validKey = keyCandidate && existsSync(keyCandidate) && existsSync(`${keyCandidate}.pub`) ? keyCandidate : null;

    raw.push({
      name: sanitizeMachineName(alias),
      originalName: alias,
      address: resolved.hostname ?? alias,
      addressSource: "ssh-config",
      user: resolved.user ?? null,
      port: resolved.port ?? 22,
      keyPath: validKey,
      sshAlias: alias,
      originKind: "ssh-config",
      originRef: alias,
      jumpHost: resolved.jumpHost,
      warnings: [],
    });
  }

  return {
    source: "ssh-config",
    available: true,
    reason: null,
    warnings,
    candidates: classifyCandidates(raw, listMachines(deps)),
  };
}

/* ------------------------------------------------------ Source: tailscale */

async function previewTailscale(deps: SourcesDeps): Promise<ImportPreview> {
  const warnings: string[] = [];
  let devices: TailscaleDeviceRecord[] | null = null;

  if (deps.listTailscaleDevices) {
    devices = await deps.listTailscaleDevices();
  }

  if (devices === null) {
    // Fallback to local tailscale client status (MA1 uses only status.ts)
    const snapshot = deps.collectTailscaleStatus ? await deps.collectTailscaleStatus() : await collectLocalTailscale();
    if (!snapshot.installed || (snapshot.error && !snapshot.peers.length)) {
      return {
        source: "tailscale",
        available: false,
        reason: snapshot.error ?? "Tailscale client is not installed on this machine.",
        warnings: [],
        candidates: [],
      };
    }
    warnings.push("No Tailscale API credential configured; showing local client peers only, which may be incomplete.");
    const selfId = snapshot.self?.id;
    devices = snapshot.peers
      .filter((p) => !selfId || p.id !== selfId)
      .map((p) => ({
        id: p.id,
        name: p.name,
        dnsName: p.dnsName,
        addresses: p.ips,
        isSelf: false,
      }));
  }

  const raw: Array<Omit<ImportCandidate, "status" | "matchedMachine">> = devices
    .filter((d) => !d.isSelf)
    .map((d) => ({
      name: sanitizeMachineName(d.name),
      originalName: d.name,
      address: firstIpv4(d.addresses),
      addressSource: "tailscale",
      user: null,
      port: 22,
      keyPath: null,
      sshAlias: null,
      originKind: "tailscale",
      originRef: d.id,
      tailscaleNodeId: d.id,
      tailscaleAddresses: d.addresses,
      tailscaleDnsName: d.dnsName || null,
      warnings: [],
    }));

  return {
    source: "tailscale",
    available: true,
    reason: null,
    warnings,
    candidates: classifyCandidates(raw, listMachines(deps)),
  };
}

/* ---------------------------------------------------------- Source: swarm */

async function previewSwarm(deps: SourcesDeps): Promise<ImportPreview> {
  const result = deps.listSwarmNodes
    ? await deps.listSwarmNodes()
    : await listNodes(new DockerClient());

  if (!result.available) {
    return {
      source: "swarm",
      available: false,
      reason: result.reason ?? "This machine is not a Docker Swarm manager.",
      warnings: [],
      candidates: [],
    };
  }

  const raw: Array<Omit<ImportCandidate, "status" | "matchedMachine">> = result.nodes
    .filter((n) => !n.local)
    .map((n) => ({
      name: sanitizeMachineName(n.hostname),
      originalName: n.hostname,
      address: stripPort(n.addr),
      addressSource: "swarm",
      user: null,
      port: 22,
      keyPath: null,
      sshAlias: null,
      originKind: "swarm",
      originRef: n.id,
      role: n.role,
      warnings: [],
    }));

  return {
    source: "swarm",
    available: true,
    reason: null,
    warnings: [],
    candidates: classifyCandidates(raw, listMachines(deps)),
  };
}

/* -------------------------------------------------------- Source: ansible */

/**
 * Reads Ansible inventory hosts directly from INI/YAML files without opening
 * or decrypting any `$ANSIBLE_VAULT` file or inline `!vault` value (AC-007).
 */
function readAnsibleHostsWithoutVault(projectPath: string, environmentName: string, sources: readonly string[]): AnsibleHostRecord[] {
  const hostMap = new Map<string, { address: string | null; user: string | null; port: number | null }>();
  const ensure = (host: string) => {
    let entry = hostMap.get(host);
    if (!entry) {
      entry = { address: null, user: null, port: null };
      hostMap.set(host, entry);
    }
    return entry;
  };

  const collectFiles = (rel: string, out: string[]) => {
    const full = join(projectPath, rel);
    if (!existsSync(full)) return;
    const st = statSync(full);
    if (st.isFile()) {
      out.push(rel);
      return;
    }
    if (st.isDirectory()) {
      for (const entry of inventoryEntries(full)) {
        collectFiles(rel ? `${rel}/${entry}` : entry, out);
      }
    }
  };

  for (const source of sources) {
    const files: string[] = [];
    collectFiles(source, files);
    for (const relPath of files) {
      const content = readProjectFile(projectPath, relPath);
      if (!content || isVaultText(content)) continue;
      const isYaml = /\.ya?ml$/i.test(relPath);
      const parsed = isYaml ? readYamlInventory(content, relPath) : readIniInventory(content);
      for (const h of parsed.hosts) {
        const names = expandRange(h.name);
        for (const host of names) {
          const entry = ensure(host);
          for (const v of h.variables) {
            if (v.encrypted !== null) continue;
            if (v.name === "ansible_host" && typeof v.value === "string") entry.address = v.value;
            else if (v.name === "ansible_user" && typeof v.value === "string") entry.user = v.value;
            else if (v.name === "ansible_port") {
              const p = Number(v.value);
              if (Number.isInteger(p) && p >= 1 && p <= 65535) entry.port = p;
            }
          }
        }
      }
    }
  }

  return [...hostMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([host, info]) => ({
      host,
      address: info.address ?? host,
      user: info.user,
      port: info.port,
    }));
}

async function previewAnsible(options: ImportOptions, deps: SourcesDeps): Promise<ImportPreview> {
  let projectName = options.project ?? "default";
  let envName = options.environment ?? "default";
  let hosts: AnsibleHostRecord[];

  if (deps.readAnsibleHosts) {
    hosts = await deps.readAnsibleHosts(projectName, envName);
  } else {
    const project = deps.resolveAnsibleProject
      ? deps.resolveAnsibleProject(options.project)
      : resolveProject(options.project, { db: deps.db });
    projectName = project.name;
    const env = resolveEnvironment(project as AnsibleProject, options.environment);
    envName = env.name;
    hosts = readAnsibleHostsWithoutVault(project.path, env.name, env.sources);
  }

  const raw: Array<Omit<ImportCandidate, "status" | "matchedMachine">> = hosts.map((h) => ({
    name: sanitizeMachineName(h.host),
    originalName: h.host,
    address: h.address,
    addressSource: "ansible",
    user: h.user,
    port: h.port ?? 22,
    keyPath: null,
    sshAlias: null,
    originKind: "ansible",
    originRef: `${projectName}/${envName}/${h.host}`,
    warnings: [],
  }));

  return {
    source: "ansible",
    available: true,
    reason: null,
    warnings: [],
    candidates: classifyCandidates(raw, listMachines(deps)),
  };
}

/* -------------------------------------------------------- Source: proxmox */

const VIRTUAL_IFACE_PATTERN = /^(lo|docker\d*|br-|veth|tailscale\d*|cni|flannel|virbr|podman|wg\d*)/i;

/**
 * Extracts the best non-loopback IPv4 from Proxmox QEMU guest agent response (S-003).
 * Prefers interfaces whose `hardware-address` matches one of the VM's configured NIC MACs,
 * avoiding Docker/Tailscale/virtual bridge addresses when possible.
 */
export function extractProxmoxAgentIp(body: unknown, vmMacs: readonly string[] = []): string | null {
  const result = (body as { result?: unknown } | null)?.result;
  if (!Array.isArray(result)) return null;
  type AgentIface = { name?: string; "hardware-address"?: string; "ip-addresses"?: Array<{ "ip-address-type"?: string; "ip-address"?: string }> };
  const ifaces = result as AgentIface[];
  const macSet = new Set(vmMacs.map((m) => m.trim().toLowerCase()).filter(Boolean));

  const ipv4Of = (iface: AgentIface): string | null => {
    for (const entry of iface["ip-addresses"] ?? []) {
      if (entry["ip-address-type"] === "ipv4" && typeof entry["ip-address"] === "string" && !entry["ip-address"].startsWith("127.")) {
        return entry["ip-address"];
      }
    }
    return null;
  };

  if (macSet.size > 0) {
    for (const iface of ifaces) {
      const mac = (iface["hardware-address"] ?? "").trim().toLowerCase();
      if (mac && macSet.has(mac)) {
        const ip = ipv4Of(iface);
        if (ip) return ip;
      }
    }
  }

  for (const iface of ifaces) {
    if (iface.name && VIRTUAL_IFACE_PATTERN.test(iface.name)) continue;
    const ip = ipv4Of(iface);
    if (ip) return ip;
  }

  for (const iface of ifaces) {
    if (iface.name === "lo") continue;
    const ip = ipv4Of(iface);
    if (ip) return ip;
  }
  return null;
}

async function mapWithLimit<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx]!);
    }
  });
  await Promise.all(workers);
  return results;
}

async function previewProxmox(options: ImportOptions, deps: SourcesDeps): Promise<ImportPreview> {
  let connName = options.connection ?? "default";
  let guests: ProxmoxGuestImportRecord[];

  if (deps.listProxmoxGuests) {
    const res = await deps.listProxmoxGuests(options.connection);
    if (Array.isArray(res)) {
      guests = res;
    } else {
      connName = res.connection;
      guests = res.guests;
    }
  } else {
    const connection = resolveConnection(options.connection, { db: deps.db });
    connName = connection.name;
    const transport = openTransport(connection, { db: deps.db });
    const allGuests = (await listGuests(transport)).filter((g) => !g.template);
    guests = await mapWithLimit(allGuests, 4, async (g): Promise<ProxmoxGuestImportRecord> => {
      let configuredIp: string | null = null;
      let agentIp: string | null = null;
      let vmMacs: string[] = [];
      try {
        const config = await readProxmox(transport, configSchema, `${guestPath(g)}/config`);
        const nets = networksOf(config);
        vmMacs = nets.map((n) => n.mac).filter((m): m is string => typeof m === "string" && m.length > 0);
        configuredIp = stripCidr(nets.map((n) => n.ip).find((ip) => stripCidr(ip) !== null));
        if (!configuredIp && g.type === "vm") {
          const ci = cloudInitOf(config);
          configuredIp = stripCidr(ci.networks.map((n) => n.ip).find((ip) => stripCidr(ip) !== null));
        }
      } catch {
        // leave configuredIp null
      }
      if (g.type === "vm" && g.status === "running") {
        try {
          const agentResp = await transport.request("GET", `${guestPath(g)}/agent/network-get-interfaces`);
          agentIp = extractProxmoxAgentIp(agentResp, vmMacs);
        } catch {
          // agent not installed or not running; fall back to configuredIp
        }
      }
      return {
        vmid: g.vmid,
        name: g.name || `${g.type}-${g.vmid}`,
        type: g.type,
        node: g.node,
        status: g.status,
        template: g.template,
        configuredIp,
        agentIp,
      };
    });
  }

  const raw: Array<Omit<ImportCandidate, "status" | "matchedMachine">> = guests
    .filter((g) => !g.template)
    .map((g) => {
      const address = g.agentIp ?? g.configuredIp ?? null;
      const addressSource = g.agentIp ? "qemu-agent" : g.configuredIp ? "config" : undefined;
      return {
        name: sanitizeMachineName(g.name || `${g.type}-${g.vmid}`),
        originalName: g.name || `${g.type}-${g.vmid}`,
        address,
        ...(addressSource ? { addressSource } : {}),
        user: null,
        port: 22,
        keyPath: null,
        sshAlias: null,
        originKind: "proxmox",
        originRef: `${connName}/${g.node}/${g.vmid}`,
        vmid: g.vmid,
        node: g.node,
        warnings: [],
      };
    });

  return {
    source: "proxmox",
    available: true,
    reason: null,
    warnings: [],
    candidates: classifyCandidates(raw, listMachines(deps)),
  };
}

/* ----------------------------------------------------------- Public API */

export async function previewImport(
  source: ImportSource,
  options: ImportOptions = {},
  deps: SourcesDeps = {},
): Promise<ImportPreview> {
  switch (source) {
    case "ssh-config":
      return previewSshConfig(deps);
    case "tailscale":
      return previewTailscale(deps);
    case "swarm":
      return previewSwarm(deps);
    case "ansible":
      return previewAnsible(options, deps);
    case "proxmox":
      return previewProxmox(options, deps);
  }
}

/**
 * Persists only the selected candidates from a preview: adds new machines and
 * records origin links on already-existing machines without duplicating them.
 */
export function applyImport(
  preview: ImportPreview,
  options: ApplyImportOptions,
  deps: SourcesDeps = {},
): ApplyImportResult {
  const pickSet = options.pick ? new Set(options.pick.map((s) => s.trim()).filter(Boolean)) : null;
  const selected = options.all
    ? preview.candidates
    : pickSet
      ? preview.candidates.filter((c) => pickSet.has(c.name) || pickSet.has(c.originalName))
      : [];

  const defaultUser = options.defaultUser ?? deps.defaultUser ?? process.env.USER ?? "root";
  const added: string[] = [];
  const existing: string[] = [];
  const skipped: Array<{ name: string; reason: string }> = [];
  let linked = 0;
  const knownMachines: Machine[] = [...listMachines(deps)];

  for (const c of selected) {
    try {
      const liveMatch =
        (c.status === "existing" && c.matchedMachine
          ? knownMachines.find((m) => m.name === c.matchedMachine)
          : undefined) ?? findMatchingMachine(c, knownMachines);

      if (liveMatch) {
        addMachineOrigin(liveMatch.name, c.originKind, c.originRef, deps);
        existing.push(liveMatch.name);
        linked++;
        continue;
      }

      const overrideAddress = options.addresses?.[c.name] ?? options.addresses?.[c.originalName];
      const finalAddress = overrideAddress ? validateAddress(overrideAddress) : c.address ? validateAddress(c.address) : null;
      if (!finalAddress) {
        skipped.push({
          name: c.name,
          reason: `No address detected for "${c.name}". Supply one with --address ${c.name}=<ip>.`,
        });
        continue;
      }

      const renamed = options.renames?.[c.name] ?? options.renames?.[c.originalName];
      const finalName = validateMachineName(renamed ?? c.name);
      const user = c.user ?? defaultUser;

      const created = addMachine(
        {
          name: finalName,
          address: finalAddress,
          user,
          port: c.port,
          keyPath: c.keyPath,
          sshAlias: c.sshAlias,
          origin: { kind: c.originKind, ref: c.originRef },
        },
        deps,
      );
      knownMachines.push(created);
      added.push(finalName);
      linked++;
    } catch (e) {
      if (e instanceof AppError) {
        skipped.push({ name: c.name, reason: e.message });
        continue;
      }
      throw e;
    }
  }

  return { added, existing, linked, skipped };
}
