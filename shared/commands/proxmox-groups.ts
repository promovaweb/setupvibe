/**
 * `proxmox pool`, `proxmox tag`, `proxmox bulk` and `proxmox node guests`
 * commands (spec 0108, FR-001 to FR-005).
 */
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { ACTION_TIMEOUT_MS } from "../proxmox/actions.ts";
import { openTransport, resolveConnection, type ProxmoxDeps } from "../proxmox/connections.ts";
import {
  BULK_ACTIONS, BULK_PARALLEL_DEFAULT, BULK_PARALLEL_MAX, NODE_GUESTS_TIMEOUT_MS,
  getPool, getTag, listPools, listTags,
  type BulkAction, type GroupSelector, type NodeGuestAction, type PoolDetail, type TagListResult,
} from "../proxmox/groups.ts";
import {
  planBulkAction, planNodeGuests, planPoolAdd, planPoolCreate, planPoolDrop, planPoolRemove, planPoolSet, planTagChange,
  requirePoolAddAllowed, runBulkAction, runNodeGuests, runPoolAdd, runPoolCreate, runPoolDrop, runPoolRemove, runPoolSet, runTagChange,
  type BulkActionPlan, type NodeGuestsPlan, type TagChangePlan,
} from "../proxmox/groups-write.ts";
import { GUEST_TYPES, type GuestType } from "../proxmox/resources.ts";
import type { ProxmoxTransport } from "../proxmox/transport.ts";
import { formatBytes } from "../tailscale/status.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { asAppError, logged, parseVmid } from "./proxmox.ts";

const READ_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const ACTION_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

const CONNECTION_OPTION: OptionDefinition = { name: "--connection", aliases: ["-c"], description: "Connection to use; optional when there is only one.", argument: { name: "name" } };
const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
const IGNORED_YES_OPTION: OptionDefinition = { ...YES_OPTION, hidden: true };

const SELECTOR_OPTIONS: OptionDefinition[] = [
  { name: "--tag", description: "Select guests with this tag; repeat for intersection.", argument: { name: "tag" }, repeatable: true },
  { name: "--pool", description: "Select guests belonging to this resource pool.", argument: { name: "pool" } },
  { name: "--node", description: "Select guests on this node.", argument: { name: "node" } },
  { name: "--type", description: "Select only VMs or only containers.", argument: { name: "type", values: GUEST_TYPES } },
  { name: "--vmid", description: "Select this guest vmid; repeat for more.", argument: { name: "vmid" }, repeatable: true },
];

const guarded = (run: (ctx: Context) => Promise<Result>) => async (ctx: Context): Promise<Result> => {
  try {
    return await run(ctx);
  } catch (e) {
    throw asAppError(e);
  }
};

const textOpt = (ctx: Context, name: string): string | undefined => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};

const repeatedOpt = (ctx: Context, name: string): string[] => {
  const raw = textOpt(ctx, name);
  return raw ? raw.split("\n").filter(Boolean) : [];
};

function parseVmidsOpt(ctx: Context): number[] {
  return repeatedOpt(ctx, "vmid").map((raw) => parseVmid(raw));
}

function parseIntOpt(ctx: Context, name: string): number | undefined {
  const raw = textOpt(ctx, name);
  if (raw === undefined) return undefined;
  if (!/^-?\d+$/.test(raw)) throw error.usage(`Invalid --${name} "${raw}". Use a whole number.`, { option: `--${name}` });
  return Number(raw);
}

function selectorOf(ctx: Context): GroupSelector {
  const type = textOpt(ctx, "type") as GuestType | undefined;
  const tags = repeatedOpt(ctx, "tag");
  const vmids = parseVmidsOpt(ctx);
  return {
    ...(tags.length ? { tags } : {}),
    ...(textOpt(ctx, "pool") ? { pool: textOpt(ctx, "pool") } : {}),
    ...(textOpt(ctx, "node") ? { node: textOpt(ctx, "node") } : {}),
    ...(type ? { type } : {}),
    ...(vmids.length ? { vmids } : {}),
  };
}

