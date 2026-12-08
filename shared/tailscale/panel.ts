/**
 * Painel no Tailscale (spec 0054): publica o serviço do SetupVibe pelo nome
 * da máquina na tailnet (`https://<máquina>.<tailnet>.ts.net/`) com o
 * Tailscale Serve, só dentro da tailnet.
 *
 * A leitura (`panelStatus`) junta o estado do cliente (`status --json`), o
 * Serve (`serve status --json`), o endereço do serviço e o registro do que o
 * SetupVibe publicou (`tailscale-panel.json` no diretório de estado). Ela
 * nunca escreve. A escrita (`panelOn`, `panelOff`) passa pelo gerenciador da
 * spec 0049 (`runTailscale`), com a mesma regra de permissão e sudo.
 *
 * Regras (DEC-001 a DEC-004):
 * - destino `http://127.0.0.1:<porta>` quando o serviço escuta em todas as
 *   interfaces ou no loopback, e `http://<host>:<porta>` num IP específico;
 * - o Painel é a entrada registrada, quando ela ainda existe no Serve, ou a
 *   primeira entrada privada que já aponta para o serviço;
 * - outro destino em HTTPS 443 `/` é conflito e só cai com `--replace`;
 * - Funnel aberto no endereço impede sempre: o painel nunca fica público;
 * - porta do serviço mudada deixa a entrada desalinhada; `on` a corrige.
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { ensureStateDirs, statePath } from "../state/store.ts";
import { effectiveServiceAddress, serviceLockOwner } from "../service/server.ts";
import { clientInstalled, listenerUrl, parseNodeState, planLine, runTailscale, serveConfig, serveEntries, tailscaleDeps, type ServeConfig, type ServeEntry } from "./manage.ts";

/** Partes substituíveis nos testes: o endereço do serviço e se ele está rodando. */
export const panelDeps = {
  address: (): { host: string; port: number } => effectiveServiceAddress().address,
  running: (): boolean => serviceLockOwner() !== undefined,
};

/** Códigos dos impedimentos, na ordem em que a pessoa resolve. */
export type PanelImpedimentCode = "not_installed" | "not_connected" | "https_off" | "service_down" | "funnel_open" | "conflict";

export interface PanelImpediment {
  code: PanelImpedimentCode;
  message: string;
  next: string;
}

/** A entrada do Serve que é o Painel. */
export interface PanelEntry {
  listen: number;
  path: string;
  target: string;
  scheme: "https" | "http";
}

/** Leitura do Painel (FR-001). */
export interface PanelStatus {
  enabled: boolean;
  url?: string;
  host?: string;
  target: string;
  port: number;
  aligned: boolean;
  entry?: PanelEntry;
  /** Destino antigo quando a porta do serviço mudou (DEC-004). */
  misaligned?: { current: string; wanted: string };
  conflict?: { target: string };
  impediments: PanelImpediment[];
}

/** O que o SetupVibe publicou, para reconhecer a entrada depois de mudar a porta. */
interface PanelRecord {
  host: string;
  listen: number;
  path: string;
  target: string;
  at: string;
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);
const ANY = new Set(["0.0.0.0", "::", ""]);

/** Destino local do serviço (DEC-001). */
export function panelTarget(address: { host: string; port: number }): string {
  const host = ANY.has(address.host) || LOOPBACK.has(address.host) ? "127.0.0.1" : address.host.includes(":") ? `[${address.host}]` : address.host;
  return `http://${host}:${address.port}`;
}

/** Whether a proxy target reaches the service at this address. */
function reachesService(target: string, address: { host: string; port: number }): boolean {
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    return false;
  }
  if (Number(url.port || (url.protocol === "https:" ? 443 : 80)) !== address.port) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return LOOPBACK.has(host) || host === address.host.replace(/^\[|\]$/g, "");
}

const recordPath = () => statePath("tailscale-panel.json");

function readRecord(): PanelRecord | undefined {
  try {
    if (!existsSync(recordPath())) return undefined;
    const value = JSON.parse(readFileSync(recordPath(), "utf8")) as PanelRecord;
    return typeof value.listen === "number" && typeof value.path === "string" ? value : undefined;
  } catch {
    return undefined;
  }
}

