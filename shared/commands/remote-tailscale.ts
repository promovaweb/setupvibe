import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { activeSudoSecret, SUDO_SECRET_FLAGS } from "../exec/sudo-secret.ts";
import { collect, parseServe, runNetcheck } from "../tailscale/status.ts";
import { clientInstalled, detachedArgv, FUNNEL_PORTS, funnelInfo, listenerUrl, nodeState, planLine, readPrefs, runTailscale, serveConfig, serveEntries, setChanges, sudoRequired, tailscaleDeps, type ServeConfig } from "../tailscale/manage.ts";
import { DRY_RUN_OPTION } from "./execute.ts";
import { panelOff, panelOn, panelStatus } from "../tailscale/panel.ts";
import { tailscaleNetworkCommands } from "./tailscale-network.ts";

/** O QR e a URL temporária aparecem somente no terminal conectado. */
export async function loginWithQr(): Promise<number> {
  if (!Bun.which("tailscale")) throw error.notFound("Instale a base com setupvibe remote init.");
  const argv = ["tailscale", "up", "--qr", "--timeout=2m"];
  if (process.getuid?.() !== 0) argv.unshift("sudo", "--");
  return Bun.spawn(argv, { stdin: "inherit", stdout: "inherit", stderr: "inherit" }).exited;
}

/** Replaceable parts of the URL login, for tests: elevation of the argv, its stdin and how long to wait for the URL. */
export const tailscaleLoginDeps = {
  /**
   * Without root, sudo that never asks: a password prompt would hang a run
   * without a terminal. With the sudo password handed over by the service
   * (spec 0036), sudo reads it from stdin instead.
   */
  elevate: (argv: string[]): string[] => (process.getuid?.() === 0 ? argv : activeSudoSecret() !== undefined ? ["sudo", ...SUDO_SECRET_FLAGS, "--", ...argv] : ["sudo", "-n", "--", ...argv]),
  /** stdin of the elevated argv: the password line when sudo reads it, nothing otherwise. */
  input: (argv: string[]): string | undefined => {
    const secret = activeSudoSecret();
    return argv[0] === "sudo" && argv[1] === "-S" && secret !== undefined ? `${secret}\n` : undefined;
  },
  waitMs: 20_000,
};

/**
 * Starts the pairing without a QR and without waiting for the approval
 * (spec 0034, FR-007): runs `tailscale up --json`, reads the login URL the
 * client prints and stops the client. The pairing stays open in tailscaled,
 * so the URL works until it is approved or expires; the web draws the QR.
 * A connected device returns its state without a URL.
 */
export async function loginUrl(): Promise<{ auth_url?: string; state?: string }> {
  const argv = tailscaleLoginDeps.elevate([Bun.which("tailscale", { PATH: process.env.PATH ?? "" }) ?? "tailscale", "up", "--json", "--timeout=2m"]);
  const input = tailscaleLoginDeps.input(argv);
  const child = Bun.spawn(argv, { stdin: input === undefined ? "ignore" : new TextEncoder().encode(input), stdout: "pipe", stderr: "pipe" });
  let out = "";
  const found = (async () => {
    const decoder = new TextDecoder();
    for await (const chunk of child.stdout) {
      out += decoder.decode(chunk, { stream: true });
      const url = /"AuthURL"\s*:\s*"(https:\/\/[^"\s]+)"/.exec(out)?.[1];
      if (url) return { auth_url: url };
      if (/"BackendState"\s*:\s*"Running"/.test(out)) return { state: "Running" };
    }
    return undefined;
  })();
  const timer = Bun.sleep(tailscaleLoginDeps.waitMs).then(() => "timeout" as const);
  try {
    const result = await Promise.race([found, child.exited.then(async () => (await found) ?? ("exited" as const)), timer]);
    if (result && typeof result === "object") return result;
    if (result === "timeout") throw error.network("Tailscale did not print a login URL in time. Check tailscale status.");
    const stderr = (await new Response(child.stderr).text()).trim();
    if (/password is required|a terminal is required/i.test(stderr)) throw new AppError(ExitCode.SUDO_PASSWORD, "sudo asks for a password: run setupvibe remote tailscale login in a terminal, or allow sudo without a password.");
    throw error.config(stderr ? `Tailscale refused the login: ${stderr.split("\n").at(-1)}` : "Tailscale ended without a login URL. Check tailscale status.");
  } finally {
    child.kill();
  }
}

