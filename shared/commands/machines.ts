/**
 * `machines` command for Remote, Server, Linux and Omarchy editions
 * (spec 0118, T051: list, show, add, edit, remove, import, trust and keys).
 *
 * Batch 2 (T055) adds `status` (FR-010) and `tailscale install|use-address`
 * (FR-011, FR-012), with plan, confirmation, progress per machine and the
 * exit codes 0, 2 and 10. The sudo password of a machine is asked only on a
 * terminal, in a hidden field, and lives only in memory (FR-013). The
 * import of the tailnet reads `listDevices` of spec 0117 when the credential
 * exists, and the peers of the local client otherwise (DEC-017).
 */
import { currentEditionId, type EditionId } from "../core/app/edition.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { AppError } from "../core/app/errors.ts";
import { color } from "../core/cli/format.ts";
import { confirm } from "../core/cli/input.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { createLocalKey, installKeyOnMachine, listLocalKeys, removeKeyFromMachine } from "../machines/keys.ts";
import { applyImport, IMPORT_SOURCES, previewImport, type ImportSource, type SourcesDeps } from "../machines/sources.ts";
import { trustMachine } from "../machines/ssh.ts";
import { readStatuses, statusExitCode, type MachineStatus, type StatusDeps } from "../machines/status.ts";
import { addMachine, editMachine, listMachines, removeMachine, requireMachine } from "../machines/store.ts";
import { nextStep } from "../machines/next-step.ts";
import { askSudoPassword, type SudoDeps } from "../machines/sudo.ts";
import { planTailscaleInstall, runTailscaleInstall, useTailscaleAddress, type InstallPlan, type MachineInstallResult, type TailscaleDeps } from "../machines/tailscale.ts";
import { openStoredClient } from "../tailscale/credential.ts";
import { listDevices } from "../tailscale/devices.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { createMachinesActionCommands, type MachinesActionsCommandDeps } from "./machines-actions.ts";

/** Editions that expose the `machines` module (spec 0118, DEC-002). */
export const MACHINES_EDITIONS: readonly EditionId[] = Object.freeze(["remote", "server", "linux", "omarchy"]);

export function hasMachines(id: EditionId): boolean {
  return MACHINES_EDITIONS.includes(id);
}

export type MachinesCommandDeps = SourcesDeps & StatusDeps & TailscaleDeps & Pick<SudoDeps, "promptSecret"> & MachinesActionsCommandDeps;

/**
 * The tailnet for the import: `listDevices` of spec 0117 with the stored
 * credential; `null` (local client peers) when there is no usable credential.
 */
export function tailnetDevicesOf(deps: MachinesCommandDeps): NonNullable<SourcesDeps["listTailscaleDevices"]> {
  return async () => {
    let opened;
    try {
      opened = (deps.openTailscale ?? openStoredClient)();
    } catch (e) {
      if ((e as AppError)?.code === ExitCode.CREDENTIALS) return null;
      throw e;
    }
    try {
      const devices = await listDevices({ client: opened.client, ...(deps.tailscaleLocal ? { local: deps.tailscaleLocal } : {}) });
      return devices.map((d) => ({ id: d.id, name: d.name, dnsName: d.fqdn, addresses: d.addresses, isSelf: d.self }));
    } catch {
      return null;
    }
  };
}

const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };
const CONFIRM_NAME_OPTION: OptionDefinition = { name: "--confirm-name", description: "Machine name repeated to confirm removal.", argument: { name: "name" } };

/** Machines named, or chosen by --tag or --all; one of the three is required. */
function selectNames(ctx: Context, deps: MachinesCommandDeps): string[] {
  if (ctx.args.length) return ctx.args.map((n) => requireMachine(n, deps).name);
  const tag = typeof ctx.options.tag === "string" ? ctx.options.tag : undefined;
  if (tag) {
    const tagged = listMachines(deps).filter((m) => m.tags.includes(tag));
    if (!tagged.length) throw error.notFound(`No machine has the tag ${tag}.`, { option: "--tag" });
    return tagged.map((m) => m.name);
  }
  if (ctx.options.all === true) return listMachines(deps).map((m) => m.name);
  throw error.usage("Name the machines, or choose them with --tag <tag> or --all.", { argument: "names" });
}

/** Ctrl+C on a terminal cancels the batch: open sessions close and unused keys go away. */
function interruptible<T>(ctx: Context, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctl = new AbortController();
  const onSignal = () => ctl.abort();
  if (ctx.interactive) process.once("SIGINT", onSignal);
  return work(ctl.signal).finally(() => process.removeListener("SIGINT", onSignal));
}

const textOption = (ctx: Context, name: string) => {
  const value = ctx.options[name];
  return typeof value === "string" ? value : undefined;
};

