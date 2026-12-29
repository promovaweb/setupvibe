/**
 * Docker Swarm nodes and cluster join domain module (spec 0114, FR-001 to FR-003).
 *
 * Reads nodes, tasks and Swarm state through `DockerClient` over the Engine
 * Unix socket. Computes manager quorum and active-node counts before every
 * mutation, sends the planned node/swarm version index, refuses demoting or
 * removing the last manager, refuses removing a non-down or manager node, and
 * never returns or logs join tokens outside `revealSwarmJoinToken`.
 */
import type { DockerClient } from "../service/sources/docker.ts";

export type SwarmAvailability = "manager" | "worker" | "inactive";
export type NodeRole = "worker" | "manager";
export type NodeAvailability = "active" | "pause" | "drain";

export type DockerSwarmErrorCode =
  | "not_found"
  | "ambiguous_ref"
  | "invalid_value"
  | "invalid_label"
  | "already_exists"
  | "in_use"
  | "payload_too_large"
  | "payload_empty"
  | "swarm_inactive"
  | "swarm_worker"
  | "last_manager"
  | "node_active"
  | "node_is_manager"
  | "version_conflict"
  | "confirmation_required"
  | "tty_required"
  | "engine_error";

/** Domain error raised by Swarm node and object operations. */
export class DockerSwarmError extends Error {
  constructor(
    readonly code: DockerSwarmErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
    readonly status?: number,
  ) {
    super(message);
    this.name = "DockerSwarmError";
  }
}

export interface SwarmState {
  available: boolean;
  state: SwarmAvailability;
  local_node_state: string;
  local_node_id: string | null;
  reason: string | null;
  managers: string[];
  hint: string | null;
}

export interface SwarmNodeSummary {
  id: string;
  short_id: string;
  hostname: string;
  role: NodeRole;
  availability: NodeAvailability;
  state: string;
  engine_version: string | null;
  addr: string | null;
  leader: boolean;
  reachability: string | null;
  local: boolean;
  version: number;
  labels: Record<string, string>;
  created_at: string | null;
  updated_at: string | null;
}

export interface NodeQuorumSummary {
  total_nodes: number;
  active_nodes: number;
  managers: number;
  reachable_managers: number;
  quorum_needed: number;
  has_quorum: boolean;
}

export interface NodesListResult {
  available: boolean;
  swarm_state: SwarmAvailability;
  reason: string | null;
  managers: string[];
  nodes: SwarmNodeSummary[];
  summary: NodeQuorumSummary;
}

export interface NodeTaskSummary {
  id: string;
  short_id: string;
  service_id: string;
  service: string;
  slot: number | null;
  replica: string;
  state: string;
  desired_state: string;
  image: string | null;
  updated_at: string | null;
}

export interface NodeDetailResult {
  available: true;
  swarm_state: "manager";
  node: SwarmNodeSummary;
  quorum: NodeQuorumSummary;
  tasks: NodeTaskSummary[];
}

export interface NodeAvailabilityPlan {
  node: SwarmNodeSummary;
  rawSpecName?: string;
  from: NodeAvailability;
  to: NodeAvailability;
  version: number;
  tasks_to_evict: NodeTaskSummary[];
  warnings: string[];
  requires_confirm_name: boolean;
  changed: boolean;
}

export interface NodeRolePlan {
  node: SwarmNodeSummary;
  rawSpecName?: string;
  from: NodeRole;
  to: NodeRole;
  version: number;
  quorum_before: NodeQuorumSummary;
  quorum_after: NodeQuorumSummary;
  warnings: string[];
  requires_confirm_name: boolean;
  changed: boolean;
}

export interface NodeLabelPlan {
  node: SwarmNodeSummary;
  rawSpecName?: string;
  action: "add" | "remove";
  key: string;
  before: string | null;
  after: string | null;
  next_labels: Record<string, string>;
  version: number;
  changed: boolean;
}

export interface NodeRemovePlan {
  node: SwarmNodeSummary;
  tasks_count: number;
  warnings: string[];
  requires_confirm_name: true;
}