function table(header: string[], rows: string[][]): string {
  if (!rows.length) return "Nothing to show.";
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

const bytes = (value: number | null) => (value === null ? "-" : formatBytes(value));

function withTransport(deps: ProxmoxDeps, ctx: Context, writeTimeoutMs?: number): { connection: string; transport: ProxmoxTransport } {
  const conn = resolveConnection(textOpt(ctx, "connection"), deps);
  return { connection: conn.name, transport: openTransport(conn, deps, writeTimeoutMs ? { writeTimeoutMs } : undefined) };
}

async function confirmYes(ctx: Context, prompt: string): Promise<boolean> {
  if (ctx.options.yes) return true;
  if (!ctx.interactive) throw error.usage(`${prompt} Pass --yes in non-interactive runs.`, { option: "--yes" });
  return confirm(`${prompt}?`);
}

/* ------------------------------------------------------------------- Pools */

function poolDetailText(p: PoolDetail): string {
  const lines = [
    `Pool     ${p.poolid}`,
    `Comment  ${p.comment ?? "-"}`,
    `Usage    ${p.usage.cores} cores, memory ${bytes(p.usage.memUsedBytes)} / ${bytes(p.usage.memTotalBytes)}, disk ${bytes(p.usage.diskUsedBytes)} / ${bytes(p.usage.diskTotalBytes)}`,
  ];
  if (p.guests.length) {
    lines.push("Guests", table(["VMID", "NAME", "TYPE", "NODE", "STATUS"], p.guests.map((g) => [String(g.vmid), g.name || "-", g.type, g.node, g.status])));
  } else {
    lines.push("Guests   none");
  }
  if (p.storages.length) {
    lines.push("Storages", table(["STORAGE", "NODE", "TYPE", "STATUS"], p.storages.map((s) => [s.storage, s.node, s.type ?? "-", s.status ?? "-"])));
  }
  return lines.join("\n");
}

export function poolCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox pool`;
  return {
    name: "pool",
    description: "List, inspect, create, edit, manage members of and remove Proxmox resource pools.",
    subcommands: [
      {
        name: "list",
        description: "List resource pools with comment and member counts.",
        options: [CONNECTION_OPTION],
        exitCodes: READ_CODES,
        examples: [`${bin} list`, `${bin} list --json`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const pools = await listPools(transport);
          const text = pools.length
            ? table(["POOL", "COMMENT", "VMS", "CONTAINERS", "STORAGES"], pools.map((p) => [p.poolid, p.comment ?? "-", String(p.vms), String(p.containers), String(p.storages)]))
            : "No resource pools found.";
          return { data: { connection, pools }, text };
        }),
      },
      {
        name: "show",
        description: "Show members and summed resource usage of a pool.",
        arguments: [{ name: "pool", description: "Name of the resource pool.", required: true }],
        options: [CONNECTION_OPTION],
        exitCodes: READ_CODES,
        examples: [`${bin} show producao`, `${bin} show producao --json`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const pool = await getPool(transport, ctx.args[0]!);
          return { data: { connection, pool }, text: poolDetailText(pool) };
        }),
      },
      {
        name: "create",
        description: "Create a new resource pool.",
        arguments: [{ name: "pool", description: "Name of the new pool.", required: true }],
        options: [CONNECTION_OPTION, { name: "--comment", description: "Comment for the pool.", argument: { name: "text" } }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} create producao --comment "Clientes" --dry-run`, `${bin} create producao --comment "Clientes" --yes`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const req = { connection, poolid: ctx.args[0]!, comment: textOpt(ctx, "comment") };
          const plan = await planPoolCreate(transport, req);
          if (ctx.options["dry-run"]) {
            return { data: { dryRun: true, plan }, text: `• Create pool ${plan.poolid}${plan.comment ? ` (${plan.comment})` : ""}\n  Request  ${plan.method} ${plan.path}` };
          }
          if (!(await confirmYes(ctx, `Create pool ${plan.poolid}`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
          const { value, log } = await logged(ctx, "pool create", `${connection}/${plan.poolid}`, () => runPoolCreate(transport, req));
          return { data: { ...value, log }, text: `✓ Created pool ${value.plan.poolid}.` };
        }),
      },
      {
        name: "set",
        description: "Edit the comment of a resource pool.",
        arguments: [{ name: "pool", description: "Name of the pool.", required: true }],
        options: [CONNECTION_OPTION, { name: "--comment", description: "New comment for the pool.", argument: { name: "text" }, required: true }, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} set producao --comment "Clientes pagantes" --yes`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const req = { connection, poolid: ctx.args[0]!, comment: textOpt(ctx, "comment") ?? "" };
          const plan = await planPoolSet(transport, req);
          if (!plan.changes.length) return { data: { plan, changed: false }, text: `• Pool ${plan.poolid} already has that comment.` };
          if (ctx.options["dry-run"]) return { data: { dryRun: true, plan }, text: `• Update comment of pool ${plan.poolid}\n  Request  ${plan.method} ${plan.path}` };
          if (!(await confirmYes(ctx, `Update comment of pool ${plan.poolid}`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
          const { value, log } = await logged(ctx, "pool set", `${connection}/${plan.poolid}`, () => runPoolSet(transport, req));
          return { data: { ...value, log }, text: `✓ Updated pool ${value.plan.poolid}.` };
        }),
      },
      {
        name: "add",
        description: "Add guests or storages to a resource pool.",
        arguments: [{ name: "pool", description: "Target pool name.", required: true }],
        options: [
          CONNECTION_OPTION,
          { name: "--vmid", description: "Guest vmid to add; repeat for more.", argument: { name: "vmid" }, repeatable: true },
          { name: "--storage", description: "Storage name to add; repeat for more.", argument: { name: "storage" }, repeatable: true },
          { name: "--move", description: "Move guests that already belong to another pool." },
          YES_OPTION, DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [`${bin} add producao --vmid 100 --vmid 101 --yes`, `${bin} add producao --storage local-lvm --yes`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const req = { connection, poolid: ctx.args[0]!, vmids: parseVmidsOpt(ctx), storages: repeatedOpt(ctx, "storage"), move: ctx.options.move === true };
          const plan = await planPoolAdd(transport, req);
          if (plan.noop) return { data: { plan, changed: false }, text: `• All requested members are already in pool ${plan.poolid}.` };
          if (ctx.options["dry-run"]) {
            const note = plan.refusal ? `\n! ${plan.refusal}` : plan.warning ? `\n! ${plan.warning}` : "";
            return { data: { dryRun: true, plan }, text: `• Add to pool ${plan.poolid}: ${[...plan.addVmids.map(String), ...plan.addStorages].join(", ")}${note}` };
          }
          requirePoolAddAllowed(plan);
          if (!(await confirmYes(ctx, `Add members to pool ${plan.poolid}`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
          const { value, log } = await logged(ctx, "pool add", `${connection}/${plan.poolid}`, () => runPoolAdd(transport, req));
          return { data: { ...value, log }, text: `✓ Added members to pool ${value.plan.poolid}.` };
        }),
      },
      {
        name: "drop",
        description: "Remove guests or storages from a resource pool.",
        arguments: [{ name: "pool", description: "Pool name.", required: true }],
        options: [
          CONNECTION_OPTION,
          { name: "--vmid", description: "Guest vmid to drop; repeat for more.", argument: { name: "vmid" }, repeatable: true },
          { name: "--storage", description: "Storage name to drop; repeat for more.", argument: { name: "storage" }, repeatable: true },
          YES_OPTION, DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [`${bin} drop producao --vmid 100 --yes`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const req = { connection, poolid: ctx.args[0]!, vmids: parseVmidsOpt(ctx), storages: repeatedOpt(ctx, "storage") };
          const plan = await planPoolDrop(transport, req);
          if (plan.noop) return { data: { plan, changed: false }, text: `• None of the requested members are in pool ${plan.poolid}.` };
          if (ctx.options["dry-run"]) {
            return { data: { dryRun: true, plan }, text: `• Drop from pool ${plan.poolid}: ${[...plan.dropVmids.map(String), ...plan.dropStorages].join(", ")}` };
          }
          if (!(await confirmYes(ctx, `Drop members from pool ${plan.poolid}`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
          const { value, log } = await logged(ctx, "pool drop", `${connection}/${plan.poolid}`, () => runPoolDrop(transport, req));
          return { data: { ...value, log }, text: `✓ Dropped members from pool ${value.plan.poolid}.` };
        }),
      },
      {
        name: "remove",
        description: "Remove an empty resource pool.",
        arguments: [{ name: "pool", description: "Name of the empty pool to remove.", required: true }],
        options: [CONNECTION_OPTION, { name: "--confirm-name", description: "Exact pool name to confirm removal.", argument: { name: "pool" } }, IGNORED_YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${bin} remove vazio --dry-run`, `${bin} remove vazio --confirm-name vazio`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const poolid = ctx.args[0]!;
          const plan = await planPoolRemove(transport, { connection, poolid });
          if (ctx.options["dry-run"]) return { data: { dryRun: true, plan }, text: `• Remove empty pool ${plan.poolid}\n  Request  ${plan.method} ${plan.path}` };
          const confirmName = textOpt(ctx, "confirm-name");
          if (confirmName !== plan.poolid) {
            throw error.usage(`Removing pool "${plan.poolid}" requires its exact name: pass --confirm-name ${plan.poolid}.`, { option: "--confirm-name" });
          }
          const { value, log } = await logged(ctx, "pool remove", `${connection}/${plan.poolid}`, () => runPoolRemove(transport, { connection, poolid, confirmName }));
          return { data: { ...value, log }, text: `✓ Removed pool ${value.plan.poolid}.` };
        }),
      },
    ],
  };
}