const listOption = (ctx: Context, name: string): string[] => {
  const raw = textOption(ctx, name);
  return raw ? raw.split("\n").map((s) => s.trim()).filter(Boolean) : [];
};

function parseKeyValuePairs(entries: readonly string[], option: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of entries) {
    const eq = entry.indexOf("=");
    if (eq <= 0) throw error.usage(`Invalid ${option} "${entry}". Use <name>=<value>.`, { option });
    out[entry.slice(0, eq).trim()] = entry.slice(eq + 1).trim();
  }
  return out;
}

function table(header: string[], rows: string[][]): string {
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? "").length)));
  const line = (cells: string[]) => cells.map((c, i) => (i === cells.length - 1 ? c : c.padEnd(widths[i]!))).join("  ").trimEnd();
  return [line(header), ...rows.map(line)].join("\n");
}

/** The start of every command line of this module, such as `setupvibe server machines`. */
const cliPrefix = () => `${manifest.bin} ${currentEditionId()} machines`;

/** A machine with its next step (spec 0122, FR-002): the API, the MCP, the web and the TUI read this field. */
function withNextStep<T extends Parameters<typeof nextStep>[0]>(machine: T): T & { nextStep: ReturnType<typeof nextStep> } {
  return { ...machine, nextStep: nextStep(machine, { cli: cliPrefix() }) };
}

function runList(ctx: Context, deps: MachinesCommandDeps): Result {
  const tag = textOption(ctx, "tag");
  const all = listMachines(deps).map(withNextStep);
  const machines = tag ? all.filter((m) => m.tags.includes(tag)) : all;
  return {
    data: { machines },
    text: machines.length
      ? table(
          ["NAME", "ADDRESS", "USER", "PORT", "TAGS", "ORIGINS", "STATE", "NEXT"],
          machines.map((m) => [
            m.name,
            m.address,
            m.user,
            String(m.port),
            m.tags.join(", ") || "-",
            m.origins.map((o) => o.kind).join(", ") || "-",
            m.lastCheckedAt ? `${String(m.lastState?.status ?? "checked")} (${m.lastCheckedAt})` : "never checked",
            m.nextStep.id,
          ]),
        )
      : `No managed machines yet. Add one with: ${manifest.bin} ${currentEditionId()} machines add <name> --address <host> --user <user>`,
  };
}

function runShow(ctx: Context, deps: MachinesCommandDeps): Result {
  const m = withNextStep(requireMachine(ctx.args[0]!, deps));
  const terminal = `${manifest.bin} ${currentEditionId()} machines ssh ${m.name}`;
  const lines = [
    `${m.name}  ${m.user}@${m.address}:${m.port}`,
    `Key          ${m.keyPath ?? "-"}`,
    `SSH alias    ${m.sshAlias ?? "-"}`,
    `Tags         ${m.tags.join(", ") || "-"}`,
    `Fingerprint  ${m.hostFingerprint ?? "not trusted yet"}`,
    `Origins      ${m.origins.map((o) => `${o.kind}:${o.ref}`).join(", ") || "-"}`,
    `Links        ${m.links.map((l) => `${l.kind} (${l.webPath})`).join(", ") || "-"}`,
    `Last check   ${m.lastCheckedAt ?? "never checked"}`,
    `Next step    ${m.nextStep.id}: ${m.nextStep.command}`,
    `Terminal     ${terminal}`,
    ...(m.warnings ?? []).map((w) => `! ${w}`),
  ];
  // The web and the MCP open no terminal: they show this command to copy (spec 0119, DEC-008 and DEC-009).
  return { data: { machine: m, terminal }, text: lines.join("\n") };
}

function runAdd(ctx: Context, deps: MachinesCommandDeps): Result {
  const name = ctx.args[0]!;
  const address = textOption(ctx, "address");
  const user = textOption(ctx, "user");
  if (!address) throw error.usage("Give the machine address with --address <host|ip>.", { option: "--address" });
  if (!user) throw error.usage("Give the SSH user with --user <user>.", { option: "--user" });

  const machine = addMachine(
    {
      name,
      address,
      user,
      port: textOption(ctx, "port"),
      keyPath: textOption(ctx, "key") ?? null,
      tags: listOption(ctx, "tag"),
    },
    deps,
  );
  return {
    data: { machine },
    text: `${color.ok("✓")} Added machine ${machine.name} (${machine.user}@${machine.address}:${machine.port}).`,
  };
}