export interface SwarmJoinInfoResult {
  available: boolean;
  swarm_state: SwarmAvailability;
  reason: string | null;
  managers: string[];
  role: NodeRole;
  manager_addr: string | null;
  port: number;
  steps: string[];
  reveal_command: string | null;
  warnings: string[];
}

export interface SwarmJoinRevealResult {
  role: NodeRole;
  manager_addr: string;
  join_command: string;
}

export interface SwarmRotatePlan {
  role: NodeRole;
  version: number;
  spec: Record<string, unknown>;
  warnings: string[];
}

interface EngineInfoBody {
  Swarm?: {
    LocalNodeState?: string;
    ControlAvailable?: boolean;
    NodeID?: string;
    RemoteManagers?: Array<{ NodeID?: string; Addr?: string }> | null;
  };
}

interface EngineNodeBody {
  ID: string;
  Version?: { Index?: number };
  CreatedAt?: string;
  UpdatedAt?: string;
  Spec?: {
    Name?: string;
    Labels?: Record<string, string> | null;
    Role?: string;
    Availability?: string;
  };
  Description?: {
    Hostname?: string;
    Engine?: { EngineVersion?: string };
  };
  Status?: {
    State?: string;
    Addr?: string;
  };
  ManagerStatus?: {
    Leader?: boolean;
    Reachability?: string;
    Addr?: string;
  } | null;
}

interface EngineTaskBody {
  ID: string;
  ServiceID?: string;
  NodeID?: string;
  Slot?: number;
  DesiredState?: string;
  UpdatedAt?: string;
  Spec?: { ContainerSpec?: { Image?: string } };
  Status?: { State?: string };
}

const READ_TIMEOUT_MS = 5000;
const TERMINAL_TASK_STATES = new Set(["shutdown", "complete", "failed", "rejected", "orphaned", "remove"]);
const LABEL_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/** Extracts the Engine error message verbatim when present. */
export function extractEngineMessage(body: unknown, status: number): string {
  const message = (body as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message.trim() : `Docker answered ${status}.`;
}

/** Validates a node label key and optional value; rejects `com.docker.*` and newlines. */
export function validateNodeLabel(key: string, value?: string): void {
  if (!LABEL_KEY_RE.test(key)) {
    throw new DockerSwarmError(
      "invalid_label",
      `Invalid node label key "${key}". Use 1-128 letters, digits, ".", "-" or "_" starting with a letter or digit.`,
    );
  }
  if (key.toLowerCase().startsWith("com.docker.")) {
    throw new DockerSwarmError("invalid_label", `Reserved label prefix "com.docker.*" cannot be modified ("${key}").`);
  }
  if (value !== undefined) {
    if (value.length > 256 || /[\r\n]/.test(value)) {
      throw new DockerSwarmError("invalid_label", `Invalid label value for "${key}". Maximum 256 characters and no line breaks.`);
    }
  }
}

/** Parses `key=value` for `docker node label add`. */
export function parseNodeLabelPair(raw: string): { key: string; value: string } {
  const eq = raw.indexOf("=");
  if (eq <= 0) {
    throw new DockerSwarmError("invalid_label", `Invalid label "${raw}". Expected "key=value".`);
  }
  const key = raw.slice(0, eq);
  const value = raw.slice(eq + 1);
  validateNodeLabel(key, value);
  return { key, value };
}

/** Validates `active`, `pause` or `drain`. */
export function parseNodeAvailability(raw: string): NodeAvailability {
  if (raw === "active" || raw === "pause" || raw === "drain") return raw;
  throw new DockerSwarmError("invalid_value", `Invalid node availability "${raw}". Expected active, pause or drain.`);
}

/** Validates `worker` or `manager`. */
export function parseSwarmRole(raw: string): NodeRole {
  if (raw === "worker" || raw === "manager") return raw;
  throw new DockerSwarmError("invalid_value", `Invalid Swarm role "${raw}". Expected worker or manager.`);
}

/** Inspects whether the local Docker Engine is a Swarm manager, worker or inactive. */
export async function inspectSwarmState(client: DockerClient, bin = "setupvibe", edition = "server"): Promise<SwarmState> {
  const answer = await client.send("GET", "/info", READ_TIMEOUT_MS);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { status: answer.status }, answer.status);
  }
  const swarm = (answer.body as EngineInfoBody | null)?.Swarm;
  const localState = swarm?.LocalNodeState ?? "inactive";
  const managers = (swarm?.RemoteManagers ?? [])
    .map((m) => m.Addr?.trim() ?? "")
    .filter(Boolean);
  const localNodeId = swarm?.NodeID?.trim() || null;

  if (localState !== "active") {
    const hint = `Initialize Swarm with the docker item of the inventory (${bin} ${edition} install docker).`;
    return {
      available: false,
      state: "inactive",
      local_node_state: localState,
      local_node_id: localNodeId,
      reason: `Docker is not in a Swarm (state: ${localState}). ${hint}`,
      managers,
      hint,
    };
  }
  if (swarm?.ControlAvailable !== true) {
    const addrText = managers.length ? ` Managers: ${managers.join(", ")}.` : "";
    return {
      available: false,
      state: "worker",
      local_node_state: localState,
      local_node_id: localNodeId,
      reason: `This machine is a Swarm worker. Only a Swarm manager can read or change nodes, secrets, configs and join tokens.${addrText}`,
      managers,
      hint: null,
    };
  }
  return {
    available: true,
    state: "manager",
    local_node_state: localState,
    local_node_id: localNodeId,
    reason: null,
    managers,
    hint: null,
  };
}

