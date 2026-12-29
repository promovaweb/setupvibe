/**
 * The one Tailscale credential of this SetupVibe user (spec 0117, T034).
 *
 * The person pastes an OAuth client (two lines: ID, then secret) or an API
 * access token (one line). The format is recognized by the number of lines,
 * never by the `tskey-` prefixes, which are not a contract (S-003). Before
 * anything is saved, the credential is tested: the OAuth exchange, when
 * there is one, and a read of the machines. Only then the values go to the
 * encrypted vault (`tailscale.client_id`, `tailscale.client_secret` or
 * `tailscale.api_token`) and the metadata without values to
 * `tailscale-credential.json` (0600) beside it. The one hour access token of
 * the exchange stays in the memory of the API client.
 *
 * Nothing here reads the environment, an argument or an option for the
 * value: the command hands over the text read from stdin or a hidden field.
 */
import { chmodSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { getCredential, listCredentials, removeCredential, setCredential } from "../core/config/credentials.ts";
import { ensureBaseDir, exists, paths } from "../core/config/paths.ts";
import { createApiClient, seg, tailscaleApiDeps, TailscaleApiError, type TailscaleApiClient, type TailscaleApiDeps, type TailscaleCredential } from "./api.ts";

/** Page of the admin console where the OAuth client is created and revoked (kb/1215). */
export const CREDENTIALS_PAGE = "https://console.tailscale.com/admin/settings/trust-credentials";
/** Page of the admin console where the API access token is created and revoked (kb/1101). */
export const KEYS_PAGE = "https://console.tailscale.com/admin/settings/keys";
/** The page of each kind of credential. */
export const pageOf = (kind: "oauth" | "api-token"): string => (kind === "oauth" ? CREDENTIALS_PAGE : KEYS_PAGE);
/** Longest accepted value of one line. */
const MAX_VALUE = 512;
/** An API token lives from 1 to 90 days. */
const MAX_TOKEN_DAYS = 90;
/** Days before the expiry when the warning starts (DEC-007). */
export const EXPIRY_WARNING_DAYS = 14;
/** Name typed to remove a credential whose tailnet is unknown (DEC-006). */
export const UNKNOWN_TAILNET_CONFIRM = "tailscale";
const UNKNOWN_TAILNET_LABEL = "rede da credencial";

export const VAULT_NAMES = {
  clientId: "tailscale.client_id",
  clientSecret: "tailscale.client_secret",
  apiToken: "tailscale.api_token",
} as const;

/** File with the metadata of the credential, without values. */
export function metadataPath(): string {
  return join(paths.base(), "tailscale-credential.json");
}

/** Scopes SetupVibe uses and what each one enables, in the order shown. */
export const SCOPES = [
  { name: "devices:core:read", enables: "ver as máquinas da rede" },
  { name: "devices:core", enables: "aprovar, mudar o vencimento da chave e remover máquinas da rede" },
  { name: "auth_keys", enables: "entrar com a credencial e gerar chave para servidor novo" },
  { name: "policy_file:read", enables: "ler e validar a política da rede" },
  { name: "policy_file", enables: "preparar a etiqueta tag:setupvibe na política" },
] as const;

export type ScopeName = (typeof SCOPES)[number]["name"];
export type ScopeStatus = "granted" | "missing" | "unchecked";

export interface ScopeState {
  name: ScopeName;
  status: ScopeStatus;
  enables: string;
}

/** What is saved beside the vault: never a value. */
export interface CredentialMeta {
  kind: TailscaleCredential["kind"];
  tailnet: string;
  tailnetKnown: boolean;
  scopes: Array<{ name: ScopeName; status: ScopeStatus }>;
  savedAt: string;
  checkedAt: string;
  /** Expiry date of an API token, `YYYY-MM-DD`. */
  expiresAt?: string;
}

// --- Format -------------------------------------------------------------------

const LINE_RULE = "Cole o cliente OAuth em duas linhas (o ID do cliente e depois o segredo) ou o token de API numa linha só.";

function checkValue(value: string, what: string): void {
  if (!value) throw error.usage(`${what} está vazio. ${LINE_RULE}`);
  if (value.length > MAX_VALUE) throw error.usage(`${what} passa de ${MAX_VALUE} caracteres. ${LINE_RULE}`);
  if (/[\s\u0000-\u001f\u007f]/.test(value)) throw error.usage(`${what} tem espaço ou caractere de controle. ${LINE_RULE}`);
}

/**
 * Recognizes the pasted text: two lines are an OAuth client, one line is an
 * API token. One empty line at the end is ignored. The value never appears
 * in a message.
 */
export function parseCredentialInput(text: string): TailscaleCredential {
  const trimmed = text.replace(/\r?\n$/, "");
  if (!trimmed) throw error.usage(`Nada foi recebido. ${LINE_RULE}`);
  const lines = trimmed.split(/\r?\n/);
  if (lines.length > 2) throw error.usage(`Foram recebidas ${lines.length} linhas. ${LINE_RULE}`);
  if (lines.length === 1) {
    checkValue(lines[0]!, "O token");
    return { kind: "api-token", token: lines[0]! };
  }
  const [clientId, clientSecret] = lines as [string, string];
  checkValue(clientId, "O ID do cliente");
  checkValue(clientSecret, "O segredo do cliente");
  if (clientId.startsWith("tskey-") && !clientSecret.startsWith("tskey-")) throw error.usage("A ordem parece trocada: mande primeiro o ID do cliente e depois o segredo.");
  return { kind: "oauth", clientId, clientSecret };
}

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Validates `--expires YYYY-MM-DD`: after today and at most 90 days ahead. */
export function parseExpires(raw: unknown, now = tailscaleApiDeps.now()): string {
  const text = String(raw ?? "").trim();
  const when = /^\d{4}-\d{2}-\d{2}$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
  if (!Number.isFinite(when) || isoDay(when) !== text) throw error.usage("--expires aceita a data de vencimento do token no formato AAAA-MM-DD.", { option: "--expires" });
  const today = Date.parse(`${isoDay(now)}T00:00:00Z`);
  if (when <= today) throw error.usage(`--expires ${text} já passou: o token venceu. Crie um novo em ${KEYS_PAGE}.`, { option: "--expires" });
  if (when > today + MAX_TOKEN_DAYS * 86_400_000) throw error.usage(`--expires ${text} passa de ${MAX_TOKEN_DAYS} dias a partir de hoje, o limite do token de API.`, { option: "--expires" });
  return text;
}

// --- Scopes and tailnet -------------------------------------------------------

/** Scope states from the scopes the exchange answered; reads that worked count as granted. */
export function scopeStates(kind: TailscaleCredential["kind"], granted: string[] | undefined, readWorked: boolean): ScopeState[] {
  const set = new Set(granted ?? []);
  const has = (name: ScopeName): ScopeStatus => {
    if (kind === "api-token" || set.has("all")) return "granted";
    if (granted === undefined) return name === "devices:core:read" && readWorked ? "granted" : "unchecked";
    if (set.has(name)) return "granted";
    if (name.endsWith(":read") && (set.has(name.slice(0, -5)) || set.has("all:read"))) return "granted";
    if (name === "devices:core:read" && readWorked) return "granted";
    return "missing";
  };
  return SCOPES.map((s) => ({ name: s.name, status: has(s.name), enables: s.enables }));
}

/** The tailnet name from the machine names (`web-2.tail1234.ts.net`), when there is one. */
export function tailnetOf(devices: Array<{ name?: unknown }>): string | undefined {
  for (const d of devices) {
    const name = typeof d.name === "string" ? d.name.replace(/\.$/, "") : "";
    const cut = name.indexOf(".");
    if (cut > 0 && /^[a-z0-9.-]+$/i.test(name.slice(cut + 1))) return name.slice(cut + 1).toLowerCase();
  }
  return undefined;
}

// --- Test ---------------------------------------------------------------------

export interface TestResult {
  kind: TailscaleCredential["kind"];
  tailnet: string;
  tailnetKnown: boolean;
  scopes: ScopeState[];
  devices: number;
  expiresAt?: string;
  warnings: string[];
}

/**
 * Tests a credential with the exchange (OAuth) and a read of the machines.
 * An API token may carry its own ID (`tskey-api-<id>-...`); then the expiry
 * read from `GET /keys/<id>` wins over the date given (S-005).
 */
export async function testCredential(credential: TailscaleCredential, options: { expires?: string } = {}, deps: TailscaleApiDeps = tailscaleApiDeps): Promise<TestResult> {
  const client = createApiClient(credential, deps);
  const exchange = await client.exchange();
  const answer = await client.getJson<{ devices?: Array<{ name?: unknown }> }>("/api/v2/tailnet/-/devices");
  const list = Array.isArray(answer?.devices) ? answer.devices : [];
  const tailnet = tailnetOf(list);
  const warnings: string[] = [];
  let expiresAt = options.expires;
  if (credential.kind === "api-token") {
    const id = /^tskey-api-([A-Za-z0-9]+)-/.exec(credential.token)?.[1];
    if (id) {
      const key = await client.getJson<{ expires?: unknown }>(`/api/v2/tailnet/-/keys/${seg(id)}`).catch(() => undefined);
      const read = typeof key?.expires === "string" && Number.isFinite(Date.parse(key.expires)) ? isoDay(Date.parse(key.expires)) : undefined;
      if (read) {
        if (expiresAt && read !== expiresAt) warnings.push(`O Tailscale informa que o token vence em ${read}, e não em ${expiresAt} como informado. Vale a data do Tailscale.`);
        expiresAt = read;
      }
    }
  }
  return {
    kind: credential.kind,
    tailnet: tailnet ?? UNKNOWN_TAILNET_LABEL,
    tailnetKnown: Boolean(tailnet),
    scopes: scopeStates(credential.kind, exchange?.scope, true),
    devices: list.length,
    ...(expiresAt ? { expiresAt } : {}),
    warnings,
  };
}

// --- Vault and metadata -------------------------------------------------------

/** Reads the metadata; undefined when there is no credential. */
export function readCredentialMeta(): CredentialMeta | undefined {
  const file = metadataPath();
  if (!exists(file)) return undefined;
  try {
    const meta = JSON.parse(readFileSync(file, "utf8")) as CredentialMeta;
    return meta && (meta.kind === "oauth" || meta.kind === "api-token") ? meta : undefined;
  } catch {
    throw error.config(`${file} não é um JSON válido. Remova a credencial com tailscale credential remove e conecte de novo.`);
  }
}

const allNames = Object.values(VAULT_NAMES);

/**
 * Saves the tested credential: the values in the vault and the metadata in
 * the 0600 file. Names of the other kind are removed only after the new
 * values are written.
 */
export function saveCredential(credential: TailscaleCredential, result: TestResult, now = tailscaleApiDeps.now()): CredentialMeta {
  const names = credential.kind === "oauth" ? [VAULT_NAMES.clientId, VAULT_NAMES.clientSecret] : [VAULT_NAMES.apiToken];
  if (credential.kind === "oauth") {
    setCredential(VAULT_NAMES.clientId, credential.clientId);
    setCredential(VAULT_NAMES.clientSecret, credential.clientSecret);
  } else {
    setCredential(VAULT_NAMES.apiToken, credential.token);
  }
  for (const name of allNames) if (!(names as string[]).includes(name) && listCredentials().includes(name)) removeCredential(name);
  const stamp = new Date(now).toISOString();
  const meta: CredentialMeta = {
    kind: credential.kind,
    tailnet: result.tailnet,
    tailnetKnown: result.tailnetKnown,
    scopes: result.scopes.map(({ name, status }) => ({ name, status })),
    savedAt: stamp,
    checkedAt: stamp,
    ...(result.expiresAt ? { expiresAt: result.expiresAt } : {}),
  };
  ensureBaseDir();
  const file = metadataPath();
  writeFileSync(file, `${JSON.stringify(meta, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
  return meta;
}

/** Removes the values and the metadata. Returns whether anything was there. */
export function removeStoredCredential(): boolean {
  let removed = false;
  const saved = exists(paths.credentials()) ? listCredentials() : [];
  for (const name of allNames) if (saved.includes(name)) removed = removeCredential(name) || removed;
  if (exists(metadataPath())) {
    unlinkSync(metadataPath());
    removed = true;
  }
  return removed;
}

/** The stored credential with its metadata, or undefined when there is none. */
export function loadStoredCredential(): { credential: TailscaleCredential; meta: CredentialMeta } | undefined {
  const meta = readCredentialMeta();
  if (!meta) return undefined;
  const credential: TailscaleCredential = meta.kind === "oauth"
    ? { kind: "oauth", clientId: getCredential(VAULT_NAMES.clientId), clientSecret: getCredential(VAULT_NAMES.clientSecret) }
    : { kind: "api-token", token: getCredential(VAULT_NAMES.apiToken) };
  return { credential, meta };
}

/** Name the person types to remove the credential. */
export const confirmNameOf = (meta: Pick<CredentialMeta, "tailnet" | "tailnetKnown">) => (meta.tailnetKnown ? meta.tailnet : UNKNOWN_TAILNET_CONFIRM);

/** Whole days until an expiry date, from the clock. */
function daysUntil(day: string, now: number): number {
  return Math.floor((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${isoDay(now)}T00:00:00Z`)) / 86_400_000);
}