export function serveTarget(rawPath: unknown, rawPort?: unknown) {
  const path = String(rawPath ?? "/");
  if (!/^\/(?:[A-Za-z0-9_~-]+(?:\/[A-Za-z0-9_~-]+)*\/?)?$/.test(path)) throw error.usage("Informe uma rota como / ou /app.");
  if (rawPort === undefined) return { path };
  return { path, proxy: `http://127.0.0.1:${portOf(rawPort, "--port")}` };
}

/** A port between 1 and 65535, or a usage error naming the option. */
function portOf(raw: unknown, option: string): number {
  if (!/^\d{1,5}$/.test(String(raw)) || Number(raw) < 1 || Number(raw) > 65535) throw error.usage(`${option}: a porta deve estar entre 1 e 65535.`);
  return Number(raw);
}

/** Protocol and port of the address in the tailnet: HTTPS 443 by default, HTTP 80 with --http, TCP with --tcp and --listen. */
function listenerOf(ctx: Context) {
  const tcp = Boolean(ctx.options.tcp);
  if (tcp && ctx.options.http) throw error.usage("Escolha --http ou --tcp, não os dois.");
  if (tcp && ctx.options.path !== undefined) throw error.usage("--tcp encaminha a porta inteira e não usa --path.");
  if (tcp && ctx.options.listen === undefined) throw error.usage("Com --tcp informe a porta na tailnet com --listen.");
  const scheme = tcp ? "tcp" : ctx.options.http ? "http" : "https";
  const port = ctx.options.listen === undefined ? (scheme === "http" ? 80 : 443) : portOf(ctx.options.listen, "--listen");
  return { scheme, port, flag: `--${scheme}=${port}` } as const;
}

/** Host of a connected device, or the error that asks to connect it. */
async function connectedHost(): Promise<string> {
  if (!clientInstalled()) throw error.notFound("Instale o Tailscale com setupvibe <edição> init.");
  const node = await nodeState();
  if (node.state !== "Running" || !node.host) throw error.config("Conecte o dispositivo com setupvibe tailscale login.");
  return node.host;
}

/** sudoRequired of a plan, read from the operator of tailscaled. */
async function planSudo(): Promise<boolean> {
  const prefs = await tailscaleDeps.exec({ argv: ["tailscale", "debug", "prefs"], timeoutMs: 8000 }).catch(() => undefined);
  if (!prefs || prefs.code) return sudoRequired(undefined);
  try {
    return sudoRequired(JSON.parse(prefs.stdout));
  } catch {
    return sudoRequired(undefined);
  }
}

const plan = (id: string, description: string, args: string[], extra: Record<string, unknown> = {}) =>
  planSudo().then((sudo) => ({ data: { dryRun: true, steps: [{ id, description, commands: [planLine(args)] }], sudoRequired: sudo, argv: ["tailscale", ...args], ...extra }, text: `${description}\n${planLine(args)}` }));