/** Throws `swarm_inactive` or `swarm_worker` if this Engine is not an active Swarm manager. */
export async function requireSwarmManagerState(client: DockerClient, bin?: string, edition?: string): Promise<SwarmState> {
  const state = await inspectSwarmState(client, bin, edition);
  if (!state.available) {
    throw new DockerSwarmError(
      state.state === "worker" ? "swarm_worker" : "swarm_inactive",
      state.reason ?? "Docker Swarm manager is not available on this machine.",
      { swarm_state: state.state, managers: state.managers },
    );
  }
  return state;
}

function mapNode(raw: EngineNodeBody, localNodeId: string | null): SwarmNodeSummary {
  const role: NodeRole = raw.Spec?.Role === "manager" ? "manager" : "worker";
  const availability: NodeAvailability =
    raw.Spec?.Availability === "drain" || raw.Spec?.Availability === "pause" ? raw.Spec.Availability : "active";
  return {
    id: raw.ID,
    short_id: raw.ID.slice(0, 12),
    hostname: raw.Description?.Hostname ?? raw.Spec?.Name ?? raw.ID.slice(0, 12),
    role,
    availability,
    state: raw.Status?.State ?? "unknown",
    engine_version: raw.Description?.Engine?.EngineVersion ?? null,
    addr: raw.Status?.Addr ?? null,
    leader: raw.ManagerStatus?.Leader === true,
    reachability: raw.ManagerStatus?.Reachability ?? null,
    local: localNodeId !== null && raw.ID === localNodeId,
    version: typeof raw.Version?.Index === "number" ? raw.Version.Index : 0,
    labels: { ...(raw.Spec?.Labels ?? {}) },
    created_at: raw.CreatedAt ?? null,
    updated_at: raw.UpdatedAt ?? null,
  };
}

/** Computes manager quorum and active node counts from the current node list. */
export function computeQuorum(nodes: readonly SwarmNodeSummary[]): NodeQuorumSummary {
  const managers = nodes.filter((n) => n.role === "manager").length;
  const reachableManagers = nodes.filter((n) => n.role === "manager" && n.reachability === "reachable").length;
  const quorumNeeded = managers > 0 ? Math.floor(managers / 2) + 1 : 0;
  const activeNodes = nodes.filter((n) => n.availability === "active" && n.state !== "down").length;
  return {
    total_nodes: nodes.length,
    active_nodes: activeNodes,
    managers,
    reachable_managers: reachableManagers,
    quorum_needed: quorumNeeded,
    has_quorum: managers > 0 && reachableManagers >= quorumNeeded,
  };
}

