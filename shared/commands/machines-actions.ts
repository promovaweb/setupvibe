/**
 * CLI command definitions for the daily actions of `machines` (spec 0119,
 * DEC-002): `ssh`, `run`, `update`, `reboot`, `remote-init`,
 * `ansible-inventory` and `runs`.
 *
 * Exported as a ready-to-mount `Command[]` list (`createMachinesActionCommands`)
 * so `shared/commands/machines.ts` can mount them without changing the manual
 * coverage gate until the docs batch runs. Every command supports `--dry-run`.
 */
import { currentEditionId } from "../core/app/edition.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { color } from "../core/cli/format.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import {
  batchExitCode,
  executeMachineRun,
  openMachineTerminal,
  planMachineRun,
  RUN_DEFAULT_TIMEOUT_SEC,
  type MachineActionDeps,
  type MachineRunPlan,
  type MachineRunResult,
} from "../machines/actions.ts";
import {
  applyMachinesInventory,
  planMachinesInventory,
  type InventoryDeps,
  type InventoryExportPlan,
} from "../machines/actions-inventory.ts";
import {
  checkRebootConfirmNames,
  executeMachineReboot,
  planMachineReboot,
  type MachineRebootPlan,
  type RebootDeps,
} from "../machines/actions-reboot.ts";
import {
  askAccountPassword,
  executeMachineRemoteInit,
  planMachineRemoteInit,
  type RemoteInitPlan,
} from "../machines/actions-remote-init.ts";
import {
  executeMachineUpdate,
  planMachineUpdate,
  type MachineUpdatePlan,
} from "../machines/actions-update.ts";
import { ACTOR_ENV_VARIABLE } from "../ansible/playbooks.ts";
import { listMachineRuns, RUN_MAX_ROWS, type RunOrigin } from "../machines/runs.ts";
import { listMachines, requireMachine } from "../machines/store.ts";
import { askSudoPassword } from "../machines/sudo.ts";
import { DRY_RUN_OPTION } from "./execute.ts";

export type MachinesActionsCommandDeps = MachineActionDeps &
  RebootDeps &
  InventoryDeps & {
    /** Environment that carries the actor of a service operation; `process.env` by default. */
    env?: Record<string, string | undefined>;
  };

/** Actions recorded in `machine_runs`, the values of `machines runs --action`. */
export const RUN_ACTIONS = ["ssh", "run", "update", "reboot", "remote-init", "ansible-inventory"] as const;

/** An ISO 8601 date and time, such as 2026-12-29T10:00:00.000Z. */
export const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/**
 * Where an action came from, for its history row: the TUI passes `origin`
 * itself; a run of the service carries the actor of the operation in
 * `SETUPVIBE_OPERATION_ACTOR` (`mcp` for the MCP, the session or the API
 * key for the web); anything else is the CLI.
 */
export function actionOrigin(deps: MachinesActionsCommandDeps = {}): RunOrigin {
  if (deps.origin) return deps.origin;
  const actor = (deps.env ?? process.env)[ACTOR_ENV_VARIABLE]?.trim();
  if (!actor) return "cli";
  return actor === "mcp" ? "mcp" : "web";
}

/** The dependencies of one run, with the origin resolved when the command runs. */
const withOrigin = (deps: MachinesActionsCommandDeps): MachinesActionsCommandDeps => ({ ...deps, origin: actionOrigin(deps) });

const YES_OPTION: OptionDefinition = {
  name: "--yes",
  aliases: ["-y"],
  description: "Confirm and run the planned action without prompting.",
};

const TAG_OPTION: OptionDefinition = {
  name: "--tag",
  description: "Select machines with this tag.",
  argument: { name: "tag" },
};

const ALL_OPTION: OptionDefinition = {
  name: "--all",
  description: "Select every managed machine.",
};

const textOption = (ctx: Context, name: string): string | undefined => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};

function selectTargetNames(
  names: readonly string[],
  ctx: Context,
  deps: MachinesActionsCommandDeps,
): string[] {
  if (names.length) return names.map((n) => requireMachine(n, deps).name);
  const tag = textOption(ctx, "tag");
  if (tag) {
    const tagged = listMachines(deps).filter((m) => m.tags.includes(tag));
    if (!tagged.length) throw error.notFound(`No machine has the tag ${tag}.`, { option: "--tag" });
    return tagged.map((m) => m.name);
  }
  if (ctx.options.all === true) return listMachines(deps).map((m) => m.name);
  throw error.usage("Name the machines, or choose them with --tag <tag> or --all.", { argument: "names" });
}