/** What `credential show` reads: metadata, scopes with what they enable and the expiry warning. */
export function credentialStatus(now = tailscaleApiDeps.now()) {
  const meta = readCredentialMeta();
  if (!meta) return { configured: false as const, next: `${manifest.bin} tailscale credential connect`, page: CREDENTIALS_PAGE };
  const days = meta.expiresAt ? daysUntil(meta.expiresAt, now) : undefined;
  const enables = new Map<string, string>(SCOPES.map((s) => [s.name, s.enables]));
  return {
    configured: true as const,
    kind: meta.kind,
    tailnet: meta.tailnet,
    tailnetKnown: meta.tailnetKnown,
    scopes: meta.scopes.map((s) => ({ ...s, enables: enables.get(s.name) ?? "" })),
    savedAt: meta.savedAt,
    checkedAt: meta.checkedAt,
    ...(meta.expiresAt ? { expiresAt: meta.expiresAt } : {}),
    expired: days !== undefined && days <= 0,
    expiresSoon: days !== undefined && days > 0 && days <= EXPIRY_WARNING_DAYS,
    confirmName: confirmNameOf(meta),
    page: pageOf(meta.kind),
  };
}

/** Why a stored credential cannot be used now, or undefined when it can. */
export function unusableReason(meta: CredentialMeta, now = tailscaleApiDeps.now()): string | undefined {
  if (meta.expiresAt && daysUntil(meta.expiresAt, now) <= 0) return `O token de API venceu em ${meta.expiresAt}. Crie um novo em ${KEYS_PAGE} e conecte de novo com ${manifest.bin} tailscale credential connect --replace.`;
  return undefined;
}

