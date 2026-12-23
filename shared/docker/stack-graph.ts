/**
 * Visual graph builder for a Docker Swarm stack (spec 0089, FR-008, FR-009,
 * AC-011 to AC-013).
 *
 * Combines the registered Compose source file (ignoring `x-*` extension keys)
 * with live Swarm Engine data (services, tasks, networks, mounts/volumes,
 * secrets, configs and published ports) to produce a layered graph of nodes,
 * edges and file-vs-Swarm differences. Unmanaged stacks produce a Swarm-only
 * graph with `source: null`.
 */
import { readFileSync } from "node:fs";
import { baseDir as defaultBaseDir } from "../core/config/paths.ts";
import type { DockerClient } from "../service/sources/docker.ts";
import {
  DockerStackError,
  STACK_NAMESPACE_LABEL,
  validateStackName,
  type StackOptions,
} from "./stacks.ts";
import {
  getManagedStack,
  readStackSourceSummary,
  stripImageDigest,
  stripStackPrefix,
  type StackSourceSummary,
} from "./stack-sources.ts";

export type StackGraphNodeKind = "service" | "network" | "volume" | "secret" | "config" | "port";
export type StackGraphServiceStatus = "ok" | "so-no-arquivo" | "so-no-swarm" | "diferente";

export interface StackGraphNode {
  id: string;
  kind: StackGraphNodeKind;
  label: string;
  external?: boolean;
  image?: string;
  mode?: "replicated" | "global" | "unknown";
  replicas?: { running: number; desired: number };
  state?: "running" | "degraded" | "stopped";
  status?: StackGraphServiceStatus;
  diff?: {
    fileImage?: string;
    swarmImage?: string;
    fileReplicas?: number;
    swarmReplicas?: number;
  };
}

export interface StackGraphEdge {
  from: string;
  to: string;
  kind: "network" | "volume" | "secret" | "config" | "port";
  target?: string;
  readOnly?: boolean;
}

export interface StackGraphDiff {
  service: string;
  status: Exclude<StackGraphServiceStatus, "ok">;
  fileImage?: string;
  swarmImage?: string;
  fileReplicas?: number;
  swarmReplicas?: number;
}

export interface StackGraph {
  stack: string;
  source: StackSourceSummary | null;
  nodes: StackGraphNode[];
  edges: StackGraphEdge[];
  diff: StackGraphDiff[];
}

interface RawSwarmService {
  ID: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string>;
    Mode?: { Replicated?: { Replicas?: number }; Global?: Record<string, unknown> };
    TaskTemplate?: {
      ContainerSpec?: {
        Image?: string;
        Mounts?: Array<{ Type?: string; Source?: string; Target?: string; ReadOnly?: boolean }>;
        Configs?: Array<{ ConfigID?: string; ConfigName?: string; File?: { Name?: string } }>;
        Secrets?: Array<{ SecretID?: string; SecretName?: string; File?: { Name?: string } }>;
      };
      Networks?: Array<{ Target?: string }>;
    };
    EndpointSpec?: {
      Ports?: Array<{ Protocol?: string; TargetPort?: number; PublishedPort?: number; PublishMode?: string }>;
    };
  };
}

interface RawSwarmTask {
  ID: string;
  ServiceID?: string;
  DesiredState?: string;
  Status?: { State?: string };
}

interface RawNetwork {
  Id: string;
  Name?: string;
  Labels?: Record<string, string>;
}

interface RawConfigOrSecret {
  ID: string;
  Spec?: { Name?: string; Labels?: Record<string, string> };
}

function labelFilterQuery(label: string): string {
  return `?filters=${encodeURIComponent(JSON.stringify({ label: [label] }))}`;
}

async function engineList<T>(client: DockerClient, path: string): Promise<T[]> {
  const res = await client.send("GET", path, 5000);
  if (res.status >= 400) {
    const msg = (res.body as { message?: string } | null)?.message ?? `Docker answered ${res.status}.`;
    throw new DockerStackError("engine_error", msg, 502);
  }
  return Array.isArray(res.body) ? (res.body as T[]) : [];
}

