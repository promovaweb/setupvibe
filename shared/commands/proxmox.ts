/**
 * `proxmox` commands of the Remote, Omarchy, Linux and Server editions (spec
 * 0090).
 *
 * `proxmox connection list|add|test|remove` keep the servers, reached through
 * the REST API with a token or through `pvesh` on the node. `nodes`, `guests`,
 * `guest show` and `storage` read them. `guest start|shutdown|stop|reboot|
 * suspend|resume` show their plan with `--dry-run`, ask for confirmation
 * (`--yes` in non-interactive runs; `stop`, which cuts the power, always needs
 * `--confirm <vmid>`), follow the Proxmox task and report the new state.
 *
 * The secret of a token comes from an environment variable, from stdin or from
 * the vault, never from an argument, and no output or log carries it. The run
 * log gets the start and end of each change, as NDJSON on stdout with
 * `--json`, as in the `docker` actions.
 *
 * Exit codes: 2 invalid input or missing confirmation, 4 vault or secret
 * missing, 5 the server refused, failed or did not answer, 6 connection or
 * guest not found, 7 the token or this user lacks permission, 130 confirmation
 * declined.
 */
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { confirm, readStdin } from "../core/cli/input.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { ACTION_TIMEOUT_MS, planGuestAction, runGuestAction, type GuestAction, type GuestActionPlan } from "../proxmox/actions.ts";
import { addConnection, addHint, credentialName, listConnections, openTransport, planConnection, removeConnection, requireConnection, resolveConnection, testConnection, type AddConnectionInput, type ProxmoxConnection, type ProxmoxDeps } from "../proxmox/connections.ts";
import { getGuest, GUEST_STATUSES, GUEST_TYPES, listGuests, listNodes, listStorage, type GuestFilter, type ProxmoxGuestDetail } from "../proxmox/resources.ts";
import { ProxmoxError, type ProxmoxTransport } from "../proxmox/transport.ts";
import { openRunLog } from "../state/log.ts";
import { formatDuration } from "../system/info.ts";
import { formatBytes } from "../tailscale/status.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

const READ_CODES = [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.PERMISSION];
const ACTION_CODES = [...READ_CODES, ExitCode.INTERRUPTED];

const CONNECTION_OPTION: OptionDefinition = { name: "--connection", aliases: ["-c"], description: "Connection to use; optional when there is only one.", argument: { name: "name" } };
const NODE_OPTION: OptionDefinition = { name: "--node", description: "Show only this node.", argument: { name: "node" } };
const NAME_ARGUMENT = { name: "name", description: "Connection name.", required: true } as const;
const VMID_ARGUMENT = { name: "vmid", description: "Numeric id of the VM or container.", required: true } as const;

/** Exit code of each failure of the module; the API answers with the status of that code. */
export function asAppError(e: unknown): unknown {
  if (!(e instanceof ProxmoxError)) return e;
  const details = { kind: e.kind, ...e.details };
  if (e.kind === "not-found") return error.notFound(e.message, details);
  if (e.kind === "forbidden" || e.kind === "permission") return error.permission(e.message, details);
  return error.network(e.message, details);
}

/** Plain table: one header and one line per row, columns padded to the widest value. */
function table(header: string[], rows: string[][]): string {
  if (!rows.length) return "Nothing to show.";
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

const percent = (cpu: number | null) => (cpu === null ? "-" : `${(cpu * 100).toFixed(1)}%`);
const cpuText = (cpu: number | null, cores: number | null) => (cpu === null ? "-" : `${percent(cpu)}${cores === null ? "" : ` of ${cores}`}`);
const bytes = (value: number | null) => (value === null ? "-" : formatBytes(value));
const usageText = (used: number | null, total: number | null) => (used === null && total === null ? "-" : `${bytes(used)} / ${bytes(total)}`);
const uptimeText = (seconds: number | null) => (seconds ? formatDuration(seconds) : "-");

const textOption = (ctx: Context, name: string) => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};

