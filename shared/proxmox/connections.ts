/**
 * Registered Proxmox VE connections (spec 0090, FR-001 to FR-004).
 *
 * A row of `proxmox_connections` (service.db, migration 0007) describes the
 * server; the secret of the API token stays in the encrypted vault as
 * `proxmox.<name>` and never leaves this module except inside the transport.
 *
 * A connection is edited in place (spec 0120): the name and the mode never
 * change, the new data is tested in memory before anything is written, and
 * the row and the secret are written in one transaction.
 *
 * Every dependency on the machine comes in `ProxmoxDeps`, so the tests use a
 * temporary database, a fake `fetch` and a fake `pvesh`. Reads never create
 * the database: without one there are no connections.
 */
import type { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { z } from "zod";
import { error } from "../core/app/errors.ts";
import { manifest } from "../core/app/manifest.ts";
import { getCredential, listCredentials, removeCredential, setCredential } from "../core/config/credentials.ts";
import { openServiceDb, serviceDbPath } from "../service/db.ts";
import { readTokenAccess, stateOf, type ServerState, type TokenAccess } from "./permission-state.ts";
import { apiTransport, localTransport, PROXMOX_PORT, ProxmoxError, type ApiTransportOptions, type ProxmoxFetch, type ProxmoxTransport, type ProxmoxUpload, type PveshRun, type UploadOptions } from "./transport.ts";

export const CONNECTION_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
export const DEFAULT_PROXMOX_PORT = PROXMOX_PORT;
/** Warning of a connection added with `--insecure`, shown wherever it is listed. */
export const INSECURE_WARNING = "TLS not verified";

export interface ProxmoxDeps {
  /** Service database; opened and closed on each call when omitted. */
  db?: Database;
  fetch?: ProxmoxFetch;
  /** `fetch` of an upload, whose body is a stream (spec 0104). */
  upload?: ProxmoxUpload;
  run?: PveshRun;
  isRoot?: () => boolean;
  /** Whether a program is in the PATH. */
  which?: (name: string) => boolean;
  now?: () => Date;
  env?: Record<string, string | undefined>;
  readStdin?: () => Promise<string>;
  /** Monotonic clock and pause of the task follow-up, in milliseconds. */
  clock?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Follows and cuts the uploads of this process, as the screen of the TUI does while a command of its runs. */
  uploadOptions?: Pick<UploadOptions, "onProgress" | "signal">;
}

/** The transport with the progress and the cut of the caller besides the ones of the command. */
function followed(transport: ProxmoxTransport, { onProgress, signal }: NonNullable<ProxmoxDeps["uploadOptions"]>): ProxmoxTransport {
  const { upload } = transport;
  if (!upload) return transport;
  return {
    ...transport,
    upload: (path, fields, filename, source, options) => upload(path, fields, filename, source, {
      ...options,
      onProgress: (sent, total) => { options.onProgress?.(sent, total); onProgress?.(sent, total); },
      signal: signal && options.signal ? AbortSignal.any([signal, options.signal]) : signal ?? options.signal,
    }),
  };
}

export interface ProxmoxConnection {
  name: string;
  mode: "api" | "local";
  url: string | null;
  tokenId: string | null;
  tlsVerify: boolean;
  createdAt: string;
  testedAt: string | null;
  version: string | null;
  /** Present on a connection without the TLS check. */
  warning?: string;
}

interface ConnectionRow {
  name: string;
  mode: "api" | "local";
  url: string | null;
  token_id: string | null;
  tls_verify: number;
  created_at: string;
  tested_at: string | null;
  version: string | null;
}

function fromRow(row: ConnectionRow): ProxmoxConnection {
  return {
    name: row.name,
    mode: row.mode,
    url: row.url,
    tokenId: row.token_id,
    tlsVerify: row.tls_verify === 1,
    createdAt: row.created_at,
    testedAt: row.tested_at,
    version: row.version,
    ...(row.tls_verify === 1 ? {} : { warning: INSECURE_WARNING }),
  };
}

/** Name of the vault credential of a connection. */
export function credentialName(connection: string): string {
  return `proxmox.${connection}`;
}

/** `<bin> <edition> proxmox connection add`, for the messages that point to it. */
export function addHint(): string {
  return `${manifest.bin} ${manifest.edition} proxmox connection add`;
}

/* -------------------------------------------------------------- Validation */

export function validateConnectionName(name: string): string {
  if (!CONNECTION_NAME_PATTERN.test(name)) {
    throw error.usage(`Invalid name "${name}". Use up to 32 lower-case letters, digits and hyphens, starting with a letter or digit.`, { field: "name" });
  }
  return name;
}

/** Returns the address as `https://host:port`; the port is 8006 unless given. */
export function normalizeUrl(raw: string): string {
  const refuse = (why: string) => error.usage(`Invalid url: ${why}. Use https://host[:port], such as https://pve.example.com:8006.`, { field: "url" });
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw refuse("it is not an address");
  }
  if (url.protocol !== "https:") throw refuse("it must start with https://");
  if (url.username || url.password) throw refuse("it cannot carry a user or password");
  if (url.pathname !== "/" || url.search || url.hash) throw refuse("it cannot carry a path, query or fragment");
  // URL drops the default port 443; an explicit one must stay instead of becoming 8006.
  const explicitDefault = /^https:\/\/[^/]*:0*443\/?$/i.test(raw.trim());
  return `https://${url.hostname}:${url.port || (explicitDefault ? "443" : DEFAULT_PROXMOX_PORT)}`;
}

