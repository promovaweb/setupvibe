/**
 * Samples of the resource pools, the tags and the actions on a group of Proxmox
 * (spec 0108), shared by the web tests, the stories and the mockup. The reads
 * and the plans answer what `shared/proxmox/groups.ts` and `groups-write.ts`
 * answer, from a sample in memory: no network, no Proxmox.
 */
import type {
  ProxmoxBulkAction,
  ProxmoxBulkExcluded,
  ProxmoxBulkPlan,
  ProxmoxBulkResult,
  ProxmoxGroupSelector,
  ProxmoxGroupsReads,
  ProxmoxGuest,
  ProxmoxNodeGuestsPlan,
  ProxmoxPoolAddPlan,
  ProxmoxPoolDetail,
  ProxmoxPoolDropPlan,
  ProxmoxTagPlan,
  ProxmoxTagRules,
  ProxmoxTagSummary,
} from "../../src/lib/types.ts";

const GIB = 1024 ** 3;

/** What the groups of one server have. */
export interface ProxmoxGroupsSample {
  guests: ProxmoxGuest[];
  /** Pool of each guest, by vmid. */
  memberOf: Record<number, string>;
  pools: Array<{ poolid: string; comment: string | null; storages: string[] }>;
  /** Colors of the datacenter, by tag (hex digits without `#`). */
  colors: Record<string, string>;
  rules: ProxmoxTagRules;
  /** Nodes of the server, for the migration of every guest of a node. */
  nodes: string[];
}

const guest = (vmid: number, name: string, extra: Partial<ProxmoxGuest> = {}): ProxmoxGuest => ({
  vmid, name, type: "vm", node: "pve1", status: "running", cpu: 0.12, cores: 4, memUsedBytes: 3 * GIB, memTotalBytes: 8 * GIB, diskUsedBytes: null, diskTotalBytes: 32 * GIB, uptimeSeconds: 3600, tags: [], template: false, ...extra,
});

/** `casa`: two pools with members, one empty, and the tags `web` (registered, blue) and `producao`. */
export function proxmoxGroupsSample(extra: Partial<ProxmoxGroupsSample> = {}): ProxmoxGroupsSample {
  return {
    guests: [
      guest(100, "web", { tags: ["producao", "web"] }),
      guest(101, "banco", { type: "lxc", cores: 2, memUsedBytes: 1 * GIB, memTotalBytes: 2 * GIB, diskUsedBytes: 6 * GIB, diskTotalBytes: 16 * GIB, tags: ["producao"] }),
      guest(102, "laboratorio", { status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, tags: ["web"] }),
      guest(103, "janela", { status: "running", node: "pve2", tags: ["web"] }),
      guest(9000, "debian-13-modelo", { status: "stopped", template: true, cpu: null, memUsedBytes: null, uptimeSeconds: null, tags: ["web"] }),
    ],
    memberOf: { 100: "producao", 101: "producao", 102: "laboratorio" },
    pools: [
      { poolid: "producao", comment: "Clientes", storages: ["local-lvm"] },
      { poolid: "laboratorio", comment: null, storages: [] },
      { poolid: "vazio", comment: "Sem nada", storages: [] },
    ],
    colors: { web: "1e90ff" },
    rules: { registeredTags: ["web"], userAllow: "free", userAllowList: [], ordering: "config", caseSensitive: false, shape: null, allowedTags: null },
    nodes: ["pve1", "pve2", "pve3"],
    ...extra,
  };
}

/** No pool and no tag. */
export const proxmoxGroupsEmpty = (): ProxmoxGroupsSample => proxmoxGroupsSample({ guests: proxmoxGroupsSample().guests.map((entry) => ({ ...entry, tags: [] })), memberOf: {}, pools: [], colors: {} });

export function proxmoxPoolDetail(sample: ProxmoxGroupsSample, poolid: string): ProxmoxPoolDetail | undefined {
  const pool = sample.pools.find((entry) => entry.poolid === poolid);
  if (!pool) return undefined;
  const guests = sample.guests.filter((entry) => sample.memberOf[entry.vmid] === poolid);
  const sum = (pick: (entry: ProxmoxGuest) => number | null) => guests.reduce((total, entry) => total + (pick(entry) ?? 0), 0);
  return {
    poolid,
    comment: pool.comment,
    guests: guests.map(({ uptimeSeconds: _uptime, ...entry }) => entry),
    storages: pool.storages.map((storage) => ({ storage, node: "pve1", type: "lvmthin", status: "available", usedBytes: 410 * GIB, totalBytes: 500 * GIB })),
    usage: { cpuUsed: sum((entry) => (entry.cpu === null || entry.cores === null ? null : entry.cpu * entry.cores)), cores: sum((entry) => entry.cores), memUsedBytes: sum((entry) => entry.memUsedBytes), memTotalBytes: sum((entry) => entry.memTotalBytes), diskUsedBytes: sum((entry) => entry.diskUsedBytes), diskTotalBytes: sum((entry) => entry.diskTotalBytes) },
  };
}

