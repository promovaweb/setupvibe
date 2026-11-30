/** Adaptador de comandos para o registro central das edições macOS e Windows. */
import { hostname, userInfo } from "node:os";
import { writeFileSync } from "node:fs";
import { edition } from "../../shared/core/app/edition.ts";
import { manifest } from "../../shared/core/app/manifest.ts";
import { AppError, error } from "../../shared/core/app/errors.ts";
import { ExitCode } from "../../shared/core/app/exit-codes.ts";
import type { Context, Command, Result } from "../../shared/core/cli/registry.ts";
import { readAnswersFile, type AnswersFile } from "../../shared/auto/answers.ts";
import { DRY_RUN_OPTION, executePlan } from "../../shared/commands/execute.ts";
import { editionRefusal } from "../../shared/commands/edition.ts";
import { detectSystem } from "../../shared/system/detect.ts";
import { isRoot } from "../../shared/exec/runner.ts";
import type { Inventory } from "../../shared/inventory.ts";
import { acquireLock } from "../../shared/state/lock.ts";
import { readState, writeState } from "../../shared/state/store.ts";
import { mergeSelection, type SelectedItem } from "../../shared/ops/inventory-ops.ts";
import { windowsRepairSteps } from "../../shared/ops/windows-health.ts";
import { checked, localHost, reconcile, type Host, type NativeEdition, type Unit } from "./host.ts";
import { windowsIds } from "./catalog.ts";
import { windowsCheck, windowsList, windowsSelection } from "./windows-commands.ts";
import { inventoryCommands } from "../../shared/commands/inventory.ts";
import { windowsSkillCommand } from "./windows-skills.ts";
import { macosUnits } from "./macos.ts";
import { windowsUnits } from "./windows.ts";
import { nativeSshCommand } from "./ssh.ts";
export { windowsNativeCatalog } from "./catalog.ts";

const options = [DRY_RUN_OPTION,
  { name: "--non-interactive", description: "Executa sem diálogos." },
  { name: "--yes", description: "Confirma o preparo. Elevação exige --allow-elevation." },
  { name: "--allow-elevation", description: "Autoriza operações de sistema que exigem sudo ou UAC." },
];

function session(id: NativeEdition, ctx: Context) {
  const inventory = edition(id).inventory as Inventory;
  const detected = detectSystem([id]);
  const reason = editionRefusal(id, detected);
  if (reason) throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, reason, { edition: id, system: detected.id, arch: detected.arch });
  if (id === "macos" && isRoot()) throw new AppError(ExitCode.ROOT, "Abra o terminal como o usuário da sessão macOS.");
  return localHost(id, inventory, detected, ctx.interactive && !ctx.json && !ctx.options["non-interactive"], !!ctx.options["allow-elevation"]);
}

function gitUnits(host: Host, identity: AnswersFile["git"]): Unit[] {
  if (identity === undefined) return [];
  if (!identity || typeof identity !== "object" || Array.isArray(identity)) throw error.config("O campo git deve conter name ou email.");
  const units: Unit[] = [];
  for (const field of ["name", "email"] as const) {
    const value = identity[field];
    if (value === undefined) continue;
    if (typeof value !== "string" || !value.trim() || /[\r\n\0]/.test(value)) throw error.config(`Confira git.${field} no arquivo de respostas.`);
    const key = "user." + field;
    units.push({ id: "git-" + field, requires: ["git"], remedy: `Preencher ${key} quando ausente na configuração global.`,
      async inspect() {
        const git = host.which("git");
        if (!git) return { ok: false, detail: "Git ausente." };
        const r = await host.runner.exec({ argv: [git, "config", "--global", "--get", key] });
        if (r.code > 1) throw new Error(`Confira a configuração global de ${key}.`);
        return { ok: !r.code && !!r.stdout.trim(), detail: r.code ? "Campo ausente." : "Campo configurado." };
      },
      repair: () => checked(host, [host.which("git")!, "config", "--global", key, value]) });
  }
  return units;
}

