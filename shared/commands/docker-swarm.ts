/**
 * CLI commands for Docker Swarm nodes, cluster join, networks, volumes,
 * secrets and configs (spec 0114, DEC-003, DEC-004, DEC-005, DEC-006, DEC-013).
 *
 * Mounted on `dockerCommand` in `shared/commands/docker.ts` for all four
 * Docker editions (`remote`, `server`, `linux`, `omarchy`). Every mutation
 * supports `--dry-run`, enforces `--confirm-name <hostname>` for drain/demote/
 * remove and `--yes` off TTY for other writes, records start/end events in the
 * run log without any join token, secret value or config content, and never
 * swallows unexpected programming errors.
 */
import { existsSync, readFileSync } from "node:fs";
import type { Database } from "bun:sqlite";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { confirm, readSecret } from "../core/cli/input.ts";
import type { Command, Context, Result } from "../core/cli/registry.ts";
import { openRunLog } from "../state/log.ts";
import { formatBytes } from "../tailscale/status.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { DockerClient, DockerUnavailable } from "../service/sources/docker.ts";
import {
  applyNodeAvailability,
  applyNodeLabels,
  applyNodeRemove,
  applyNodeRole,
  applySwarmRotate,
  DockerSwarmError,
  getNodeDetail,
  getSwarmJoinInfo,
  listNodes,
  parseNodeAvailability,
  parseNodeLabelPair,
  parseSwarmRole,
  planNodeAvailability,
  planNodeDemote,
  planNodeLabelAdd,
  planNodeLabelRemove,
  planNodePromote,
  planNodeRemove,
  planSwarmRotate,
  revealSwarmJoinToken,
} from "../docker/nodes.ts";
import {
  buildConfigCreatePlan,
  buildSecretCreatePlan,
  checkConfigNameAvailable,
  checkSecretNameAvailable,
  createConfig,
  createNetwork,
  createSecret,
  createVolume,
  getConfigDetail,
  getNetworkDetail,
  getSecretDetail,
  getVolumeDetail,
  listConfigs,
  listSecrets,
  parseLabelsOption,
  planConfigRemove,
  planNetworkCreate,
  planSecretRemove,
  planVolumeCreate,
  removeConfig,
  removeSecret,
} from "../docker/swarm-objects.ts";
import { dockerAccessAllowed, DOCKER_OFF_MESSAGE, dockerSocketPath } from "./docker.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

const READ_CODES = [ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const ACTION_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

const YES_OPTION = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." } as const;
const CONFIRM_NAME_OPTION = {
  name: "--confirm-name",
  description: "Exact node hostname required to confirm destructive node actions.",
  argument: { name: "hostname" },
} as const;
const NODE_VERSION_OPTION = {
  name: "--node-version",
  description: "Expected Swarm node version index from the plan.",
  argument: { name: "index" },
} as const;
const SWARM_VERSION_OPTION = {
  name: "--swarm-version",
  description: "Expected Swarm version index from the plan.",
  argument: { name: "index" },
} as const;
const LABEL_OPTION = {
  name: "--label",
  aliases: ["-l"],
  description: "Label as key=value (may be repeated).",
  argument: { name: "key=value" },
  repeatable: true,
} as const;

interface SwarmIoOverrides {
  stdoutIsTty?: () => boolean;
  readStdinBytes?: () => Promise<Uint8Array>;
}

let ioOverrides: SwarmIoOverrides | null = null;

/** Test hook to simulate TTY and stdin bytes without spawning subprocesses. */
export function setDockerSwarmIoForTest(overrides: SwarmIoOverrides | null): void {
  ioOverrides = overrides;
}

function isStdoutTty(): boolean {
  return ioOverrides?.stdoutIsTty ? ioOverrides.stdoutIsTty() : Boolean(process.stdout.isTTY);
}

async function readStdinBytes(secretMode: boolean, interactive: boolean): Promise<Uint8Array> {
  if (ioOverrides?.readStdinBytes) return ioOverrides.readStdinBytes();
  if (secretMode && interactive && process.stdin.isTTY) {
    const value = await readSecret("Secret value");
    return new TextEncoder().encode(value);
  }
  const chunks: Uint8Array[] = [];
  for await (const chunk of Bun.stdin.stream()) chunks.push(chunk as Uint8Array);
  return new Uint8Array(Buffer.concat(chunks));
}

function requireAccess(): void {
  if (!dockerAccessAllowed()) throw error.permission(DOCKER_OFF_MESSAGE);
}

function makeClient(): DockerClient {
  requireAccess();
  return new DockerClient(dockerSocketPath());
}

function openMetricsDbOptional(): Database | undefined {
  if (!existsSync(serviceDbPath())) return undefined;
  try {
    return openServiceDb({ readonly: true });
  } catch {
    return undefined;
  }
}

/** Converts only known Docker/Swarm errors into AppError; lets programming errors propagate. */
function convertSwarmError(e: unknown): unknown {
  if (e instanceof AppError) return e;
  if (e instanceof DockerSwarmError) {
    const details = { code: e.code, ...(e.details ?? {}) };
    if (e.code === "not_found") return error.notFound(e.message, details);
    if (
      e.code === "ambiguous_ref" ||
      e.code === "invalid_value" ||
      e.code === "invalid_label" ||
      e.code === "already_exists" ||
      e.code === "in_use" ||
      e.code === "payload_too_large" ||
      e.code === "payload_empty" ||
      e.code === "last_manager" ||
      e.code === "node_active" ||
      e.code === "node_is_manager" ||
      e.code === "confirmation_required" ||
      e.code === "tty_required"
    ) {
      return error.usage(e.message, details);
    }
    return error.network(e.message, details);
  }
  if (e instanceof DockerUnavailable || (e as { name?: string })?.name === "DockerUnavailable") {
    return error.network((e as Error).message);
  }
  return e;
}

function parseOptionalVersion(raw: string | boolean | undefined, optionName: string): number | undefined {
  if (raw === undefined || raw === false) return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw error.usage(`Invalid ${optionName} value "${String(raw)}".`);
  }
  return parsed;
}

