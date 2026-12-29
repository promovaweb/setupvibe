/**
 * The two ways to reach a Proxmox VE server (spec 0090, FR-003 and FR-004).
 *
 * `apiTransport` calls the REST API (`/api2/json`) with an API token;
 * `localTransport` runs `pvesh` on the node itself, through `sudo -n` when
 * SetupVibe is not root. Both take the same paths and return the `data` field
 * of the answer, so the rest of the module does not know which one it uses.
 *
 * Paths are given raw, without URL encoding: the API transport encodes each
 * segment and `pvesh` takes them as they are. Every failure is a
 * `ProxmoxError` with a `kind`; no message carries the token secret or the
 * `Authorization` header.
 */
import { isRoot as runningAsRoot, realRunner, type CmdResult } from "../exec/runner.ts";
import { throughTailnet } from "./tailnet.ts";

/** Port of the API and of the web interface. */
export const PROXMOX_PORT = "8006";

/** Time limit of one request, in milliseconds (NFR-002). */
export const REQUEST_TIMEOUT_MS = 10_000;

export type ProxmoxErrorKind =
  | "unauthorized"
  | "forbidden"
  | "tls"
  | "unreachable"
  | "timeout"
  | "not-found"
  | "unexpected-response"
  | "permission"
  | "task-failed";

/** A failure of the server, of the way to it or of one of its tasks. */
export class ProxmoxError extends Error {
  constructor(readonly kind: ProxmoxErrorKind, message: string, readonly details: Record<string, unknown> = {}) {
    super(message);
    this.name = "ProxmoxError";
  }
}

/** `DELETE` came with spec 0091 (`pvesh delete` on the node) and `PUT` with spec 0093 (`pvesh set`). */
export type ProxmoxMethod = "GET" | "POST" | "PUT" | "DELETE";

export type ProxmoxParams = Record<string, string | number | boolean | string[]>;

/** The connection a transport belongs to, for the addresses of the console (spec 0098). */
export interface ConnectionOrigin {
  name: string;
  /** `https://host:port`; null on a local connection, which has none. */
  url: string | null;
  /** Whether it is the only connection, so commands do not need to name it. */
  only: boolean;
  /** `user@realm!id` of its API token, for what must not take its own access away (spec 0101); null on a local connection. */
  tokenId?: string | null;
}

export interface ProxmoxTransport {
  /** Set by `openTransport`. */
  origin?: ConnectionOrigin;
  /** Sends one request and returns the `data` field of the answer. */
  request<T>(method: ProxmoxMethod, path: string, params?: ProxmoxParams): Promise<T>;
  /** Changes what already exists: `PUT`, answered at once and without a task. */
  update(path: string, params: ProxmoxParams): Promise<void>;
  /**
   * Reads the network of a node with the changes that were saved and not applied
   * (spec 0099). The API sends them beside `data`; `pvesh` leaves them out, so
   * the local transport compares the files of its own node.
   */
  requestNetwork?(path: string, isThisNode: () => Promise<boolean>): Promise<NetworkAnswer>;
  /**
   * Sends a file as the multipart form of `upload`, in pieces, and returns `data`
   * (spec 0104). Only the API has it: `pvesh` takes no file.
   */
  upload?(path: string, fields: Record<string, string>, filename: string, source: UploadSource, options: UploadOptions): Promise<unknown>;
  /** Runs a program on the node, as root (spec 0104). Only the local transport has it. */
  nodeCommand?(argv: string[], options?: { timeoutMs?: number; input?: CommandInput }): Promise<string>;
}

/** What a program reads from its standard input: never an argument, which every user of the node could see. */
export type CommandInput = ReadableStream<Uint8Array> | string;

/** A file to send: its size and its bytes, read as they are sent. */
export interface UploadSource {
  size: number;
  stream(): ReadableStream<Uint8Array>;
}

export interface UploadOptions {
  /** Limit of the whole upload, which has nothing to do with the one of a request. */
  timeoutMs: number;
  /** Bytes of the file sent so far, and its size. */
  onProgress?: (sent: number, total: number) => void;
  /** Cuts the upload. */
  signal?: AbortSignal;
}

export interface NetworkAnswer {
  data: unknown;
  /** Unified diff; null without changes and undefined when it cannot be known. */
  changes: string | null | undefined;
}