function runEdit(ctx: Context, deps: MachinesCommandDeps): Result {
  const name = ctx.args[0]!;
  const address = textOption(ctx, "address");
  const user = textOption(ctx, "user");
  const port = textOption(ctx, "port");
  const key = textOption(ctx, "key");
  const addTags = listOption(ctx, "tag");
  const removeTags = listOption(ctx, "untag");

  if (address === undefined && user === undefined && port === undefined && key === undefined && !addTags.length && !removeTags.length) {
    throw error.usage("Specify at least one field to update: --address, --user, --port, --key, --tag or --untag.", { field: "address" });
  }

  const machine = editMachine(
    name,
    {
      ...(address !== undefined ? { address } : {}),
      ...(user !== undefined ? { user } : {}),
      ...(port !== undefined ? { port } : {}),
      ...(key !== undefined ? { keyPath: key } : {}),
      ...(addTags.length ? { addTags } : {}),
      ...(removeTags.length ? { removeTags } : {}),
    },
    deps,
  );
  return {
    data: { machine },
    text: `${color.ok("✓")} Updated machine ${machine.name}.`,
  };
}

function runRemove(ctx: Context, deps: MachinesCommandDeps): Result {
  const name = ctx.args[0]!;
  const existing = requireMachine(name, deps);
  if (ctx.options["dry-run"]) {
    return {
      data: { dryRun: true, name: existing.name },
      text: `• Remove ${existing.name} from SetupVibe (the remote machine and known_hosts are not touched).`,
    };
  }
  const removed = removeMachine(name, textOption(ctx, "confirm-name"), deps);
  return {
    data: { removed: true, machine: removed.name },
    text: `${color.ok("✓")} Removed ${removed.name}. Neither the remote machine nor known_hosts was modified.`,
  };
}

async function runImport(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const source = ctx.args[0] as ImportSource;
  if (!IMPORT_SOURCES.includes(source)) {
    throw error.usage(`Invalid import source "${source}". Use one of: ${IMPORT_SOURCES.join(", ")}.`, { argument: "source" });
  }

  const preview = await previewImport(
    source,
    {
      project: textOption(ctx, "project"),
      environment: textOption(ctx, "environment"),
      connection: textOption(ctx, "connection"),
    },
    deps,
  );

  if (!preview.available) {
    return {
      data: preview,
      text: `! Source ${source} is not available: ${preview.reason ?? "unavailable"}`,
    };
  }

  const pickRaw = textOption(ctx, "pick");
  const pick = pickRaw ? pickRaw.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
  const all = ctx.options.all === true;

  const previewText = [
    ...(preview.warnings.map((w) => `! ${w}`)),
    preview.candidates.length
      ? table(
          ["NAME", "ADDRESS", "USER", "PORT", "STATUS", "REF"],
          preview.candidates.map((c) => [
            c.name,
            c.address ?? "(no address)",
            c.user ?? "-",
            String(c.port),
            c.status === "existing" ? `existing (${c.matchedMachine})` : c.status,
            c.originRef,
          ]),
        )
      : `No candidates found in ${source}.`,
  ].join("\n");

  // Preview-only when neither --pick nor --all is given
  if (!pick && !all) {
    return { data: { ...preview, applied: false }, text: previewText };
  }

  if (ctx.options.yes !== true) {
    if (!ctx.interactive) {
      throw error.usage("Import requires confirmation: pass --yes with --pick or --all in non-interactive runs.", { option: "--yes" });
    }
    ctx.stderr(previewText);
    const ok = await confirm(`Import selected machines from ${source}?`);
    if (!ok) return { code: ExitCode.INTERRUPTED, data: { cancelled: true }, text: "Cancelled." };
  }

  const addresses = parseKeyValuePairs(listOption(ctx, "address"), "--address");
  const renames = parseKeyValuePairs(listOption(ctx, "rename"), "--rename");
  const result = applyImport(preview, { pick, all, addresses, renames }, deps);

  return {
    data: { source, applied: true, ...result },
    text: `${color.ok("✓")} Imported from ${source}: ${result.added.length} added, ${result.existing.length} already present, ${result.linked} link(s) saved${result.skipped.length ? `, ${result.skipped.length} skipped` : ""}.`,
  };
}

