/**
 * Entry keys and this machine into the tailnet (spec 0117, T036).
 *
 * `createEntryKey` and `deleteEntryKey` are the contract the spec 0118
 * uses: a single use, pre-approved key with `tag:setupvibe`, never
 * ephemeral, so a server stays in the tailnet after a restart (DEC-005).
 * The key value lives only in the returned object; nothing here logs it.
 *
 * The enrollment of this machine hands the key to `tailscale up` only by
 * stdin (`--auth-key=file:/dev/stdin`), as `pairRemote` does. When the
 * client fails, the key is deleted through the API, and a failure of that
 * delete is reported with the key ID, never with its value. A machine
 * already connected is not touched without `--confirm-disconnect`.
 *
 * `tailscale up` refuses to run when a setting of this machine would go
 * back to its default ("requires mentioning all non-default flags"). Before
 * a stopped machine or a reentry, `withCurrentSettings` reads the settings
 * with `readPrefs` and repeats the ones that are not the default, so SSH,
 * routes, DNS and the rest stay as they are.
 *
 * `runDetachedEnroll` is the second half of `enroll --after`: a detached
 * process receives the key and the argv on its stdin, waits, runs `tailscale
 * up` and writes a record without the key (`tailscale-enroll.json` in the
 * SetupVibe folder), because whoever asked has already had the answer.
 */
import { chmodSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { AppError, error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { paths } from "../core/config/paths.ts";
import type { Cmd, CmdResult } from "../exec/runner.ts";
import { seg, tailscaleApiDeps, type TailscaleApiClient } from "./api.ts";
import type { CredentialMeta } from "./credential.ts";
import type { LocalSelf } from "./devices.ts";
import { readPrefs, tailscaleDeps } from "./manage.ts";
import { TAG } from "./policy.ts";

/** Lifetime of the key of this machine: 15 minutes (DEC-005). */
export const ENROLL_KEY_SECONDS = 15 * 60;
/** Hours of a key for a new server: 1 by default, up to 24. */
export const SERVER_KEY_HOURS = { default: 1, max: 24 } as const;

export interface EntryKey {
  id: string;
  /** The key itself: only in memory. */
  key: string;
  expires: string;
  tags: string[];
}

export interface KeysDeps {
  client: TailscaleApiClient;
}

/** The description the API accepts: letters, digits, space and hyphen, up to 50 characters. */
const describe = (text: string | undefined) => (text ?? "").replace(/[^A-Za-z0-9 -]/g, "").trim().slice(0, 50) || "setupvibe";

/** Body of the key request, also shown in plans. */
export function keyRequest(expirySeconds: number, description?: string) {
  return {
    capabilities: { devices: { create: { reusable: false, ephemeral: false, preauthorized: true, tags: [TAG] } } },
    expirySeconds,
    description: describe(description),
  };
}

/** Creates a single use, pre-approved key with tag:setupvibe (contract of spec 0118). */
export async function createEntryKey(options: { hours?: number; seconds?: number; description?: string }, deps: KeysDeps): Promise<EntryKey> {
  const seconds = options.seconds ?? Math.round((options.hours ?? SERVER_KEY_HOURS.default) * 3600);
  if (!Number.isInteger(seconds) || seconds < 60 || seconds > SERVER_KEY_HOURS.max * 3600) throw error.usage(`A chave vence entre 1 minuto e ${SERVER_KEY_HOURS.max} horas.`);
  const answer = await deps.client.sendJson<{ id?: unknown; key?: unknown; expires?: unknown; capabilities?: any }>("POST", "/api/v2/tailnet/-/keys", keyRequest(seconds, options.description));
  if (typeof answer?.id !== "string" || typeof answer?.key !== "string" || !answer.key) throw error.network("O Tailscale não devolveu a chave de entrada.");
  const tags = answer.capabilities?.devices?.create?.tags;
  return { id: answer.id, key: answer.key, expires: typeof answer.expires === "string" ? answer.expires : "", tags: Array.isArray(tags) ? tags.map(String) : [TAG] };
}

/** Deletes a key that was not used. */
export async function deleteEntryKey(id: string, deps: KeysDeps): Promise<void> {
  await deps.client.sendJson("DELETE", `/api/v2/tailnet/-/keys/${seg(id)}`);
}

/** Explanation of the two ways in (AC-015). */
export const ENROLL_EXPLANATION =
  `Entrar com a conta (${manifest.bin} tailscale login, por URL ou QR) deixa a máquina no nome da pessoa: recomendado para o notebook pessoal. ` +
  `Entrar com a credencial (${manifest.bin} tailscale enroll) deixa a máquina com a etiqueta ${TAG}, sem dono pessoal e com o vencimento da chave desligado: recomendado para servidor.`;

export type EnrollPlan =
  | { action: "already"; state: string; tailnet: string }
  | { action: "pending"; state: string; next: string }
  | { action: "confirm"; reason: string }
  | { action: "enroll"; state: string; forceReauth: boolean; argv: string[] };

const DROP = "a conexão atual desta máquina com a tailnet cai e volta pela credencial; a web, o SSH e os serviços publicados por ela podem cair junto.";

/** Decides what the enrollment does from the local state, the tailnet of the credential and the options. */
export function planEnroll(local: LocalSelf, meta: Pick<CredentialMeta, "tailnet" | "tailnetKnown">, options: { tag: boolean; confirmDisconnect: boolean }): EnrollPlan {
  const state = local.state ?? "";
  if (!state) return { action: "pending", state: "daemon-pending", next: "Inicie o serviço tailscaled e repita o comando." };
  if (state === "NeedsMachineAuth") return { action: "pending", state, next: `Esta máquina espera aprovação na tailnet. Aprove com ${manifest.bin} tailscale device approve <máquina>.` };
  const argv = (force: boolean) => ["tailscale", "up", "--auth-key=file:/dev/stdin", `--advertise-tags=${TAG}`, ...(force ? ["--force-reauth"] : []), "--timeout=30s"];
  if (state === "NeedsLogin" || state === "Stopped") return { action: "enroll", state, forceReauth: false, argv: argv(false) };
  if (state !== "Running") return { action: "pending", state, next: "Confira tailscale status e repita quando o serviço estiver pronto." };
  const sameTailnet = meta.tailnetKnown && local.tailnet === meta.tailnet;
  const tagged = (local.tags ?? []).some((t) => t.toLowerCase() === TAG);
  if (sameTailnet && (!options.tag || tagged)) return { action: "already", state, tailnet: meta.tailnet };
  if (!options.confirmDisconnect) {
    const why = sameTailnet ? "Esta máquina já está nesta rede, sem a etiqueta." : `Esta máquina está em outra rede${local.tailnet ? ` (${local.tailnet})` : ""}.`;
    return { action: "confirm", reason: `${why} Ao entrar com a credencial, ${DROP} Confirme com --confirm-disconnect.` };
  }
  return { action: "enroll", state, forceReauth: true, argv: argv(true) };
}

/** The `tailscale up` flags that keep the settings of this machine that are not the default. */
export function settingsFlags(read: Awaited<ReturnType<typeof readPrefs>>, osHostname = hostname()): string[] {
  const s = read.settings;
  const flags: string[] = [];
  if (s.acceptRoutes) flags.push("--accept-routes");
  if (!s.acceptDns) flags.push("--accept-dns=false");
  if (s.advertiseExitNode) flags.push("--advertise-exit-node");
  if (s.advertiseRoutes.length) flags.push(`--advertise-routes=${s.advertiseRoutes.join(",")}`);
  if (s.exitNode) flags.push(`--exit-node=${s.exitNode}`);
  if (s.exitNodeAllowLan) flags.push("--exit-node-allow-lan-access");
  if (s.ssh) flags.push("--ssh");
  if (s.shieldsUp) flags.push("--shields-up");
  if (read.hostnameSet && s.hostname && s.hostname.toLowerCase() !== osHostname.toLowerCase()) flags.push(`--hostname=${s.hostname}`);
  if (read.operator) flags.push(`--operator=${read.operator}`);
  return flags;
}

/**
 * Adds the current settings to the argv of a stopped machine or a reentry.
 * When they cannot be read nothing is created: the up would fail or reset them.
 */
export async function withCurrentSettings(plan: Extract<EnrollPlan, { action: "enroll" }>): Promise<Extract<EnrollPlan, { action: "enroll" }>> {
  if (plan.state !== "Stopped" && !plan.forceReauth) return plan;
  let read;
  try {
    read = await readPrefs();
  } catch {
    throw error.config("Não foi possível ler as configurações atuais do Tailscale, que o tailscale up precisa repetir para não desfazê-las. Nada mudou e nenhuma chave foi criada. Confira o serviço tailscaled.");
  }
  const flags = settingsFlags(read);
  if (!flags.length) return plan;
  const at = plan.argv.indexOf("--timeout=30s");
  return { ...plan, argv: [...plan.argv.slice(0, at), ...flags, ...plan.argv.slice(at)] };
}

/** `tailscale up` refused because a setting was not repeated. */
const NON_DEFAULT = /requires mentioning all\s+non-default flags/i;

/** The argv of an enrollment, as `planEnroll` and `settingsFlags` build it; anything else is refused. */
export function isEnrollArgv(argv: unknown): argv is string[] {
  if (!Array.isArray(argv) || argv.length < 5 || argv.some((a) => typeof a !== "string")) return false;
  if (argv[0] !== "tailscale" || argv[1] !== "up" || argv[2] !== "--auth-key=file:/dev/stdin" || argv[3] !== `--advertise-tags=${TAG}` || argv.at(-1) !== "--timeout=30s") return false;
  const allowed = /^--(force-reauth|accept-routes|accept-dns=false|advertise-exit-node|exit-node-allow-lan-access|ssh|shields-up|(advertise-routes|exit-node|hostname|operator)=[^\s\0]+)$/;
  return (argv as string[]).slice(4, -1).every((a) => allowed.test(a));
}

const DENIED = /access denied|permission denied|requires root|operator/i;

/** Runs `tailscale up` with the key on stdin, through sudo after an "access denied". */
async function upWithKey(argv: string[], key: string, interactive: boolean, client: TailscaleApiClient): Promise<CmdResult> {
  const cmd: Cmd = { argv, input: key, timeoutMs: 60_000 };
  let result = await tailscaleDeps.exec(cmd);
  if (result.code && DENIED.test(result.stderr) && !tailscaleDeps.isRoot()) {
    const blocked = tailscaleDeps.ensureSudo(interactive);
    if (blocked) throw new AppError(ExitCode.SUDO_PASSWORD, client.redact(`${blocked} Ou libere seu usuário uma vez com: sudo tailscale set --operator=$USER`));
    result = await tailscaleDeps.exec({ ...cmd, sudo: true });
  }
  return result;
}

export interface EnrollResult {
  keyId: string;
  state: string;
  next?: string;
}

/**
 * Creates the 15 minute key and runs `tailscale up` with it on stdin. On a
 * failure the key is deleted; the error carries only the key ID.
 */
export async function runEnroll(client: TailscaleApiClient, plan: Extract<EnrollPlan, { action: "enroll" }>, options: { interactive: boolean; host?: string; readState: () => Promise<string> }): Promise<EnrollResult> {
  const made = await createEnrollKey(client, options.host);
  return useEnrollKey(client, plan.argv, made, options);
}

/** The 15 minute key of an enrollment. */
export function createEnrollKey(client: TailscaleApiClient, host?: string): Promise<EntryKey> {
  return createEntryKey({ seconds: ENROLL_KEY_SECONDS, description: `setupvibe enroll ${host ?? ""}` }, { client });
}

/** Runs `tailscale up` with a key already created; deletes it when the entry fails. */
export async function useEnrollKey(client: TailscaleApiClient, argv: string[], made: Pick<EntryKey, "id" | "key">, options: { interactive: boolean; readState: () => Promise<string> }): Promise<EnrollResult> {
  const plan = { argv };
  let result: CmdResult | undefined;
  let failure: unknown;
  try {
    result = await upWithKey(plan.argv, made.key, options.interactive, client);
  } catch (e) {
    failure = e;
  }
  const state = failure ? "" : await options.readState().catch(() => "");
  if (!failure && result && !result.code && (state === "Running" || state === "NeedsMachineAuth")) {
    return { keyId: made.id, state, ...(state === "NeedsMachineAuth" ? { next: `Aprove esta máquina com ${manifest.bin} tailscale device approve <máquina>.` } : {}) };
  }
  // The key was not used: delete it, and report a failed delete by ID only.
  let deleted = true;
  try {
    await deleteEntryKey(made.id, { client });
  } catch {
    deleted = false;
  }
  const stderr = result?.stderr ?? "";
  const cause = failure instanceof Error
    ? client.redact(failure.message)
    : NON_DEFAULT.test(stderr)
      ? "o Tailscale recusou o tailscale up porque esta máquina tem configurações próprias que o comando não repetiu, e nada mudou na conexão. Confira as configurações com tailscale debug prefs e repita"
      : client.redact(stderr.trim().split("\n").filter(Boolean).at(0) ?? "") || "o Tailscale não confirmou a entrada";
  const keyNote = deleted ? `A chave ${made.id} foi apagada.` : `Não foi possível apagar a chave ${made.id}: ela vence sozinha em 15 minutos, ou apague no painel do Tailscale.`;
  const code = (failure as { code?: ExitCode })?.code ?? ExitCode.NETWORK_OR_API;
  throw new AppError(code, `A entrada na rede falhou: ${cause.replaceAll(made.key, "tskey-••••")}. ${keyNote}`, { keyId: made.id, keyDeleted: deleted, ...(state ? { state } : {}) });
}

/** Where the detached enrollment writes its result, next to the credential metadata. */
export function enrollRecordPath(): string {
  return join(paths.base(), "tailscale-enroll.json");
}

function writeRecord(record: Record<string, unknown>, key: string): void {
  const file = enrollRecordPath();
  const text = JSON.stringify({ ...record, at: new Date(tailscaleApiDeps.now()).toISOString() }, null, 2).replaceAll(key, "tskey-••••");
  writeFileSync(file, `${text}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
}

/** What the detached process receives on stdin. */
export interface DetachedEnroll {
  keyId: string;
  key: string;
  argv: string[];
  after: number;
  /** The sudo password the service handed over, when there is one; it stays in memory. */
  sudo?: string;
}

/** Validates the stdin of the detached process; nothing runs when it is not an enrollment. */
export function parseDetachedEnroll(text: string): DetachedEnroll {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw error.usage("Entrada inválida para a entrada destacada na rede.");
  }
  const after = Number(raw.after);
  if (typeof raw.keyId !== "string" || !/^[A-Za-z0-9]+$/.test(raw.keyId) || typeof raw.key !== "string" || !raw.key.startsWith("tskey-") || !isEnrollArgv(raw.argv) || !Number.isInteger(after) || after < 1 || after > 60) {
    throw error.usage("Entrada inválida para a entrada destacada na rede.");
  }
  const sudo = typeof raw.sudo === "string" && raw.sudo && !/[\r\n\0]/.test(raw.sudo) ? raw.sudo : undefined;
  return { keyId: raw.keyId, key: raw.key, argv: raw.argv, after, ...(sudo !== undefined ? { sudo } : {}) };
}

/** The detached half of `enroll --after`: waits, enters and records the result without the key. */
export async function runDetachedEnroll(client: TailscaleApiClient, job: DetachedEnroll, readState: () => Promise<string>): Promise<EnrollResult> {
  await tailscaleApiDeps.sleep(job.after * 1000);
  try {
    const result = await useEnrollKey(client, job.argv, { id: job.keyId, key: job.key }, { interactive: false, readState });
    writeRecord({ ok: true, ...result }, job.key);
    return result;
  } catch (e) {
    const details = (e as AppError).details as Record<string, unknown> | undefined;
    writeRecord({ ok: false, keyId: job.keyId, keyDeleted: details?.keyDeleted ?? false, message: client.redact(e instanceof Error ? e.message : String(e)) }, job.key);
    throw e;
  }
}