/** Asked to run and every machine refused: the exit code says it did not happen. */
const refusedCode = (ctx: Context, actionable: number) =>
  !actionable && ctx.options.yes === true && !ctx.options["dry-run"] ? { code: ExitCode.PARTIAL } : {};

function interruptible<T>(ctx: Context, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctl = new AbortController();
  const onSignal = () => ctl.abort();
  if (ctx.interactive) process.once("SIGINT", onSignal);
  return work(ctl.signal).finally(() => process.removeListener("SIGINT", onSignal));
}

function table(header: string[], rows: string[][]): string {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)));
  const line = (cells: string[]) =>
    cells
      .map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!)))
      .join("  ")
      .trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

/**
 * Splits `machines run` arguments around `--`. Requires `--` before the remote
 * command so command flags are never parsed as SetupVibe options (DEC-003).
 */
function splitRunCommand(ctx: Context): { targetArgs: string[]; command: string } {
  if (ctx.separator !== undefined) {
    return { targetArgs: ctx.args.slice(0, ctx.separator), command: ctx.args.slice(ctx.separator).join(" ") };
  }
  const sepInArgs = ctx.args.indexOf("--");
  if (sepInArgs >= 0) {
    const targetArgs = ctx.args.slice(0, sepInArgs);
    const cmdTokens = ctx.args.slice(sepInArgs + 1);
    return { targetArgs, command: cmdTokens.join(" ") };
  }
  throw error.usage(
    `Missing "--" before the remote command. Use: ${manifest.bin} ${currentEditionId()} machines run <names|--tag <tag>|--all> -- <command>`,
    { argument: "command" },
  );
}

/* ------------------------------------------------------------------- ssh */

async function handleSsh(ctx: Context, deps: MachinesActionsCommandDeps): Promise<Result> {
  const name = ctx.args[0]!;
  const machine = requireMachine(name, deps);
  const rest = ctx.args.slice(1);
  const remoteCommand = rest[0] === "--" ? rest.slice(1) : rest;

  if (ctx.options["dry-run"]) {
    return {
      data: { dryRun: true, machine: machine.name, user: machine.user, address: machine.address, port: machine.port, remoteCommand },
      text: `• Open interactive SSH terminal to ${machine.name} (${machine.user}@${machine.address}:${machine.port}) with StrictHostKeyChecking=yes and -t.`,
    };
  }

  const res = await openMachineTerminal(
    machine.name,
    { remoteCommand },
    { ...deps, interactive: deps.interactive ?? ctx.interactive },
  );
  return {
    ...(res.code !== 0 ? { code: res.code as ExitCode } : {}),
    data: res,
    text: res.message ? `${res.message}${res.hint ? `\n  next ${res.hint}` : ""}` : "",
  };
}

/* ------------------------------------------------------------------- run */

function formatRunPlan(plan: MachineRunPlan): string {
  const lines = [
    `Run plan (timeout ${plan.timeoutSeconds}s, sudo: ${plan.sudo ? "yes" : "no"}):`,
    `  command  ${plan.command}`,
    ...plan.machines.map((m) =>
      `${m.action === "run" ? "•" : "!"} ${m.machine} (${m.user}@${m.address}): ${m.action}${m.reason ? ` [${m.reason}]` : ""}. ${m.message}`,
    ),
  ];
  return lines.join("\n");
}

function formatRunResults(results: readonly MachineRunResult[]): string {
  return results
    .map((r) => {
      const head = `${r.state === "ok" ? color.ok("✓") : r.state === "refused" ? "!" : "✗"} ${r.machine}: ${r.state} (code ${r.code}, ${r.durationMs}ms)`;
      const parts = [head];
      if (r.stdout) parts.push(r.stdout.trimEnd());
      if (r.stdoutTruncatedBytes > 0) parts.push(`  [stdout truncated by ${r.stdoutTruncatedBytes} bytes]`);
      if (r.stderr) parts.push(`  stderr: ${r.stderr.trimEnd()}`);
      if (r.stderrTruncatedBytes > 0) parts.push(`  [stderr truncated by ${r.stderrTruncatedBytes} bytes]`);
      if (r.hint) parts.push(`  next: ${r.hint}`);
      return parts.join("\n");
    })
    .join("\n");
}

