/** Contrato comum de WSL no Windows e QEMU no Omarchy para CLI, TUI e MCP. */
import type { Command, Options, OptionDefinition, Result } from "../core/cli/registry.ts";
import { AppError, classifyFsError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { ZodError } from "zod";
import { qemuAction } from "../virtualization/qemu.ts";
import { wslAction } from "../virtualization/wsl.ts";
import { virtualHost, type VirtualHost } from "../virtualization/host.ts";

export type VirtualProvider = "wsl" | "qemu";
type Entry = { description: string; args?: string[]; optional?: boolean; opts?: string[]; tty?: boolean };
const entries: Record<VirtualProvider, Record<string, Entry>> = {
  wsl: {
    doctor: { description: "Verifica o Windows e o backend WSL." },
    init: { description: "Habilita WSL 2 e cria ou adota o Debian.", args: ["nome"], optional: true },
    "distro list": { description: "Lista distribuições registradas ou imagens disponíveis.", opts: ["available"] },
    "distro install": { description: "Instala Debian ou adota a instância Debian indicada.", args: ["nome"] },
    "distro status": { description: "Consulta a inscrição e o estado do convidado.", args: ["nome"] },
    "distro start": { description: "Inicia a distribuição selecionada.", args: ["nome"] },
    "distro stop": { description: "Encerra a distribuição selecionada.", args: ["nome"] },
    "distro shell": { description: "Abre o terminal da distribuição.", args: ["nome"], tty: true },
    "distro provision": { description: "Prepara a Remote dentro do Debian.", args: ["nome"], opts: ["user", "ssh-key", "nopasswd"] },
    "distro export": { description: "Exporta a distribuição para um arquivo novo.", args: ["nome", "arquivo"] },
    "distro import": { description: "Importa um arquivo em uma nova inscrição WSL 2.", args: ["nome", "arquivo"], opts: ["dir"] },
    "distro remove": { description: "Apaga a distribuição e seus dados após confirmação.", args: ["nome"], opts: ["confirm"] },
  },
  qemu: {
    doctor: { description: "Verifica KVM, programas, memória e disco." },
    init: { description: "Instala os programas de virtualização e verifica o KVM." },
    "iso list": { description: "Lista as mídias Debian do cache." },
    "iso fetch": { description: "Obtém a netinst Debian e verifica assinatura e SHA-256.", args: ["debian"] },
    "vm list": { description: "Lista as definições ativas e o estado das VMs." },
    "vm status": { description: "Consulta o processo, a mídia, a porta SSH e o disco.", args: ["nome"] },
    "vm create": { description: "Cria uma definição com disco persistente.", args: ["nome"], opts: ["iso", "cpus", "memory", "disk", "ssh-port"] },
    "vm start": { description: "Inicia o QEMU com KVM e rede privada.", args: ["nome"] },
    "vm stop": { description: "Solicita o desligamento ACPI e confere a saída do processo.", args: ["nome"] },
    "vm eject": { description: "Retira a mídia da definição para o próximo boot.", args: ["nome"] },
    "vm console": { description: "Abre o console gráfico pelo socket privado.", args: ["nome"], tty: true },
    "vm provision": { description: "Verifica a identidade SSH e prepara a Remote no convidado.", args: ["nome"], opts: ["user", "host-key", "identity"] },
    "vm remove": { description: "Remove a definição e preserva o disco por padrão.", args: ["nome"], opts: ["confirm", "delete-disk"] },
  },
};
const flags = new Set(["available", "nopasswd", "delete-disk"]);
const labels: Record<string, string> = {
  available: "Consultar o catálogo online.", user: "Login Linux pessoal do convidado.", "ssh-key": "Chave pública do usuário ou seu arquivo.",
  nopasswd: "Solicitar sudo sem senha ao preparar a Remote.", confirm: "Nome exato do alvo da exclusão.",
  dir: "Pasta Windows de destino.", iso: "ID da ISO em cache.", cpus: "Quantidade de CPUs virtuais.", memory: "Memória, por exemplo 4G.",
  disk: "Capacidade do disco, por exemplo 30G.", "ssh-port": "Porta de loopback para SSH.", "delete-disk": "Apagar também o disco da VM.",
  "host-key": "Chave pública do host SSH conferida no console ou caminho do arquivo público.", identity: "Caminho local da identidade SSH.",
};
/** Recebe caminho relativo ao provedor e argumentos literais. MCP usa interactive=false. */
export async function executeVirtual(provider: VirtualProvider, path: string[], args: string[] = [], options: Options = {},
  context: { interactive?: boolean; host?: VirtualHost } = {}): Promise<Result> {
  if (!Object.hasOwn(entries, provider) || !Array.isArray(path) || !path.every(p => typeof p === "string" && /^[a-z]+$/.test(p))) throw error.usage("Caminho de virtualização inválido.");
  const action = path.join(" "), routes = entries[provider];
  if (!Object.hasOwn(routes, action)) throw error.usage("Ação de virtualização desconhecida.");
  const spec = routes[action]!, count = spec.args?.length ?? 0;
  if (!Array.isArray(args) || args.length > count || (!spec.optional && args.length < count) || !args.every(a => typeof a === "string" && a.length && !/[\x00-\x1f\x7f]/.test(a))) throw error.usage("Confira os argumentos de " + action + ".");
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) continue;
    if (!spec.opts?.includes(key)) throw error.usage("Opção inválida para " + action + ": --" + key);
    if (flags.has(key) ? typeof value !== "boolean" : typeof value !== "string" || !value.trim() || /[\x00-\x1f\x7f]/.test(value)) throw error.usage("Valor inválido para --" + key);
  }
  if (spec.tty && !context.interactive) throw error.noTty("Esta operação requer uma sessão interativa.");
  try {
    const host = context.host ?? virtualHost();
    const run = provider === "wsl" ? wslAction : qemuAction;
    const data = await run(host, action, args, options, context.interactive === true);
    return { data, text: JSON.stringify(data, null, 2) };
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof ZodError || err instanceof SyntaxError) throw error.config("Os dados do hospedeiro ou da definição estão inválidos.");
    throw classifyFsError(err, ExitCode.CONFIG, "Falha na operação de virtualização");
  }
}

function commands(provider: VirtualProvider): Command[] {
  const roots: Command[] = [];
  for (const [action, spec] of Object.entries(entries[provider])) {
    const path = action.split(" ");
    const leaf: Command = { name: path.at(-1)!, description: spec.description,
      arguments: spec.args?.map(name => ({ name, description: name, required: !spec.optional })),
      options: spec.opts?.map((k): OptionDefinition => ({ name: "--" + k, description: labels[k]!,
        ...(!flags.has(k) ? { argument: { name: k } } : {}) })),
      interactive: spec.tty,
      run: ctx => executeVirtual(provider, path, ctx.args,
        Object.fromEntries((spec.opts ?? []).map(k => [k, ctx.options[k]])),
        { interactive: ctx.interactive && !ctx.json && !ctx.mcpEdition }),
    };
    if (path.length === 1) { roots.push(leaf); continue; }
    const group = roots.find(cmd => cmd.name === path[0]);
    if (group) group.subcommands = [...group.subcommands!, leaf];
    else roots.push({ name: path[0]!, description: spec.description, subcommands: [leaf] });
  }
  return roots;
}
/** Registre as três raízes doctor, init e distro sob a edição WSL. */
export const wslCommands = commands("wsl");
/** Registre esta raiz exclusivamente na edição Omarchy. */
export const qemuCommand: Command = { name: "qemu", description: "Máquinas virtuais Debian no Omarchy.", subcommands: commands("qemu") };