function table(header: string[], rows: string[][]): string {
  if (!rows.length) return "Nothing to show.";
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)));
  const line = (cells: string[]) =>
    cells
      .map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!)))
      .join("  ")
      .trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

const dash = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : String(v));

function formatLabelsText(labels: Record<string, string>): string {
  const entries = Object.entries(labels);
  return entries.length ? entries.map(([k, v]) => `${k}=${v}`).join(", ") : "-";
}

async function confirmYes(ctx: Context, prompt: string, what: string): Promise<Result | undefined> {
  if (ctx.options["dry-run"] || ctx.options.yes) return undefined;
  if (!ctx.interactive) {
    return { code: ExitCode.USAGE, data: {}, text: `✗ ${what} needs confirmation. Pass --yes in non-interactive runs.` };
  }
  return (await confirm(prompt)) ? undefined : { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
}

function confirmExactName(ctx: Context, expectedHostname: string, actionLabel: string): Result | undefined {
  if (ctx.options["dry-run"]) return undefined;
  const given = typeof ctx.options["confirm-name"] === "string" ? ctx.options["confirm-name"].trim() : "";
  if (given !== expectedHostname) {
    return {
      code: ExitCode.USAGE,
      data: { expected: expectedHostname },
      text: `✗ ${actionLabel} requires typed confirmation. Pass --confirm-name ${expectedHostname}.`,
    };
  }
  return undefined;
}

async function readPayloadBytes(fileArg: string, secretMode: boolean, interactive: boolean): Promise<Uint8Array> {
  if (fileArg === "-") {
    return await readStdinBytes(secretMode, interactive);
  }
  if (!existsSync(fileArg)) {
    throw error.notFound(`Input file "${fileArg}" not found.`);
  }
  return new Uint8Array(readFileSync(fileArg));
}

/* ------------------------------------------------------------------ Nodes */

async function runNodesList(): Promise<Result> {
  const client = makeClient();
  try {
    const res = await listNodes(client, manifest.bin, manifest.edition);
    if (!res.available) {
      return { data: res, text: res.reason ?? "Docker Swarm is not available on this machine." };
    }
    const rows = res.nodes.map((n) => [
      n.short_id,
      `${n.hostname}${n.local ? " *" : ""}`,
      `${n.role}${n.leader ? " (leader)" : ""}`,
      n.availability,
      n.state,
      dash(n.engine_version),
      dash(n.addr),
    ]);
    return {
      data: res,
      text: table(["ID", "HOSTNAME", "ROLE", "AVAILABILITY", "STATE", "ENGINE", "ADDRESS"], rows),
    };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runNodeShow(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the node hostname or id.");
  const client = makeClient();
  try {
    const detail = await getNodeDetail(client, ref, manifest.bin, manifest.edition);
    const n = detail.node;
    const lines = [
      `Node          ${n.hostname} (${n.short_id})${n.local ? " [local]" : ""}`,
      `Role          ${n.role}${n.leader ? " (leader)" : ""}${n.reachability ? `, ${n.reachability}` : ""}`,
      `Availability  ${n.availability}`,
      `State         ${n.state}`,
      `Engine        ${dash(n.engine_version)}`,
      `Address       ${dash(n.addr)}`,
      `Version       ${n.version}`,
      `Managers      ${detail.quorum.reachable_managers}/${detail.quorum.managers} reachable (quorum ${detail.quorum.quorum_needed})`,
      `Labels        ${formatLabelsText(n.labels)}`,
      `Tasks         ${detail.tasks.length}`,
      detail.tasks.length
        ? table(
            ["ID", "SERVICE", "REPLICA", "STATE", "IMAGE"],
            detail.tasks.map((t) => [t.short_id, t.service, t.replica, t.state, dash(t.image)]),
          )
        : "  (none)",
    ];
    return { data: detail, text: lines.join("\n") };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runNodeAvailability(ctx: Context): Promise<Result> {
  const [ref, rawAvail] = ctx.args;
  if (!ref || !rawAvail) throw error.usage("Give the node hostname or id and the target availability (active, pause or drain).");
  const client = makeClient();
  try {
    const target = parseNodeAvailability(rawAvail);
    const version = parseOptionalVersion(ctx.options["node-version"], "--node-version");
    const plan = await planNodeAvailability(client, ref, target, version);
    const steps = [
      {
        id: "docker-node-availability",
        description: `Change node ${plan.node.hostname} availability from ${plan.from} to ${plan.to} (version ${plan.version})`,
      },
    ];
    if (ctx.options["dry-run"]) {
      const lines = [
        ...plan.warnings.map((w) => `! ${w}`),
        `• ${steps[0]!.description}`,
        ...(plan.tasks_to_evict.length
          ? [`Tasks to evict (${plan.tasks_to_evict.length}): ${plan.tasks_to_evict.map((t) => t.replica).join(", ")}`]
          : []),
      ];
      return {
        data: {
          dryRun: true,
          kind: "node",
          action: "availability",
          target: plan.node.id,
          hostname: plan.node.hostname,
          from: plan.from,
          to: plan.to,
          version: plan.version,
          tasks_to_evict: plan.tasks_to_evict,
          warnings: plan.warnings,
          requires_confirm_name: plan.requires_confirm_name,
          steps,
        },
        text: lines.join("\n"),
      };
    }

    if (plan.requires_confirm_name) {
      const refusal = confirmExactName(ctx, plan.node.hostname, `Draining node ${plan.node.hostname}`);
      if (refusal) return refusal;
    } else {
      const refusal = await confirmYes(ctx, `Set node ${plan.node.hostname} availability to ${plan.to}?`, "Node availability change");
      if (refusal) return refusal;
    }

    const log = openRunLog("docker-node-availability", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.node.hostname, action: `node availability ${plan.to}`, status: "start" });
    try {
      await applyNodeAvailability(client, plan);
      log.event({ item: plan.node.hostname, action: `node availability ${plan.to}`, status: "ok", durationMs: Date.now() - started });
      return {
        data: {
          kind: "node",
          action: "availability",
          target: plan.node.id,
          hostname: plan.node.hostname,
          from: plan.from,
          to: plan.to,
          version: plan.version,
          log: log.path,
        },
        text: `✓ Node ${plan.node.hostname} availability set to ${plan.to}.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.node.hostname,
        action: `node availability ${plan.to}`,
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runNodeRoleChange(ctx: Context, action: "promote" | "demote"): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the node hostname or id.");
  const client = makeClient();
  try {
    const version = parseOptionalVersion(ctx.options["node-version"], "--node-version");
    const plan = action === "promote" ? await planNodePromote(client, ref, version) : await planNodeDemote(client, ref, version);
    const verb = action === "promote" ? "Promote" : "Demote";
    const steps = [
      {
        id: `docker-node-${action}`,
        description: `${verb} node ${plan.node.hostname} from ${plan.from} to ${plan.to} (version ${plan.version})`,
      },
    ];
    if (ctx.options["dry-run"]) {
      const lines = [...plan.warnings.map((w) => `! ${w}`), `• ${steps[0]!.description}`];
      return {
        data: {
          dryRun: true,
          kind: "node",
          action,
          target: plan.node.id,
          hostname: plan.node.hostname,
          from: plan.from,
          to: plan.to,
          version: plan.version,
          quorum_before: plan.quorum_before,
          quorum_after: plan.quorum_after,
          warnings: plan.warnings,
          requires_confirm_name: plan.requires_confirm_name,
          steps,
        },
        text: lines.join("\n"),
      };
    }

    if (plan.requires_confirm_name) {
      const refusal = confirmExactName(ctx, plan.node.hostname, `Demoting manager ${plan.node.hostname}`);
      if (refusal) return refusal;
    } else {
      const refusal = await confirmYes(ctx, `${verb} node ${plan.node.hostname} to ${plan.to}?`, `Node ${action}`);
      if (refusal) return refusal;
    }

    const log = openRunLog(`docker-node-${action}`, { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.node.hostname, action: `node ${action}`, status: "start" });
    try {
      await applyNodeRole(client, plan);
      log.event({ item: plan.node.hostname, action: `node ${action}`, status: "ok", durationMs: Date.now() - started });
      return {
        data: {
          kind: "node",
          action,
          target: plan.node.id,
          hostname: plan.node.hostname,
          role: plan.to,
          version: plan.version,
          log: log.path,
        },
        text: `✓ ${verb}d node ${plan.node.hostname} to ${plan.to}.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.node.hostname,
        action: `node ${action}`,
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runNodeLabel(ctx: Context, action: "add" | "remove"): Promise<Result> {
  const [ref, rawArg] = ctx.args;
  if (!ref || !rawArg) {
    throw error.usage(action === "add" ? "Give the node hostname or id and key=value." : "Give the node hostname or id and the label key.");
  }
  const client = makeClient();
  try {
    const version = parseOptionalVersion(ctx.options["node-version"], "--node-version");
    const plan =
      action === "add"
        ? (() => {
            const { key, value } = parseNodeLabelPair(rawArg);
            return planNodeLabelAdd(client, ref, key, value, version);
          })()
        : planNodeLabelRemove(client, ref, rawArg, version);
    const resolved = await plan;
    const desc =
      action === "add"
        ? `Set label ${resolved.key}=${resolved.after} on node ${resolved.node.hostname}${resolved.before !== null ? ` (was ${resolved.before})` : ""}`
        : resolved.changed
          ? `Remove label ${resolved.key} from node ${resolved.node.hostname}`
          : `Label ${resolved.key} is not present on node ${resolved.node.hostname}; nothing to change`;
    const steps = [{ id: `docker-node-label-${action}`, description: desc }];

    if (ctx.options["dry-run"]) {
      return {
        data: {
          dryRun: true,
          kind: "node",
          action: `label-${action}`,
          target: resolved.node.id,
          hostname: resolved.node.hostname,
          key: resolved.key,
          before: resolved.before,
          after: resolved.after,
          changed: resolved.changed,
          version: resolved.version,
          steps,
        },
        text: `• ${desc}`,
      };
    }

    if (!resolved.changed) {
      return {
        data: {
          kind: "node",
          action: `label-${action}`,
          target: resolved.node.id,
          hostname: resolved.node.hostname,
          key: resolved.key,
          changed: false,
          labels: resolved.next_labels,
        },
        text: `• ${desc}.`,
      };
    }

    const refusal = await confirmYes(ctx, `${desc}?`, `Node label ${action}`);
    if (refusal) return refusal;

    const log = openRunLog(`docker-node-label-${action}`, { json: ctx.json });
    const started = Date.now();
    log.event({ item: resolved.node.hostname, action: `node label ${action}`, status: "start" });
    try {
      await applyNodeLabels(client, resolved);
      log.event({ item: resolved.node.hostname, action: `node label ${action}`, status: "ok", durationMs: Date.now() - started });
      return {
        data: {
          kind: "node",
          action: `label-${action}`,
          target: resolved.node.id,
          hostname: resolved.node.hostname,
          key: resolved.key,
          changed: true,
          labels: resolved.next_labels,
          version: resolved.version,
          log: log.path,
        },
        text: `✓ ${desc}.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: resolved.node.hostname,
        action: `node label ${action}`,
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runNodeRemove(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the node hostname or id.");
  const client = makeClient();
  try {
    const plan = await planNodeRemove(client, ref);
    const steps = [{ id: "docker-node-remove", description: `Remove down worker node ${plan.node.hostname} without force` }];
    if (ctx.options["dry-run"]) {
      const lines = [...plan.warnings.map((w) => `! ${w}`), `• ${steps[0]!.description}`];
      return {
        data: {
          dryRun: true,
          kind: "node",
          action: "remove",
          target: plan.node.id,
          hostname: plan.node.hostname,
          tasks_count: plan.tasks_count,
          warnings: plan.warnings,
          requires_confirm_name: true,
          steps,
        },
        text: lines.join("\n"),
      };
    }

    const refusal = confirmExactName(ctx, plan.node.hostname, `Removing node ${plan.node.hostname}`);
    if (refusal) return refusal;

    const log = openRunLog("docker-node-remove", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.node.hostname, action: "node remove", status: "start" });
    try {
      await applyNodeRemove(client, plan);
      log.event({ item: plan.node.hostname, action: "node remove", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "node", action: "remove", target: plan.node.id, hostname: plan.node.hostname, log: log.path },
        text: `✓ Removed node ${plan.node.hostname}.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.node.hostname,
        action: "node remove",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

/* ---------------------------------------------------------- Swarm join/rot */

async function runSwarmJoin(ctx: Context): Promise<Result> {
  const rawRole = ctx.args[0];
  if (!rawRole) throw error.usage("Give the role: worker or manager.");
  const reveal = ctx.options.reveal === true;
  if (reveal) {
    if (ctx.json) {
      throw error.usage("Option --reveal cannot be used with --json because join tokens must not be printed as JSON.");
    }
    if (!ctx.interactive || !isStdoutTty()) {
      throw error.usage("Option --reveal requires an interactive terminal for both stdin and stdout.");
    }
  }
  const client = makeClient();
  try {
    const role = parseSwarmRole(rawRole);
    if (reveal) {
      const revealed = await revealSwarmJoinToken(client, role);
      const log = openRunLog("docker-swarm-join-reveal", { json: false });
      log.event({ item: role, action: "swarm join reveal", status: "ok" });
      return {
        data: { role: revealed.role, manager_addr: revealed.manager_addr, revealed: true, log: log.path },
        text: revealed.join_command,
      };
    }
    const info = await getSwarmJoinInfo(client, role, manifest.bin, manifest.edition);
    if (!info.available) {
      return { data: info, text: info.reason ?? "Docker Swarm is not available on this machine." };
    }
    const lines = [
      ...info.warnings.map((w) => `! ${w}`),
      `Role     ${info.role}`,
      `Manager  ${dash(info.manager_addr)} (TCP port ${info.port})`,
      `Reveal   ${dash(info.reveal_command)}`,
      ...info.steps.map((s, i) => `${i + 1}. ${s}`),
    ];
    return { data: info, text: lines.join("\n") };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runSwarmRotate(ctx: Context): Promise<Result> {
  const rawRole = ctx.args[0];
  if (!rawRole) throw error.usage("Give the role: worker or manager.");
  const client = makeClient();
  try {
    const role = parseSwarmRole(rawRole);
    const version = parseOptionalVersion(ctx.options["swarm-version"], "--swarm-version");
    const plan = await planSwarmRotate(client, role, version);
    const steps = [{ id: "docker-swarm-rotate", description: `Rotate Swarm ${role} join token (version ${plan.version})` }];
    if (ctx.options["dry-run"]) {
      const lines = [...plan.warnings.map((w) => `! ${w}`), `• ${steps[0]!.description}`];
      return {
        data: { dryRun: true, kind: "swarm", action: "rotate", role, version: plan.version, warnings: plan.warnings, steps },
        text: lines.join("\n"),
      };
    }
    const refusal = await confirmYes(ctx, `Rotate the Swarm ${role} join token?`, `Swarm ${role} token rotation`);
    if (refusal) return refusal;

    const log = openRunLog("docker-swarm-rotate", { json: ctx.json });
    const started = Date.now();
    log.event({ item: role, action: "swarm rotate", status: "start" });
    try {
      await applySwarmRotate(client, plan);
      log.event({ item: role, action: "swarm rotate", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "swarm", action: "rotate", role, rotated: true, version: plan.version, log: log.path },
        text: `✓ Rotated Swarm ${role} join token. Run "${manifest.bin} ${manifest.edition} docker swarm join ${role} --reveal" in a terminal to view the new token.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: role,
        action: "swarm rotate",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

/* -------------------------------------------------------- Networks & Vols */

async function runNetworkShow(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the network id or name.");
  const client = makeClient();
  try {
    const detail = await getNetworkDetail(client, ref);
    const lines = [
      `Network     ${detail.name} (${detail.short_id})${detail.system ? " [system]" : ""}`,
      `Driver      ${dash(detail.driver)} (${dash(detail.scope)})`,
      `Flags       attachable=${detail.attachable}, internal=${detail.internal}`,
      `Subnets     ${detail.subnets.join(", ") || "-"}`,
      `Labels      ${formatLabelsText(detail.labels)}`,
      `Containers  ${detail.containers.map((c) => c.name).join(", ") || "-"}`,
      `Services    ${detail.services.map((s) => (s.stack ? `${s.name} (${s.stack})` : s.name)).join(", ") || "-"}`,
    ];
    return { data: detail, text: lines.join("\n") };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runNetworkCreate(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the network name.");
  const client = makeClient();
  try {
    const labels = parseLabelsOption(ctx.options.label);
    const driver = typeof ctx.options.driver === "string" ? ctx.options.driver : "overlay";
    const attachable = ctx.options.attachable === true;
    const internal = ctx.options.internal === true;
    const subnet = typeof ctx.options.subnet === "string" ? ctx.options.subnet : undefined;
    const plan = await planNetworkCreate(client, { name, driver, attachable, internal, subnet, labels });
    const steps = [
      {
        id: "docker-network-create",
        description: `Create ${plan.driver} network ${plan.name} (attachable=${plan.attachable}, internal=${plan.internal}${plan.subnet ? `, subnet=${plan.subnet}` : ""})`,
      },
    ];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "network", action: "create", ...plan, steps },
        text: `• ${steps[0]!.description}`,
      };
    }
    const refusal = await confirmYes(ctx, `Create network ${plan.name}?`, "Network creation");
    if (refusal) return refusal;

    const log = openRunLog("docker-network-create", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.name, action: "network create", status: "start" });
    try {
      const created = await createNetwork(client, plan);
      log.event({ item: plan.name, action: "network create", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "network", action: "create", ...created, log: log.path },
        text: `✓ Created network ${created.name} (${created.id.slice(0, 12)}).`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.name,
        action: "network create",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runVolumeShow(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the volume name.");
  const client = makeClient();
  const db = openMetricsDbOptional();
  try {
    const detail = await getVolumeDetail(client, name, db);
    const lines = [
      `Volume      ${detail.name}`,
      `Driver      ${dash(detail.driver)} (${dash(detail.scope)})`,
      `Mountpoint  ${dash(detail.mountpoint)}`,
      `Size        ${detail.size_bytes !== null ? formatBytes(detail.size_bytes) : "measuring"}`,
      `Labels      ${formatLabelsText(detail.labels)}`,
      `Containers  ${detail.containers.map((c) => c.name).join(", ") || "-"}`,
    ];
    return { data: detail, text: lines.join("\n") };
  } catch (e) {
    throw convertSwarmError(e);
  } finally {
    db?.close();
  }
}

async function runVolumeCreate(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the volume name.");
  const client = makeClient();
  try {
    const labels = parseLabelsOption(ctx.options.label);
    const driver = typeof ctx.options.driver === "string" ? ctx.options.driver : "local";
    const plan = await planVolumeCreate(client, { name, driver, labels });
    const steps = [{ id: "docker-volume-create", description: `Create volume ${plan.name} (driver=${plan.driver})` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "volume", action: "create", ...plan, steps },
        text: `• ${steps[0]!.description}`,
      };
    }
    const refusal = await confirmYes(ctx, `Create volume ${plan.name}?`, "Volume creation");
    if (refusal) return refusal;

    const log = openRunLog("docker-volume-create", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.name, action: "volume create", status: "start" });
    try {
      const created = await createVolume(client, plan);
      log.event({ item: plan.name, action: "volume create", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "volume", action: "create", ...created, log: log.path },
        text: `✓ Created volume ${created.name} (${created.driver}).`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.name,
        action: "volume create",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

/* ------------------------------------------------------- Secrets & Configs */

async function runSecretsList(): Promise<Result> {
  const client = makeClient();
  try {
    const res = await listSecrets(client, manifest.bin, manifest.edition);
    if (!res.available) {
      return { data: res, text: res.reason ?? "Docker Swarm is not available on this machine." };
    }
    const rows = res.secrets.map((s) => [
      s.short_id,
      s.name,
      String(s.services_count),
      dash(s.created_at),
      dash(s.updated_at),
    ]);
    return {
      data: res,
      text: `${table(["ID", "NAME", "SERVICES", "CREATED", "UPDATED"], rows)}\n${res.notice}`,
    };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runSecretShow(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the secret id or name.");
  const client = makeClient();
  try {
    const detail = await getSecretDetail(client, ref);
    const s = detail.secret;
    const lines = [
      `Secret    ${s.name} (${s.short_id})`,
      `Created   ${dash(s.created_at)}`,
      `Updated   ${dash(s.updated_at)}`,
      `Labels    ${formatLabelsText(s.labels)}`,
      `Services  ${detail.services.map((u) => `${u.name} (${u.target})`).join(", ") || "-"}`,
      detail.notice,
    ];
    return { data: detail, text: lines.join("\n") };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runSecretCreate(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the secret name.");
  const fileArg = ctx.options.file;
  if (typeof fileArg !== "string" || !fileArg.trim()) {
    throw error.usage("Give the secret input with --file <path> or --file - to read from stdin.");
  }
  const client = makeClient();
  try {
    const labels = parseLabelsOption(ctx.options.label);
    // Validate name, labels and duplicates BEFORE reading any secret bytes.
    await checkSecretNameAvailable(client, name, labels);
    const bytes = await readPayloadBytes(fileArg, true, ctx.interactive);
    const plan = buildSecretCreatePlan(name, bytes, labels);
    const steps = [{ id: "docker-secret-create", description: `Create Swarm secret ${plan.name} (${plan.size_bytes} bytes)` }];
    if (ctx.options["dry-run"]) {
      const lines = [...plan.warnings.map((w) => `! ${w}`), `• ${steps[0]!.description}`];
      return {
        data: { dryRun: true, kind: "secret", action: "create", name: plan.name, size_bytes: plan.size_bytes, labels: plan.labels, warnings: plan.warnings, steps },
        text: lines.join("\n"),
      };
    }
    const refusal = await confirmYes(ctx, `Create secret ${plan.name} (${plan.size_bytes} bytes)?`, "Secret creation");
    if (refusal) return refusal;

    const log = openRunLog("docker-secret-create", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.name, action: "secret create", status: "start" });
    try {
      const created = await createSecret(client, plan, bytes);
      log.event({ item: plan.name, action: "secret create", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "secret", action: "create", id: created.id, name: created.name, size_bytes: created.size_bytes, log: log.path },
        text: `✓ Created secret ${created.name} (${created.size_bytes} bytes).`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.name,
        action: "secret create",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runSecretRemove(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the secret id or name.");
  const client = makeClient();
  try {
    const plan = await planSecretRemove(client, ref);
    const steps = [{ id: "docker-secret-remove", description: `Remove Swarm secret ${plan.name}` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "secret", action: "remove", id: plan.id, name: plan.name, steps },
        text: `• ${steps[0]!.description}`,
      };
    }
    const refusal = await confirmYes(ctx, `Remove secret ${plan.name}?`, "Secret removal");
    if (refusal) return refusal;

    const log = openRunLog("docker-secret-remove", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.name, action: "secret remove", status: "start" });
    try {
      await removeSecret(client, plan);
      log.event({ item: plan.name, action: "secret remove", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "secret", action: "remove", id: plan.id, name: plan.name, log: log.path },
        text: `✓ Removed secret ${plan.name}.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.name,
        action: "secret remove",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runConfigsList(): Promise<Result> {
  const client = makeClient();
  try {
    const res = await listConfigs(client, manifest.bin, manifest.edition);
    if (!res.available) {
      return { data: res, text: res.reason ?? "Docker Swarm is not available on this machine." };
    }
    const rows = res.configs.map((c) => [
      c.short_id,
      c.name,
      `${c.size_bytes} B`,
      String(c.services_count),
      dash(c.created_at),
    ]);
    return {
      data: res,
      text: table(["ID", "NAME", "SIZE", "SERVICES", "CREATED"], rows),
    };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runConfigShow(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the config id or name.");
  const client = makeClient();
  const includeContent = ctx.options["no-content"] !== true;
  try {
    const detail = await getConfigDetail(client, ref, { includeContent });
    const c = detail.config;
    const lines = [
      `Config    ${c.name} (${c.short_id})`,
      `Size      ${c.size_bytes} bytes`,
      `Created   ${dash(c.created_at)}`,
      `Labels    ${formatLabelsText(c.labels)}`,
      `Services  ${detail.services.map((u) => `${u.name} (${u.target})`).join(", ") || "-"}`,
    ];
    if (includeContent) {
      lines.push(`! ${detail.warning}`);
      if (detail.is_binary) {
        lines.push(`Content   ${detail.binary_label}`);
      } else if (detail.content !== null) {
        lines.push("---", detail.content);
      }
    }
    return { data: detail, text: lines.join("\n") };
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runConfigCreate(ctx: Context): Promise<Result> {
  const name = ctx.args[0];
  if (!name) throw error.usage("Give the config name.");
  const fileArg = ctx.options.file;
  if (typeof fileArg !== "string" || !fileArg.trim()) {
    throw error.usage("Give the config input with --file <path> or --file - to read from stdin.");
  }
  const client = makeClient();
  try {
    const labels = parseLabelsOption(ctx.options.label);
    await checkConfigNameAvailable(client, name, labels);
    const bytes = await readPayloadBytes(fileArg, false, ctx.interactive);
    const plan = buildConfigCreatePlan(name, bytes, labels);
    const steps = [{ id: "docker-config-create", description: `Create Swarm config ${plan.name} (${plan.size_bytes} bytes)` }];
    if (ctx.options["dry-run"]) {
      const lines = [...plan.warnings.map((w) => `! ${w}`), `• ${steps[0]!.description}`];
      return {
        data: { dryRun: true, kind: "config", action: "create", name: plan.name, size_bytes: plan.size_bytes, labels: plan.labels, warnings: plan.warnings, steps },
        text: lines.join("\n"),
      };
    }
    const refusal = await confirmYes(ctx, `Create config ${plan.name} (${plan.size_bytes} bytes)?`, "Config creation");
    if (refusal) return refusal;

    const log = openRunLog("docker-config-create", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.name, action: "config create", status: "start" });
    try {
      const created = await createConfig(client, plan, bytes);
      log.event({ item: plan.name, action: "config create", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "config", action: "create", id: created.id, name: created.name, size_bytes: created.size_bytes, log: log.path },
        text: `✓ Created config ${created.name} (${created.size_bytes} bytes).`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.name,
        action: "config create",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

async function runConfigRemove(ctx: Context): Promise<Result> {
  const ref = ctx.args[0];
  if (!ref) throw error.usage("Give the config id or name.");
  const client = makeClient();
  try {
    const plan = await planConfigRemove(client, ref);
    const steps = [{ id: "docker-config-remove", description: `Remove Swarm config ${plan.name}` }];
    if (ctx.options["dry-run"]) {
      return {
        data: { dryRun: true, kind: "config", action: "remove", id: plan.id, name: plan.name, steps },
        text: `• ${steps[0]!.description}`,
      };
    }
    const refusal = await confirmYes(ctx, `Remove config ${plan.name}?`, "Config removal");
    if (refusal) return refusal;

    const log = openRunLog("docker-config-remove", { json: ctx.json });
    const started = Date.now();
    log.event({ item: plan.name, action: "config remove", status: "start" });
    try {
      await removeConfig(client, plan);
      log.event({ item: plan.name, action: "config remove", status: "ok", durationMs: Date.now() - started });
      return {
        data: { kind: "config", action: "remove", id: plan.id, name: plan.name, log: log.path },
        text: `✓ Removed config ${plan.name}.`,
      };
    } catch (err) {
      const appErr = convertSwarmError(err);
      log.event({
        item: plan.name,
        action: "config remove",
        status: "fail",
        durationMs: Date.now() - started,
        message: appErr instanceof Error ? appErr.message : String(appErr),
      });
      throw appErr;
    }
  } catch (e) {
    throw convertSwarmError(e);
  }
}

/* --------------------------------------------------------- Command exports */

/** Extra subcommands mounted under `docker network` alongside `remove`. */
export const dockerNetworkExtraSubcommands: readonly Command[] = [
  {
    name: "show",
    description: "Inspect a Docker network with attached containers and Swarm services.",
    arguments: [{ name: "network", description: "Network id or name.", required: true }],
    exitCodes: READ_CODES,
    examples: [`${manifest.bin} docker network show app`, `${manifest.bin} docker network show app --json`],
    run: (ctx) => runNetworkShow(ctx),
  },
  {
    name: "create",
    description: "Create an overlay or bridge Docker network.",
    arguments: [{ name: "name", description: "Network name.", required: true }],
    options: [
      { name: "--driver", aliases: ["-d"], description: "Network driver: overlay (default) or bridge.", argument: { name: "driver", values: ["overlay", "bridge"] } },
      { name: "--attachable", description: "Allow standalone containers to attach (overlay only)." },
      { name: "--internal", description: "Restrict external access to the network." },
      { name: "--subnet", description: "Subnet in CIDR notation (IPv4 or IPv6).", argument: { name: "cidr" } },
      LABEL_OPTION,
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [
      `${manifest.bin} docker network create app --driver overlay --attachable --dry-run`,
      `${manifest.bin} docker network create app --driver overlay --attachable --yes --json`,
    ],
    run: (ctx) => runNetworkCreate(ctx),
  },
];

/** Extra subcommands mounted under `docker volume` alongside `remove`. */
export const dockerVolumeExtraSubcommands: readonly Command[] = [
  {
    name: "show",
    description: "Inspect a Docker volume with measured size and containers using it.",
    arguments: [{ name: "name", description: "Volume name.", required: true }],
    exitCodes: READ_CODES,
    examples: [`${manifest.bin} docker volume show pgdata`, `${manifest.bin} docker volume show pgdata --json`],
    run: (ctx) => runVolumeShow(ctx),
  },
  {
    name: "create",
    description: "Create a Docker volume.",
    arguments: [{ name: "name", description: "Volume name.", required: true }],
    options: [
      { name: "--driver", aliases: ["-d"], description: "Volume driver (default local).", argument: { name: "driver" } },
      LABEL_OPTION,
      YES_OPTION,
      DRY_RUN_OPTION,
    ],
    exitCodes: ACTION_CODES,
    examples: [
      `${manifest.bin} docker volume create pgdata --label app=n8n --dry-run`,
      `${manifest.bin} docker volume create pgdata --label app=n8n --yes --json`,
    ],
    run: (ctx) => runVolumeCreate(ctx),
  },
];

/** Top-level Swarm resource subcommands mounted under `docker`. */
export const dockerSwarmSubcommands: readonly Command[] = [
  {
    name: "nodes",
    description: "Swarm nodes with role, availability, state, engine version, address and leader.",
    exitCodes: READ_CODES,
    examples: [`${manifest.bin} docker nodes`, `${manifest.bin} docker nodes --json`],
    run: () => runNodesList(),
  },
  {
    name: "node",
    description: "Inspect, drain, promote, demote, label or remove a Swarm node.",
    subcommands: [
      {
        name: "show",
        description: "Show node details, labels, manager quorum and running tasks.",
        arguments: [{ name: "node", description: "Node hostname, full id or unique short id.", required: true }],
        exitCodes: READ_CODES,
        examples: [`${manifest.bin} docker node show web-2`, `${manifest.bin} docker node show web-2 --json`],
        run: (ctx) => runNodeShow(ctx),
      },
      {
        name: "availability",
        description: "Change node availability (active, pause or drain).",
        arguments: [
          { name: "node", description: "Node hostname or id.", required: true },
          { name: "availability", description: "Target availability: active, pause or drain.", required: true, values: ["active", "pause", "drain"] },
        ],
        options: [CONFIRM_NAME_OPTION, NODE_VERSION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [
          `${manifest.bin} docker node availability web-2 drain --dry-run`,
          `${manifest.bin} docker node availability web-2 drain --confirm-name web-2`,
        ],
        run: (ctx) => runNodeAvailability(ctx),
      },
      {
        name: "promote",
        description: "Promote a Swarm worker node to manager.",
        arguments: [{ name: "node", description: "Node hostname or id.", required: true }],
        options: [NODE_VERSION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${manifest.bin} docker node promote web-2 --dry-run`, `${manifest.bin} docker node promote web-2 --yes`],
        run: (ctx) => runNodeRoleChange(ctx, "promote"),
      },
      {
        name: "demote",
        description: "Demote a Swarm manager node to worker (refuses the last manager).",
        arguments: [{ name: "node", description: "Node hostname or id.", required: true }],
        options: [CONFIRM_NAME_OPTION, NODE_VERSION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [
          `${manifest.bin} docker node demote web-2 --dry-run`,
          `${manifest.bin} docker node demote web-2 --confirm-name web-2`,
        ],
        run: (ctx) => runNodeRoleChange(ctx, "demote"),
      },
      {
        name: "label",
        description: "Add or remove labels on a Swarm node.",
        subcommands: [
          {
            name: "add",
            description: "Set a key=value label on a Swarm node.",
            arguments: [
              { name: "node", description: "Node hostname or id.", required: true },
              { name: "pair", description: "Label as key=value.", required: true },
            ],
            options: [NODE_VERSION_OPTION, YES_OPTION, DRY_RUN_OPTION],
            exitCodes: ACTION_CODES,
            examples: [`${manifest.bin} docker node label add web-2 zone=sp --yes`],
            run: (ctx) => runNodeLabel(ctx, "add"),
          },
          {
            name: "remove",
            description: "Remove a label from a Swarm node.",
            arguments: [
              { name: "node", description: "Node hostname or id.", required: true },
              { name: "key", description: "Label key to remove.", required: true },
            ],
            options: [NODE_VERSION_OPTION, YES_OPTION, DRY_RUN_OPTION],
            exitCodes: ACTION_CODES,
            examples: [`${manifest.bin} docker node label remove web-2 zone --yes`],
            run: (ctx) => runNodeLabel(ctx, "remove"),
          },
        ],
      },
      {
        name: "remove",
        description: "Remove a down worker node from the Swarm without force.",
        arguments: [{ name: "node", description: "Node hostname or id.", required: true }],
        options: [CONFIRM_NAME_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [
          `${manifest.bin} docker node remove web-3 --dry-run`,
          `${manifest.bin} docker node remove web-3 --confirm-name web-3`,
        ],
        run: (ctx) => runNodeRemove(ctx),
      },
    ],
  },
  {
    name: "swarm",
    description: "Explain cluster join steps or rotate Swarm join tokens.",
    subcommands: [
      {
        name: "join",
        description: "Explain how to join a worker or manager, or reveal the token in a terminal with --reveal.",
        arguments: [{ name: "role", description: "Target role: worker or manager.", required: true, values: ["worker", "manager"] }],
        options: [{ name: "--reveal", description: "Print the join command with the token (interactive terminal only, never with --json)." }],
        exitCodes: READ_CODES,
        examples: [
          `${manifest.bin} docker swarm join worker --json`,
          `${manifest.bin} docker swarm join worker --reveal`,
        ],
        run: (ctx) => runSwarmJoin(ctx),
      },
      {
        name: "rotate",
        description: "Rotate the worker or manager Swarm join token without printing the new token.",
        arguments: [{ name: "role", description: "Token role to rotate: worker or manager.", required: true, values: ["worker", "manager"] }],
        options: [SWARM_VERSION_OPTION, YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [
          `${manifest.bin} docker swarm rotate worker --dry-run`,
          `${manifest.bin} docker swarm rotate worker --yes`,
        ],
        run: (ctx) => runSwarmRotate(ctx),
      },
    ],
  },
  {
    name: "secrets",
    description: "Swarm secrets with metadata and referencing service counts (never secret values).",
    exitCodes: READ_CODES,
    examples: [`${manifest.bin} docker secrets`, `${manifest.bin} docker secrets --json`],
    run: () => runSecretsList(),
  },
  {
    name: "secret",
    description: "Inspect, create or remove a Swarm secret.",
    subcommands: [
      {
        name: "show",
        description: "Show metadata and services referencing a Swarm secret (never the value).",
        arguments: [{ name: "secret", description: "Secret id or name.", required: true }],
        exitCodes: READ_CODES,
        examples: [`${manifest.bin} docker secret show db_password --json`],
        run: (ctx) => runSecretShow(ctx),
      },
      {
        name: "create",
        description: "Create a Swarm secret from a file or stdin (--file -).",
        arguments: [{ name: "name", description: "Secret name.", required: true }],
        options: [
          { name: "--file", aliases: ["-f"], description: "Path to the secret file, or - to read from stdin.", argument: { name: "path" } },
          LABEL_OPTION,
          YES_OPTION,
          DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [
          `${manifest.bin} docker secret create db_password --file ./senha.txt --dry-run`,
          `${manifest.bin} docker secret create db_password --file - --yes`,
        ],
        run: (ctx) => runSecretCreate(ctx),
      },
      {
        name: "remove",
        description: "Remove an unused Swarm secret.",
        arguments: [{ name: "secret", description: "Secret id or name.", required: true }],
        options: [YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${manifest.bin} docker secret remove db_password --yes`],
        run: (ctx) => runSecretRemove(ctx),
      },
    ],
  },
  {
    name: "configs",
    description: "Swarm configs with byte size and referencing service counts.",
    exitCodes: READ_CODES,
    examples: [`${manifest.bin} docker configs`, `${manifest.bin} docker configs --json`],
    run: () => runConfigsList(),
  },
  {
    name: "config",
    description: "Inspect, create or remove a Swarm config.",
    subcommands: [
      {
        name: "show",
        description: "Show metadata, referencing services and optional content of a Swarm config.",
        arguments: [{ name: "config", description: "Config id or name.", required: true }],
        options: [{ name: "--no-content", description: "Omit the config content and return metadata only." }],
        exitCodes: READ_CODES,
        examples: [
          `${manifest.bin} docker config show nginx_conf`,
          `${manifest.bin} docker config show nginx_conf --no-content --json`,
        ],
        run: (ctx) => runConfigShow(ctx),
      },
      {
        name: "create",
        description: "Create a Swarm config from a file or stdin (--file -).",
        arguments: [{ name: "name", description: "Config name.", required: true }],
        options: [
          { name: "--file", aliases: ["-f"], description: "Path to the config file, or - to read from stdin.", argument: { name: "path" } },
          LABEL_OPTION,
          YES_OPTION,
          DRY_RUN_OPTION,
        ],
        exitCodes: ACTION_CODES,
        examples: [
          `${manifest.bin} docker config create nginx_conf --file ./nginx.conf --dry-run`,
          `${manifest.bin} docker config create nginx_conf --file - --yes`,
        ],
        run: (ctx) => runConfigCreate(ctx),
      },
      {
        name: "remove",
        description: "Remove an unused Swarm config.",
        arguments: [{ name: "config", description: "Config id or name.", required: true }],
        options: [YES_OPTION, DRY_RUN_OPTION],
        exitCodes: ACTION_CODES,
        examples: [`${manifest.bin} docker config remove nginx_conf --yes`],
        run: (ctx) => runConfigRemove(ctx),
      },
    ],
  },
];