/** Options the API transport passes to `fetch`; `tls` is the Bun extension. */
export interface ProxmoxRequestInit {
  method: ProxmoxMethod;
  headers: Record<string, string>;
  redirect: "manual";
  signal: AbortSignal;
  body?: string;
  tls?: { rejectUnauthorized: boolean };
}

/** The part of `fetch` the API transport uses, replaceable in tests. */
export type ProxmoxFetch = (url: string, init: ProxmoxRequestInit) => Promise<Response>;

/** The same for an upload, whose body is a stream. */
export interface ProxmoxUploadInit extends Omit<ProxmoxRequestInit, "body"> {
  body: ReadableStream<Uint8Array>;
}
export type ProxmoxUpload = (url: string, init: ProxmoxUploadInit) => Promise<Response>;

export interface ApiTransportOptions {
  /** `https://host:port`, without a path. */
  url: string;
  /** `user@realm!id`. */
  tokenId: string;
  secret: string;
  tlsVerify: boolean;
  timeoutMs?: number;
  fetch?: ProxmoxFetch;
  upload?: ProxmoxUpload;
}

/** Proxmox takes booleans as 1 and 0. */
function paramText(value: string | number | boolean): string {
  return typeof value === "boolean" ? (value ? "1" : "0") : String(value);
}

/** Name and text of each parameter; a list repeats its name, as both the API and `pvesh` read it. */
const paramPairs = (params: ProxmoxParams) => Object.entries(params).flatMap(([name, value]) => (Array.isArray(value) ? value : [value]).map((v): [string, string] => [name, paramText(v)]));

const seconds = (ms: number) => `${Math.round(ms / 100) / 10} s`;

/** Error codes of Bun and OpenSSL for a certificate that failed the check. */
const TLS_FAILURE = /CERT|SELF_SIGNED|ERR_TLS|ERR_SSL|UNABLE_TO_(VERIFY|GET_ISSUER)/;

/** One line of the reason Proxmox gave, from the JSON body or the status line. */
function reasonOf(body: unknown, response: Response): string {
  const { message, errors } = (body ?? {}) as { message?: unknown; errors?: unknown };
  const fields = errors && typeof errors === "object" ? Object.entries(errors).map(([k, v]) => `${k}: ${String(v).trim()}`).join("; ") : "";
  return [typeof message === "string" && message.trim() ? message.trim() : response.statusText.trim(), fields].filter(Boolean).join(" ");
}

/** Headers of the API token, for a request or a WebSocket. */
export const apiHeaders = ({ tokenId, secret }: Pick<ApiTransportOptions, "tokenId" | "secret">) => ({ Authorization: `PVEAPIToken=${tokenId}=${secret}` });

/** Certificate rule of the connection, as Bun takes it. */
export const apiTls = (tlsVerify: boolean): { tls?: { rejectUnauthorized: boolean } } => (tlsVerify ? {} : { tls: { rejectUnauthorized: false } });

/** Turns a failure of the network into its cause; `clean` takes the secrets out of what the runtime said. */
export function networkFailure(e: unknown, url: string, timeoutMs: number, clean: (text: string) => string): ProxmoxError {
  const { name = "", code = "", message = "" } = (e ?? {}) as { name?: string; code?: string | number; message?: string };
  if (name === "TimeoutError" || name === "AbortError") return new ProxmoxError("timeout", `${url} did not answer in ${seconds(timeoutMs)}.`);
  // An expired certificate is told apart (spec 0120): it was trusted, and renewing it is the fix.
  if (String(code) === "CERT_HAS_EXPIRED" || /certificate (has )?expired/i.test(message)) {
    return new ProxmoxError("tls", `The certificate of ${url} expired (${clean(String(code) || message)}). Renew it on the server, or, until then, edit the connection to skip the check: proxmox connection edit <name> --insecure.`, { reason: "expired" });
  }
  if (TLS_FAILURE.test(String(code)) || /certificate/i.test(message)) {
    return new ProxmoxError("tls", `The certificate of ${url} is not trusted (${clean(String(code) || message)}). Proxmox uses a self-signed certificate by default: install a trusted one, or edit the connection to skip the check: proxmox connection edit <name> --insecure.`);
  }
  return new ProxmoxError("unreachable", `Cannot reach ${url}: ${clean(message || String(code) || "connection failed")}`);
}

/**
 * Multipart form with the file at the end, as the server of Proxmox reads it: the
 * other fields come before the file, and the length has to be known, because it
 * takes no chunked body. Nothing is read before it is asked for.
 */
