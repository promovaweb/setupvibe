import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { realRunner } from "../exec/runner.ts";
import { activeSudoSecret, SUDO_SECRET_FLAGS } from "../exec/sudo-secret.ts";
import { collect, parseServe, runNetcheck } from "../tailscale/status.ts";
import { DRY_RUN_OPTION, ensureSudo } from "./execute.ts";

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

type ServeConfig = {
  Web?: Record<string, { Handlers?: Record<string, { Proxy?: string }> }>;
  AllowFunnel?: Record<string, boolean>;
};

async function serveConfig(): Promise<ServeConfig> {
  const result = await realRunner().exec({ argv: ["tailscale", "serve", "status", "--json"], timeoutMs: 8000 });
  if (result.code) throw error.config("Não foi possível consultar Tailscale Serve.");
  return JSON.parse(result.stdout) ?? {};
}

export function serveTarget(rawPath: unknown, rawPort?: unknown) {
  const path = String(rawPath ?? "/");
  if (!/^\/(?:[A-Za-z0-9_~-]+(?:\/[A-Za-z0-9_~-]+)*\/?)?$/.test(path)) throw error.usage("Informe uma rota como / ou /app.");
  if (rawPort === undefined) return { path };
  if (!/^\d{1,5}$/.test(String(rawPort)) || Number(rawPort) < 1 || Number(rawPort) > 65535) throw error.usage("A porta deve estar entre 1 e 65535.");
  return { path, proxy: `http://127.0.0.1:${Number(rawPort)}` };
}

async function changeServe(ctx: Context, add: boolean) {
  if (add && ctx.options.port === undefined) throw error.usage("Informe --port.");
  if (!add && !ctx.options.path) throw error.usage("Informe a rota com --path.");
  const { path, proxy } = serveTarget(ctx.options.path, add ? ctx.options.port : undefined);
  const listener = ctx.options.http ? { flag: "--http=80", scheme: "http", port: 80 } : { flag: "--https=443", scheme: "https", port: 443 };
  const argv = ["tailscale", "serve", "--bg", listener.flag, "--set-path=" + path, proxy ?? "off"];
  if (ctx.options["dry-run"]) return { data: { argv }, text: argv.join(" ") };
  const status = await collect();
  const dns = status.self?.dnsName.replace(/\.$/, "");
  if (status.state !== "Running" || !dns) throw error.config("Conecte o dispositivo com setupvibe remote tailscale login.");
  const server = dns + ":" + listener.port;
  const config = await serveConfig();
  const url = listener.scheme + "://" + dns + path;
  const current = config.Web?.[server]?.Handlers?.[path];
  if (add && config.AllowFunnel?.[server]) throw error.config("Funnel está ativo neste endereço. Escolha um endereço privado antes de publicar.");
  if (add && current && current.Proxy !== proxy) throw error.config("A rota já tem outro destino.");
  if (add ? !current : current) {
    const runner = realRunner();
    let result = await runner.exec({ argv, timeoutMs: 15000 });
    if (result.code && /access denied|permission denied|requires root/i.test(result.stderr)) {
      const blocked = ensureSudo(ctx.interactive);
      if (blocked) throw error.permission(blocked);
      result = await runner.exec({ argv, sudo: true, timeoutMs: 15000 });
    }
    if (result.code) throw error.config("Tailscale recusou a alteração. Confira as permissões de Serve e o HTTPS da tailnet.");
    const after = (await serveConfig()).Web?.[server]?.Handlers?.[path];
    if (add ? after?.Proxy !== proxy : Boolean(after)) throw error.config("O estado lido após a operação diverge da rota solicitada.");
  }
  return { data: { url, path, ...(proxy ? { proxy } : {}), enabled: add }, text: `${add ? "Disponível" : "Removido"}: ${url}` };
}

const pathOption = { name: "--path", argument: { name: "rota" }, description: "Rota privada do serviço." };
const httpOption = { name: "--http", description: "Usar HTTP na porta 80 dentro da tailnet. O padrão é HTTPS na porta 443." };
export const remoteTailscaleCommand: Command = {
  name: "tailscale", description: "Tailnet connection and private services.",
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
      if (!installed) throw error.notFound("Execute setupvibe remote init.");
      if (ctx.options["url-only"]) {
        if (state === "Running") return { data: { state, next: "Dispositivo conectado." }, text: "Dispositivo conectado." };
        const answer = await loginUrl();
        return answer.auth_url ? { data: { auth_url: answer.auth_url }, text: answer.auth_url } : { data: { state: answer.state }, text: "Dispositivo conectado." };
      }
      if (state === "Running" || state === "NeedsMachineAuth" || !ctx.interactive || ctx.json) {
        const next = state === "Running" ? "Dispositivo conectado." : state === "NeedsMachineAuth" ? "Aguardando aprovação na tailnet." : "Em uma sessão SSH com terminal, execute setupvibe remote tailscale login.";
        return { data: { state, next }, text: next };
      }
      if (await loginWithQr()) throw error.config("Pareamento interrompido ou pendente. Consulte tailscale status.");
      return { data: { state: (await collect()).state }, text: "Pareamento solicitado." };
    } },
    { name: "serve", description: "Gerencia rotas privadas para serviços locais.", subcommands: [
      { name: "list", exitCodes: [ExitCode.CONFIG], description: "Lista as rotas publicadas.", run: async () => {
        const routes = parseServe(JSON.stringify(await serveConfig()));
        return { data: { routes }, text: routes.join("\n") || "Nenhum serviço publicado." };
      } },
      { name: "add", exitCodes: [ExitCode.CONFIG, ExitCode.PERMISSION], description: "Encaminha uma rota privada a uma porta local.", options: [pathOption, httpOption, { name: "--port", required: true, argument: { name: "porta" }, description: "Porta HTTP no loopback." }, DRY_RUN_OPTION], run: ctx => changeServe(ctx, true) },
      { name: "remove", exitCodes: [ExitCode.CONFIG, ExitCode.PERMISSION], description: "Remove a rota indicada.", options: [{ ...pathOption, required: true }, httpOption, DRY_RUN_OPTION], run: ctx => changeServe(ctx, false) },
    ] },
  ],
};