async function handleRun(ctx: Context, deps: MachinesActionsCommandDeps): Promise<Result> {
  const { targetArgs, command } = splitRunCommand(ctx);
  const names = selectTargetNames(targetArgs, ctx, deps);
  const timeoutRaw = textOption(ctx, "timeout");
  const timeoutSeconds = timeoutRaw !== undefined ? Number(timeoutRaw) : RUN_DEFAULT_TIMEOUT_SEC;
  const sudo = ctx.options.sudo === true;
  const interactive = deps.interactive ?? ctx.interactive;

  return interruptible(ctx, async (signal) => {
    const plan = await planMachineRun(names, command, { sudo, timeoutSeconds }, { ...deps, signal, interactive });
    const planText = formatRunPlan(plan);
    const actionable = plan.machines.filter((m) => m.action === "run");

    if (ctx.options["dry-run"] || (ctx.options.yes !== true && !interactive) || !actionable.length) {
      return {
        ...refusedCode(ctx, actionable.length),
        data: { applied: false, plan },
        text: `${planText}\n${actionable.length ? "Run again with --yes to execute." : "Nothing to run."}`,
      };
    }

    if (ctx.options.yes !== true) {
      ctx.stderr(planText);
      const ok = await confirm(`Run this command on ${actionable.length} machine(s)?`);
      if (!ok) return { code: ExitCode.INTERRUPTED, data: { applied: false, cancelled: true, plan }, text: "Cancelled." };
    }

    const passwords = new Map<string, string>();
    if (sudo && interactive) {
      for (const m of actionable.filter((x) => x.sudo === "password")) {
        passwords.set(m.machine, await askSudoPassword(m.machine, { ...deps, interactive: true, action: "run" }));
      }
    }

    const results = await executeMachineRun(
      plan,
      {
        passwords,
        onProgress: (r) => {
          if (!ctx.json) ctx.stderr(`${r.state === "ok" ? "✓" : "✗"} ${r.machine} ${r.state}`);
        },
      },
      { ...deps, signal, interactive },
    );
    passwords.clear();

    const code = batchExitCode(results);
    return {
      ...(code !== ExitCode.SUCCESS ? { code } : {}),
      data: { applied: true, plan, results },
      text: formatRunResults(results),
    };
  });
}

/* ---------------------------------------------------------------- update */

function formatUpdatePlan(plan: MachineUpdatePlan): string {
  return [
    "Package update plan (Debian and Ubuntu):",
    ...plan.machines.map((m) => {
      const sys = m.system ? [m.system.name ?? m.system.id, m.system.version].filter(Boolean).join(" ") : "-";
      const pending = m.pendingUpdates === null ? "unknown" : String(m.pendingUpdates);
      return `${m.action === "update" ? "•" : "!"} ${m.machine} (${m.address}): ${m.action}${m.reason ? ` [${m.reason}]` : ""} | system: ${sys} | pending: ${pending} | sudo: ${m.sudo}${m.hint ? `\n    next: ${m.hint}` : ""}`;
    }),
  ].join("\n");
}

async function handleUpdate(ctx: Context, deps: MachinesActionsCommandDeps): Promise<Result> {
  const names = selectTargetNames(ctx.args, ctx, deps);
  const interactive = deps.interactive ?? ctx.interactive;

  return interruptible(ctx, async (signal) => {
    const plan = await planMachineUpdate(names, { ...deps, signal, interactive });
    const planText = formatUpdatePlan(plan);
    const actionable = plan.machines.filter((m) => m.action === "update");

    if (ctx.options["dry-run"] || (ctx.options.yes !== true && !interactive) || !actionable.length) {
      return {
        ...refusedCode(ctx, actionable.length),
        data: { applied: false, plan },
        text: `${planText}\n${actionable.length ? "Run again with --yes to update." : "Nothing to update."}`,
      };
    }

    if (ctx.options.yes !== true) {
      ctx.stderr(planText);
      const ok = await confirm(`Update packages on ${actionable.length} machine(s)?`);
      if (!ok) return { code: ExitCode.INTERRUPTED, data: { applied: false, cancelled: true, plan }, text: "Cancelled." };
    }

    const passwords = new Map<string, string>();
    if (interactive) {
      for (const m of actionable.filter((x) => x.sudo === "password")) {
        passwords.set(m.machine, await askSudoPassword(m.machine, { ...deps, interactive: true, action: "update" }));
      }
    }

    const results = await executeMachineUpdate(
      plan,
      {
        passwords,
        onProgress: (r) => {
          if (!ctx.json) ctx.stderr(`${r.state === "ok" ? "✓" : "✗"} ${r.machine} ${r.state}`);
        },
      },
      { ...deps, signal, interactive },
    );
    passwords.clear();

    const code = batchExitCode(results);
    return {
      ...(code !== ExitCode.SUCCESS ? { code } : {}),
      data: { applied: true, plan, results },
      text: results
        .map((r) => `${r.state === "ok" ? color.ok("✓") : "✗"} ${r.machine}: ${r.message}${r.hint ? `\n    next: ${r.hint}` : ""}`)
        .join("\n"),
    };
  });
}