function choice<T extends string>(ctx: Context, name: string, values: readonly T[]): T | undefined {
  const value = textOption(ctx, name);
  if (value === undefined) return undefined;
  if (!(values as readonly string[]).includes(value)) throw error.usage(`Invalid --${name} "${value}". Use ${values.join(", ")}.`, { option: `--${name}` });
  return value as T;
}

/** Checks a vmid given as text. */
export function parseVmid(raw: string): number {
  if (!/^[1-9]\d{2,8}$/.test(raw)) throw error.usage(`Invalid vmid "${raw}". Use the number of the VM or container, 100 or higher.`, { argument: "vmid" });
  return Number(raw);
}

const vmidOf = (ctx: Context) => parseVmid(ctx.args[0] ?? "");

function timeoutOf(ctx: Context): number {
  const raw = textOption(ctx, "timeout");
  if (raw === undefined) return ACTION_TIMEOUT_MS;
  if (!/^[1-9]\d{0,4}$/.test(raw)) throw error.usage(`Invalid --timeout "${raw}". Use whole seconds, 1 to 99999.`, { option: "--timeout" });
  return Number(raw) * 1000;
}

/** Writes the start and the end of a change to the run log; `json` also prints them on stdout. */
export async function logged<T>(ctx: Pick<Context, "json">, action: string, item: string, work: (info: (message: string) => void) => Promise<T> | T): Promise<{ value: T; log: string }> {
  const log = openRunLog(`proxmox-${action.replaceAll(" ", "-")}`, { json: ctx.json });
  const started = Date.now();
  log.event({ item, action, status: "start" });
  try {
    const value = await work((message) => { log.event({ item, action, status: "info", message }); });
    log.event({ item, action, status: "ok", durationMs: Date.now() - started });
    return { value, log: log.path };
  } catch (e) {
    log.event({ item, action, status: "fail", durationMs: Date.now() - started, message: e instanceof Error ? e.message : String(e) });
    throw e;
  }
}

/** `run` of a command with the failures of the module turned into exit codes. */
const guarded = (run: (ctx: Context) => Promise<Result>) => async (ctx: Context): Promise<Result> => {
  try {
    return await run(ctx);
  } catch (e) {
    throw asAppError(e);
  }
};

/* ------------------------------------------------------------- Connections */

const connectionLine = (c: ProxmoxConnection) => (c.mode === "local" ? "pvesh on this machine" : `${c.url} with token ${c.tokenId}`);

async function secretFrom(ctx: Context, deps: ProxmoxDeps): Promise<string | undefined> {
  const variable = textOption(ctx, "token-env");
  const stdin = ctx.options["token-stdin"] === true;
  if (variable !== undefined && stdin) throw error.usage("Use --token-env or --token-stdin, not both.", { option: "--token-env" });
  if (variable !== undefined) {
    const value = (deps.env ?? process.env)[variable];
    // The name is not a secret, but someone may paste the secret here: it is not repeated.
    if (!value) throw error.usage("The variable given in --token-env is not set. Pass the name of an environment variable, not the secret.", { option: "--token-env" });
    return value;
  }
  return stdin ? await (deps.readStdin ?? readStdin)() : undefined;
}

async function runAdd(ctx: Context, deps: ProxmoxDeps): Promise<Result> {
  const input: AddConnectionInput = {
    name: ctx.args[0]!,
    local: ctx.options.local === true,
    url: textOption(ctx, "url"),
    tokenId: textOption(ctx, "token-id"),
    secret: await secretFrom(ctx, deps),
    insecure: ctx.options.insecure === true,
  };
  const { connection } = planConnection(input, deps);
  const warning = connection.warning ? `\n! ${connection.warning}: the certificate of the server is not checked.` : "";
  if (ctx.options["dry-run"]) {
    const steps = [
      { id: "proxmox-connection-add", description: `Add connection ${connection.name}: ${connectionLine(connection)}` },
      ...(input.secret === undefined ? [] : [{ id: "proxmox-credential-save", description: `Save the token secret in the vault as ${credentialName(connection.name)}` }]),
    ];
    return { data: { dryRun: true, connection, steps }, text: steps.map((s) => `• ${s.description}`).join("\n") + warning };
  }
  const { value, log } = await logged(ctx, "connection add", connection.name, () => addConnection(input, deps));
  return {
    data: { connection: value, log },
    text: `✓ Added connection ${value.name}: ${connectionLine(value)}.${warning}\nCheck it with: ${manifest.bin} ${manifest.edition} proxmox connection test ${value.name}`,
  };
}