function writeRecord(record: PanelRecord): void {
  ensureStateDirs();
  writeFileSync(recordPath(), `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
}

function dropRecord(): void {
  rmSync(recordPath(), { force: true });
}

/** `status --json` do cliente, ou undefined quando ele falta ou recusa. */
async function readStatus(): Promise<Record<string, any> | undefined> {
  try {
    const result = await tailscaleDeps.exec({ argv: ["tailscale", "status", "--json"], timeoutMs: 8000 });
    return result.code ? undefined : (JSON.parse(result.stdout) as Record<string, any>);
  } catch {
    return undefined;
  }
}

/** Whether the tailnet issues HTTPS certificates for this machine (MagicDNS and HTTPS on). */
function httpsOn(status: Record<string, any>): boolean {
  const self = (status.Self ?? {}) as Record<string, any>;
  const caps = [...(Array.isArray(self.Capabilities) ? self.Capabilities : []), ...Object.keys(self.CapMap ?? {})].map(String);
  return (Array.isArray(status.CertDomains) && status.CertDomains.length > 0) || caps.includes("https");
}

const IMPEDIMENT: Record<PanelImpedimentCode, (extra: string) => Omit<PanelImpediment, "code">> = {
  not_installed: () => ({ message: "O Tailscale não está instalado nesta máquina.", next: "Instale com setupvibe <edição> init." }),
  not_connected: () => ({ message: "O Tailscale não está conectado à tailnet.", next: "Conecte com setupvibe <edição> tailscale login." }),
  https_off: () => ({ message: "A tailnet não emite certificados HTTPS para esta máquina: MagicDNS ou HTTPS está desligado.", next: "Ative MagicDNS e HTTPS Certificates em login.tailscale.com/admin/dns." }),
  service_down: () => ({ message: "O serviço do SetupVibe não está rodando, então não há painel para publicar.", next: "Instale e inicie o serviço com setupvibe <edição> service install." }),
  funnel_open: (url) => ({ message: `O Funnel está aberto em ${url}: o painel nunca é publicado num endereço aberto para a internet.`, next: "Feche o Funnel com setupvibe <edição> tailscale funnel off ou use a visão Funnel." }),
  conflict: (target) => ({ message: `O endereço já atende outro destino: ${target}.`, next: "Substitua o destino com --replace (Substituir na web e na TUI) ou libere o endereço na visão Serviços." }),
};

const impediment = (code: PanelImpedimentCode, extra = ""): PanelImpediment => ({ code, ...IMPEDIMENT[code](extra) });

/** Pure part of the read: the Serve config, the node, the address and the record. */
export function readPanel(input: { installed: boolean; status?: Record<string, any>; config: ServeConfig; address: { host: string; port: number }; running: boolean; record?: PanelRecord }): PanelStatus {
  const { address, config, record } = input;
  const target = panelTarget(address);
  const impediments: PanelImpediment[] = [];
  if (!input.installed) return { enabled: false, target, port: address.port, aligned: true, impediments: [impediment("not_installed")] };
  const node = parseNodeState(input.status ?? {});
  const host = node.host;
  if (node.state !== "Running" || !host) impediments.push(impediment("not_connected"));
  else if (!httpsOn(input.status ?? {})) impediments.push(impediment("https_off"));
  if (!input.running) impediments.push(impediment("service_down"));

  const web = serveEntries(config, host ?? "").filter((e): e is ServeEntry & { scheme: "https" | "http" } => !e.service && e.scheme !== "tcp");
  const recorded = record ? web.find((e) => e.port === record.listen && e.path === record.path && (!host || e.host === host)) : undefined;
  const found = recorded ?? web.find((e) => !e.funnel && reachesService(e.target, address));
  const entry = found ? { listen: found.port, path: found.path, target: found.target, scheme: found.scheme } : undefined;
  const aligned = !entry || reachesService(entry.target, address);

  let conflict: { target: string } | undefined;
  if (host) {
    const hp = `${host}:443`;
    const isPanel = entry?.listen === 443 && entry.path === "/";
    const slot = config.Web?.[hp]?.Handlers?.["/"];
    const slotTarget = slot ? slot.Proxy ?? slot.Path ?? slot.Text ?? "?" : config.TCP?.["443"]?.TCPForward ? `tcp://${config.TCP["443"].TCPForward}` : undefined;
    if (config.AllowFunnel?.[hp] && (!entry || isPanel)) impediments.push(impediment("funnel_open", listenerUrl("https", host, 443)));
    if (!entry && slotTarget && slotTarget !== target) {
      conflict = { target: slotTarget };
      impediments.push(impediment("conflict", slotTarget));
    }
  }
  const url = entry && host ? listenerUrl(entry.scheme, host, entry.listen, entry.path) : host ? listenerUrl("https", host, 443) : undefined;
  return {
    enabled: Boolean(entry),
    ...(url ? { url } : {}),
    ...(host ? { host } : {}),
    target,
    port: address.port,
    aligned,
    ...(entry ? { entry } : {}),
    ...(entry && !aligned ? { misaligned: { current: entry.target, wanted: target } } : {}),
    ...(conflict ? { conflict } : {}),
    impediments,
  };
}

/** Reads the panel; never writes (FR-001). */
export async function panelStatus(): Promise<PanelStatus> {
  const installed = clientInstalled();
  const [status, config] = installed ? await Promise.all([readStatus(), serveConfig().catch(() => ({}) as ServeConfig)]) : [undefined, {} as ServeConfig];
  return readPanel({ installed, status, config, address: panelDeps.address(), running: panelDeps.running(), record: readRecord() });
}