/* -------------------------------------------------------------------- Tags */

function tagListText(r: TagListResult): string {
  const rows = r.tags.map((t) => [t.tag, String(t.count), t.color?.background ?? "-", t.registered ? "yes" : "no"]);
  const lines = [
    rows.length ? table(["TAG", "GUESTS", "COLOR", "REGISTERED"], rows) : "No tags in use.",
    `Rules: user-allow=${r.rules.userAllow}, ordering=${r.rules.ordering}, registered=${r.rules.registeredTags.join(", ") || "none"}`,
    ...(r.warning ? [`! ${r.warning}`] : []),
  ];
  return lines.join("\n");
}

function tagPlanText(p: TagChangePlan): string {
  const lines = [
    ...p.changes.map((c) => `• ${c.type} ${c.vmid} (${c.name || "no name"}): [${c.before.join(",")}] -> [${c.after.join(",")}]`),
    ...p.skipped.map((s) => `  skip ${s.vmid} (${s.name || "no name"}): ${s.reason}`),
    ...(p.warning ? [`! ${p.warning}`] : []),
  ];
  return lines.join("\n") || "Nothing to change.";
}

export function tagCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox tag`;
  const mutate = (action: "add" | "remove"): Command => ({
    name: action,
    description: action === "add" ? "Add a tag to selected guests." : "Remove a tag from selected guests.",
    arguments: [{ name: "tag", description: "Tag name.", required: true }],
    options: [CONNECTION_OPTION, ...SELECTOR_OPTIONS, YES_OPTION, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} ${action} web --vmid 100 --dry-run`, `${bin} ${action} web --pool producao --yes`],
    run: guarded(async (ctx) => {
      const { connection, transport } = withTransport(deps, ctx);
      const req = { connection, action, tag: ctx.args[0]!, selector: selectorOf(ctx) };
      const plan = await planTagChange(transport, req);
      if (ctx.options["dry-run"]) return { data: { dryRun: true, plan }, text: tagPlanText(plan) };
      if (!plan.changes.length) return { data: { plan, changed: false, results: [], succeeded: 0, failed: 0 }, text: `• Nothing to change for tag "${plan.tag}".` };
      if (!(await confirmYes(ctx, `${action === "add" ? "Add" : "Remove"} tag "${plan.tag}" on ${plan.changes.length} guest(s)`))) {
        return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
      }
      const { value, log } = await logged(ctx, `tag ${action}`, `${connection}/${plan.tag}`, () => runTagChange(transport, req));
      const text = `✓ Tag "${plan.tag}" updated on ${value.succeeded} guest(s)${value.failed ? `, ${value.failed} failed` : ""}.`;
      return { code: value.failed ? ExitCode.NETWORK_OR_API : ExitCode.SUCCESS, data: { ...value, log }, text };
    }),
  });

  return {
    name: "tag",
    description: "List, inspect, add and remove Proxmox guest tags.",
    subcommands: [
      {
        name: "list",
        description: "List tags in use with guest counts, colors and datacenter rules.",
        options: [CONNECTION_OPTION],
        exitCodes: READ_CODES,
        examples: [`${bin} list`, `${bin} list --json`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const result = await listTags(transport);
          return { data: { connection, ...result }, text: tagListText(result) };
        }),
      },
      {
        name: "show",
        description: "Show guests carrying a specific tag.",
        arguments: [{ name: "tag", description: "Tag name.", required: true }],
        options: [CONNECTION_OPTION],
        exitCodes: READ_CODES,
        examples: [`${bin} show web`, `${bin} show web --json`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const detail = await getTag(transport, ctx.args[0]!);
          const text = table(["VMID", "NAME", "TYPE", "NODE", "STATUS"], detail.guests.map((g) => [String(g.vmid), g.name || "-", g.type, g.node, g.status]));
          return { data: { connection, ...detail }, text };
        }),
      },
      mutate("add"),
      mutate("remove"),
    ],
  };
}