function multipart(fields: Record<string, string>, filename: string, source: UploadSource, onProgress?: UploadOptions["onProgress"]) {
  const boundary = `setupvibe-${crypto.randomUUID()}`;
  const encode = (value: string) => new TextEncoder().encode(value);
  const head = encode([
    ...Object.entries(fields).map(([name, value]) => `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`),
    `--${boundary}\r\nContent-Disposition: form-data; name="filename"; filename="${filename}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
  ].join(""));
  const tail = encode(`\r\n--${boundary}--\r\n`);
  const state: { failure?: string } = {};
  async function* pieces() {
    yield head;
    let sent = 0;
    try {
      for await (const chunk of source.stream()) {
        sent += chunk.length;
        if (sent > source.size) break;
        onProgress?.(sent, source.size);
        yield chunk;
      }
      if (sent !== source.size) throw new Error("it changed while it was being sent");
    } catch (e) {
      state.failure = e instanceof Error ? e.message : String(e);
      throw e;
    }
    yield tail;
  }
  const iterator = pieces();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await iterator.next();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    async cancel() { await iterator.return(undefined); },
  }, { highWaterMark: 0 });
  return { body, state, headers: { "Content-Type": `multipart/form-data; boundary=${boundary}`, "Content-Length": String(head.length + source.size + tail.length) } };
}

async function fetchThroughTailnet(target: string, init: ProxmoxRequestInit | ProxmoxUploadInit): Promise<Response> {
  const { url, init: sent } = await throughTailnet(target, init);
  return fetch(url, sent);
}

/** Transport over the REST API with an API token. */
export function apiTransport(options: ApiTransportOptions): ProxmoxTransport {
  const { url, tokenId, secret, tlsVerify, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const send: ProxmoxFetch = options.fetch ?? fetchThroughTailnet;
  const sendFile: ProxmoxUpload = options.upload ?? fetchThroughTailnet;
  // A proxy or the runtime may quote what it received: the secret never goes on.
  const clean = (text: string) => text.replaceAll(secret, "***");

  /** Sends one request and returns the whole body, which has `data`. */
  async function exchange(method: ProxmoxMethod, path: string, params: ProxmoxParams = {}): Promise<{ data: unknown; changes?: unknown }> {
    const hasForm = method === "POST" || method === "PUT";
    const form = new URLSearchParams(paramPairs(params)).toString();
    return answerOf(path, timeoutMs, () => send(`${targetOf(path)}${!hasForm && form ? `?${form}` : ""}`, {
      method,
      headers: {
        Accept: "application/json",
        ...apiHeaders({ tokenId, secret }),
        ...(hasForm ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      redirect: "manual",
      // The same signal covers the headers and the body.
      signal: AbortSignal.timeout(timeoutMs),
      ...(hasForm ? { body: form } : {}),
      ...apiTls(tlsVerify),
    }));
  }

  const targetOf = (path: string) => `${url}/api2/json${path.split("/").map(encodeURIComponent).join("/")}`;

  /** Body of an answer, or the failure it stands for. */
  async function answerOf(path: string, limit: number, work: () => Promise<Response>): Promise<{ data: unknown; changes?: unknown }> {
    let response: Response;
    let text: string;
    try {
      response = await work();
      text = await response.text();
    } catch (e) {
      throw networkFailure(e, url, limit, clean);
    }
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    const { status } = response;
    const reason = clean(reasonOf(body, response));
    const details = { status, path };
    if (status === 401) throw new ProxmoxError("unauthorized", `${url} refused the API token ${tokenId} (401). Check the token and its secret.`, details);
    if (status === 403) throw new ProxmoxError("forbidden", `The API token lacks permission on ${url} (403)${reason ? `: ${reason}` : "."}`, details);
    if (status === 404 || /does not exist/i.test(reason)) throw new ProxmoxError("not-found", `Proxmox did not find ${path}${reason ? `: ${reason}` : "."}`, details);
    // 595 to 599: the node that answered could not reach the node of the path.
    if (status >= 595 && status <= 599) throw new ProxmoxError("unreachable", `Proxmox could not reach the node of ${path} (${status})${reason ? `: ${reason}` : "."}`, details);
    if (status < 200 || status > 299 || !body || typeof body !== "object" || !("data" in body)) {
      throw new ProxmoxError("unexpected-response", `Unexpected response from ${url} (status ${status})${reason ? `: ${reason}` : "."}`, details);
    }
    return body;
  }

  const transport: ProxmoxTransport = {
    update: (path, params) => transport.request("PUT", path, params),
    request: async <T>(method: ProxmoxMethod, path: string, params?: ProxmoxParams) => (await exchange(method, path, params)).data as T,
    async requestNetwork(path) {
      const { data, changes } = await exchange("GET", path);
      return { data, changes: typeof changes === "string" && changes ? changes : null };
    },
    async upload(path, fields, filename, source, { timeoutMs: limit, onProgress, signal }) {
      const timeout = AbortSignal.timeout(limit);
      const { body, state, headers } = multipart(fields, filename, source, onProgress);
      try {
        const answer = await answerOf(path, limit, () => sendFile(targetOf(path), {
          method: "POST", headers: { Accept: "application/json", ...apiHeaders({ tokenId, secret }), ...headers },
          redirect: "manual", signal: signal ? AbortSignal.any([timeout, signal]) : timeout, body, ...apiTls(tlsVerify),
        }));
        return answer.data;
      } catch (e) {
        if (state.failure === undefined) throw e;
        throw new ProxmoxError("unexpected-response", `The upload of ${filename} stopped, because the file could not be read to the end: ${state.failure}.`, { path });
      }
    },
  };
  return transport;
}

/** Runs one program without a shell; code 124 is the time limit and 127 a missing program. */
export type PveshRun = (argv: string[], options: { timeoutMs: number; input?: CommandInput }) => Promise<CmdResult>;

/** Runs a program that reads its standard input, one piece at a time: the next one is only asked for when this one went through. */
async function spawnWithInput(argv: string[], input: CommandInput, timeoutMs: number): Promise<CmdResult> {
  const child = Bun.spawn(argv, { stdin: "pipe", stdout: "pipe", stderr: "pipe", env: { ...process.env, LC_ALL: "C" } });
  let late = false;
  const timer = setTimeout(() => {
    late = true;
    child.kill();
  }, timeoutMs);
  const output = Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  let failure: unknown;
  const source = typeof input === "string" ? new Blob([input]).stream() : input;
  const reader = source.getReader();
  try {
    while (child.exitCode === null) {
      const { done, value } = await Promise.race([reader.read(), child.exited.then(() => ({ done: true, value: undefined }))]);
      if (done || !value) break;
      try {
        child.stdin.write(value);
        await child.stdin.flush();
      } catch {
        // The program ended before reading it all: its code tells why.
        break;
      }
    }
  } catch (e) {
    failure = e ?? new Error("the input failed");
    child.kill();
  }
  await Promise.resolve(child.stdin.end()).catch(() => undefined);
  const [stdout, stderr, code] = await output;
  clearTimeout(timer);
  void reader.cancel().catch(() => undefined);
  if (failure !== undefined) throw failure;
  return { code: late ? 124 : code, stdout, stderr };
}

const spawnPvesh: PveshRun = async (argv, { timeoutMs, input }) => {
  try {
    if (input !== undefined) return await spawnWithInput(argv, input, timeoutMs);
    // sudo and pvesh answer in English, which is what the messages below look for.
    return await realRunner().exec({ argv, timeoutMs, env: { LC_ALL: "C" } });
  } catch (e) {
    if ((e as { code?: string }).code === "ENOENT") return { code: 127, stdout: "", stderr: `${argv[0]} not found` };
    throw e;
  }
};

export interface LocalTransportOptions {
  run?: PveshRun;
  isRoot?: () => boolean;
  timeoutMs?: number;
  /**
   * Time limit of `pvesh create`, `pvesh set` and `pvesh delete`. Unlike the API, `pvesh` may only return
   * when the task it started ends, so a write needs the limit of the task.
   */
  writeTimeoutMs?: number;
}

/**
 * A write of `pvesh` may print the log of the task before the JSON answer: the
 * last JSON line counts. One without an answer may print nothing at all.
 */
function parsePvesh(stdout: string, write: boolean): unknown {
  if (write && !stdout.trim()) return null;
  try {
    return JSON.parse(stdout);
  } catch (e) {
    if (!write) throw e;
    const lines = stdout.split("\n").map((l) => l.trim()).filter(Boolean).reverse();
    for (const line of lines) {
      if (line.startsWith("UPID:")) return line;
      try {
        return JSON.parse(line);
      } catch {
        // A line of the task log.
      }
    }
    throw e;
  }
}

/** The network file of a node and the one with the changes not applied yet, both readable by every user. */
const NETWORK_FILE = "/etc/network/interfaces";
const PENDING_NETWORK_FILE = "/etc/network/interfaces.new";

const PVESH_COMMAND: Record<ProxmoxMethod, string> = { GET: "get", POST: "create", PUT: "set", DELETE: "delete" };

/** Transport over `pvesh` on a Proxmox node. */
export function localTransport(options: LocalTransportOptions = {}): ProxmoxTransport {
  const { run = spawnPvesh, isRoot = runningAsRoot, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const writeTimeoutMs = Math.max(timeoutMs, options.writeTimeoutMs ?? timeoutMs);
  const transport: ProxmoxTransport = {
    update: (path, params) => transport.request("PUT", path, params),
    async requestNetwork(path, isThisNode) {
      const data = await transport.request("GET", path);
      if (!(await isThisNode())) return { data, changes: undefined };
      // The same comparison Proxmox makes. Without -N, a missing file is an error and not an empty one.
      const { code, stdout, stderr } = await run(["diff", "-b", "-u", NETWORK_FILE, PENDING_NETWORK_FILE], { timeoutMs });
      if (code === 1 && stdout) return { data, changes: stdout };
      return { data, changes: code === 0 || /interfaces\.new: No such file/.test(stderr) ? null : undefined };
    },
    async nodeCommand(argv, { timeoutMs: limit = timeoutMs, input } = {}) {
      const [program = ""] = argv;
      const { code, stdout, stderr } = await run([...(isRoot() ? [] : ["sudo", "-n"]), ...argv], { timeoutMs: limit, ...(input === undefined ? {} : { input }) });
      if (code === 0) return stdout;
      const reason = stderr.trim().split("\n").filter(Boolean).slice(-3).join(" ");
      const details = { program, code };
      if (code === 124) throw new ProxmoxError("timeout", `${program} did not finish in ${seconds(limit)}.`, details);
      if (/^sudo:|not allowed to execute|may not run sudo/im.test(stderr)) {
        throw new ProxmoxError("permission", `This user cannot run ${program} as root, which the files of the node need. Run SetupVibe as root, or allow ${program} in sudoers.`, details);
      }
      throw new ProxmoxError("unexpected-response", `${program} failed with code ${code}${reason ? `: ${reason}` : "."}`, details);
    },
    async request<T>(method: ProxmoxMethod, path: string, params: ProxmoxParams = {}): Promise<T> {
      const write = method !== "GET";
      const limit = write ? writeTimeoutMs : timeoutMs;
      const argv = [
        ...(isRoot() ? [] : ["sudo", "-n"]),
        "pvesh", PVESH_COMMAND[method], path,
        ...paramPairs(params).flatMap(([k, v]) => [`--${k}`, v]),
        "--output-format", "json",
      ];
      const result = await run(argv, { timeoutMs: limit });
      const details = { path, code: result.code };
      const reason = result.stderr.trim().split("\n").filter(Boolean).slice(-3).join(" ");
      if (result.code !== 0) {
        if (result.code === 124) throw new ProxmoxError("timeout", `pvesh did not answer in ${seconds(limit)}.`, details);
        if (result.code === 127 || /pvesh: command not found/.test(reason)) throw new ProxmoxError("unreachable", "pvesh was not found: this machine is not a Proxmox node.", details);
        if (/^sudo:|not allowed to execute|may not run sudo|please run as root/im.test(result.stderr)) {
          throw new ProxmoxError("permission", "This user cannot run pvesh as root. Run SetupVibe as root, or allow it in sudoers with: <user> ALL=(root) NOPASSWD: /usr/bin/pvesh", details);
        }
        if (/permission check failed/i.test(reason)) throw new ProxmoxError("forbidden", `Proxmox refused the request: ${reason}`, details);
        if (/does not exist/i.test(reason)) throw new ProxmoxError("not-found", `Proxmox did not find ${path}: ${reason}`, details);
        throw new ProxmoxError("unexpected-response", `pvesh failed with code ${result.code}${reason ? `: ${reason}` : "."}`, details);
      }
      try {
        return parsePvesh(result.stdout, write) as T;
      } catch {
        throw new ProxmoxError("unexpected-response", `Unexpected response from pvesh for ${path}: it is not JSON.`, details);
      }
    },
  };
  return transport;
}