async function runRemove(ctx: Context, deps: ProxmoxDeps): Promise<Result> {
  const { name, mode } = requireConnection(ctx.args[0]!, deps);
  if (ctx.options["dry-run"]) {
    const steps = [
      { id: "proxmox-connection-remove", description: `Remove connection ${name}; the Proxmox server is not changed` },
      ...(mode === "api" ? [{ id: "proxmox-credential-remove", description: `Delete the credential ${credentialName(name)} from the vault` }] : []),
    ];
    return { data: { dryRun: true, name, steps }, text: steps.map((s) => `• ${s.description}`).join("\n") };
  }
  if (textOption(ctx, "confirm") !== name) throw error.usage(`Removing a connection needs its exact name: pass --confirm ${name}.`, { option: "--confirm" });
  const { log } = await logged(ctx, "connection remove", name, () => removeConnection(name, deps));
  return { data: { name, removed: true, log }, text: `✓ Removed connection ${name}. The Proxmox server was not changed.` };
}

function connectionCommand(deps: ProxmoxDeps): Command {
  const bin = `${manifest.bin} proxmox connection`;
  return {
    name: "connection",
    description: "List, add, test or remove the registered Proxmox servers.",
    subcommands: [
      {
        name: "list",
        description: "Registered connections with address, token id, last test and version.",
        exitCodes: [ExitCode.CONFIG],
        examples: [`${bin} list`, `${bin} list --json`],
        run: guarded(async () => {
          const connections = listConnections(deps);
          return {
            data: { connections },
            text: connections.length
              ? table(["NAME", "MODE", "ADDRESS", "TOKEN", "VERSION", "TESTED", "WARNING"], connections.map((c) => [c.name, c.mode, c.url ?? "-", c.tokenId ?? "-", c.version ?? "-", c.testedAt ?? "never", c.warning ?? "-"]))
              : `No Proxmox connection yet. Add one with: ${addHint()}`,
          };
        }),
      },
      {
        name: "add",
        description: "Add a server by its API and a token, or this machine when it is a Proxmox node.",
        longDescription: "The token secret is read from an environment variable, from stdin or from the credential proxmox.<name> already in the vault, never from an argument. It is saved only in the encrypted vault.",
        arguments: [{ name: "name", description: "Name of the connection: lower-case letters, digits and hyphens, up to 32.", required: true }],
        options: [
          { name: "--url", description: "Address of the server, https://host[:port]; the default port is 8006.", argument: { name: "url" } },
          { name: "--token-id", description: "API token identifier, user@realm!id.", argument: { name: "id" } },
          { name: "--token-env", description: "Environment variable that holds the token secret.", argument: { name: "variable" } },
          { name: "--token-stdin", description: "Read the token secret from stdin." },
          { name: "--insecure", description: "Do not check the TLS certificate, for a self-signed one; the connection keeps a warning." },
          { name: "--local", description: "Use pvesh on this machine instead of the API; it must be a Proxmox node." },
          DRY_RUN_OPTION,
        ],
        exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
        examples: [
          `${bin} add home --url https://pve.example.com:8006 --token-id 'root@pam!setupvibe' --token-env PVE_TOKEN`,
          `printf '%s' "$PVE_TOKEN" | ${bin} add home --url https://192.0.2.10 --token-id 'root@pam!setupvibe' --token-stdin --insecure`,
          `${bin} add node --local --dry-run`,
        ],
        run: guarded((ctx) => runAdd(ctx, deps)),
      },
      {
        name: "test",
        description: "Read the version and the nodes of a connection.",
        arguments: [NAME_ARGUMENT],
        exitCodes: READ_CODES,
        examples: [`${bin} test home`, `${bin} test home --json`],
        run: guarded(async (ctx) => {
          const tested = await testConnection(ctx.args[0]!, deps);
          return { data: tested, text: `✓ ${tested.connection}: Proxmox VE ${tested.version}, ${tested.nodes} ${tested.nodes === 1 ? "node" : "nodes"}.` };
        }),
      },
      {
        name: "remove",
        description: "Remove a connection and its token secret; the server is not changed.",
        arguments: [NAME_ARGUMENT],
        options: [{ name: "--confirm", description: "Exact name of the connection to remove.", argument: { name: "name" } }, DRY_RUN_OPTION],
        exitCodes: [ExitCode.CONFIG, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PERMISSION],
        examples: [`${bin} remove home --dry-run`, `${bin} remove home --confirm home`],
        run: guarded((ctx) => runRemove(ctx, deps)),
      },
    ],
  };
}