async function runTrust(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const machine = requireMachine(ctx.args[0]!, deps);
  const fingerprint = textOption(ctx, "fingerprint");

  // The preview of the API and the web: the keys the host presents now, checked against --fingerprint when it came, and known_hosts untouched.
  if (ctx.options["dry-run"]) {
    const scanned = await trustMachine(machine, { fingerprint, confirmed: false }, deps);
    return {
      data: { ...scanned, dryRun: true },
      text: scanned.alreadyTrusted
        ? `${color.ok("✓")} ${machine.name} is already trusted (${scanned.fingerprint}).`
        : [`Host keys presented by ${machine.name} (${machine.address}:${machine.port}):`, ...scanned.keys.map((k) => `  ${k.type}  ${k.fingerprint}`), "Nothing was written to known_hosts."].join("\n"),
    };
  }

  // Non-interactive trust ALWAYS requires an explicit --fingerprint (never blind --yes)
  if (!ctx.interactive && !fingerprint) {
    if (ctx.options.yes === true) {
      throw error.usage(
        `Non-interactive trust requires --fingerprint <SHA256:...>. Inspect host keys first with: ${manifest.bin} ${currentEditionId()} machines trust ${machine.name}`,
        { option: "--fingerprint" },
      );
    }
    const scanned = await trustMachine(machine, { confirmed: false }, deps);
    if (scanned.alreadyTrusted) {
      return {
        data: scanned,
        text: `${color.ok("✓")} ${machine.name} is already trusted (${scanned.fingerprint}).`,
      };
    }
    const list = scanned.keys.map((k) => `  ${k.type}  ${k.fingerprint}`).join("\n");
    return {
      data: scanned,
      text: [
        `Host keys presented by ${machine.name} (${machine.address}:${machine.port}):`,
        list,
        "Confirm this fingerprint with whoever administers the machine before trusting it.",
      ].join("\n"),
    };
  }

  // Interactive without --fingerprint: scan ONCE, show keys, and commit ONLY the shown keys
  if (!fingerprint) {
    const scanned = await trustMachine(machine, { confirmed: false }, deps);
    if (scanned.alreadyTrusted) {
      return {
        data: scanned,
        text: `${color.ok("✓")} ${machine.name} is already trusted (${scanned.fingerprint}).`,
      };
    }
    const list = scanned.keys.map((k) => `  ${k.type}  ${k.fingerprint}`).join("\n");
    const promptText = [
      `Host keys presented by ${machine.name} (${machine.address}:${machine.port}):`,
      list,
      "Confirm this fingerprint with whoever administers the machine before trusting it.",
    ].join("\n");
    ctx.stderr(promptText);
    const ok = await confirm(`Add these host keys for ${machine.name} to known_hosts?`);
    if (!ok) return { code: ExitCode.INTERRUPTED, data: { cancelled: true }, text: "Cancelled." };

    const result = await trustMachine(machine, { confirmed: true, confirmedKeys: scanned.keys }, deps);
    return {
      data: result,
      text: `${color.ok("✓")} Trusted ${machine.name} (${result.fingerprint}).`,
    };
  }

  const result = await trustMachine(machine, { fingerprint, confirmed: true }, deps);
  return {
    data: result,
    text: `${color.ok("✓")} Trusted ${machine.name} (${result.fingerprint}).`,
  };
}

async function runKeysList(_ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const keys = await listLocalKeys(deps);
  return {
    data: { keys },
    text: keys.length
      ? table(
          ["NAME", "TYPE", "FINGERPRINT", "PASSPHRASE", "AGENT", "STATUS", "MACHINES"],
          keys.map((k) => [
            k.name,
            k.type,
            k.fingerprint,
            k.hasPassphrase === null ? "-" : k.hasPassphrase ? "yes" : "no",
            k.inAgent ? "yes" : "no",
            k.publicOnly ? "public-only" : "pair",
            k.machines.join(", ") || "-",
          ]),
        )
      : "No SSH keys found in ~/.ssh.",
  };
}

async function runKeysCreate(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const name = ctx.args[0]!;
  const created = await createLocalKey(
    name,
    { comment: textOption(ctx, "comment") },
    { ...deps, interactive: deps.interactive ?? ctx.interactive },
  );
  return {
    data: { key: created },
    text: `${color.ok("✓")} Created SSH key ${created.publicPath}.`,
  };
}

async function runKeysInstall(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const machineName = ctx.args[0]!;
  const key = textOption(ctx, "key");
  if (!key) throw error.usage("Specify the key to install with --key <file>.", { option: "--key" });

  if (ctx.options["dry-run"]) {
    return {
      data: { dryRun: true, machine: machineName, key },
      text: `• Install public key ${key} on ${machineName} and verify login with it.`,
    };
  }
  if (ctx.options.yes !== true) {
    if (!ctx.interactive) {
      throw error.usage("Installing a key requires confirmation: pass --yes or --dry-run.", { option: "--yes" });
    }
    const ok = await confirm(`Install ${key} on ${machineName}?`);
    if (!ok) return { code: ExitCode.INTERRUPTED, data: { cancelled: true }, text: "Cancelled." };
  }

  const res = await installKeyOnMachine(machineName, key, { ...deps, interactive: deps.interactive ?? ctx.interactive });
  return {
    data: res,
    text: `${color.ok("✓")} ${res.status === "already-installed" ? "Key was already installed" : "Installed key"} on ${res.machine} (${res.keyPath}).`,
  };
}