export function proxmoxTags(sample: ProxmoxGroupsSample): ProxmoxTagSummary[] {
  const counts = new Map<string, number>();
  for (const entry of sample.guests) for (const tag of entry.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([tag, count]) => ({ tag, count, color: sample.colors[tag] ? { background: sample.colors[tag]!, text: null } : null, registered: sample.rules.registeredTags.includes(tag) }));
}

const list = (value: string | true | undefined | null): string[] => (typeof value === "string" ? value.split(/[\n,]/).map((part) => part.trim()).filter(Boolean) : []);

/** The selection of a request: the options of an operation or the query of a read. */
export function selectorOf(read: (name: string) => string | true | undefined | null): ProxmoxGroupSelector {
  const tags = list(read("tag"));
  const vmids = list(read("vmid")).map(Number);
  const pool = read("pool");
  const node = read("node");
  const type = read("type");
  return { ...(tags.length ? { tags } : {}), ...(typeof pool === "string" ? { pool } : {}), ...(typeof node === "string" ? { node } : {}), ...(type === "vm" || type === "lxc" ? { type } : {}), ...(vmids.length ? { vmids } : {}) };
}

const chosen = (sample: ProxmoxGroupsSample, selector: ProxmoxGroupSelector) =>
  sample.guests.filter(
    (entry) =>
      (!selector.tags?.length || selector.tags.every((tag) => entry.tags.includes(tag))) &&
      (!selector.pool || sample.memberOf[entry.vmid] === selector.pool) &&
      (!selector.node || entry.node === selector.node) &&
      (!selector.type || entry.type === selector.type) &&
      (!selector.vmids?.length || selector.vmids.includes(entry.vmid)),
  );

/** What each action leaves out: a guest already in the state it asks. */
const done: Record<ProxmoxBulkAction, (status: string) => boolean> = {
  start: (status) => status === "running",
  shutdown: (status) => status !== "running" && status !== "paused",
  stop: (status) => status === "stopped",
  reboot: (status) => status !== "running",
  suspend: (status) => status !== "running",
};

/** The plan of `proxmox bulk <action>` over a selection. */
export function proxmoxBulkPlan(sample: ProxmoxGroupsSample, action: ProxmoxBulkAction, selector: ProxmoxGroupSelector, extra: { parallel?: number; stopOnError?: boolean; timeoutSeconds?: number | null } = {}): ProxmoxBulkPlan {
  const targets: ProxmoxBulkPlan["targets"] = [];
  const excluded: ProxmoxBulkExcluded[] = [];
  for (const entry of chosen(sample, selector)) {
    const base = { vmid: entry.vmid, name: entry.name, type: entry.type, node: entry.node, status: entry.status };
    if (entry.template) excluded.push({ ...base, reason: "template", detail: "Template guests never enter bulk actions" });
    else if (done[action](String(entry.status))) excluded.push({ ...base, reason: "already-in-state", detail: `Already ${entry.status}` });
    else targets.push({ ...base, protection: entry.vmid === 100, ha: false, startupOrder: null, path: `/nodes/${entry.node}/${entry.type === "lxc" ? "lxc" : "qemu"}/${entry.vmid}/status/${action}`, warnings: entry.vmid === 100 ? ["Protection is on: the guest is not removed, and it may be turned on and off."] : [] });
  }
  return { connection: "casa", action, selector, parallel: extra.parallel ?? 2, stopOnError: extra.stopOnError ?? false, timeoutSeconds: extra.timeoutSeconds ?? null, requiresConfirmCount: action !== "start", targets, excluded, warning: null };
}