/** Executa a política do host recebido. O registry seleciona e valida a sessão real. */
export async function runNativeHost(host: Host, ctx: Context, command: "init" | "install" | "auto" | "doctor"): Promise<Result> {
  const planFile = command === "auto" && typeof ctx.options.plan === "string" ? ctx.options.plan : undefined;
  const dry = !!ctx.options["dry-run"] || !!planFile;
  const apply = !dry && (command !== "doctor" || !!ctx.options.fix);
  let units = host.edition === "macos" ? macosUnits(host) : windowsUnits(host);
  let file: AnswersFile = {};
  try { if (typeof ctx.options.config === "string") file = readAnswersFile(ctx.options.config); }
  catch { throw error.config("Confira o arquivo JSON de respostas e retire as credenciais."); }
  if (command === "install" || command === "auto") units = windowsSelection(host, ctx, command, file);
  if (file.git) units.push(...gitUnits(host, file.git));
  const release = apply ? acquireLock() : undefined;
  if (apply && !release) throw new AppError(ExitCode.LOCKED, "Outro preparo está em andamento.");
  try {
    const config = apply ? readState<Record<string, unknown>>("config.json", {}) : {};
    const selection = apply ? readState<{ items?: SelectedItem[] }>("selection.json", {}) : {};
    const findings = await reconcile(units, apply, ctx.json && process.env.SETUPVIBE_VERBOSE !== "1" ? undefined : ctx.stderr);
    const pending = findings.filter(f => !f.ok);
    const code = !pending.length || dry ? ExitCode.SUCCESS : pending.find(f => f.code)?.code ?? ExitCode.PARTIAL;
    const target = { host: hostname(), user: userInfo().username, arch: host.arch, home: host.home };
    if (apply) {
      const items = findings.filter(f => f.ok && host.inventory.items.some(i => i.id === f.id)).map(f => {
        const item = host.inventory.items.find(i => i.id === f.id)!;
        const previous = selection.items?.find(i => i.id === f.id);
        return { id: f.id, version: item.version, status: "ok" as const, adopted: !f.changed && (previous?.adopted ?? !previous) };
      });
      writeState("selection.json", { ...selection, items: mergeSelection(selection.items ?? [], items) });
      const init = { done: !pending.length, at: new Date().toISOString(), version: manifest.version, system: host.edition,
        prerequisites: findings.filter(f => f.ok && host.inventory.items.some(i => i.id === f.id && i.initOnly)).map(f => f.id) };
      writeState("config.json", { ...config, edition: host.edition, system: host.edition, user: target.user,
        ...(command === "install" || command === "auto" && !windowsIds.every(id => units.some(u => u.id === id)) ? {} : { init }),
        nativeHost: { target, findings } });
    }
    const nextAction = pending[0]?.action;
    const steps = units.filter(u => findings.some(f => f.id === u.id && (!f.ok || f.changed)))
      .map(u => ({ id: u.id, description: u.remedy }));
    const data = { code, edition: host.edition, system: host.detected, target, dryRun: dry, ready: !pending.length,
      items: units.map(u => u.id).filter(id => host.inventory.items.some(i => i.id === id)), steps, findings, nextAction };
    if (planFile) writeFileSync(planFile, JSON.stringify(data, null, 2) + "\n");
    return { code, data,
      text: findings.map(f => `${f.ok ? "✓" : "·"} ${f.id}  ${f.detail}${f.action ? "\n  " + f.action : ""}`).join("\n") };
  } finally { release?.(); }
}

/** Substitui comandos homônimos. A edição macOS preserva install do catálogo compartilhado. */
export function nativeHostCommands(id: NativeEdition, get = (ctx: Context) => session(id, ctx)): Command[] {
  const commands: Command[] = [
    { name: "init", description: "Prepara a conta atual e verifica os componentes do kit nativo.",
      options: [...options, { name: "--config", argument: { name: "arquivo" }, description: "Respostas JSON com git.name e git.email opcionais." }],
      run: ctx => runNativeHost(get(ctx), ctx, "init") },
    { name: "doctor", description: "Consulta os executáveis, o ambiente e a conexão Tailscale.",
      options: [...options, { name: "--fix", description: "Aplica reparos suportados e verifica os resultados." },
        ...(id === "windows" ? [{ name: "--repair-windows", description: "Repara os componentes do Windows com DISM e SFC na sessão elevada." }] : [])],
      run: ctx => {
        const host = get(ctx);
        if (ctx.options["repair-windows"]) return executePlan(ctx, "windows-repair", windowsRepairSteps());
        return runNativeHost(host, ctx, "doctor");
      } },
    nativeSshCommand(get),
  ];
  if (id === "windows") commands.push(
    { name: "install", description: "Instala ou adota itens do catálogo Windows.",
      arguments: [{ name: "itens", required: true, variadic: true, description: "Itens do catálogo nativo." }],
      options, run: ctx => runNativeHost(get(ctx), ctx, "install") },
    { name: "list", description: "Consulta o kit e os CLIs opcionais no Windows.",
      options: [{ name: "--category", argument: { name: "categoria" }, description: "Filtra por categoria, como promovaweb." },
        { name: "--check", description: "Inclui o diagnóstico local dos itens." }], run: ctx => windowsList(get(ctx), ctx) },
    { name: "auto", description: "Prepara a seleção do Windows sem diálogos.",
      options: [...options,
        { name: "--config", argument: { name: "arquivo" }, description: "Usa as respostas de config export." },
        { name: "--plan", argument: { name: "arquivo" }, description: "Salva a prévia da seleção em JSON." },
        { name: "--profile", argument: { name: "perfil" }, description: "Começa com o kit essencial ou o perfil vazio none." },
        { name: "--only", argument: { name: "ids" }, description: "Acrescenta os IDs separados por vírgulas." },
        { name: "--exclude", argument: { name: "ids" }, description: "Retira os IDs separados por vírgulas." }],
      run: ctx => runNativeHost(get({ ...ctx, interactive: false }), ctx, "auto") },
    { name: "check", description: "Verifica a versão e o executável de cada item selecionado no Windows.",
      arguments: [{ name: "itens", variadic: true, description: "IDs do catálogo. O padrão usa a seleção salva ou o kit essencial." }],
      run: ctx => windowsCheck(get(ctx), ctx) },
    ...inventoryCommands.filter(c => c.name === "update" || c.name === "remove").map((c): Command => ({
      name: c.name, description: `${c.name} ainda está indisponível para o catálogo Windows.`,
      arguments: [{ name: "itens", variadic: true, description: "IDs do catálogo Windows." }], options: c.options,
      exitCodes: [ExitCode.UNSUPPORTED_SYSTEM], run: ctx => {
        get(ctx);
        const action = "Use o provedor de origem do item (WinGet, Chocolatey, recurso do Windows ou npm) e confira com setupvibe windows check.";
        throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, `A operação ${c.name} está indisponível no adaptador Windows. ${action}`,
          { edition: id, operation: c.name, items: ctx.args, reason: "unsupported-operation", nextAction: action });
      },
    })),
    windowsSkillCommand(get),
  );
  return commands;
}