async function fetchRawNodes(client: DockerClient): Promise<EngineNodeBody[]> {
  const answer = await client.send("GET", "/nodes", READ_TIMEOUT_MS);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { status: answer.status }, answer.status);
  }
  return Array.isArray(answer.body) ? (answer.body as EngineNodeBody[]) : [];
}

function resolveNode(rawNodes: EngineNodeBody[], localNodeId: string | null, ref: string): { raw: EngineNodeBody; summary: SwarmNodeSummary } {
  const exact = rawNodes.find((n) => n.ID === ref || n.Description?.Hostname === ref || n.Spec?.Name === ref);
  if (exact) return { raw: exact, summary: mapNode(exact, localNodeId) };

  const prefixMatches = rawNodes.filter((n) => n.ID.startsWith(ref));
  if (prefixMatches.length === 1) {
    const matched = prefixMatches[0]!;
    return { raw: matched, summary: mapNode(matched, localNodeId) };
  }
  if (prefixMatches.length > 1) {
    const names = prefixMatches.map((n) => `${n.Description?.Hostname ?? n.ID.slice(0, 12)} (${n.ID.slice(0, 12)})`);
    throw new DockerSwarmError(
      "ambiguous_ref",
      `Node reference "${ref}" matches multiple nodes: ${names.join(", ")}.`,
      { ref, matches: names },
    );
  }
  throw new DockerSwarmError("not_found", `No Swarm node "${ref}" found.`, { ref });
}

async function fetchNodeActiveTasks(client: DockerClient, nodeId: string): Promise<NodeTaskSummary[]> {
  const filterParam = encodeURIComponent(JSON.stringify({ node: [nodeId] }));
  const [tasksAns, servicesAns] = await Promise.all([
    client.send("GET", `/tasks?filters=${filterParam}`, READ_TIMEOUT_MS),
    client.send("GET", "/services", READ_TIMEOUT_MS),
  ]);
  if (tasksAns.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(tasksAns.body, tasksAns.status), { status: tasksAns.status }, tasksAns.status);
  }
  const serviceNames = new Map<string, string>();
  if (servicesAns.status < 400 && Array.isArray(servicesAns.body)) {
    for (const s of servicesAns.body as Array<{ ID?: string; Spec?: { Name?: string } }>) {
      if (s.ID) serviceNames.set(s.ID, s.Spec?.Name ?? s.ID.slice(0, 12));
    }
  }
  const rawTasks = Array.isArray(tasksAns.body) ? (tasksAns.body as EngineTaskBody[]) : [];
  return rawTasks
    .filter((t) => {
      const state = t.Status?.State ?? "unknown";
      const desired = t.DesiredState ?? "unknown";
      return state === "running" || (desired === "running" && !TERMINAL_TASK_STATES.has(state));
    })
    .map((t) => {
      const svcId = t.ServiceID ?? "";
      const svcName = serviceNames.get(svcId) ?? svcId.slice(0, 12);
      const slot = typeof t.Slot === "number" ? t.Slot : null;
      return {
        id: t.ID,
        short_id: t.ID.slice(0, 12),
        service_id: svcId,
        service: svcName,
        slot,
        replica: slot !== null ? `${svcName}.${slot}` : svcName,
        state: t.Status?.State ?? "unknown",
        desired_state: t.DesiredState ?? "unknown",
        image: t.Spec?.ContainerSpec?.Image ?? null,
        updated_at: t.UpdatedAt ?? null,
      };
    });
}

/** Lists Swarm nodes, or returns `available: false` with the reason outside a Swarm manager. */
export async function listNodes(client: DockerClient, bin?: string, edition?: string): Promise<NodesListResult> {
  const state = await inspectSwarmState(client, bin, edition);
  if (!state.available) {
    return {
      available: false,
      swarm_state: state.state,
      reason: state.reason,
      managers: state.managers,
      nodes: [],
      summary: computeQuorum([]),
    };
  }
  const rawNodes = await fetchRawNodes(client);
  const nodes = rawNodes.map((n) => mapNode(n, state.local_node_id));
  return {
    available: true,
    swarm_state: "manager",
    reason: null,
    managers: state.managers,
    nodes,
    summary: computeQuorum(nodes),
  };
}