/** The result of a run of an action on a group: `failing` fail, and with stop-on-error the ones after a failure do not start. */
export function proxmoxBulkResults(plan: ProxmoxBulkPlan, failing: readonly number[] = []): ProxmoxBulkResult[] {
  let stopped = false;
  const results: ProxmoxBulkResult[] = plan.targets.map((target) => {
    const base = { vmid: target.vmid, name: target.name, type: target.type, node: target.node };
    if (stopped) return { ...base, status: "skipped", upid: null, exitStatus: null, error: "Not started" };
    if (failing.includes(target.vmid)) {
      if (plan.stopOnError) stopped = true;
      return { ...base, status: "failed", upid: `UPID:${target.node}:${target.vmid}`, exitStatus: "ERROR", error: "VM is locked (backup)" };
    }
    return { ...base, status: "ok", upid: `UPID:${target.node}:${target.vmid}`, exitStatus: "OK", error: null };
  });
  return [...results, ...plan.excluded.map((entry) => ({ vmid: entry.vmid, name: entry.name, type: entry.type, node: entry.node, status: "skipped" as const, upid: null, exitStatus: null, error: entry.detail }))];
}

/** GET of a read of the groups; undefined is a 404, and a string is a 400 with that message. */
export function proxmoxGroupsRead(sample: ProxmoxGroupsSample, resource: string, queryOf: URLSearchParams, connection = "casa"): unknown {
  if (resource === "pools") return { connection, pools: sample.pools.map((pool) => { const detail = proxmoxPoolDetail(sample, pool.poolid)!; return { poolid: pool.poolid, comment: pool.comment, vms: detail.guests.filter((entry) => entry.type === "vm").length, containers: detail.guests.filter((entry) => entry.type === "lxc").length, storages: pool.storages.length }; }) } satisfies ProxmoxGroupsReads["pools"];
  if (resource === "pools/detail") {
    const pool = proxmoxPoolDetail(sample, queryOf.get("pool") ?? "");
    return pool && ({ connection, pool } satisfies ProxmoxGroupsReads["pools/detail"]);
  }
  if (resource === "tags") return { connection, tags: proxmoxTags(sample), rules: sample.rules, warning: null } satisfies ProxmoxGroupsReads["tags"];
  if (resource === "tags/detail") {
    const tag = queryOf.get("tag") ?? "";
    const guests = sample.guests.filter((entry) => entry.tags.includes(tag));
    if (!guests.length) return undefined;
    return { connection, tag, color: sample.colors[tag] ? { background: sample.colors[tag]!, text: null } : null, registered: sample.rules.registeredTags.includes(tag), guests } satisfies ProxmoxGroupsReads["tags/detail"];
  }
  if (resource === "bulk/selection") {
    const selector = selectorOf((name) => queryOf.get(name));
    if (!Object.keys(selector).length) return "Specify at least one selector: --tag, --pool, --node, --type or --vmid.";
    return { connection, plan: proxmoxBulkPlan(sample, (queryOf.get("action") ?? "start") as ProxmoxBulkAction, selector) } satisfies ProxmoxGroupsReads["bulk/selection"];
  }
  return undefined;
}

/** True for the commands of the groups. */
export const isGroupsCommand = (command: readonly string[]) => command[0] === "proxmox" && (["pool", "tag", "bulk"].includes(command[1] ?? "") || (command[1] === "node" && command[2] === "guests"));