export function validateTokenId(tokenId: string): string {
  const clean = tokenId.trim();
  // The value is not repeated in the message: people paste `id=secret` here.
  if (!/^[^\s:/!=]{1,60}@[A-Za-z][\w.-]*![A-Za-z][\w.-]*$/.test(clean)) {
    throw error.usage("Invalid token-id. Use user@realm!id, such as root@pam!setupvibe, without the secret.", { field: "token-id" });
  }
  return clean;
}

function validateSecret(secret: string): string {
  const clean = secret.trim();
  if (!/^[\x21-\x7e]+$/.test(clean)) throw error.usage("The token secret is empty or has spaces, line breaks or non-ASCII characters.", { field: "secret" });
  return clean;
}

/* ------------------------------------------------------------- Repository */

const hasTable = (db: Database) => Boolean(db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'proxmox_connections'").get());

function reading<T>(deps: ProxmoxDeps, empty: T, read: (db: Database) => T): T {
  if (deps.db) return read(deps.db);
  if (!existsSync(serviceDbPath())) return empty;
  const db = openServiceDb({ readonly: true });
  try {
    // A database from before migration 0007 has no connections yet.
    return hasTable(db) ? read(db) : empty;
  } finally {
    db.close();
  }
}

function writing<T>(deps: ProxmoxDeps, write: (db: Database) => T): T {
  if (deps.db) return write(deps.db);
  const db = openServiceDb();
  try {
    return write(db);
  } finally {
    db.close();
  }
}

/** Every connection, by name. */
export function listConnections(deps: ProxmoxDeps = {}): ProxmoxConnection[] {
  return reading(deps, [], (db) => (db.query("SELECT * FROM proxmox_connections ORDER BY name").all() as ConnectionRow[]).map(fromRow));
}

export function getConnection(name: string, deps: ProxmoxDeps = {}): ProxmoxConnection | undefined {
  return reading(deps, undefined, (db) => {
    const row = db.query("SELECT * FROM proxmox_connections WHERE name = ?").get(name) as ConnectionRow | null;
    return row ? fromRow(row) : undefined;
  });
}

/** The connection, or NOT_FOUND. */
export function requireConnection(name: string, deps: ProxmoxDeps = {}): ProxmoxConnection {
  const connection = getConnection(name, deps);
  if (!connection) throw error.notFound(`No Proxmox connection "${name}".`, { connection: name });
  return connection;
}

export interface AddConnectionInput {
  name: string;
  local?: boolean;
  url?: string;
  tokenId?: string;
  /** Secret of the token; omitted, the credential `proxmox.<name>` must already be in the vault. */
  secret?: string;
  insecure?: boolean;
}

/** Checks an addition without writing: the row it would create and the secret to save. */
export function planConnection(input: AddConnectionInput, deps: ProxmoxDeps = {}): { connection: ProxmoxConnection; secret?: string } {
  const name = validateConnectionName(input.name);
  const base = { name, createdAt: (deps.now?.() ?? new Date()).toISOString(), testedAt: null, version: null };
  const free = () => {
    if (getConnection(name, deps)) throw error.usage(`The name "${name}" already exists. Choose another one or remove that connection first.`, { field: "name", reason: "exists" });
  };
  if (input.local) {
    if (input.url !== undefined || input.tokenId !== undefined || input.secret !== undefined || input.insecure) {
      throw error.usage("--local takes no url, token or --insecure: it runs pvesh on this machine.", { field: "local" });
    }
    free();
    const which = deps.which ?? ((program: string) => Boolean(Bun.which(program)));
    if (!which("pvesh")) throw error.notFound("This machine is not a Proxmox node: the program pvesh was not found. Use --url and an API token to reach a server over the network.", { program: "pvesh" });
    return { connection: { ...base, mode: "local", url: null, tokenId: null, tlsVerify: true } };
  }
  if (input.url === undefined) throw error.usage("Give the url of the server with --url, or use --local on a Proxmox node.", { field: "url" });
  if (input.tokenId === undefined) throw error.usage("Give the token-id with --token-id user@realm!id.", { field: "token-id" });
  const url = normalizeUrl(input.url);
  const tokenId = validateTokenId(input.tokenId);
  free();
  const secret = input.secret === undefined ? undefined : validateSecret(input.secret);
  if (secret === undefined && !listCredentials().includes(credentialName(name))) {
    throw error.usage(`Give the token secret with --token-env <VARIABLE> or --token-stdin, or save it first as the credential ${credentialName(name)}.`, { field: "secret" });
  }
  return {
    connection: { ...base, mode: "api", url, tokenId, tlsVerify: !input.insecure, ...(input.insecure ? { warning: INSECURE_WARNING } : {}) },
    ...(secret === undefined ? {} : { secret }),
  };
}

/** Saves a connection: the row and the secret, or neither. */
export function addConnection(input: AddConnectionInput, deps: ProxmoxDeps = {}): ProxmoxConnection {
  const { connection: c, secret } = planConnection(input, deps);
  writing(deps, (db) => db.transaction(() => {
    db.query("INSERT INTO proxmox_connections (name, mode, url, token_id, tls_verify, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(c.name, c.mode, c.url, c.tokenId, c.tlsVerify ? 1 : 0, c.createdAt);
    if (secret !== undefined) setCredential(credentialName(c.name), secret);
  })());
  return c;
}

/** Removes the row and the credential of a connection. The server is not touched. */
export function removeConnection(name: string, deps: ProxmoxDeps = {}): ProxmoxConnection {
  const connection = requireConnection(name, deps);
  writing(deps, (db) => db.transaction(() => {
    db.query("DELETE FROM proxmox_connections WHERE name = ?").run(name);
    removeCredential(credentialName(name));
  })());
  return connection;
}

/* ---------------------------------------------------------------- Edition */

export interface EditConnectionInput {
  name: string;
  url?: string;
  tokenId?: string;
  /** New secret of the token; omitted, the one in the vault stays. */
  secret?: string;
  /** true turns the certificate check off, false turns it back on; omitted keeps it. */
  insecure?: boolean;
}

/** One field an edition changes; the secret is only "kept" or "replaced", never its value. */
export interface ConnectionChange {
  field: "url" | "tokenId" | "tlsVerify" | "secret";
  from: string | boolean | null;
  to: string | boolean | null;
}

export interface ConnectionEditPlan {
  before: ProxmoxConnection;
  /** The row as it would be saved, with the test of before. */
  after: ProxmoxConnection;
  changes: ConnectionChange[];
  changed: boolean;
  /** The new address, when the stored token would start to be sent to it. */
  tokenGoesTo?: string;
}

export interface ConnectionEditResult {
  connection: ProxmoxConnection;
  changed: boolean;
  /** The test of the new data, or null when it was skipped or nothing changed. */
  tested: ConnectionTest | null;
  changes: ConnectionChange[];
  tokenGoesTo?: string;
}

/** The secret in the vault, or undefined without one. */
function savedSecret(name: string): string | undefined {
  return listCredentials().includes(credentialName(name)) ? getCredential(credentialName(name)) : undefined;
}

function prepareEdit(input: EditConnectionInput, deps: ProxmoxDeps): { plan: ConnectionEditPlan; secret?: string } {
  const before = requireConnection(input.name, deps);
  if (before.mode === "local") {
    throw error.usage(`A local connection has nothing to edit: it runs pvesh on this machine, without an address, a token or a certificate. To reach a server over the network, add another connection.`, { field: "mode", reason: "local" });
  }
  const url = input.url === undefined ? before.url! : normalizeUrl(input.url);
  const tokenId = input.tokenId === undefined ? before.tokenId! : validateTokenId(input.tokenId);
  const secret = input.secret === undefined ? undefined : validateSecret(input.secret);
  const tlsVerify = input.insecure === undefined ? before.tlsVerify : !input.insecure;
  const changes: ConnectionChange[] = [];
  if (url !== before.url) changes.push({ field: "url", from: before.url, to: url });
  if (tokenId !== before.tokenId) changes.push({ field: "tokenId", from: before.tokenId, to: tokenId });
  if (tlsVerify !== before.tlsVerify) changes.push({ field: "tlsVerify", from: before.tlsVerify, to: tlsVerify });
  const newSecret = secret !== undefined && secret !== savedSecret(before.name) ? secret : undefined;
  if (newSecret !== undefined) changes.push({ field: "secret", from: "kept", to: "replaced" });
  const { warning: _warning, ...rest } = before;
  const after: ProxmoxConnection = { ...rest, url, tokenId, tlsVerify, ...(tlsVerify ? {} : { warning: INSECURE_WARNING }) };
  return {
    plan: { before, after, changes, changed: changes.length > 0, ...(url !== before.url ? { tokenGoesTo: url } : {}) },
    ...(newSecret === undefined ? {} : { secret: newSecret }),
  };
}

/** Checks an edition without writing or calling the server: the row before and after, and what changes. */
export function planConnectionEdit(input: EditConnectionInput, deps: ProxmoxDeps = {}): ConnectionEditPlan {
  return prepareEdit(input, deps).plan;
}

/**
 * Edits a connection. With `test` (the default), the new data is tested in
 * memory first: a failure writes nothing and says so in `details.saved`.
 * Saved without a test, the last test and the version are cleared, since
 * they were of the data of before.
 */
export async function editConnection(input: EditConnectionInput, options: { test?: boolean } = {}, deps: ProxmoxDeps = {}): Promise<ConnectionEditResult> {
  const { plan, secret } = prepareEdit(input, deps);
  const { after, changes, tokenGoesTo } = plan;
  if (!plan.changed) return { connection: plan.before, changed: false, tested: null, changes };
  let tested: ConnectionTest | null = null;
  if (options.test !== false) {
    const transport = apiTransport({ url: after.url!, tokenId: after.tokenId!, secret: secret ?? getCredential(credentialName(after.name)), tlsVerify: after.tlsVerify, fetch: deps.fetch });
    try {
      tested = await probe(transport, after.name, deps);
    } catch (e) {
      if (!(e instanceof ProxmoxError)) throw e;
      throw new ProxmoxError(e.kind, `${e.message} Nothing was saved: the connection keeps its data. To save anyway, repeat with --no-test.`, { ...e.details, saved: false });
    }
  }
  const saved: ProxmoxConnection = { ...after, testedAt: tested?.testedAt ?? null, version: tested?.version ?? null };
  writing(deps, (db) => db.transaction(() => {
    db.query("UPDATE proxmox_connections SET url = ?, token_id = ?, tls_verify = ?, tested_at = ?, version = ? WHERE name = ?").run(saved.url, saved.tokenId, saved.tlsVerify ? 1 : 0, saved.testedAt, saved.version, saved.name);
    // Inside the transaction: a vault that fails to save rolls the row back, and the old secret stays.
    if (secret !== undefined) setCredential(credentialName(saved.name), secret);
  })());
  return { connection: saved, changed: true, tested, changes, ...(tokenGoesTo ? { tokenGoesTo } : {}) };
}

/* ------------------------------------------------------------ Use and test */

/** The named connection, or the only one registered (AC-012). */
export function resolveConnection(name: string | undefined, deps: ProxmoxDeps = {}): ProxmoxConnection {
  if (name !== undefined) return requireConnection(name, deps);
  const all = listConnections(deps);
  if (!all.length) throw error.notFound(`No Proxmox connection yet. Add one with: ${addHint()}`);
  if (all.length > 1) throw error.usage(`Choose the connection with --connection <name>: ${all.map((c) => c.name).join(", ")}.`, { connections: all.map((c) => c.name) });
  return all[0]!;
}

/** Address, credential and certificate rule of an API connection. The secret comes out of the vault here. */
export function apiAccess(connection: ProxmoxConnection): Pick<ApiTransportOptions, "url" | "tokenId" | "secret" | "tlsVerify"> {
  return { url: connection.url!, tokenId: connection.tokenId!, secret: getCredential(credentialName(connection.name)), tlsVerify: connection.tlsVerify };
}

/** Transport of a connection. `writeTimeoutMs` is the limit of `pvesh create`, see `localTransport`. */
export function openTransport(connection: ProxmoxConnection, deps: ProxmoxDeps = {}, options: { writeTimeoutMs?: number } = {}): ProxmoxTransport {
  const transport = connection.mode === "local"
    ? localTransport({ run: deps.run, isRoot: deps.isRoot, ...options })
    : apiTransport({ ...apiAccess(connection), fetch: deps.fetch, upload: deps.upload });
  return { ...(deps.uploadOptions ? followed(transport, deps.uploadOptions) : transport), origin: { name: connection.name, url: connection.url, only: listConnections(deps).length < 2, tokenId: connection.tokenId } };
}

export interface ConnectionTest {
  connection: string;
  version: string;
  release: string | null;
  nodes: number;
  testedAt: string;
  /** The one state of the server, read from the permissions of its own token (spec 0121). */
  state?: ServerState;
  access?: TokenAccess;
}

const versionSchema = z.object({ version: z.string(), release: z.string().nullish() });

/** Reads the version, the nodes and the permissions of the token, and records the success on the connection. */
export async function testConnection(name: string, deps: ProxmoxDeps = {}): Promise<ConnectionTest> {
  const transport = openTransport(requireConnection(name, deps), deps);
  const tested = await probe(transport, name, deps);
  writing(deps, (db) => db.query("UPDATE proxmox_connections SET tested_at = ?, version = ? WHERE name = ?").run(tested.testedAt, tested.version, name));
  const access = await readTokenAccess(transport);
  return { ...tested, state: stateOf(null, access), access };
}

/** Reads the version and the nodes through a transport, without writing. */
async function probe(transport: ProxmoxTransport, name: string, deps: ProxmoxDeps): Promise<ConnectionTest> {
  const version = versionSchema.safeParse(await transport.request("GET", "/version"));
  const nodes = z.array(z.unknown()).safeParse(await transport.request("GET", "/nodes"));
  if (!version.success || !nodes.success) throw new ProxmoxError("unexpected-response", `Connection "${name}" answered in an unexpected format: is it a Proxmox VE server?`);
  return { connection: name, version: version.data.version, release: version.data.release ?? null, nodes: nodes.data.length, testedAt: (deps.now?.() ?? new Date()).toISOString() };
}
