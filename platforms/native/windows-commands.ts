/**
 * Selection of the Windows kit for `install` and `auto`, and the read-only
 * `check` and `list` commands.
 *
 * The default profile (`essencial`) holds only the kit. `--only` and
 * `install <ids>` may add public Promovaweb CLIs by ID; IDs outside the
 * catalog fail with 6 and unsupported ones with 11. `revios` is opt-in
 * only (spec 0116): `auto` and an imported environment refuse it, and
 * `check` and `list` report its own state, which never counts as pending.
 */
import type { Context, Result } from "../../shared/core/cli/registry.ts";
import { AppError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { resolveAnswers, type AnswersFile } from "../../shared/auto/answers.ts";
import { otherProjects, toolCatalog } from "../../shared/ecosystem/catalog.ts";
import { profileItems } from "../../shared/inventory.ts";
import { readState } from "../../shared/state/store.ts";
import { windowsIds } from "./catalog.ts";
import { reconcile, type Host, type Unit } from "./host.ts";
import { optionalWindowsUnits, selectedWindowsUnits, windowsUnits } from "./windows.ts";
import { defaultReviosDeps, REVIOS_ID, reviosStatus, type ReviosDeps, type ReviosStatus } from "../../shared/windows/revios.ts";

function checkId(host: Host, id: string) {
  const item = host.inventory.items.find((i) => i.id === id);
  if (!item) {
    const other = otherProjects.find((p) => p.ids.includes(id));
    throw error.notFound(other?.reason ?? `${id} is outside the Windows catalog.`, { id });
  }
  if (item.install.windows?.method === "unsupported") throw new AppError(ExitCode.UNSUPPORTED_SYSTEM,
    item.install.windows.reason ?? `${id} is outside the Windows kit.`, { id });
}

/** Resolves the units of `install <ids>` or of the `auto` answers, with their dependencies. */
export function windowsSelection(host: Host, ctx: Context, command: "auto" | "install", file: AnswersFile = {}): Unit[] {
  const units = [...windowsUnits(host), ...optionalWindowsUnits(host)];
  let ids: string[];
  if (command === "install") {
    ids = ctx.args;
    if (!ids.length) throw error.usage("Provide at least one item of the Windows catalog.");
  } else {
    const answers = resolveAnswers(ctx.options, host.env, file);
    const profile = answers.profile ?? "essencial";
    if (profile !== "none" && !Object.hasOwn(host.inventory.profiles, profile)) throw error.usage(`Unknown Windows profile: ${profile}.`);
    if (![answers.only, answers.exclude].every((list) => Array.isArray(list) && list.every((id) => typeof id === "string"))) {
      throw error.config("The only and exclude fields must hold lists of IDs.");
    }
    for (const id of answers.only) checkId(host, id);
    const optIn = answers.only.find((id) => host.inventory.items.some((i) => i.id === id && i.optInOnly));
    if (optIn) throw error.usage(`${optIn} is installed only by itself, after its warning: run setupvibe windows install ${optIn} --dry-run.`, { id: optIn });
    for (const id of answers.exclude) if (!host.inventory.items.some((i) => i.id === id)) throw error.notFound(`Unknown Windows item: ${id}.`);
    ids = [...new Set([...(profile === "none" ? [] : profileItems(host.inventory, profile)), ...answers.only])]
      .filter((id) => !answers.exclude.includes(id));
    const conflict = selectedWindowsUnits(units, ids).find((u) => answers.exclude.includes(u.id));
    if (conflict) throw error.usage(`The selection depends on the excluded item ${conflict.id}.`);
    if (ids.includes("tailscale")) ids.push("tailscale-session");
  }
  for (const id of ids) if (id !== "tailscale-session") checkId(host, id);
  return selectedWindowsUnits(units, ids);
}

/** Also inspects initOnly items. A launcher without its binary or with another version is partial. */
export async function windowsCheck(host: Host, ctx: Context, revios: ReviosDeps = defaultReviosDeps()): Promise<Result> {
  const saved = ctx.args.length ? [] : readState<{ items?: { id: string }[] }>("selection.json", {}).items ?? [];
  const named = ctx.args.length ? ctx.args : saved.length ? saved.map((i) => i.id) : [...windowsIds];
  // revios has its own state; only a check that names it reads it.
  const ids = named.filter((id) => id !== REVIOS_ID);
  const units = ids.length ? windowsSelection(host, { ...ctx, args: ids }, "install") : [];
  const findings = await reconcile(units, false);
  const results: Array<Record<string, unknown> & { id: string; status: string; output: string }> =
    findings.map((f) => ({ id: f.id, status: f.ok ? "ok" : "fail", output: f.detail, path: f.path, action: f.action }));
  if (ctx.args.includes(REVIOS_ID)) results.push(reviosRow(await reviosStatus(revios)));
  // "applied", "downloaded" and "unknown" of revios are states, not failures.
  const code = findings.every((f) => f.ok) ? ExitCode.SUCCESS : ExitCode.PARTIAL;
  return { code, data: { edition: "windows", system: "windows", results }, text: results.map((f) => `${f.status}  ${f.id}  ${f.output}`).join("\n") };
}

/** The check row of revios: its state, the documented signals and the official addresses. */
function reviosRow(status: ReviosStatus) {
  return { id: REVIOS_ID, status: status.state, output: status.detail, signals: status.signals, files: status.files, officialUrls: status.officialUrls, optInOnly: true };
}

/** Lists the kit and the optional CLIs with the local state of each item. */
export async function windowsList(host: Host, ctx: Context, revios: ReviosDeps = defaultReviosDeps()): Promise<Result> {
  const category = ctx.options.category;
  const items = host.inventory.items.filter((i) => !category || i.category === category);
  const units = [...windowsUnits(host), ...optionalWindowsUnits(host)];
  const findings = await reconcile(units.filter((u) => items.some((i) => i.id === u.id)), false);
  const optIn = items.some((i) => i.id === REVIOS_ID) ? await reviosStatus(revios) : undefined;
  const rows = items.map((i) => {
    if (i.id === REVIOS_ID && optIn) {
      return { id: i.id, category: i.category, version: i.version, status: optIn.state, default: false, optInOnly: true, detail: optIn.detail,
        signals: optIn.signals, officialUrls: optIn.officialUrls };
    }
    const finding = findings.find((f) => f.id === i.id);
    const pkg = toolCatalog.find((t) => t.id === i.id);
    const status = !finding ? "unsupported" : finding.ok ? "installed" : finding.path || finding.code ? "failed" : "available";
    return { id: i.id, category: i.category, version: i.version, status, default: windowsIds.some((id) => id === i.id),
      path: finding?.path, detail: finding?.detail ?? i.install.windows?.reason, ...(pkg ? { package: pkg.package, source: pkg.source } : {}) };
  });
  return { data: { edition: "windows", items: rows, ...(category === "promovaweb" ? { projects: otherProjects } : {}) },
    text: rows.map((r) => `${r.id}  ${r.status}  ${r.detail ?? ""}`).join("\n") };
}