async function ensureSwarm(client: DockerClient): Promise<void> {
  const info = await client.send("GET", "/info", 5000);
  if (info.status >= 400) {
    const msg = (info.body as { message?: string } | null)?.message ?? `Docker answered ${info.status}.`;
    throw new DockerStackError("engine_error", msg, 502);
  }
  const swarm = (info.body as { Swarm?: { LocalNodeState?: string; ControlAvailable?: boolean } } | null)?.Swarm;
  if (!(swarm?.LocalNodeState === "active" && swarm.ControlAvailable === true)) {
    throw new DockerStackError("swarm_inactive", "Docker Swarm is not active on this machine.", 409);
  }
}

interface ParsedComposeDoc {
  services: Record<string, Record<string, unknown>>;
  networks: Record<string, Record<string, unknown>>;
  volumes: Record<string, Record<string, unknown>>;
  secrets: Record<string, Record<string, unknown>>;
  configs: Record<string, Record<string, unknown>>;
}

function asMap(val: unknown): Record<string, Record<string, unknown>> {
  if (!val || typeof val !== "object" || Array.isArray(val)) return {};
  const out: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (k.startsWith("x-")) continue;
    out[k] = (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  }
  return out;
}

function parseComposeDoc(yaml: string): ParsedComposeDoc | null {
  try {
    const raw = Bun.YAML.parse(yaml);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const obj = raw as Record<string, unknown>;
    return {
      services: asMap(obj.services),
      networks: asMap(obj.networks),
      volumes: asMap(obj.volumes),
      secrets: asMap(obj.secrets),
      configs: asMap(obj.configs),
    };
  } catch {
    return null;
  }
}

function isExternalResource(def: Record<string, unknown> | undefined): boolean {
  if (!def) return false;
  return Boolean(def.external);
}

function parseShortPort(raw: unknown): { label: string } | null {
  if (typeof raw === "number") return { label: `${raw}:${raw}/tcp` };
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const [portPart, proto = "tcp"] = trimmed.split("/");
    const parts = portPart!.split(":");
    if (parts.length === 1) return { label: `${parts[0]}/${proto}` };
    const target = parts.at(-1)!;
    const published = parts.at(-2)!;
    return { label: `${published}:${target}/${proto}` };
  }
  if (raw && typeof raw === "object") {
    const obj = raw as { published?: number | string; target?: number | string; protocol?: string };
    if (obj.target === undefined) return null;
    const proto = obj.protocol ?? "tcp";
    return { label: obj.published !== undefined ? `${obj.published}:${obj.target}/${proto}` : `${obj.target}/${proto}` };
  }
  return null;
}

function parseServiceVolume(raw: unknown): { source: string; target?: string; readOnly?: boolean } | null {
  if (typeof raw === "string") {
    const parts = raw.split(":");
    if (parts.length >= 2) {
      return { source: parts[0]!, target: parts[1], readOnly: parts[2]?.includes("ro") };
    }
    return null;
  }
  if (raw && typeof raw === "object") {
    const obj = raw as { source?: string; target?: string; read_only?: boolean };
    if (obj.source) return { source: obj.source, target: obj.target, readOnly: Boolean(obj.read_only) };
  }
  return null;
}