/* ---------------------------------------------------------------- reboot */

function formatRebootPlan(plan: MachineRebootPlan, wait: boolean): string {
  return [
    `Reboot plan (wait for return: ${wait ? "yes, up to 10 min" : "no"}):`,
    ...plan.machines.map(
      (m) =>
        `${m.action === "reboot" ? "•" : "!"} ${m.machine} (${m.address}): ${m.action}${m.isSwarmManager ? " [swarm-manager]" : ""} | sudo: ${m.sudo}. ${m.message}`,
    ),
  ].join("\n");
}

async function handleReboot(ctx: Context, deps: MachinesActionsCommandDeps): Promise<Result> {
  const names = ctx.args.map((n) => requireMachine(n, deps).name);
  if (!names.length) throw error.usage("Specify at least one machine name to reboot.", { argument: "names" });
  const wait = ctx.options.wait === true;
  const interactive = deps.interactive ?? ctx.interactive;

  if (!ctx.options["dry-run"]) {
    checkRebootConfirmNames(names, textOption(ctx, "confirm-name"));
  }

  return interruptible(ctx, async (signal) => {
    const plan = await planMachineReboot(names, { ...deps, signal, interactive });
    const planText = formatRebootPlan(plan, wait);

    if (ctx.options["dry-run"]) {
      return { data: { applied: false, dryRun: true, plan }, text: `${planText}\nDry run: nothing sent.` };
    }

    const actionable = plan.machines.filter((m) => m.action === "reboot");
    const passwords = new Map<string, string>();
    if (interactive) {
      for (const m of actionable.filter((x) => x.sudo === "password")) {
        passwords.set(m.machine, await askSudoPassword(m.machine, { ...deps, interactive: true, action: "reboot" }));
      }
    }

    const results = await executeMachineReboot(
      plan,
      {
        wait,
        passwords,
        onProgress: (r) => {
          if (!ctx.json) ctx.stderr(`${r.state === "ok" ? "✓" : "✗"} ${r.machine} ${r.rebootState}`);
        },
      },
      { ...deps, signal, interactive },
    );
    passwords.clear();

    const code = batchExitCode(results);
    return {
      ...(code !== ExitCode.SUCCESS ? { code } : {}),
      data: { applied: true, plan, results },
      text: results
        .map((r) => `${r.state === "ok" ? color.ok("✓") : "✗"} ${r.machine}: ${r.message}${r.hint ? `\n    next: ${r.hint}` : ""}`)
        .join("\n"),
    };
  });
}

/* ----------------------------------------------------------- remote-init */

function formatRemoteInitPlan(plan: RemoteInitPlan): string {
  const sys = plan.system ? [plan.system.name ?? plan.system.id, plan.system.version].filter(Boolean).join(" ") : "-";
  return [
    `Remote init plan for ${plan.machine} (${plan.address}):`,
    `  system   ${sys}`,
    `  sudo     ${plan.sudo}`,
    `  user     ${plan.user}`,
    `  ssh-key  ${plan.sshKeyPath ?? "-"}`,
    `  action   ${plan.action}${plan.reason ? ` [${plan.reason}]` : ""}`,
    `  detail   ${plan.message}`,
    ...(plan.hint ? [`  next     ${plan.hint}`] : []),
    ...plan.steps.map((s) => `  - ${s}`),
  ].join("\n");
}