/** Message of a missing credential, with the command that connects one. */
export const NO_CREDENTIAL = `Nenhuma credencial do Tailscale guardada. Conecte uma com ${manifest.bin} tailscale credential connect.`;

/**
 * Opens an API client with the stored credential. Throws CREDENTIALS when
 * there is none or the API token expired.
 */
export function openStoredClient(deps: TailscaleApiDeps = tailscaleApiDeps): { client: TailscaleApiClient; meta: CredentialMeta } {
  const stored = loadStoredCredential();
  if (!stored) throw error.credentials(NO_CREDENTIAL);
  const reason = unusableReason(stored.meta, deps.now());
  if (reason) throw error.credentials(reason);
  return { client: createApiClient(stored.credential, deps), meta: stored.meta };
}

/** A read that answers `available: false` with the reason instead of failing (AC-019). */
export function unavailable(e: unknown): { available: false; reason: string; scope?: string } | undefined {
  if (e instanceof TailscaleApiError && e.kind === "forbidden") return { available: false, reason: e.message, ...(e.scope ? { scope: e.scope } : {}) };
  if (e instanceof TailscaleApiError && e.kind === "unauthorized") return { available: false, reason: e.message };
  const code = (e as { code?: number })?.code;
  if (code === ExitCode.CREDENTIALS) return { available: false, reason: String((e as Error).message) };
  return undefined;
}