/* -------------------------------------------------------------------- Bulk */

function bulkPlanText(plan: BulkActionPlan): string {
  const lines = [
    `Bulk ${plan.action}: ${plan.targets.length} target(s), ${plan.excluded.length} excluded, parallel=${plan.parallel}`,
    ...(plan.targets.length
      ? [table(["VMID", "NAME", "TYPE", "NODE", "STATUS", "NOTES"], plan.targets.map((t) => [String(t.vmid), t.name || "-", t.type, t.node, t.status, t.warnings.join(" ") || "-"]))]
      : ["No guest will be changed."]),
    ...(plan.excluded.length ? ["Excluded:", ...plan.excluded.map((e) => `  ${e.vmid} (${e.name || "no name"}): ${e.reason} - ${e.detail}`)] : []),
    ...(plan.warning ? [`! ${plan.warning}`] : []),
  ];
  return lines.join("\n");
}

export function bulkCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox bulk`;
  const parallelOption: OptionDefinition = { name: "--parallel", description: `Max concurrent tasks, 1 to ${BULK_PARALLEL_MAX} (default ${BULK_PARALLEL_DEFAULT}).`, argument: { name: "count" } };

  const actionSub = (action: BulkAction): Command => {
    const destructive = action !== "start";
    return {
      name: action,
      description: `Run "${action}" across a selected group of guests.`,
      options: [
        CONNECTION_OPTION,
        ...SELECTOR_OPTIONS,
        parallelOption,
        { name: "--stop-on-error", description: "Stop starting new guests after the first failure." },
        { name: "--timeout", description: `Seconds to wait per task (default ${ACTION_TIMEOUT_MS / 1000}).`, argument: { name: "seconds" } },
        ...(destructive
          ? [{ name: "--confirm-count", description: "Exact number of target guests to confirm.", argument: { name: "count" } }, IGNORED_YES_OPTION]
          : [YES_OPTION]),
        DRY_RUN_OPTION,
      ],
      exitCodes: ACTION_CODES,
      examples: [
        `${bin} ${action} --tag web --dry-run`,
        destructive ? `${bin} ${action} --pool producao --confirm-count 2` : `${bin} ${action} --tag web --yes`,
      ],
      run: guarded(async (ctx) => {
        const timeoutSeconds = parseIntOpt(ctx, "timeout");
        const timeoutMs = timeoutSeconds !== undefined ? timeoutSeconds * 1000 : ACTION_TIMEOUT_MS;
        const { connection, transport } = withTransport(deps, ctx, timeoutMs);
        const req = {
          connection, action, selector: selectorOf(ctx),
          parallel: parseIntOpt(ctx, "parallel"),
          stopOnError: ctx.options["stop-on-error"] === true,
          timeoutSeconds,
        };
        const plan = await planBulkAction(transport, req);
        if (ctx.options["dry-run"]) return { data: { dryRun: true, plan }, text: bulkPlanText(plan) };

        const confirmCount = parseIntOpt(ctx, "confirm-count");
        if (destructive) {
          if (confirmCount === undefined) {
            throw error.usage(`Bulk ${action} affects ${plan.targets.length} guests. Pass --confirm-count ${plan.targets.length} to confirm.`, { option: "--confirm-count" });
          }
          if (confirmCount !== plan.targets.length) {
            throw error.usage(`Selection changed: expected ${confirmCount} guests, but the current plan affects ${plan.targets.length}. Review the plan again.`, { option: "--confirm-count" });
          }
        } else if (!plan.targets.length) {
          return { data: { plan, changed: false, results: [], succeeded: 0, failed: 0, skipped: plan.excluded.length }, text: bulkPlanText(plan) };
        } else if (!(await confirmYes(ctx, `Start ${plan.targets.length} guest(s)`))) {
          return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
        }

        const { value, log } = await logged(ctx, `bulk ${action}`, `${connection}/${action}`, (info) => runBulkAction(transport, req, {
          confirmCount, timeoutMs, now: deps.clock, sleep: deps.sleep,
          onProgress: (ev) => info(`guest ${ev.vmid} (${ev.node}): ${ev.status}${ev.error ? ` - ${ev.error}` : ""}`),
        }));
        const summary = table(["VMID", "NAME", "NODE", "RESULT", "DETAIL"], value.results.map((r) => [String(r.vmid), r.name || "-", r.node, r.status, r.error ?? r.exitStatus ?? "-"]));
        return {
          code: value.failed > 0 ? ExitCode.NETWORK_OR_API : ExitCode.SUCCESS,
          data: { ...value, log },
          text: `${value.failed > 0 ? "✗" : "✓"} Bulk ${action}: ${value.succeeded} succeeded, ${value.failed} failed, ${value.skipped} skipped.\n${summary}`,
        };
      }),
    };
  };

  return {
    name: "bulk",
    description: "Plan and run power actions across a group of guests selected by tag, pool, node, type or vmid.",
    subcommands: [
      {
        name: "plan",
        description: "Preview which guests a bulk action would affect without making changes.",
        arguments: [{ name: "action", description: `Action to plan (${BULK_ACTIONS.join(", ")}).`, required: true }],
        options: [CONNECTION_OPTION, ...SELECTOR_OPTIONS, parallelOption],
        exitCodes: READ_CODES,
        examples: [`${bin} plan start --tag web`, `${bin} plan shutdown --pool producao --json`],
        run: guarded(async (ctx) => {
          const { connection, transport } = withTransport(deps, ctx);
          const plan = await planBulkAction(transport, {
            connection, action: ctx.args[0]! as BulkAction, selector: selectorOf(ctx), parallel: parseIntOpt(ctx, "parallel"),
          });
          return { data: { connection, plan }, text: bulkPlanText(plan) };
        }),
      },
      ...BULK_ACTIONS.map(actionSub),
    ],
  };
}

/* ------------------------------------------------------------- Node guests */

function nodeGuestsPlanText(plan: NodeGuestsPlan): string {
  const rows = plan.guests.map((g) => [String(g.vmid), g.name || "-", g.type, g.status, g.mode, g.canMigrate ? "ok" : `blocked: ${g.reason}`]);
  const lines = [
    `Node ${plan.node}: ${plan.action} all guests${plan.target ? ` -> ${plan.target}` : ""}`,
    rows.length ? table(["VMID", "NAME", "TYPE", "STATUS", "MODE", "MIGRATION"], rows) : "No guests on this node.",
    `Request  ${plan.method} ${plan.path}`,
    ...(plan.warning ? [`! ${plan.warning}`] : []),
  ];
  return lines.join("\n");
}

export function nodeGuestsCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox node guests`;
  const sub = (action: NodeGuestAction): Command => {
    const needsName = action === "stop" || action === "migrate";
    return {
      name: action,
      description: action === "start" ? "Start all guests on a node." : action === "stop" ? "Stop all guests on a node." : "Migrate all guests from a node to another node.",
      arguments: [{ name: "node", description: "Source node name.", required: true }],
      options: [
        CONNECTION_OPTION,
        ...(action === "migrate" ? [
          { name: "--target", description: "Destination node name.", argument: { name: "node" }, required: true },
          { name: "--max-workers", description: `Max parallel migrations, 1 to ${BULK_PARALLEL_MAX}.`, argument: { name: "count" } },
          { name: "--with-local-disks", description: "Allow migrating guests with local disks." },
        ] : [
          { name: "--force", description: action === "start" ? "Start guests even if onboot is disabled." : "Force stop guests that do not shut down in time." },
        ]),
        { name: "--timeout", description: `Seconds to wait (default ${NODE_GUESTS_TIMEOUT_MS / 1000}).`, argument: { name: "seconds" } },
        ...(needsName
          ? [{ name: "--confirm-name", description: "Exact node name to confirm.", argument: { name: "node" } }, IGNORED_YES_OPTION]
          : [YES_OPTION]),
        DRY_RUN_OPTION,
      ],
      exitCodes: ACTION_CODES,
      examples: [
        action === "migrate"
          ? `${bin} migrate pve1 --target pve2 --dry-run`
          : `${bin} ${action} pve1 ${needsName ? "--confirm-name pve1" : "--yes"}`,
      ],
      run: guarded(async (ctx) => {
        const timeoutSeconds = parseIntOpt(ctx, "timeout");
        const timeoutMs = timeoutSeconds !== undefined ? timeoutSeconds * 1000 : NODE_GUESTS_TIMEOUT_MS;
        const { connection, transport } = withTransport(deps, ctx, timeoutMs);
        const node = ctx.args[0]!;
        const req = {
          connection, node, action,
          target: textOpt(ctx, "target"),
          maxWorkers: parseIntOpt(ctx, "max-workers"),
          withLocalDisks: ctx.options["with-local-disks"] === true,
          timeoutSeconds,
          force: ctx.options.force === true,
        };
        const plan = await planNodeGuests(transport, req);
        if (ctx.options["dry-run"]) return { data: { dryRun: true, plan }, text: nodeGuestsPlanText(plan) };

        const confirmName = textOpt(ctx, "confirm-name");
        if (needsName) {
          if (confirmName !== plan.node) {
            throw error.usage(`This affects all guests on node "${plan.node}". Pass --confirm-name ${plan.node} to confirm.`, { option: "--confirm-name" });
          }
        } else if (!(await confirmYes(ctx, `Start all guests on node ${plan.node}`))) {
          return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
        }

        const { value, log } = await logged(ctx, `node guests ${action}`, `${connection}/${plan.node}`, (info) => runNodeGuests(transport, { ...req, confirmName }, {
          timeoutMs, now: deps.clock, sleep: deps.sleep,
          onTask: (upid) => info(`Task ${upid}`),
        }));
        const tail = value.logLines.length ? `\n${value.logLines.join("\n")}` : "";
        return { data: { ...value, log }, text: `✓ Node ${plan.node} ${action} completed (${value.exitStatus}).\n  Task ${value.upid}${tail}` };
      }),
    };
  };

  return {
    name: "guests",
    description: "Start, stop or migrate all guests on a Proxmox node.",
    subcommands: [sub("start"), sub("stop"), sub("migrate")],
  };
}