async function handleRemoteInit(ctx: Context, deps: MachinesActionsCommandDeps): Promise<Result> {
  const name = ctx.args[0]!;
  const user = textOption(ctx, "user");
  if (!user) throw error.usage("Specify the remote working login with --user <login>.", { option: "--user" });

  const interactive = deps.interactive ?? ctx.interactive;
  const plan = await planMachineRemoteInit(
    name,
    {
      user,
      sshKeyPath: textOption(ctx, "ssh-key"),
      nopasswd: ctx.options.nopasswd === true,
      passwordStdin: ctx.options["password-stdin"] === true,
      reinstall: ctx.options.reinstall === true,
    },
    { ...deps, interactive },
  );
  const planText = formatRemoteInitPlan(plan);

  if (ctx.options["dry-run"] || plan.action === "refuse" || (ctx.options.yes !== true && !interactive)) {
    return {
      ...(plan.action === "refuse" && !ctx.options["dry-run"] ? { code: plan.reason === "sudo" ? ExitCode.SUDO_PASSWORD : ExitCode.USAGE } : {}),
      data: { applied: false, plan },
      text: planText,
    };
  }

  if (ctx.options.yes !== true) {
    ctx.stderr(planText);
    const ok = await confirm(`Install SetupVibe remote on ${plan.machine} for user ${plan.user}?`);
    if (!ok) return { code: ExitCode.INTERRUPTED, data: { applied: false, cancelled: true, plan }, text: "Cancelled." };
  }

  let sudoPassword: string | undefined;
  let accountPassword: string | undefined;
  try {
    if (plan.sudo === "password") {
      sudoPassword = await askSudoPassword(plan.machine, { ...deps, interactive, action: "remote-init" });
    }
    if (plan.passwordStdin) {
      accountPassword = await askAccountPassword(plan.machine, plan.user, { ...deps, interactive });
    }
    const result = await executeMachineRemoteInit(plan, { sudoPassword, accountPassword }, { ...deps, interactive });
    return {
      ...(result.state !== "ok" ? { code: ExitCode.PARTIAL } : {}),
      data: { applied: true, plan, result },
      text: `${result.state === "ok" ? color.ok("✓") : "✗"} ${result.machine}: ${result.message}\n  ${result.next}`,
    };
  } finally {
    sudoPassword = undefined;
    accountPassword = undefined;
  }
}

/* ----------------------------------------------------- ansible-inventory */

function formatInventoryPlan(plan: InventoryExportPlan): string {
  return [
    `Ansible inventory plan (${plan.project} / ${plan.environment}, group ${plan.group}):`,
    ...plan.warnings.map((w) => `! ${w}`),
    ...plan.entries.map((e) => `• ${e.machine}: ${e.status} -> ${e.linkedHost} (${e.message})`),
    ...(plan.diff ? ["", plan.diff.trimEnd()] : ["No file changes."]),
  ].join("\n");
}

async function handleAnsibleInventory(ctx: Context, deps: MachinesActionsCommandDeps): Promise<Result> {
  const names = selectTargetNames(ctx.args, ctx, deps);
  const plan = await planMachinesInventory(
    names,
    {
      project: textOption(ctx, "project"),
      environment: textOption(ctx, "environment"),
      group: textOption(ctx, "group"),
      createGroup: ctx.options["create-group"] === true,
      updateExisting: ctx.options["update-existing"] === true,
      withKeyPath: ctx.options["with-key-path"] === true,
    },
    deps,
  );
  const planText = formatInventoryPlan(plan);

  if (ctx.options["dry-run"] || ctx.options.yes !== true) {
    if (ctx.options["dry-run"] || !ctx.interactive) {
      return {
        data: { applied: false, plan },
        text: `${planText}\nRun again with --yes to write the inventory.`,
      };
    }
    ctx.stderr(planText);
    const ok = await confirm(`Write these changes to ${plan.project}/${plan.environment}?`);
    if (!ok) return { code: ExitCode.INTERRUPTED, data: { applied: false, cancelled: true, plan }, text: "Cancelled." };
  }

  const result = await applyMachinesInventory(plan, deps);
  return {
    // A host left as it was, for want of --update-existing, is work the request did not finish.
    ...(plan.entries.some((e) => e.status === "conflict") ? { code: ExitCode.PARTIAL } : {}),
    data: { applied: true, plan, result },
    text: `${color.ok("✓")} Updated ${result.project}/${result.environment} (${result.linked} link(s) saved).${result.warning ? `\n! ${result.warning}` : ""}`,
  };
}