async function runKeysRemove(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const machineName = ctx.args[0]!;
  const key = textOption(ctx, "key");
  if (!key) throw error.usage("Specify the key to remove with --key <file>.", { option: "--key" });

  if (ctx.options["dry-run"]) {
    return {
      data: { dryRun: true, machine: machineName, key },
      text: `• Verify another local key logs in to ${machineName}, then remove ${key} from authorized_keys.`,
    };
  }
  const res = await removeKeyFromMachine(machineName, key, textOption(ctx, "confirm-name"), deps);
  return {
    data: res,
    text:
      res.status === "not-found"
        ? `Key ${key} was not present on ${res.machine}.`
        : `${color.ok("✓")} Removed ${key} from ${res.machine}; active key is now ${res.activeKey}.`,
  };
}

const STATUS_MARK: Record<MachineStatus["status"], string> = { up: "✓", down: "✗", refused: "!", failed: "✗", cancelled: "-" };

function statusTable(results: readonly MachineStatus[]): string {
  const gb = (kb: number) => `${(kb / 1_048_576).toFixed(1)} GB`;
  return table(
    ["NAME", "STATE", "SYSTEM", "UPTIME", "LOAD", "MEMORY FREE", "DISK FREE", "UPDATES", "DOCKER", "TAILSCALE"],
    results.map((r) => [
      r.machine,
      `${STATUS_MARK[r.status]} ${r.status}${r.reason ? ` (${r.reason})` : ""}`,
      r.system ? [r.system.id, r.system.version].filter(Boolean).join(" ") : "-",
      r.uptimeSeconds === null ? "-" : `${Math.floor(r.uptimeSeconds / 86400)}d ${Math.floor((r.uptimeSeconds % 86400) / 3600)}h`,
      r.cpu?.load ? r.cpu.load.join(" ") : "-",
      r.memory ? gb(r.memory.availableKb) : "-",
      r.disk ? gb(r.disk.availableKb) : "-",
      r.updates === null ? "-" : String(r.updates),
      r.docker ? (r.docker.installed ? `${r.docker.version ?? "yes"}${r.swarm && r.swarm !== "inactive" ? ` swarm:${r.swarm}` : ""}` : "no") : "-",
      r.tailscale ? (r.tailscale.installed ? r.tailscale.state ?? "installed" : "no") : "-",
    ]),
  );
}

async function runStatus(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const names = selectNames(ctx, deps);
  const results = await interruptible(ctx, (signal) =>
    readStatuses(names, {
      ...deps,
      signal,
      onProgress: (s) => {
        if (!ctx.json) ctx.stderr(`${STATUS_MARK[s.status]} ${s.machine} ${s.status}${s.reason ? ` (${s.reason})` : ""}`);
      },
    }),
  );
  const code = statusExitCode(results);
  const problems = results.filter((r) => r.status !== "up" && r.hint).map((r) => `! ${r.machine}: ${r.hint}`);
  return {
    ...(code !== ExitCode.SUCCESS ? { code } : {}),
    data: { machines: results },
    text: results.length ? [statusTable(results), ...problems].join("\n") : "No machines to read.",
  };
}

function installPlanText(plan: InstallPlan): string {
  if (!plan.credential.available) {
    return [`! The Tailscale credential is not usable: ${plan.credential.reason ?? "missing"}`, `  Connect it with: ${plan.credential.next}`, "Nothing ran."].join("\n");
  }
  const lines: string[] = [`Tailscale install plan (tailnet ${plan.credential.tailnet ?? "of the credential"}):`];
  for (const m of plan.machines) {
    const head = m.action === "install" || m.action === "enter" ? "•" : m.action === "skip" ? "-" : "!";
    lines.push(`${head} ${m.machine} (${m.address}): ${m.action}${m.reason ? ` [${m.reason}]` : ""}. ${m.message}`);
    if (m.action === "install" || m.action === "enter") {
      lines.push(`    system  ${m.system ? `${m.system.name || m.system.id} (${m.system.codename})` : "-"}`);
      lines.push(`    method  ${m.method}`);
      lines.push(`    sudo    ${m.sudo === "password" ? "password, asked now in a hidden field" : m.sudo}`);
      lines.push(`    key     ${m.tag}, ${m.keyExpiry}`);
    }
    if (m.hint) lines.push(`    next    ${m.hint}`);
  }
  lines.push(...plan.untouched.map((u) => `  ${u}`));
  return lines.join("\n");
}

const INSTALL_MARK: Record<MachineInstallResult["status"], string> = { connected: "✓", skipped: "-", refused: "!", failed: "✗", cancelled: "-" };

