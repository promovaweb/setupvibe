/** Resolve a seleção do kit Windows e apresenta a disponibilidade dos CLIs opcionais. */
import type { Context, Result } from "../../shared/core/cli/registry.ts";
import { AppError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import { resolveAnswers, type AnswersFile } from "../../shared/auto/answers.ts";
import { otherProjects, toolCatalog } from "../../shared/ecosystem/catalog.ts";
import { profileItems } from "../../shared/inventory.ts";
import { readState } from "../../shared/state/store.ts";
import { windowsIds } from "./catalog.ts";
import { reconcile, type Host } from "./host.ts";
import { optionalWindowsUnits, selectedWindowsUnits, windowsUnits } from "./windows.ts";

function checkId(host: Host, id: string) {
  const item = host.inventory.items.find(i => i.id === id);
  if (!item) {
    const other = otherProjects.find(p => p.ids.includes(id));
    throw error.notFound(other?.reason ?? `${id} está fora do catálogo Windows.`, { id });
  }
  if (item.install.windows?.method === "unsupported") throw new AppError(ExitCode.UNSUPPORTED_SYSTEM,
    item.install.windows.reason ?? `${id} está fora do kit Windows.`, { id });
}

/** O perfil padrão contém só o kit. Opções explícitas podem acrescentar CLIs públicos por ID. */
export function windowsSelection(host: Host, ctx: Context, command: "auto" | "install", file: AnswersFile = {}) {
  const units = [...windowsUnits(host), ...optionalWindowsUnits(host)];
  let ids: string[];
  if (command === "install") {
    ids = ctx.args;
    if (!ids.length) throw error.usage("Informe ao menos um item do catálogo Windows.");
  } else {
    const answers = resolveAnswers(ctx.options, process.env, file);
    const profile = answers.profile ?? "essencial";
    if (profile !== "none" && !Object.hasOwn(host.inventory.profiles, profile)) throw error.usage(`Perfil Windows desconhecido: ${profile}.`);
    if (![answers.only, answers.exclude].every(list => Array.isArray(list) && list.every(id => typeof id === "string"))) {
      throw error.config("Os campos only e exclude devem conter listas de IDs.");
    }
    for (const id of answers.only) checkId(host, id);
    for (const id of answers.exclude) if (!host.inventory.items.some(i => i.id === id)) throw error.notFound(`Item Windows desconhecido: ${id}.`);
    ids = [...new Set([...(profile === "none" ? [] : profileItems(host.inventory, profile)), ...answers.only])]
      .filter(id => !answers.exclude.includes(id));
    const conflict = selectedWindowsUnits(units, ids).find(u => answers.exclude.includes(u.id));
    if (conflict) throw error.usage(`A seleção depende do item excluído ${conflict.id}.`);
    if (ids.includes("tailscale")) ids.push("tailscale-session");
  }
  for (const id of ids) if (id !== "tailscale-session") checkId(host, id);
  return selectedWindowsUnits(units, ids);
}

/** Consulta também itens initOnly. Um launcher sem binário ou com versão divergente é parcial. */
export async function windowsCheck(host: Host, ctx: Context): Promise<Result> {
  const saved = ctx.args.length ? [] : readState<{ items?: { id: string }[] }>("selection.json", {}).items ?? [];
  const ids = ctx.args.length ? ctx.args : saved.length ? saved.map(i => i.id) : [...windowsIds];
  const units = windowsSelection(host, { ...ctx, args: ids }, "install");
  const findings = await reconcile(units, false);
  const results = findings.map(f => ({ id: f.id, status: f.ok ? "ok" : "fail", output: f.detail, path: f.path, action: f.action }));
  const code = findings.every(f => f.ok) ? ExitCode.SUCCESS : ExitCode.PARTIAL;
  return { code, data: { edition: "windows", system: "windows", results }, text: results.map(f => `${f.status}  ${f.id}  ${f.output}`).join("\n") };
}

export async function windowsList(host: Host, ctx: Context): Promise<Result> {
  const category = ctx.options.category;
  const items = host.inventory.items.filter(i => !category || i.category === category);
  const units = [...windowsUnits(host), ...optionalWindowsUnits(host)];
  const findings = await reconcile(units.filter(u => items.some(i => i.id === u.id)), false);
  const rows = items.map(i => {
    const finding = findings.find(f => f.id === i.id);
    const pkg = toolCatalog.find(t => t.id === i.id);
    const status = !finding ? "unsupported" : finding.ok ? "installed" : finding.path || finding.code ? "failed" : "available";
    return { id: i.id, category: i.category, version: i.version, status, default: windowsIds.some(id => id === i.id),
      path: finding?.path, detail: finding?.detail ?? i.install.windows?.reason, ...(pkg ? { package: pkg.package, source: pkg.source } : {}) };
  });
  return { data: { edition: "windows", items: rows, ...(category === "promovaweb" ? { projects: otherProjects } : {}) },
    text: rows.map(r => `${r.id}  ${r.status}  ${r.detail}`).join("\n") };
}