/* ------------------------------------------------------------------ runs */

function handleRuns(ctx: Context, deps: MachinesActionsCommandDeps): Result {
  const machine = textOption(ctx, "machine");
  const action = textOption(ctx, "action");
  const since = textOption(ctx, "since");
  const limitRaw = textOption(ctx, "limit");
  const limit = limitRaw !== undefined ? Number(limitRaw) : undefined;
  if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
    throw error.usage(`Invalid --limit "${limitRaw}". Use a positive integer.`, { option: "--limit" });
  }
  if (limit !== undefined && limit > RUN_MAX_ROWS) {
    throw error.usage(`Invalid --limit "${limitRaw}". Use at most ${RUN_MAX_ROWS}.`, { option: "--limit" });
  }
  if (since !== undefined && (!ISO_TIME.test(since) || Number.isNaN(Date.parse(since)))) {
    throw error.usage(`Invalid --since "${since}". Use an ISO date and time, such as 2026-12-29T10:00:00Z.`, { option: "--since" });
  }
  if (action !== undefined && !(RUN_ACTIONS as readonly string[]).includes(action)) {
    throw error.usage(`Invalid --action "${action}". Use one of: ${RUN_ACTIONS.join(", ")}.`, { option: "--action" });
  }
  // A machine that is not on the list has no history: its rows go with it.
  if (machine !== undefined) requireMachine(machine, deps);
  const runs = listMachineRuns({ machine, action, since: since === undefined ? undefined : new Date(since).toISOString(), limit }, deps);
  return {
    data: { runs, ...(ctx.options["dry-run"] ? { dryRun: true } : {}) },
    text: runs.length
      ? table(
          ["ID", "STARTED", "MACHINE", "ACTION", "ORIGIN", "STATE", "CODE", "SUMMARY"],
          runs.map((r) => [r.id.slice(0, 8), r.startedAt, r.machine, r.action, r.origin, r.state, String(r.code), r.summary.slice(0, 80)]),
        )
      : "No machine action runs recorded yet.",
  };
}

/* ------------------------------------------------------ Command registry */