/* ------------------------------------------------------------------- Reads */

/** Command that reads one connection: chooses it and opens its transport. */
function readCommand(deps: ProxmoxDeps, definition: Omit<Command, "run" | "exitCodes">, read: (transport: ProxmoxTransport, connection: string, ctx: Context) => Promise<Result>): Command {
  return {
    ...definition,
    options: [CONNECTION_OPTION, ...(definition.options ?? [])],
    exitCodes: READ_CODES,
    run: guarded(async (ctx) => {
      const connection = resolveConnection(textOption(ctx, "connection"), deps);
      return read(openTransport(connection, deps), connection.name, ctx);
    }),
  };
}

function guestText(g: ProxmoxGuestDetail): string {
  const indent = (block: string) => block.split("\n").map((l) => `  ${l}`).join("\n");
  return [
    `${g.type === "vm" ? "VM" : "Container"} ${g.vmid} ${g.name}${g.template ? " (template)" : ""}`,
    `Status   ${g.status}`,
    `Node     ${g.node}`,
    `System   ${g.os ?? "-"}`,
    `CPU      ${percent(g.cpu)} of ${g.cores ?? "all"} cores`,
    `Memory   ${usageText(g.memUsedBytes, g.memTotalBytes)}`,
    `Uptime   ${uptimeText(g.uptimeSeconds)}`,
    `On boot  ${g.onBoot ? "yes" : "no"}`,
    `Tags     ${g.tags.join(", ") || "-"}`,
    "Disks",
    indent(table(["ID", "SOURCE", "SIZE", "MOUNT"], g.disks.map((d) => [d.id, d.source, bytes(d.sizeBytes), d.cdrom ? "cdrom" : (d.mountPoint ?? "-")]))),
    "Networks",
    indent(table(["ID", "MODEL", "MAC", "BRIDGE", "VLAN", "IP"], g.networks.map((n) => [n.id, n.model ?? "-", n.mac ?? "-", n.bridge ?? "-", n.vlan === null ? "-" : String(n.vlan), n.ip ?? n.ip6 ?? "-"]))),
  ].join("\n");
}

/* ----------------------------------------------------------------- Actions */

const ACTION_TEXT: Record<GuestAction, { verb: string; description: string }> = {
  start: { verb: "Start", description: "Start a VM or container." },
  shutdown: { verb: "Shut down", description: "Ask the guest system to shut down cleanly." },
  stop: { verb: "Stop", description: "Cut the power of a VM or container at once; unsaved data is lost." },
  reboot: { verb: "Reboot", description: "Reboot a VM or container cleanly." },
  suspend: { verb: "Suspend", description: "Pause a VM in memory." },
  resume: { verb: "Resume", description: "Resume a paused VM." },
};

const targetText = (p: GuestActionPlan) => `${p.type} ${p.vmid} (${p.name || "no name"})`;