async function runTailscaleInstallCommand(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const names = selectNames(ctx, deps);
  return interruptible(ctx, async (signal) => {
    const plan = await planTailscaleInstall(names, { ...deps, signal });
    const planText = installPlanText(plan);
    if (!plan.credential.available) return { code: ExitCode.CREDENTIALS, data: { applied: false, plan }, text: planText };
    const actionable = plan.machines.filter((m) => m.action === "install" || m.action === "enter");
    if (ctx.options["dry-run"] || (ctx.options.yes !== true && !ctx.interactive) || !actionable.length) {
      const tail = actionable.length ? "Run again with --yes to install." : "Nothing to install.";
      return { data: { applied: false, plan }, text: `${planText}\n${tail}` };
    }
    if (ctx.options.yes !== true) {
      ctx.stderr(planText);
      const ok = await confirm(`Install Tailscale on ${actionable.length} machine(s)?`);
      if (!ok) return { code: ExitCode.INTERRUPTED, data: { applied: false, cancelled: true, plan }, text: "Cancelled." };
    }
    // The sudo passwords, one hidden field per machine, only on a terminal.
    const passwords = new Map<string, string>();
    const interactive = deps.interactive ?? ctx.interactive;
    if (interactive) {
      for (const m of actionable.filter((x) => x.sudo === "password")) {
        passwords.set(m.machine, await askSudoPassword(m.machine, { ...deps, interactive: true }));
      }
    }
    const results = await runTailscaleInstall(plan, {
      ...deps,
      signal,
      passwords,
      onProgress: (r) => {
        if (!ctx.json) ctx.stderr(`${INSTALL_MARK[r.status]} ${r.machine} ${r.status}`);
      },
    });
    passwords.clear();
    const code = results.some((r) => r.status === "cancelled")
      ? ExitCode.INTERRUPTED
      : results.every((r) => r.status === "connected" || r.status === "skipped")
        ? ExitCode.SUCCESS
        : ExitCode.PARTIAL;
    return {
      ...(code !== ExitCode.SUCCESS ? { code } : {}),
      data: { applied: true, plan, results },
      text: results.map((r) => `${INSTALL_MARK[r.status]} ${r.machine}: ${r.status}${r.reason ? ` [${r.reason}]` : ""}. ${r.message}${r.hint ? `\n    next ${r.hint}` : ""}`).join("\n"),
    };
  });
}

async function runUseAddress(ctx: Context, deps: MachinesCommandDeps): Promise<Result> {
  const machine = requireMachine(ctx.args[0]!, deps);
  const dns = ctx.options.dns === true;
  if (ctx.options["dry-run"]) {
    return {
      data: { dryRun: true, machine: machine.name, dns },
      text: `• Read the tailnet address of ${machine.name}, check that it presents the confirmed SSH host key, log in through it with BatchMode=yes, and only then switch from ${machine.address} (kept as the previous address).`,
    };
  }
  if (ctx.options.yes !== true) {
    if (!ctx.interactive) throw error.usage("Switching the address requires confirmation: pass --yes or --dry-run.", { option: "--yes" });
    const ok = await confirm(`Switch ${machine.name} to its ${dns ? "MagicDNS name" : "tailnet address"} after the checks?`);
    if (!ok) return { code: ExitCode.INTERRUPTED, data: { cancelled: true }, text: "Cancelled." };
  }
  const changed = await useTailscaleAddress(machine.name, { dns }, deps);
  return {
    data: changed,
    text: `${color.ok("✓")} ${changed.machine} now uses ${changed.address} (same SSH identity ${changed.fingerprint}). Go back with: ${manifest.bin} ${currentEditionId()} machines edit ${changed.machine} --address ${changed.previousAddress}`,
  };
}