/** Exit code of an impediment that blocks a write. */
function blocking(status: PanelStatus, replace: boolean): AppError | undefined {
  for (const item of status.impediments) {
    if (item.code === "conflict" && replace) continue;
    const text = `${item.message} ${item.next}`;
    if (item.code === "not_installed") return new AppError(ExitCode.NOT_FOUND, text);
    if (item.code === "conflict") return error.usage(`${item.message} Confirme a substituição com --replace.`);
    return error.config(text);
  }
  return undefined;
}

/** argv do Serve para uma entrada: `--https` ou `--http` com a porta e o caminho. */
const serveArgs = (entry: Pick<PanelEntry, "listen" | "path" | "scheme">, target: string) => ["serve", "--bg", `--${entry.scheme}=${entry.listen}`, `--set-path=${entry.path}`, target];

/** The handler at an entry after a write, read again from Serve. */
async function handlerAfter(host: string, entry: Pick<PanelEntry, "listen" | "path">): Promise<string | undefined> {
  const handler = (await serveConfig()).Web?.[`${host}:${entry.listen}`]?.Handlers?.[entry.path];
  return handler ? handler.Proxy ?? handler.Path : undefined;
}

/** `tailscale panel on` (FR-002): plano com `dryRun`, ou a escrita conferida. */
export async function panelOn(options: { replace?: boolean; dryRun?: boolean; interactive?: boolean; sudoRequired?: () => Promise<boolean> }) {
  const status = await panelStatus();
  const refused = blocking(status, Boolean(options.replace));
  if (refused) throw refused;
  const slot: PanelEntry = status.entry ?? { listen: 443, path: "/", target: status.target, scheme: "https" };
  const args = serveArgs(slot, status.target);
  const url = status.url!;
  const description = status.misaligned
    ? `Apontar o painel em ${url} para ${status.target} (antes ${status.misaligned.current})`
    : status.conflict
      ? `Publicar o painel em ${url}, substituindo ${status.conflict.target}`
      : `Publicar o painel em ${url} dentro da tailnet, encaminhando para ${status.target}`;
  if (options.dryRun) {
    const sudo = options.sudoRequired ? await options.sudoRequired() : false;
    return { data: { dryRun: true, steps: [{ id: "tailscale-panel-on", description, commands: [planLine(args)] }], sudoRequired: sudo, argv: ["tailscale", ...args], url, target: status.target, ...(status.conflict ? { replaces: status.conflict.target } : {}), changed: !(status.enabled && status.aligned) }, text: `${description}\n${planLine(args)}` };
  }
  if (!(status.enabled && status.aligned)) {
    await runTailscale(args, Boolean(options.interactive));
    if ((await handlerAfter(status.host!, slot)) !== status.target) throw error.config("O estado lido após a operação diverge do painel solicitado.");
  }
  writeRecord({ host: status.host!, listen: slot.listen, path: slot.path, target: status.target, at: new Date().toISOString() });
  return { data: { enabled: true, url, target: status.target, port: status.port, listen: slot.listen, path: slot.path }, text: `Painel disponível na tailnet: ${url}` };
}

/** `tailscale panel off` (FR-003): remove só a entrada do Painel. */
export async function panelOff(options: { dryRun?: boolean; interactive?: boolean; sudoRequired?: () => Promise<boolean> }) {
  const status = await panelStatus();
  if (!status.enabled || !status.entry || !status.host) {
    if (!options.dryRun) dropRecord();
    return { data: { enabled: false, ...(options.dryRun ? { dryRun: true, steps: [], changed: false } : {}) }, text: "O painel já não está publicado na tailnet." };
  }
  const args = serveArgs(status.entry, "off");
  const description = `Deixar de publicar o painel em ${status.url}; os outros endereços continuam`;
  if (options.dryRun) {
    const sudo = options.sudoRequired ? await options.sudoRequired() : false;
    return { data: { dryRun: true, steps: [{ id: "tailscale-panel-off", description, commands: [planLine(args)] }], sudoRequired: sudo, argv: ["tailscale", ...args], url: status.url, changed: true }, text: `${description}\n${planLine(args)}` };
  }
  await runTailscale(args, Boolean(options.interactive));
  if (await handlerAfter(status.host, status.entry)) throw error.config("O estado lido após a operação diverge: o painel continua publicado.");
  dropRecord();
  return { data: { enabled: false, url: status.url }, text: `Painel removido da tailnet: ${status.url}` };
}

/** URL of the panel when it is on, for `service url` and `service mcp-url` (DEC-005); undefined otherwise or without a client. */
export async function panelUrl(): Promise<string | undefined> {
  try {
    const status = await panelStatus();
    return status.enabled && status.url ? status.url : undefined;
  } catch {
    return undefined;
  }
}