async function runAction(ctx: Context, deps: ProxmoxDeps, action: GuestAction): Promise<Result> {
  const vmid = vmidOf(ctx);
  const timeoutMs = timeoutOf(ctx);
  const connection = resolveConnection(textOption(ctx, "connection"), deps);
  const transport = openTransport(connection, deps, { writeTimeoutMs: timeoutMs });
  const request = { connection: connection.name, vmid, action };
  const plan = await planGuestAction(transport, request);
  const { verb } = ACTION_TEXT[action];
  const unchanged = `${targetText(plan)} is already ${plan.status}: nothing to do.`;

  if (ctx.options["dry-run"]) {
    const steps = plan.noop ? [] : [{ id: `proxmox-guest-${action}`, description: `${verb} ${targetText(plan)} on node ${plan.node}` }];
    const lines = [
      plan.noop ? `• ${unchanged}` : `• ${steps[0]!.description}`,
      `  Connection  ${plan.connection}`,
      `  Node        ${plan.node}`,
      `  Status      ${plan.status}`,
      `  Request     ${plan.method} ${plan.path}`,
    ];
    return { data: { dryRun: true, plan, steps }, text: lines.join("\n") };
  }
  if (plan.noop) return { data: { plan, changed: false, upid: null, exitStatus: null, status: plan.status }, text: `• ${unchanged}` };

  if (action === "stop") {
    if (textOption(ctx, "confirm") !== String(vmid)) throw error.usage(`stop cuts the power of ${targetText(plan)} on ${plan.node}: pass --confirm ${vmid}, or use shutdown.`, { option: "--confirm" });
  } else if (!ctx.options.yes) {
    if (!ctx.interactive) throw error.usage(`${verb} ${targetText(plan)} needs confirmation. Pass --yes in non-interactive runs.`, { option: "--yes" });
    if (!(await confirm(`${verb} ${targetText(plan)}, now ${plan.status}, on node ${plan.node} of ${plan.connection}?`))) return { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
  }

  const { value: result, log } = await logged(ctx, `guest ${action}`, `${plan.connection}/${vmid}`, (info) => runGuestAction(transport, request, {
    timeoutMs, now: deps.clock, sleep: deps.sleep,
    onTask: (upid) => {
      info(`Task ${upid}`);
      if (!ctx.json) ctx.stderr(`Task ${upid} started; waiting up to ${timeoutMs / 1000} s.`);
    },
  }));
  if (!result.changed) return { data: { ...result, log }, text: `• ${targetText(result.plan)} is already ${result.status}: nothing to do.` };
  return { data: { ...result, log }, text: `✓ ${verb} ${targetText(plan)}: ${result.exitStatus}, now ${result.status}.\n  Task ${result.upid}` };
}

function actionCommand(deps: ProxmoxDeps, action: GuestAction): Command {
  const bin = `${manifest.bin} proxmox guest ${action} 100`;
  const confirmation: OptionDefinition = action === "stop"
    ? { name: "--confirm", description: "The vmid again, to confirm the forced stop.", argument: { name: "vmid" } }
    : { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
  return {
    name: action,
    description: ACTION_TEXT[action].description,
    arguments: [VMID_ARGUMENT],
    options: [CONNECTION_OPTION, { name: "--timeout", description: "Seconds to wait for the Proxmox task (default 120).", argument: { name: "seconds" } }, confirmation, DRY_RUN_OPTION],
    exitCodes: ACTION_CODES,
    examples: [`${bin} --dry-run`, `${bin} ${action === "stop" ? "--confirm 100" : "--yes"} --json`],
    run: guarded((ctx) => runAction(ctx, deps, action)),
  };
}

/** Builds the command tree; tests pass a fake server, clock and database. */
export function createProxmoxCommand(deps: ProxmoxDeps = {}): Command {
  const bin = `${manifest.bin} proxmox`;
  return {
    name: "proxmox",
    description: "Nodes, VMs, containers and storage of Proxmox VE servers, with power actions.",
    longDescription: "Each server is a connection: through its API with a token, or through pvesh when SetupVibe runs on the node. With more than one connection, choose it with --connection.",
    subcommands: [
      connectionCommand(deps),
      readCommand(deps, {
        name: "nodes",
        description: "Nodes with state, CPU, memory, root disk and uptime.",
        examples: [`${bin} nodes`, `${bin} nodes --connection home --json`],
      }, async (transport, connection) => {
        const nodes = await listNodes(transport);
        return {
          data: { connection, nodes },
          text: table(["NODE", "STATUS", "CPU", "MEMORY", "DISK", "UPTIME"], nodes.map((n) => [n.name, n.status, cpuText(n.cpu, n.cores), usageText(n.memUsedBytes, n.memTotalBytes), usageText(n.diskUsedBytes, n.diskTotalBytes), uptimeText(n.uptimeSeconds)])),
        };
      }),
      readCommand(deps, {
        name: "guests",
        description: "VMs and containers with node, state, CPU, memory, disk and uptime.",
        options: [
          NODE_OPTION,
          { name: "--type", description: "Show only VMs or only containers.", argument: { name: "type", values: GUEST_TYPES } },
          { name: "--status", description: "Show only guests in this state.", argument: { name: "status", values: GUEST_STATUSES } },
        ],
        examples: [`${bin} guests`, `${bin} guests --type lxc --status stopped`, `${bin} guests --node pve1 --json`],
      }, async (transport, connection, ctx) => {
        const filter: GuestFilter = { node: textOption(ctx, "node"), type: choice(ctx, "type", GUEST_TYPES), status: choice(ctx, "status", GUEST_STATUSES) };
        const guests = await listGuests(transport, filter);
        return {
          data: { connection, guests },
          text: table(["VMID", "NAME", "TYPE", "NODE", "STATUS", "CPU", "MEMORY", "DISK", "UPTIME", "TAGS"], guests.map((g) => [
            String(g.vmid), g.name || "-", g.template ? `${g.type} template` : g.type, g.node, g.status, cpuText(g.cpu, g.cores),
            // Proxmox does not measure the use inside the disk of a VM: only the size is real there.
            usageText(g.memUsedBytes, g.memTotalBytes), g.type === "vm" ? bytes(g.diskTotalBytes) : usageText(g.diskUsedBytes, g.diskTotalBytes), uptimeText(g.uptimeSeconds), g.tags.join(",") || "-",
          ])),
        };
      }),
      {
        name: "guest",
        description: "Show a VM or container, or change its power state.",
        subcommands: [
          readCommand(deps, {
            name: "show",
            description: "State, node, cores, memory, disks, networks, system and uptime of a VM or container.",
            arguments: [VMID_ARGUMENT],
            examples: [`${bin} guest show 100`, `${bin} guest show 100 --json`],
          }, async (transport, connection, ctx) => {
            const guest = await getGuest(transport, connection, vmidOf(ctx));
            return { data: { connection, guest }, text: guestText(guest) };
          }),
          ...(Object.keys(ACTION_TEXT) as GuestAction[]).map((action) => actionCommand(deps, action)),
        ],
      },
      readCommand(deps, {
        name: "storage",
        description: "Storage of each node with type, content, usage and state.",
        options: [NODE_OPTION],
        examples: [`${bin} storage`, `${bin} storage --node pve1 --json`],
      }, async (transport, connection, ctx) => {
        const storage = await listStorage(transport, { node: textOption(ctx, "node") });
        return {
          data: { connection, storage },
          text: table(["NAME", "NODE", "TYPE", "CONTENT", "USAGE", "ACTIVE", "SHARED"], storage.map((s) => [s.name, s.node, s.type, s.content.join(",") || "-", usageText(s.usedBytes, s.totalBytes), s.active ? "yes" : "no", s.shared ? "yes" : "no"])),
        };
      }),
    ],
  };
}

export const proxmoxCommand: Command = createProxmoxCommand();