/** Builds the `machines` command tree with optional injected dependencies for tests. */
export function createMachinesCommand(given: MachinesCommandDeps = {}): Command {
  const deps: MachinesCommandDeps = { ...given, listTailscaleDevices: given.listTailscaleDevices ?? tailnetDevicesOf(given) };
  const bin = `${manifest.bin} machines`;
  return {
    name: "machines",
    description: "Manage remote SSH machines, host trust, imports, SSH keys and daily actions.",
    longDescription: "Maintains a single list of machines administered over SSH, imports passively from existing sources, verifies host fingerprints with StrictHostKeyChecking=yes, and manages SSH keys without ever reading private key content. The daily actions (terminal, command, package update, reboot, remote init, Ansible inventory and their history) use the same verified connection and record each run per machine.",
    subcommands: [
      {
        name: "list",
        description: "List managed SSH machines.",
        options: [{ name: "--tag", description: "Filter machines by tag.", argument: { name: "tag" } }],
        exitCodes: [ExitCode.CONFIG],
        examples: [`${bin} list`, `${bin} list --tag prod --json`],
        run: (ctx) => runList(ctx, deps),
      },
      {
        name: "show",
        description: "Show details, host fingerprint and module links of one machine.",
        arguments: [{ name: "name", description: "Machine name.", required: true }],
        exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND],
        examples: [`${bin} show web-1`, `${bin} show web-1 --json`],
        run: (ctx) => runShow(ctx, deps),
      },
      {
        name: "add",
        description: "Add a managed SSH machine manually.",
        arguments: [{ name: "name", description: "Unique machine name (lower-case letters, digits, hyphens).", required: true }],
        options: [
          { name: "--address", description: "Host name, IPv4 or IPv6 address.", argument: { name: "address" }, required: true },
          { name: "--user", description: "SSH login user.", argument: { name: "user" }, required: true },
          { name: "--port", description: "SSH port (1-65535, default 22).", argument: { name: "port" } },
          { name: "--key", description: "Path to an SSH key pair inside ~/.ssh.", argument: { name: "file" } },
          { name: "--tag", description: "Tag to attach; repeatable.", argument: { name: "tag" }, repeatable: true },
        ],
        exitCodes: [ExitCode.CONFIG],
        examples: [`${bin} add web-1 --address 203.0.113.10 --user deploy`, `${bin} add web-1 --address 203.0.113.10 --user deploy --port 2222 --key ~/.ssh/id_ed25519 --tag prod`],
        run: (ctx) => runAdd(ctx, deps),
      },
      {
        name: "edit",
        description: "Edit fields or tags of a managed machine.",
        arguments: [{ name: "name", description: "Machine name.", required: true }],
        options: [
          { name: "--address", description: "New host name or IP address.", argument: { name: "address" } },
          { name: "--user", description: "New SSH login user.", argument: { name: "user" } },
          { name: "--port", description: "New SSH port (1-65535).", argument: { name: "port" } },
          { name: "--key", description: "New SSH key pair inside ~/.ssh.", argument: { name: "file" } },
          { name: "--tag", description: "Tag to add; repeatable.", argument: { name: "tag" }, repeatable: true },
          { name: "--untag", description: "Tag to remove; repeatable.", argument: { name: "tag" }, repeatable: true },
        ],
        exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND],
        examples: [`${bin} edit web-1 --port 2200 --untag web`],
        run: (ctx) => runEdit(ctx, deps),
      },
      {
        name: "remove",
        description: "Remove a machine from SetupVibe without touching the remote host or known_hosts.",
        arguments: [{ name: "name", description: "Machine name.", required: true }],
        options: [CONFIRM_NAME_OPTION, DRY_RUN_OPTION],
        exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND],
        examples: [`${bin} remove web-1 --confirm-name web-1`],
        run: (ctx) => runRemove(ctx, deps),
      },
      {
        name: "import",
        description: "Preview and passively import machines from an existing source.",
        arguments: [{ name: "source", description: "Origin to read.", required: true, values: IMPORT_SOURCES }],
        options: [
          { name: "--pick", description: "Comma-separated machine names to import.", argument: { name: "names" } },
          { name: "--all", description: "Import every candidate in the preview." },
          YES_OPTION,
          { name: "--project", aliases: ["-p"], description: "Ansible project name.", argument: { name: "name" } },
          { name: "--environment", aliases: ["-e", "--env"], description: "Ansible environment name.", argument: { name: "name" } },
          { name: "--connection", aliases: ["-c"], description: "Proxmox connection name.", argument: { name: "name" } },
          { name: "--address", description: "Supply an address for a candidate without one (<name>=<ip>); repeatable.", argument: { name: "pair" }, repeatable: true },
          { name: "--rename", description: "Rename a candidate on import (<old>=<new>); repeatable.", argument: { name: "pair" }, repeatable: true },
        ],
        exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.INTERRUPTED],
        examples: [`${bin} import ssh-config`, `${bin} import ansible --project infra --environment prod --pick web-1 --yes`],
        run: (ctx) => runImport(ctx, deps),
      },
      {
        name: "trust",
        description: "Inspect and confirm the SSH host fingerprint of a machine.",
        arguments: [{ name: "name", description: "Machine name.", required: true }],
        options: [
          { name: "--fingerprint", description: "Expected SHA256:... fingerprint to confirm non-interactively.", argument: { name: "sha256" } },
          YES_OPTION,
          DRY_RUN_OPTION,
        ],
        exitCodes: [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.INTERRUPTED],
        examples: [`${bin} trust web-1`, `${bin} trust web-1 --fingerprint SHA256:...`],
        run: (ctx) => runTrust(ctx, deps),
      },
      {
        name: "status",
        description: "Read the state of machines: system, uptime, CPU, memory, disk, updates, Docker, Swarm and Tailscale.",
        longDescription: "Sends one fixed read-only script on the stdin of sh -s, without sudo, eight machines at a time with 15 seconds each. Fields a system does not report come as null with the reason. Exits 0 when every machine was read and 10 when one failed.",
        arguments: [{ name: "names", description: "Machine names; or use --tag or --all.", variadic: true }],
        options: [
          { name: "--tag", description: "Read the machines with this tag.", argument: { name: "tag" } },
          { name: "--all", description: "Read every machine." },
        ],
        exitCodes: [ExitCode.USAGE, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.INTERRUPTED],
        examples: [`${bin} status web-1 --json`, `${bin} status --tag prod`, `${bin} status --all --json`],
        run: (ctx) => runStatus(ctx, deps),
      },
      {
        name: "keys",
        description: "List, create, install and safely remove SSH keys.",
        subcommands: [
          {
            name: "list",
            description: "List local SSH keys in ~/.ssh without reading private key bytes.",
            exitCodes: [ExitCode.CONFIG],
            examples: [`${bin} keys list`, `${bin} keys list --json`],
            run: (ctx) => runKeysList(ctx, deps),
          },
          {
            name: "create",
            description: "Create a new ed25519 SSH key pair in an interactive terminal.",
            arguments: [{ name: "name", description: "Key file name inside ~/.ssh.", required: true }],
            options: [{ name: "--comment", aliases: ["-C"], description: "Comment embedded in the public key.", argument: { name: "text" } }],
            interactive: true,
            exitCodes: [ExitCode.CONFIG],
            examples: [`${bin} keys create deploy --comment luiz@principal`],
            run: (ctx) => runKeysCreate(ctx, deps),
          },
          {
            name: "install",
            description: "Install a local public key on a machine and verify login with it.",
            arguments: [{ name: "machine", description: "Machine name.", required: true }],
            options: [
              { name: "--key", description: "Path to the key pair in ~/.ssh.", argument: { name: "file" }, required: true },
              YES_OPTION,
              DRY_RUN_OPTION,
            ],
            exitCodes: [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.INTERRUPTED],
            examples: [`${bin} keys install web-1 --key ~/.ssh/deploy.pub --yes`],
            run: (ctx) => runKeysInstall(ctx, deps),
          },
          {
            name: "remove",
            description: "Remove a key from a machine after verifying another local key still logs in.",
            arguments: [{ name: "machine", description: "Machine name.", required: true }],
            options: [
              { name: "--key", description: "Path to the public key to remove.", argument: { name: "file" }, required: true },
              CONFIRM_NAME_OPTION,
              DRY_RUN_OPTION,
            ],
            exitCodes: [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND],
            examples: [`${bin} keys remove web-1 --key ~/.ssh/old.pub --confirm-name web-1`],
            run: (ctx) => runKeysRemove(ctx, deps),
          },
        ],
      },
      {
        name: "tailscale",
        description: "Install Tailscale on machines and switch them to their tailnet address.",
        subcommands: [
          {
            name: "install",
            description: "Install Tailscale on Debian and Ubuntu machines and enter the tailnet with a single use key.",
            longDescription: "Shows the plan per machine (system, pinned APT repository of pkgs.tailscale.com, sudo, tag and key expiry) and asks before anything runs. Each machine gets its own single use key of one hour, created with the stored credential and sent only on the stdin of its SSH session to tailscale up --auth-key=file:/dev/stdin. A machine already connected is skipped, one in another tailnet is left as it is, and the key of a machine that did not enter is deleted. Four machines at a time, ten minutes each. Never closes a port, changes a firewall or the SSH server configuration.",
            arguments: [{ name: "names", description: "Machine names; or use --tag or --all.", variadic: true }],
            options: [
              { name: "--tag", description: "Install on the machines with this tag.", argument: { name: "tag" } },
              { name: "--all", description: "Install on every machine." },
              YES_OPTION,
              DRY_RUN_OPTION,
            ],
            exitCodes: [ExitCode.USAGE, ExitCode.CREDENTIALS, ExitCode.NOT_FOUND, ExitCode.PARTIAL, ExitCode.SUDO_PASSWORD, ExitCode.INTERRUPTED],
            examples: [`${bin} tailscale install web-1 web-2`, `${bin} tailscale install --tag prod --yes`],
            run: (ctx) => runTailscaleInstallCommand(ctx, deps),
          },
          {
            name: "use-address",
            description: "Switch a machine to its tailnet address after the same SSH identity and a real login there.",
            arguments: [{ name: "name", description: "Machine name.", required: true }],
            options: [
              { name: "--dns", description: "Use the MagicDNS name of the node instead of its IPv4." },
              YES_OPTION,
              DRY_RUN_OPTION,
            ],
            exitCodes: [ExitCode.USAGE, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.INTERRUPTED],
            examples: [`${bin} tailscale use-address web-1 --yes`, `${bin} tailscale use-address web-1 --dns --yes`],
            run: (ctx) => runUseAddress(ctx, deps),
          },
        ],
      },
      // Spec 0119 (DEC-002): ssh, run, update, reboot, remote-init, ansible-inventory and runs.
      ...createMachinesActionCommands(deps),
    ],
  };
}

export const machinesCommand = createMachinesCommand();