/** Builds the visual graph and diff for a Swarm stack (FR-008, FR-009). */
export async function buildStackGraph(
  client: DockerClient,
  name: string,
  options?: StackOptions,
): Promise<StackGraph> {
  validateStackName(name);
  await ensureSwarm(client);

  const filter = labelFilterQuery(`${STACK_NAMESPACE_LABEL}=${name}`);
  const [services, tasks, allNetworks, allConfigs, allSecrets] = await Promise.all([
    engineList<RawSwarmService>(client, `/services${filter}`),
    engineList<RawSwarmTask>(client, "/tasks"),
    engineList<RawNetwork>(client, "/networks"),
    engineList<RawConfigOrSecret>(client, "/configs"),
    engineList<RawConfigOrSecret>(client, "/secrets"),
  ]);

  const base = options?.baseDir ?? defaultBaseDir();
  const managed = getManagedStack(name, options?.db, { baseDir: base });
  const source = managed ? readStackSourceSummary(managed) : null;

  let doc: ParsedComposeDoc | null = null;
  if (managed && source && !source.missing) {
    try {
      doc = parseComposeDoc(readFileSync(managed.source_path, "utf8"));
    } catch {
      doc = null;
    }
  }

  if (!services.length && !managed) {
    throw new DockerStackError("not_found", `Stack "${name}" was not found on this Swarm or in managed_stacks.`, 404);
  }

  const networkById = new Map<string, RawNetwork>();
  for (const n of allNetworks) {
    networkById.set(n.Id, n);
    if (n.Name) networkById.set(n.Name, n);
  }
  const configById = new Map(allConfigs.map((c) => [c.ID, c]));
  const secretById = new Map(allSecrets.map((s) => [s.ID, s]));

  const swarmByShort = new Map<string, RawSwarmService>();
  for (const svc of services) {
    const short = stripStackPrefix(svc.Spec?.Name ?? svc.ID, name);
    swarmByShort.set(short, svc);
  }

  const nodeMap = new Map<string, StackGraphNode>();
  const edgeMap = new Map<string, StackGraphEdge>();
  const diff: StackGraphDiff[] = [];

  const ensureNode = (node: StackGraphNode) => {
    const existing = nodeMap.get(node.id);
    if (!existing) {
      nodeMap.set(node.id, node);
    } else if (node.external !== undefined && existing.external === undefined) {
      existing.external = node.external;
    }
  };

  const addEdge = (edge: StackGraphEdge) => {
    const key = `${edge.from}|${edge.to}|${edge.kind}|${edge.target ?? ""}`;
    if (!edgeMap.has(key)) edgeMap.set(key, edge);
  };

  const allServiceNames = new Set<string>([
    ...Object.keys(doc?.services ?? {}),
    ...swarmByShort.keys(),
  ]);

  for (const svcName of [...allServiceNames].sort()) {
    const fileSvc = doc?.services[svcName];
    const swarmSvc = swarmByShort.get(svcName);
    const svcId = `service:${svcName}`;

    const fileImage = typeof fileSvc?.image === "string" ? stripImageDigest(fileSvc.image.trim()) : undefined;
    const swarmImage = swarmSvc?.Spec?.TaskTemplate?.ContainerSpec?.Image
      ? stripImageDigest(swarmSvc.Spec.TaskTemplate.ContainerSpec.Image)
      : undefined;

    const deployCfg = (fileSvc?.deploy && typeof fileSvc.deploy === "object" ? fileSvc.deploy : {}) as {
      mode?: string;
      replicas?: number;
    };
    const fileReplicas = typeof deployCfg.replicas === "number" ? deployCfg.replicas : undefined;

    let running = 0;
    let desired = fileReplicas ?? 1;
    let mode: "replicated" | "global" | "unknown" = deployCfg.mode === "global" ? "global" : "replicated";
    if (swarmSvc) {
      const spec = swarmSvc.Spec ?? {};
      mode = spec.Mode?.Replicated ? "replicated" : spec.Mode?.Global ? "global" : "unknown";
      const svcTasks = tasks.filter((t) => t.ServiceID === swarmSvc.ID);
      running = svcTasks.filter((t) => t.DesiredState === "running" && t.Status?.State === "running").length;
      desired = mode === "replicated"
        ? (typeof spec.Mode?.Replicated?.Replicas === "number" ? spec.Mode.Replicated.Replicas : 0)
        : svcTasks.filter((t) => t.DesiredState === "running").length;
    } else {
      running = 0;
    }

    const state: "running" | "degraded" | "stopped" = running === 0
      ? "stopped"
      : running >= desired
        ? "running"
        : "degraded";

    let status: StackGraphServiceStatus = "ok";
    let nodeDiff: StackGraphNode["diff"];

    if (doc) {
      if (fileSvc && !swarmSvc) {
        status = "so-no-arquivo";
        diff.push({ service: svcName, status, ...(fileImage ? { fileImage } : {}), ...(fileReplicas !== undefined ? { fileReplicas } : {}) });
      } else if (!fileSvc && swarmSvc) {
        status = "so-no-swarm";
        diff.push({ service: svcName, status, ...(swarmImage ? { swarmImage } : {}), swarmReplicas: desired });
      } else if (fileSvc && swarmSvc) {
        const imageDiffers = Boolean(fileImage && swarmImage && fileImage !== swarmImage);
        const replicasDiffers = mode === "replicated" && fileReplicas !== undefined && fileReplicas !== desired;
        if (imageDiffers || replicasDiffers) {
          status = "diferente";
          nodeDiff = {
            ...(imageDiffers ? { fileImage, swarmImage } : {}),
            ...(replicasDiffers ? { fileReplicas, swarmReplicas: desired } : {}),
          };
          diff.push({ service: svcName, status, ...nodeDiff });
        }
      }
    }

    ensureNode({
      id: svcId,
      kind: "service",
      label: svcName,
      image: swarmImage ?? fileImage,
      mode,
      replicas: { running, desired },
      state,
      status,
      ...(nodeDiff ? { diff: nodeDiff } : {}),
    });

    // Networks from file
    if (fileSvc?.networks) {
      const nets = Array.isArray(fileSvc.networks)
        ? fileSvc.networks.filter((x): x is string => typeof x === "string")
        : typeof fileSvc.networks === "object"
          ? Object.keys(fileSvc.networks as Record<string, unknown>)
          : [];
      for (const netKey of nets) {
        const def = doc?.networks[netKey];
        const netLabel = typeof def?.name === "string" ? def.name : netKey;
        const netId = `network:${netLabel}`;
        ensureNode({ id: netId, kind: "network", label: netLabel, external: isExternalResource(def) });
        addEdge({ from: svcId, to: netId, kind: "network" });
      }
    }

    // Networks from Swarm
    for (const netRef of swarmSvc?.Spec?.TaskTemplate?.Networks ?? []) {
      if (!netRef.Target) continue;
      const resolved = networkById.get(netRef.Target);
      const fullName = resolved?.Name ?? netRef.Target;
      const isStackOwned = resolved?.Labels?.[STACK_NAMESPACE_LABEL] === name;
      const netLabel = isStackOwned ? stripStackPrefix(fullName, name) : fullName;
      const netId = `network:${netLabel}`;
      ensureNode({ id: netId, kind: "network", label: netLabel, external: !isStackOwned });
      addEdge({ from: svcId, to: netId, kind: "network" });
    }

    // Volumes from file
    if (Array.isArray(fileSvc?.volumes)) {
      for (const rawVol of fileSvc.volumes) {
        const parsed = parseServiceVolume(rawVol);
        if (!parsed) continue;
        const def = doc?.volumes[parsed.source];
        const volLabel = typeof def?.name === "string" ? def.name : parsed.source;
        const volId = `volume:${volLabel}`;
        ensureNode({ id: volId, kind: "volume", label: volLabel, external: isExternalResource(def) });
        addEdge({ from: svcId, to: volId, kind: "volume", ...(parsed.target ? { target: parsed.target } : {}), ...(parsed.readOnly ? { readOnly: true } : {}) });
      }
    }

    // Volumes from Swarm mounts
    for (const m of swarmSvc?.Spec?.TaskTemplate?.ContainerSpec?.Mounts ?? []) {
      if (!m.Source) continue;
      const isStackOwned = m.Type === "volume" && m.Source.startsWith(`${name}_`);
      const volLabel = isStackOwned ? stripStackPrefix(m.Source, name) : m.Source;
      const volId = `volume:${volLabel}`;
      ensureNode({ id: volId, kind: "volume", label: volLabel, external: !isStackOwned });
      addEdge({ from: svcId, to: volId, kind: "volume", ...(m.Target ? { target: m.Target } : {}), ...(m.ReadOnly ? { readOnly: true } : {}) });
    }

    // Secrets from file
    if (Array.isArray(fileSvc?.secrets)) {
      for (const rawSec of fileSvc.secrets) {
        const secKey = typeof rawSec === "string" ? rawSec : (rawSec as { source?: string })?.source;
        if (!secKey) continue;
        const def = doc?.secrets[secKey];
        const secLabel = typeof def?.name === "string" ? def.name : secKey;
        const secId = `secret:${secLabel}`;
        ensureNode({ id: secId, kind: "secret", label: secLabel, external: isExternalResource(def) });
        addEdge({ from: svcId, to: secId, kind: "secret" });
      }
    }

    // Secrets from Swarm
    for (const sec of swarmSvc?.Spec?.TaskTemplate?.ContainerSpec?.Secrets ?? []) {
      const raw = sec.SecretID ? secretById.get(sec.SecretID) : undefined;
      const fullName = sec.SecretName ?? raw?.Spec?.Name ?? sec.SecretID;
      if (!fullName) continue;
      const isStackOwned = raw?.Spec?.Labels?.[STACK_NAMESPACE_LABEL] === name;
      const secLabel = isStackOwned ? stripStackPrefix(fullName, name) : fullName;
      const secId = `secret:${secLabel}`;
      ensureNode({ id: secId, kind: "secret", label: secLabel, external: !isStackOwned });
      addEdge({ from: svcId, to: secId, kind: "secret", ...(sec.File?.Name ? { target: sec.File.Name } : {}) });
    }

    // Configs from file
    if (Array.isArray(fileSvc?.configs)) {
      for (const rawCfg of fileSvc.configs) {
        const cfgKey = typeof rawCfg === "string" ? rawCfg : (rawCfg as { source?: string })?.source;
        if (!cfgKey) continue;
        const def = doc?.configs[cfgKey];
        const cfgLabel = typeof def?.name === "string" ? def.name : cfgKey;
        const cfgId = `config:${cfgLabel}`;
        ensureNode({ id: cfgId, kind: "config", label: cfgLabel, external: isExternalResource(def) });
        addEdge({ from: svcId, to: cfgId, kind: "config" });
      }
    }

    // Configs from Swarm
    for (const cfg of swarmSvc?.Spec?.TaskTemplate?.ContainerSpec?.Configs ?? []) {
      const raw = cfg.ConfigID ? configById.get(cfg.ConfigID) : undefined;
      const fullName = cfg.ConfigName ?? raw?.Spec?.Name ?? cfg.ConfigID;
      if (!fullName) continue;
      const isStackOwned = raw?.Spec?.Labels?.[STACK_NAMESPACE_LABEL] === name;
      const cfgLabel = isStackOwned ? stripStackPrefix(fullName, name) : fullName;
      const cfgId = `config:${cfgLabel}`;
      ensureNode({ id: cfgId, kind: "config", label: cfgLabel, external: !isStackOwned });
      addEdge({ from: svcId, to: cfgId, kind: "config", ...(cfg.File?.Name ? { target: cfg.File.Name } : {}) });
    }

    // Ports from file
    if (Array.isArray(fileSvc?.ports)) {
      for (const rawPort of fileSvc.ports) {
        const parsed = parseShortPort(rawPort);
        if (!parsed) continue;
        const portId = `port:${parsed.label}`;
        ensureNode({ id: portId, kind: "port", label: parsed.label });
        addEdge({ from: svcId, to: portId, kind: "port" });
      }
    }

    // Ports from Swarm
    for (const p of swarmSvc?.Spec?.EndpointSpec?.Ports ?? []) {
      if (typeof p.TargetPort !== "number") continue;
      const proto = p.Protocol ?? "tcp";
      const label = typeof p.PublishedPort === "number" ? `${p.PublishedPort}:${p.TargetPort}/${proto}` : `${p.TargetPort}/${proto}`;
      const portId = `port:${label}`;
      ensureNode({ id: portId, kind: "port", label });
      addEdge({ from: svcId, to: portId, kind: "port" });
    }
  }

  return {
    stack: name,
    source,
    nodes: [...nodeMap.values()].sort((a, b) => a.id.localeCompare(b.id)),
    edges: [...edgeMap.values()].sort((a, b) => `${a.from}:${a.to}`.localeCompare(`${b.from}:${b.to}`)),
    diff: diff.sort((a, b) => a.service.localeCompare(b.service)),
  };
}