/** Returns the 7 action subcommands ready to mount under `machines`. */
export function createMachinesActionCommands(deps: MachinesActionsCommandDeps = {}): Command[] {
  const bin = `${manifest.bin} machines`;
  return [
    {
      name: "ssh",
      description: "Open an interactive SSH terminal to a managed machine with verified host identity.",
      arguments: [
        { name: "name", description: "Machine name.", required: true },
        { name: "command", description: "Optional remote command after --.", variadic: true },
      ],
      options: [DRY_RUN_OPTION],
      interactive: true,
      exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.NETWORK_OR_API],
      examples: [`${bin} ssh web-1`, `${bin} ssh web-1 --dry-run`],
      run: (ctx) => handleSsh(ctx, withOrigin(deps)),
    },
    {
      name: "run",
      description: "Run a shell command across one or more machines over sh -s stdin with timeout and sanitized output.",
      arguments: [{ name: "targets-and-command", description: "Machine names followed by -- and the remote command.", variadic: true }],
      options: [
        TAG_OPTION,
        ALL_OPTION,
        { name: "--sudo", description: "Run the command with each machine's sudo mode." },
        { name: "--timeout", description: "Per-machine timeout in seconds (5 to 3600, default 60).", argument: { name: "seconds" } },
        YES_OPTION,
        DRY_RUN_OPTION,
      ],
      exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.SUDO_PASSWORD, ExitCode.INTERRUPTED],
      examples: [`${bin} run web-1 web-2 -- df -h`, `${bin} run --tag prod --yes -- uptime`, `${bin} run --tag prod --dry-run -- uptime`],
      run: (ctx) => handleRun(ctx, withOrigin(deps)),
    },
    {
      name: "update",
      description: "Upgrade packages on Debian and Ubuntu machines with noninteractive apt-get upgrade.",
      arguments: [{ name: "names", description: "Machine names; or use --tag or --all.", variadic: true }],
      options: [TAG_OPTION, ALL_OPTION, YES_OPTION, DRY_RUN_OPTION],
      exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.SUDO_PASSWORD, ExitCode.INTERRUPTED],
      examples: [`${bin} update web-1 --dry-run`, `${bin} update --tag prod --yes`],
      run: (ctx) => handleUpdate(ctx, withOrigin(deps)),
    },
    {
      name: "reboot",
      description: "Reboot machines with typed name confirmation and Swarm manager quorum protection.",
      arguments: [{ name: "names", description: "Machine names to reboot.", required: true, variadic: true }],
      options: [
        { name: "--confirm-name", description: "Comma-separated machine names typed to confirm reboot.", argument: { name: "names" } },
        { name: "--wait", description: "Wait up to 10 minutes for each machine to return with the same SSH identity." },
        YES_OPTION,
        DRY_RUN_OPTION,
      ],
      exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.SUDO_PASSWORD, ExitCode.INTERRUPTED],
      examples: [`${bin} reboot web-1 --dry-run`, `${bin} reboot web-1 --confirm-name web-1 --wait`],
      run: (ctx) => handleReboot(ctx, withOrigin(deps)),
    },
    {
      name: "remote-init",
      description: "Install SetupVibe remote on a Debian or Ubuntu machine via v2 install.sh.",
      arguments: [{ name: "name", description: "Machine name.", required: true }],
      options: [
        { name: "--user", description: "Working Linux login to create or adopt.", argument: { name: "login" }, required: true },
        { name: "--ssh-key", description: "Path to the OpenSSH public key (.pub) to install.", argument: { name: "file" } },
        { name: "--nopasswd", description: "Create a key-only account with passwordless sudo." },
        { name: "--password-stdin", description: "Read the new account password from a hidden terminal prompt." },
        { name: "--reinstall", description: "Allow running remote init even when setupvibe is already installed." },
        YES_OPTION,
        DRY_RUN_OPTION,
      ],
      exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.SUDO_PASSWORD, ExitCode.INTERRUPTED],
      examples: [
        `${bin} remote-init web-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd --dry-run`,
        `${bin} remote-init web-1 --user dev --ssh-key ~/.ssh/id_ed25519.pub --nopasswd --yes`,
      ],
      run: (ctx) => handleRemoteInit(ctx, withOrigin(deps)),
    },
    {
      name: "ansible-inventory",
      description: "Preview and write selected machines into an Ansible project inventory.",
      arguments: [{ name: "names", description: "Machine names; or use --tag or --all.", variadic: true }],
      options: [
        { name: "--project", aliases: ["-p"], description: "Ansible project name.", argument: { name: "name" } },
        { name: "--environment", aliases: ["-e", "--env"], description: "Ansible environment name.", argument: { name: "name" } },
        { name: "--group", aliases: ["-g"], description: "Target inventory group.", argument: { name: "name" } },
        { name: "--create-group", description: "Create the target group if it does not exist yet." },
        { name: "--update-existing", description: "Update hosts that already exist with a different address or port." },
        { name: "--with-key-path", description: "Include ansible_ssh_private_key_file with the local key path." },
        TAG_OPTION,
        ALL_OPTION,
        YES_OPTION,
        DRY_RUN_OPTION,
      ],
      exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.CONFIG, ExitCode.PARTIAL, ExitCode.INTERRUPTED],
      examples: [
        `${bin} ansible-inventory --project infra --environment prod --group web web-1 web-2 --dry-run`,
        `${bin} ansible-inventory --project infra --environment prod --group web web-1 web-2 --yes`,
      ],
      run: (ctx) => handleAnsibleInventory(ctx, withOrigin(deps)),
    },
    {
      name: "runs",
      description: "List recorded machine action runs from newest to oldest.",
      options: [
        { name: "--machine", description: "Filter runs by machine name.", argument: { name: "name" } },
        { name: "--action", description: "Filter runs by action name.", argument: { name: "action", values: RUN_ACTIONS } },
        { name: "--since", description: "Filter runs started at or after an ISO timestamp.", argument: { name: "iso" } },
        { name: "--limit", description: "Maximum number of runs to return (default 200, at most 5000).", argument: { name: "count" } },
        DRY_RUN_OPTION,
      ],
      exitCodes: [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND],
      examples: [`${bin} runs --dry-run`, `${bin} runs --machine web-1 --json`],
      run: (ctx) => handleRuns(ctx, deps),
    },
  ];
}