async function changeServe(ctx: Context, add: boolean) {
  if (add && ctx.options.port === undefined) throw error.usage("Informe --port.");
  const listener = listenerOf(ctx);
  const tcp = listener.scheme === "tcp";
  if (!add && !tcp && !ctx.options.path) throw error.usage("Informe a rota com --path.");
  const local = add ? portOf(ctx.options.port, "--port") : undefined;
  const { path } = tcp ? { path: "" } : serveTarget(ctx.options.path, undefined);
  const target = local === undefined ? undefined : tcp ? `tcp://127.0.0.1:${local}` : `http://127.0.0.1:${local}`;
  const args = ["serve", "--bg", listener.flag, ...(tcp ? [] : ["--set-path=" + path]), target ?? "off"];
  if (ctx.options["dry-run"]) {
    const node = await nodeState();
    const url = node.host ? (tcp ? `tcp://${node.host}:${listener.port}` : listenerUrl(listener.scheme, node.host, listener.port, path)) : undefined;
    const description = add ? `Publish ${target} at ${url ?? `${listener.scheme} port ${listener.port}`} inside the tailnet` : `Stop publishing ${url ?? `${listener.scheme} port ${listener.port}${path}`}`;
    return plan(add ? "tailscale-serve-add" : "tailscale-serve-remove", description, args, url ? { url } : {});
  }
  const host = await connectedHost();
  const hp = `${host}:${listener.port}`;
  const url = tcp ? `tcp://${host}:${listener.port}` : listenerUrl(listener.scheme, host, listener.port, path);
  const read = (config: ServeConfig) => (tcp ? config.TCP?.[String(listener.port)]?.TCPForward : config.Web?.[hp]?.Handlers?.[path]?.Proxy);
  const wanted = tcp ? target?.replace(/^tcp:\/\//, "") : target;
  const config = await serveConfig();
  const current = read(config);
  if (add && config.AllowFunnel?.[hp]) throw error.config("Funnel está ativo neste endereço. Escolha um endereço privado antes de publicar.");
  if (add && (tcp ? config.Web?.[hp] : config.TCP?.[String(listener.port)]?.TCPForward)) throw error.config("A porta já atende outro protocolo na tailnet.");
  if (add && current && current !== wanted) throw error.config("A rota já tem outro destino.");
  if (add ? !current : current) {
    await runTailscale(args, ctx.interactive);
    const after = read(await serveConfig());
    if (add ? after !== wanted : Boolean(after)) throw error.config("O estado lido após a operação diverge da rota solicitada.");
  }
  return { data: { url, path, ...(target ? { proxy: target } : {}), scheme: listener.scheme, listen: listener.port, enabled: add }, text: `${add ? "Disponível" : "Removido"}: ${url}` };
}

/** Turns Funnel on or off for an HTTPS address already published (DEC-003). */
async function changeFunnel(ctx: Context, on: boolean) {
  const port = ctx.options.listen === undefined ? 443 : portOf(ctx.options.listen, "--listen");
  if (on && !(FUNNEL_PORTS as readonly number[]).includes(port)) throw error.usage(`O Funnel aceita só as portas ${FUNNEL_PORTS.join(", ")}.`);
  const node = await nodeState();
  const url = listenerUrl("https", node.host ?? "<host>", port);
  const dry = Boolean(ctx.options["dry-run"]);
  if (on && !dry && !ctx.options["confirm-public"]) throw error.usage(`Confirme com --confirm-public: ${url} (porta ${port}) fica aberto para qualquer pessoa na internet.`);
  if (!clientInstalled()) throw error.notFound("Instale o Tailscale com setupvibe <edição> init.");
  if (node.state !== "Running" || !node.host) throw error.config("Conecte o dispositivo com setupvibe tailscale login.");
  if (on && !node.funnelAllowed) throw error.config("O Funnel não está habilitado na tailnet: peça a quem administra a tailnet para liberar o atributo funnel na política de acesso.");
  const hp = `${node.host}:${port}`;
  const config = await serveConfig();
  const handlers = config.Web?.[hp]?.Handlers ?? {};
  const path = handlers["/"] ? "/" : Object.keys(handlers).sort()[0];
  const target = path === undefined ? undefined : handlers[path]?.Proxy ?? handlers[path]?.Path;
  if (path === undefined || !target) throw error.config(`Nenhum serviço publicado em ${url}. Publique antes com setupvibe tailscale serve add --listen ${port}.`);
  const args = [on ? "funnel" : "serve", "--bg", `--https=${port}`, `--set-path=${path}`, target];
  const effect = on ? `${url} fica aberto para qualquer pessoa na internet.` : `${url} volta a responder só dentro da tailnet.`;
  if (dry) return plan(on ? "tailscale-funnel-on" : "tailscale-funnel-off", on ? `Open ${url} to the internet` : `Close ${url} to the internet, keeping it in the tailnet`, args, { url, public: on, effect });
  if (Boolean(config.AllowFunnel?.[hp]) !== on) {
    await runTailscale(args, ctx.interactive);
    if (Boolean((await serveConfig()).AllowFunnel?.[hp]) !== on) throw error.config("O estado lido após a operação diverge do Funnel solicitado.");
  }
  return { data: { url, listen: port, public: on, effect }, text: effect };
}

/** Changes node settings with `tailscale set`, with before/after and the confirmation of the sensitive ones. */
async function changeSettings(ctx: Context) {
  const before = await readPrefs();
  const { argv, changes, reasons } = setChanges(ctx.options, before.settings);
  const dry = Boolean(ctx.options["dry-run"]);
  if (reasons.length && !dry && !ctx.options["confirm-sensitive"]) throw error.usage(`${reasons.join(" ")} Confirme com --confirm-sensitive.`);
  const description = changes.map((c) => `${c.option.slice(2)}: ${c.from || "(vazio)"} → ${c.to || "(vazio)"}`).join("; ");
  if (dry) return { data: { dryRun: true, changes, sensitive: reasons, steps: [{ id: "tailscale-set", description, commands: [planLine(argv)] }], sudoRequired: before.sudoRequired, argv: ["tailscale", ...argv] }, text: `${description}\n${planLine(argv)}` };
  await runTailscale(argv, ctx.interactive);
  const after = await readPrefs();
  const show = (v: unknown) => (typeof v === "boolean" ? (v ? "on" : "off") : Array.isArray(v) ? v.join(",") : String(v ?? ""));
  const diverged = changes.filter((c) => c.key !== "exitNode" && show(after.settings[c.key]) !== c.to);
  if (diverged.length) throw error.config(`O estado lido após a operação diverge em: ${diverged.map((c) => c.option).join(", ")}.`);
  return { data: { changes, settings: after.settings }, text: description };
}

const DISCONNECT_WARNING = "o acesso a esta máquina pela tailnet cai, inclusive a web, o SSH e os serviços publicados, se você está conectado por ela.";

/** up, down and logout: down and logout warn that the tailnet access drops and can wait a few seconds (DEC-005). */
async function changeSession(ctx: Context, action: "up" | "down" | "logout") {
  const dry = Boolean(ctx.options["dry-run"]);
  const after = ctx.options.after === undefined ? undefined : Number(ctx.options.after);
  if (after !== undefined && (!Number.isInteger(after) || after < 1 || after > 60)) throw error.usage("--after aceita de 1 a 60 segundos.");
  if (action !== "up" && !dry && !ctx.options["confirm-disconnect"]) throw error.usage(`Ao ${action === "down" ? "desconectar" : "sair"}, ${DISCONNECT_WARNING} Confirme com --confirm-disconnect.`);
  if (!clientInstalled()) throw error.notFound("Instale o Tailscale com setupvibe <edição> init.");
  const description = action === "up" ? "Connect this machine to the tailnet" : action === "down" ? "Disconnect this machine from the tailnet" : "Sign this machine out of the tailnet";
  if (dry) return plan(`tailscale-${action}`, after ? `${description} in ${after} s` : description, [action], action === "up" ? {} : { warning: DISCONNECT_WARNING, ...(after ? { after } : {}) });
  if (after !== undefined && action !== "up") {
    const needs = await planSudo();
    if (needs) {
      const blocked = tailscaleDeps.ensureSudo(ctx.interactive);
      if (blocked) throw new AppError(ExitCode.SUDO_PASSWORD, `${blocked} Ou libere seu usuário uma vez com: sudo tailscale set --operator=$USER`);
    }
    tailscaleDeps.detach(detachedArgv([action], after, needs));
    return { data: { scheduled: true, after, action }, text: `${description} em ${after} s.` };
  }
  await runTailscale([action], ctx.interactive, 60_000);
  return { data: { action, state: (await nodeState()).state }, text: description };
}

const pathOption = { name: "--path", argument: { name: "path" }, description: "Path of the service in the address, such as / or /app (HTTP and HTTPS)." };
const httpOption = { name: "--http", description: "Use HTTP inside the tailnet (port 80 by default). The default is HTTPS on port 443." };
const tcpOption = { name: "--tcp", description: "Forward a whole TCP port (databases, SSH, other protocols); needs --listen and does not use --path." };
const listenOption = { name: "--listen", argument: { name: "port" }, description: "Port of the address in the tailnet: 443 for HTTPS and 80 for HTTP by default; required with --tcp." };
const funnelListen = { name: "--listen", argument: { name: "port", values: ["443", "8443", "10000"] }, description: "HTTPS port of the published address (443, 8443 or 10000). Default: 443." };
const confirmDisconnect = { name: "--confirm-disconnect", description: "Confirm that the tailnet access to this machine drops (web, SSH and published services)." };
const afterOption = { name: "--after", argument: { name: "seconds" }, description: "Wait this many seconds (1 to 60) in the background before running, so the answer arrives before the tailnet drops." };
const onOff = (name: string, description: string) => ({ name, argument: { name: "on|off", values: ["on", "off"] }, description });
const WRITE_CODES = [ExitCode.USAGE, ExitCode.CONFIG, ExitCode.NOT_FOUND, ExitCode.SUDO_PASSWORD];

export const remoteTailscaleCommand: Command = {
  name: "tailscale", description: "Tailnet connection, private services, Funnel and node settings.",
  subcommands: [
    { name: "status", exitCodes: [ExitCode.CONFIG, ExitCode.NOT_FOUND], description: "Consulta o estado do dispositivo.", run: async () => {
      const { installed, state, health, serve, error: failure } = await collect();
      return { code: !installed ? ExitCode.NOT_FOUND : failure ? ExitCode.CONFIG : ExitCode.SUCCESS, data: { installed, state, health, serve }, text: state || "Confira o cliente e o serviço tailscaled." };
    } },
    { name: "netcheck", exitCodes: [ExitCode.NETWORK_OR_API], description: "Verifica a conectividade com a tailnet.", run: async () => {
      const data = await runNetcheck();
      return { code: data ? ExitCode.SUCCESS : ExitCode.NETWORK_OR_API, data, text: data ? JSON.stringify(data, null, 2) : "Sem diagnóstico de conectividade." };
    } },
    { name: "login", exitCodes: [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.NOT_FOUND, ExitCode.SUDO_PASSWORD], description: "Abre o pareamento com URL e QR no terminal.", options: [{ name: "--url-only", description: "Start the pairing and return only the login URL, without QR and without waiting for the approval (used by the web)." }], run: async ctx => {
      const { state, installed } = await collect();
      if (!installed) throw error.notFound("Instale o Tailscale com setupvibe <edição> init.");
      if (ctx.options["url-only"]) {
        if (state === "Running") return { data: { state, next: "Dispositivo conectado." }, text: "Dispositivo conectado." };
        const answer = await loginUrl();
        return answer.auth_url ? { data: { auth_url: answer.auth_url }, text: answer.auth_url } : { data: { state: answer.state }, text: "Dispositivo conectado." };
      }
      if (state === "Running" || state === "NeedsMachineAuth" || !ctx.interactive || ctx.json) {
        const next = state === "Running" ? "Dispositivo conectado." : state === "NeedsMachineAuth" ? "Aguardando aprovação na tailnet." : "Em uma sessão SSH com terminal, execute setupvibe tailscale login.";
        return { data: { state, next }, text: next };
      }
      if (await loginWithQr()) throw error.config("Pareamento interrompido ou pendente. Consulte tailscale status.");
      return { data: { state: (await collect()).state }, text: "Pareamento solicitado." };
    } },
    { name: "serve", description: "Publica serviços locais dentro da tailnet com Tailscale Serve.", subcommands: [
      { name: "list", exitCodes: [ExitCode.CONFIG], description: "Lista os serviços publicados.", run: async () => {
        const config = await serveConfig();
        const routes = parseServe(JSON.stringify(config));
        const services = serveEntries(config, (await nodeState()).host);
        return { data: { services, routes }, text: services.map((s) => `${s.url} → ${s.target}${s.funnel ? " (Funnel)" : ""}`).join("\n") || "Nenhum serviço publicado." };
      } },
      { name: "add", exitCodes: WRITE_CODES, description: "Publica uma porta local num endereço da tailnet.", options: [{ name: "--port", required: true, argument: { name: "port" }, description: "Local port of the service on 127.0.0.1." }, pathOption, httpOption, tcpOption, listenOption, DRY_RUN_OPTION], run: ctx => changeServe(ctx, true) },
      { name: "remove", exitCodes: WRITE_CODES, description: "Deixa de publicar o endereço indicado.", options: [pathOption, httpOption, tcpOption, listenOption, DRY_RUN_OPTION], run: ctx => changeServe(ctx, false) },
    ] },
    { name: "funnel", description: "Abre um endereço publicado para a internet com Tailscale Funnel.", subcommands: [
      { name: "list", exitCodes: [ExitCode.CONFIG], description: "Mostra se a tailnet permite o Funnel e quais endereços estão abertos.", run: async () => {
        const data = funnelInfo(await serveConfig(), await nodeState());
        const text = [data.available ? "Funnel habilitado na tailnet." : "Funnel não está habilitado na tailnet.", ...data.listeners.map((l) => `${l.url} ${l.enabled ? "aberto na internet" : "só na tailnet"}`)].join("\n");
        return { data, text };
      } },
      { name: "on", exitCodes: WRITE_CODES, description: "Abre um endereço HTTPS publicado para qualquer pessoa na internet.", options: [funnelListen, { name: "--confirm-public", description: "Confirm that the address becomes public on the internet." }, DRY_RUN_OPTION], run: ctx => changeFunnel(ctx, true) },
      { name: "off", exitCodes: WRITE_CODES, description: "Fecha o endereço para a internet e mantém o serviço na tailnet.", options: [funnelListen, DRY_RUN_OPTION], run: ctx => changeFunnel(ctx, false) },
    ] },
    { name: "panel", description: "Publica o painel do SetupVibe pelo nome da máquina na tailnet com Tailscale Serve (spec 0054).", subcommands: [
      { name: "status", description: "Mostra se o painel está publicado, o endereço, o destino local e o que impede ligar.", run: async () => {
        const status = await panelStatus();
        return { data: status, text: status.enabled ? `Ligado: ${status.url} → ${status.target}${status.aligned ? "" : ` (aponta para ${status.misaligned?.current}; ligue de novo para corrigir)`}` : `Desligado${status.url ? `: ${status.url} → ${status.target}` : ""}${status.impediments.length ? "\n" + status.impediments.map((i) => `! ${i.message} ${i.next}`).join("\n") : ""}` };
      } },
      { name: "on", exitCodes: WRITE_CODES, description: "Publica o painel em HTTPS 443 dentro da tailnet, sem Funnel; corrige a porta quando ela mudou.", options: [{ name: "--replace", description: "Replace another target already published at the address (HTTPS 443, path /)." }, DRY_RUN_OPTION], run: (ctx) => panelOn({ replace: Boolean(ctx.options.replace), dryRun: Boolean(ctx.options["dry-run"]), interactive: ctx.interactive, sudoRequired: planSudo }) },
      { name: "off", exitCodes: WRITE_CODES, description: "Deixa de publicar o painel e mantém os outros endereços do Serve.", options: [DRY_RUN_OPTION], run: (ctx) => panelOff({ dryRun: Boolean(ctx.options["dry-run"]), interactive: ctx.interactive, sudoRequired: planSudo }) },
    ] },
    { name: "prefs", exitCodes: [ExitCode.CONFIG], description: "Mostra as configurações do nó, sem chaves nem segredos.", run: async () => {
      const data = await readPrefs();
      const s = data.settings;
      return { data, text: Object.entries(s).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(",") || "-" : typeof v === "boolean" ? (v ? "on" : "off") : v || "-"}`).join("\n") };
    } },
    { name: "set", exitCodes: WRITE_CODES, description: "Muda configurações do nó com tailscale set, com antes e depois.", options: [
      onOff("--accept-routes", "Accept the subnet routes other machines offer."),
      onOff("--accept-dns", "Use the DNS settings of the tailnet (MagicDNS)."),
      onOff("--advertise-exit-node", "Offer this machine as exit node (sensitive)."),
      { name: "--exit-node", argument: { name: "name|ip|off" }, description: "Send the internet traffic through this exit node; off stops (sensitive)." },
      onOff("--exit-node-allow-lan", "Keep the local network reachable while using an exit node."),
      onOff("--ssh", "Run the Tailscale SSH server (off is sensitive)."),
      onOff("--shields-up", "Refuse every incoming connection from the tailnet (on is sensitive)."),
      { name: "--hostname", argument: { name: "name" }, description: "Name of this machine in the tailnet." },
      { name: "--advertise-routes", argument: { name: "cidrs|off" }, description: "Subnet routes this machine offers, separated by commas; off stops." },
      onOff("--auto-update", "Let the client update itself."),
      { name: "--confirm-sensitive", description: "Confirm a sensitive change: exit node, shields up or turning SSH off." },
      DRY_RUN_OPTION,
    ], run: ctx => changeSettings(ctx) },
    { name: "up", exitCodes: WRITE_CODES, description: "Conecta esta máquina à tailnet com as configurações salvas.", options: [DRY_RUN_OPTION], run: ctx => changeSession(ctx, "up") },
    { name: "down", exitCodes: WRITE_CODES, description: "Desconecta esta máquina da tailnet sem sair da conta.", options: [confirmDisconnect, afterOption, DRY_RUN_OPTION], run: ctx => changeSession(ctx, "down") },
    { name: "logout", exitCodes: WRITE_CODES, description: "Sai da tailnet; a máquina precisa de um novo login.", options: [confirmDisconnect, afterOption, DRY_RUN_OPTION], run: ctx => changeSession(ctx, "logout") },
    // Spec 0117: the one credential, the tag, the enrollment, the entry key and the machines of the tailnet.
    ...tailscaleNetworkCommands,
  ],
};