/** The plan of one command of the groups, or the refusal of the command. */
export function proxmoxGroupsAnswer(sample: ProxmoxGroupsSample, command: readonly string[], args: readonly string[] = [], options: Record<string, string | true> = {}): { plan?: unknown; refused?: string } {
  const words = command.slice(1).join(" ");
  const poolid = args[0] ?? "";
  const vmids = list(options.vmid).map(Number);
  const storages = list(options.storage);
  if (words === "pool create") {
    if (sample.pools.some((pool) => pool.poolid === poolid)) return { refused: `Pool "${poolid}" already exists.` };
    return { plan: { connection: "casa", poolid, comment: typeof options.comment === "string" ? options.comment : null, warning: null, method: "POST", path: "/pools", params: { poolid } } };
  }
  const pool = sample.pools.find((entry) => entry.poolid === poolid);
  if (command[1] === "pool" && !pool) return { refused: `Pool "${poolid}" does not exist.` };
  if (words === "pool set") {
    const next = typeof options.comment === "string" ? options.comment : "";
    return { plan: { connection: "casa", poolid, changes: pool!.comment === next ? [] : [{ field: "comment", current: pool!.comment, next }], warning: null, method: "PUT", path: `/pools/${poolid}`, params: { comment: next } } };
  }
  if (words === "pool add") {
    const move = options.move === true;
    const movingFrom = vmids.flatMap((vmid) => { const from = sample.memberOf[vmid]; const found = sample.guests.find((entry) => entry.vmid === vmid); return from && from !== poolid && found ? [{ vmid, name: found.name, fromPool: from }] : []; });
    const alreadyInPool = vmids.filter((vmid) => sample.memberOf[vmid] === poolid).map(String);
    const addVmids = vmids.filter((vmid) => sample.memberOf[vmid] !== poolid);
    const plan: ProxmoxPoolAddPlan = { connection: "casa", poolid, addVmids, addStorages: storages.filter((name) => !pool!.storages.includes(name)), alreadyInPool, movingFrom, move, noop: !addVmids.length && !storages.length, refusal: movingFrom.length && !move ? `Guest ${movingFrom.map((entry) => entry.vmid).join(", ")} already belongs to another pool. Pass --move to move it.` : null, warning: null };
    return { plan };
  }
  if (words === "pool drop") {
    const plan: ProxmoxPoolDropPlan = { connection: "casa", poolid, dropVmids: vmids.filter((vmid) => sample.memberOf[vmid] === poolid), dropStorages: storages.filter((name) => pool!.storages.includes(name)), notInPool: vmids.filter((vmid) => sample.memberOf[vmid] !== poolid).map(String), noop: false, warning: null };
    return { plan };
  }
  if (words === "pool remove") {
    const detail = proxmoxPoolDetail(sample, poolid)!;
    const members = [...detail.guests.map((entry) => `${entry.type}:${entry.vmid}`), ...detail.storages.map((entry) => `storage:${entry.storage}`)];
    if (members.length) return { refused: `Pool "${poolid}" is not empty (${members.join(", ")}). Remove its members first with proxmox pool drop ${poolid}.` };
    return { plan: { connection: "casa", poolid, pool: detail, warning: `Pool "${poolid}" will be deleted.`, method: "DELETE", path: `/pools/${poolid}`, params: {} } };
  }
  if (command[1] === "tag") {
    const tag = poolid;
    const action = command[2] as "add" | "remove";
    const changes: ProxmoxTagPlan["changes"] = [];
    const skipped: ProxmoxTagPlan["skipped"] = [];
    for (const entry of chosen(sample, selectorOf((name) => options[name]))) {
      const has = entry.tags.includes(tag);
      if (action === "add" ? has : !has) skipped.push({ vmid: entry.vmid, name: entry.name, type: entry.type, node: entry.node, reason: action === "add" ? `Already has tag "${tag}"` : `Does not have tag "${tag}"` });
      else changes.push({ vmid: entry.vmid, name: entry.name, type: entry.type, node: entry.node, status: entry.status, before: entry.tags, after: action === "add" ? [...entry.tags, tag].sort() : entry.tags.filter((name) => name !== tag), path: `/nodes/${entry.node}/qemu/${entry.vmid}/config` });
    }
    return { plan: { connection: "casa", action, tag, changes, skipped, warning: null } satisfies ProxmoxTagPlan };
  }
  if (command[1] === "bulk") {
    const parallel = typeof options.parallel === "string" ? Number(options.parallel) : undefined;
    const timeout = typeof options.timeout === "string" ? Number(options.timeout) : null;
    return { plan: proxmoxBulkPlan(sample, command[2] as ProxmoxBulkAction, selectorOf((name) => options[name]), { parallel, stopOnError: options["stop-on-error"] === true, timeoutSeconds: timeout }) };
  }
  if (command[1] === "node" && command[2] === "guests") {
    const node = args[0] ?? "";
    const action = command[3] as ProxmoxNodeGuestsPlan["action"];
    const target = typeof options.target === "string" ? options.target : null;
    if (action === "migrate" && !target) return { refused: "Pass --target <node> to migrate every guest." };
    const guests = sample.guests.filter((entry) => entry.node === node && !entry.template).map((entry) => ({ vmid: entry.vmid, name: entry.name, type: entry.type, status: entry.status, mode: entry.type === "lxc" ? ("restart" as const) : entry.status === "running" ? ("online" as const) : ("offline" as const), canMigrate: entry.vmid !== 101, reason: entry.vmid === 101 ? "local disk: local-lvm:subvol-101-disk-0" : null }));
    const plan: ProxmoxNodeGuestsPlan = { connection: "casa", node, action, target, maxWorkers: typeof options["max-workers"] === "string" ? Number(options["max-workers"]) : null, withLocalDisks: options["with-local-disks"] === true, requiresConfirmName: action !== "start", guests, warning: null };
    return { plan: { ...plan, method: "POST", path: `/nodes/${node}/${action}all`, params: {} } };
  }
  return { refused: `Unknown command ${words}.` };
}