/** Reads one Swarm node with labels, manager quorum and active tasks. */
export async function getNodeDetail(client: DockerClient, ref: string, bin?: string, edition?: string): Promise<NodeDetailResult> {
  const state = await requireSwarmManagerState(client, bin, edition);
  const rawNodes = await fetchRawNodes(client);
  const all = rawNodes.map((n) => mapNode(n, state.local_node_id));
  const { summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  const tasks = await fetchNodeActiveTasks(client, node.id);
  return {
    available: true,
    swarm_state: "manager",
    node,
    quorum: computeQuorum(all),
    tasks,
  };
}

function handleUpdateAnswer(answer: { status: number; body: unknown }, context: string): void {
  if (answer.status < 400) return;
  const message = extractEngineMessage(answer.body, answer.status);
  if (answer.status === 404) throw new DockerSwarmError("not_found", message, { context, status: answer.status }, answer.status);
  if (answer.status === 409 || /out of sequence/i.test(message)) {
    throw new DockerSwarmError(
      "version_conflict",
      `${message} Review the plan again and retry.`,
      { context, status: answer.status, conflict: true },
      answer.status,
    );
  }
  throw new DockerSwarmError("engine_error", message, { context, status: answer.status }, answer.status);
}

/** Plans a node availability change (`active`, `pause` or `drain`). */
export async function planNodeAvailability(
  client: DockerClient,
  ref: string,
  target: NodeAvailability,
  versionOverride?: number,
): Promise<NodeAvailabilityPlan> {
  const state = await requireSwarmManagerState(client);
  const rawNodes = await fetchRawNodes(client);
  const all = rawNodes.map((n) => mapNode(n, state.local_node_id));
  const { raw, summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  const tasks = await fetchNodeActiveTasks(client, node.id);
  const quorum = computeQuorum(all);
  const warnings: string[] = [];

  if ((target === "drain" || target === "pause") && node.availability === "active" && quorum.active_nodes <= 1) {
    warnings.push("This is the only active node in the Swarm; services will have nowhere to run.");
  }

  return {
    node,
    ...(raw.Spec?.Name !== undefined ? { rawSpecName: raw.Spec.Name } : {}),
    from: node.availability,
    to: target,
    version: versionOverride ?? node.version,
    tasks_to_evict: target === "drain" ? tasks : [],
    warnings,
    requires_confirm_name: target === "drain",
    changed: node.availability !== target,
  };
}

/** Applies a planned node availability change, preserving role and labels. */
export async function applyNodeAvailability(client: DockerClient, plan: NodeAvailabilityPlan): Promise<void> {
  const spec = {
    ...(plan.rawSpecName !== undefined ? { Name: plan.rawSpecName } : {}),
    Labels: plan.node.labels,
    Role: plan.node.role,
    Availability: plan.to,
  };
  const answer = await client.send("POST", `/nodes/${encodeURIComponent(plan.node.id)}/update?version=${plan.version}`, undefined, spec);
  handleUpdateAnswer(answer, `node ${plan.node.hostname}`);
}

/** Plans promoting a worker to manager. */
export async function planNodePromote(client: DockerClient, ref: string, versionOverride?: number): Promise<NodeRolePlan> {
  const state = await requireSwarmManagerState(client);
  const rawNodes = await fetchRawNodes(client);
  const all = rawNodes.map((n) => mapNode(n, state.local_node_id));
  const { raw, summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  const quorumBefore = computeQuorum(all);
  const simulated = all.map((n) =>
    n.id === node.id ? { ...n, role: "manager" as const, reachability: "reachable" } : n,
  );
  const quorumAfter = computeQuorum(simulated);
  const warnings: string[] = [];
  if (node.role !== "manager" && quorumAfter.managers % 2 === 0) {
    warnings.push(`Promoting this node results in an even number of managers (${quorumAfter.managers}), which does not increase fault tolerance.`);
  }
  return {
    node,
    ...(raw.Spec?.Name !== undefined ? { rawSpecName: raw.Spec.Name } : {}),
    from: node.role,
    to: "manager",
    version: versionOverride ?? node.version,
    quorum_before: quorumBefore,
    quorum_after: quorumAfter,
    warnings,
    requires_confirm_name: false,
    changed: node.role !== "manager",
  };
}

/** Plans demoting a manager to worker; refuses demoting the last manager. */
export async function planNodeDemote(client: DockerClient, ref: string, versionOverride?: number): Promise<NodeRolePlan> {
  const state = await requireSwarmManagerState(client);
  const rawNodes = await fetchRawNodes(client);
  const all = rawNodes.map((n) => mapNode(n, state.local_node_id));
  const { raw, summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  const quorumBefore = computeQuorum(all);

  if (node.role === "manager" && quorumBefore.managers <= 1) {
    throw new DockerSwarmError("last_manager", `Cannot demote "${node.hostname}": it is the last manager in the Swarm.`, {
      node: node.hostname,
      managers: quorumBefore.managers,
    });
  }

  const simulated = all.map((n) =>
    n.id === node.id ? { ...n, role: "worker" as const, reachability: null } : n,
  );
  const quorumAfter = computeQuorum(simulated);
  const warnings: string[] = [];
  if (node.role === "manager") {
    if (!quorumAfter.has_quorum) {
      warnings.push(
        `Demoting this manager leaves the cluster without a manager quorum (${quorumAfter.reachable_managers} reachable of ${quorumAfter.managers}, needs ${quorumAfter.quorum_needed}).`,
      );
    }
    if (quorumAfter.managers > 0 && quorumAfter.managers % 2 === 0) {
      warnings.push(`Demoting this manager results in an even number of managers (${quorumAfter.managers}), which does not increase fault tolerance.`);
    }
    if (node.local) {
      warnings.push("This is the local node; demoting it means this machine will no longer be able to read nodes, secrets, configs or manage the Swarm.");
    }
  }

  return {
    node,
    ...(raw.Spec?.Name !== undefined ? { rawSpecName: raw.Spec.Name } : {}),
    from: node.role,
    to: "worker",
    version: versionOverride ?? node.version,
    quorum_before: quorumBefore,
    quorum_after: quorumAfter,
    warnings,
    requires_confirm_name: true,
    changed: node.role !== "worker",
  };
}

/** Applies a planned node role change (`promote` or `demote`). */
export async function applyNodeRole(client: DockerClient, plan: NodeRolePlan): Promise<void> {
  const spec = {
    ...(plan.rawSpecName !== undefined ? { Name: plan.rawSpecName } : {}),
    Labels: plan.node.labels,
    Role: plan.to,
    Availability: plan.node.availability,
  };
  const answer = await client.send("POST", `/nodes/${encodeURIComponent(plan.node.id)}/update?version=${plan.version}`, undefined, spec);
  handleUpdateAnswer(answer, `node ${plan.node.hostname}`);
}

/** Plans adding or updating one label on a node. */
export async function planNodeLabelAdd(
  client: DockerClient,
  ref: string,
  key: string,
  value: string,
  versionOverride?: number,
): Promise<NodeLabelPlan> {
  validateNodeLabel(key, value);
  const state = await requireSwarmManagerState(client);
  const rawNodes = await fetchRawNodes(client);
  const { raw, summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  const hasBefore = Object.prototype.hasOwnProperty.call(node.labels, key);
  const before = hasBefore ? node.labels[key]! : null;
  const nextLabels = { ...node.labels, [key]: value };
  return {
    node,
    ...(raw.Spec?.Name !== undefined ? { rawSpecName: raw.Spec.Name } : {}),
    action: "add",
    key,
    before,
    after: value,
    next_labels: nextLabels,
    version: versionOverride ?? node.version,
    changed: !hasBefore || before !== value,
  };
}

/** Plans removing one label from a node. */
export async function planNodeLabelRemove(
  client: DockerClient,
  ref: string,
  key: string,
  versionOverride?: number,
): Promise<NodeLabelPlan> {
  validateNodeLabel(key);
  const state = await requireSwarmManagerState(client);
  const rawNodes = await fetchRawNodes(client);
  const { raw, summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  const hasBefore = Object.prototype.hasOwnProperty.call(node.labels, key);
  const before = hasBefore ? node.labels[key]! : null;
  const nextLabels = { ...node.labels };
  delete nextLabels[key];
  return {
    node,
    ...(raw.Spec?.Name !== undefined ? { rawSpecName: raw.Spec.Name } : {}),
    action: "remove",
    key,
    before,
    after: null,
    next_labels: nextLabels,
    version: versionOverride ?? node.version,
    changed: hasBefore,
  };
}

/** Applies a planned node label update; no-ops when nothing changed. */
export async function applyNodeLabels(client: DockerClient, plan: NodeLabelPlan): Promise<void> {
  if (!plan.changed) return;
  const spec = {
    ...(plan.rawSpecName !== undefined ? { Name: plan.rawSpecName } : {}),
    Labels: plan.next_labels,
    Role: plan.node.role,
    Availability: plan.node.availability,
  };
  const answer = await client.send("POST", `/nodes/${encodeURIComponent(plan.node.id)}/update?version=${plan.version}`, undefined, spec);
  handleUpdateAnswer(answer, `node ${plan.node.hostname}`);
}

/** Plans removing a node; refuses managers and nodes that are not `down`. */
export async function planNodeRemove(client: DockerClient, ref: string): Promise<NodeRemovePlan> {
  const state = await requireSwarmManagerState(client);
  const rawNodes = await fetchRawNodes(client);
  const { summary: node } = resolveNode(rawNodes, state.local_node_id, ref);
  if (node.role === "manager") {
    throw new DockerSwarmError("node_is_manager", `Cannot remove manager node "${node.hostname}". Demote it to worker first.`, {
      node: node.hostname,
      role: node.role,
    });
  }
  if (node.state !== "down") {
    throw new DockerSwarmError(
      "node_active",
      `Cannot remove node "${node.hostname}" while its state is "${node.state}". Shut it down or have it leave the Swarm first.`,
      { node: node.hostname, state: node.state },
    );
  }
  const tasks = await fetchNodeActiveTasks(client, node.id);
  const warnings: string[] = [];
  if (tasks.length > 0) {
    warnings.push(`${tasks.length} task(s) are still listed on this node and will be rescheduled by the Swarm.`);
  }
  return {
    node,
    tasks_count: tasks.length,
    warnings,
    requires_confirm_name: true,
  };
}

/** Removes a planned `down` worker node without `force`. */
export async function applyNodeRemove(client: DockerClient, plan: NodeRemovePlan): Promise<void> {
  const answer = await client.send("DELETE", `/nodes/${encodeURIComponent(plan.node.id)}`);
  handleUpdateAnswer(answer, `node ${plan.node.hostname}`);
}

function parseManagerAddr(managers: string[], nodes: SwarmNodeSummary[]): { addr: string | null; port: number } {
  const rawAddr = managers[0] ?? nodes.find((n) => n.leader && n.addr)?.addr ?? nodes.find((n) => n.role === "manager" && n.addr)?.addr ?? null;
  if (!rawAddr) return { addr: null, port: 2377 };
  const match = rawAddr.match(/:(\d+)$/);
  if (match) return { addr: rawAddr, port: Number(match[1]) };
  return { addr: `${rawAddr}:2377`, port: 2377 };
}

/** Explains how a new machine joins the Swarm without ever reading or returning join tokens. */
export async function getSwarmJoinInfo(
  client: DockerClient,
  role: NodeRole,
  bin = "setupvibe",
  edition = "server",
): Promise<SwarmJoinInfoResult> {
  const state = await inspectSwarmState(client, bin, edition);
  if (!state.available) {
    const { addr, port } = parseManagerAddr(state.managers, []);
    return {
      available: false,
      swarm_state: state.state,
      reason: state.reason,
      managers: state.managers,
      role,
      manager_addr: addr,
      port,
      steps: [],
      reveal_command: null,
      warnings: [],
    };
  }
  const rawNodes = await fetchRawNodes(client);
  const nodes = rawNodes.map((n) => mapNode(n, state.local_node_id));
  const { addr, port } = parseManagerAddr(state.managers, nodes);
  const revealCommand = `${bin} ${edition} docker swarm join ${role} --reveal`;
  const steps = [
    `Ensure TCP port ${port} is reachable from the new machine to manager ${addr ?? "<manager-ip>:2377"}, and TCP and UDP port 7946 and UDP port 4789 between all the machines of the Swarm.`,
    `On this manager terminal, run: ${revealCommand}`,
    `Run the printed "docker swarm join --token <token> ${addr ?? "<manager-ip>:2377"}" command on the new machine.`,
  ];
  const warnings: string[] = [];
  if (role === "manager") {
    warnings.push("Adding a new manager changes the cluster quorum. Keep an odd number of managers (1, 3, 5) for fault tolerance.");
  }
  return {
    available: true,
    swarm_state: "manager",
    reason: null,
    managers: state.managers,
    role,
    manager_addr: addr,
    port,
    steps,
    reveal_command: revealCommand,
    warnings,
  };
}

/** Reads the join token from `GET /swarm`; caller MUST verify TTY and no `--json`. */
export async function revealSwarmJoinToken(client: DockerClient, role: NodeRole): Promise<SwarmJoinRevealResult> {
  const state = await requireSwarmManagerState(client);
  const [swarmAns, rawNodes] = await Promise.all([
    client.send("GET", "/swarm", READ_TIMEOUT_MS),
    fetchRawNodes(client),
  ]);
  if (swarmAns.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(swarmAns.body, swarmAns.status), { status: swarmAns.status }, swarmAns.status);
  }
  const body = (swarmAns.body ?? {}) as { JoinTokens?: { Worker?: string; Manager?: string } };
  const token = role === "manager" ? body.JoinTokens?.Manager : body.JoinTokens?.Worker;
  if (!token) {
    throw new DockerSwarmError("engine_error", `Docker Engine did not return the ${role} join token.`);
  }
  const nodes = rawNodes.map((n) => mapNode(n, state.local_node_id));
  const { addr } = parseManagerAddr(state.managers, nodes);
  const managerAddr = addr ?? "127.0.0.1:2377";
  return {
    role,
    manager_addr: managerAddr,
    join_command: `docker swarm join --token ${token} ${managerAddr}`,
  };
}

/** Plans rotating the worker or manager join token without exposing any token. */
export async function planSwarmRotate(client: DockerClient, role: NodeRole, versionOverride?: number): Promise<SwarmRotatePlan> {
  await requireSwarmManagerState(client);
  const answer = await client.send("GET", "/swarm", READ_TIMEOUT_MS);
  if (answer.status >= 400) {
    throw new DockerSwarmError("engine_error", extractEngineMessage(answer.body, answer.status), { status: answer.status }, answer.status);
  }
  const body = (answer.body ?? {}) as { Version?: { Index?: number }; Spec?: Record<string, unknown> };
  const version = versionOverride ?? (typeof body.Version?.Index === "number" ? body.Version.Index : 0);
  return {
    role,
    version,
    spec: body.Spec ?? {},
    warnings: [
      `The previous ${role} join token will stop working immediately. Nodes already in the cluster are not affected.`,
    ],
  };
}

/** Rotates the worker or manager join token; never reads or returns the new token. */
export async function applySwarmRotate(client: DockerClient, plan: SwarmRotatePlan): Promise<void> {
  const flag = plan.role === "manager" ? "rotateManagerToken=true" : "rotateWorkerToken=true";
  const answer = await client.send("POST", `/swarm/update?version=${plan.version}&${flag}`, undefined, plan.spec);
  handleUpdateAnswer(answer, `swarm ${plan.role} token`);
}
