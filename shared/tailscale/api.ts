/**
 * HTTP transport of the Tailscale API (spec 0117, T033).
 *
 * One client per credential: an OAuth client (ID and secret, exchanged for a
 * one hour access token kept only in memory) or an API access token. Every
 * request goes to the fixed origin `https://api.tailscale.com`, under
 * `/api/v2/`, with a time limit and `redirect: "manual"`, so a redirect is
 * an error and the credential never follows it to another host.
 *
 * Failures are `TailscaleApiError` with a kind and, for 403, the scope the
 * route needs by name (trust credentials table, R-009). No message carries
 * the credential: `redact` masks `tskey-` values and the exact values of the
 * credential and of the access token, even when the server echoes them.
 *
 * `fetch`, the clock and the wait of a 429 are injectable through
 * `tailscaleApiDeps` or the second argument of `createApiClient`; the tests
 * never reach the network.
 */
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { redactSecrets } from "./manage.ts";

/** The only origin the transport talks to. */
export const TAILSCALE_API_ORIGIN = "https://api.tailscale.com";
/** Host named in network errors. */
export const TAILSCALE_API_HOST = "api.tailscale.com";
/** Time limit of one request, in milliseconds. */
export const REQUEST_TIMEOUT_MS = 10_000;
/** The access token is renewed this long before it expires. */
const TOKEN_MARGIN_MS = 60_000;
/** Longest wait honored from a 429 `Retry-After`. */
const MAX_RETRY_WAIT_MS = 5_000;

export type TailscaleCredential =
  | { kind: "oauth"; clientId: string; clientSecret: string }
  | { kind: "api-token"; token: string };

export type HttpMethod = "GET" | "POST" | "DELETE";

/** Options the transport passes to `fetch`. */
export interface TailscaleRequestInit {
  method: HttpMethod;
  headers: Record<string, string>;
  redirect: "manual";
  signal: AbortSignal;
  body?: string;
}

export type TailscaleFetch = (url: string, init: TailscaleRequestInit) => Promise<Response>;

export interface TailscaleApiDeps {
  fetch: TailscaleFetch;
  /** Milliseconds since the epoch. */
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

/** Replaceable parts, for tests: the HTTP call, the clock and the wait. */
export const tailscaleApiDeps: TailscaleApiDeps = {
  fetch: (url, init) => fetch(url, init),
  now: () => Date.now(),
  sleep: (ms) => Bun.sleep(ms),
};

export type TailscaleErrorKind = "unauthorized" | "forbidden" | "precondition" | "not-found" | "rate-limited" | "unreachable" | "timeout" | "unexpected";

/** A failure of the API or of the way to it. */
export class TailscaleApiError extends AppError {
  constructor(readonly kind: TailscaleErrorKind, code: ExitCode, message: string, readonly status?: number, readonly scope?: string) {
    super(code, message, { kind, ...(status ? { status } : {}), ...(scope ? { scope } : {}) });
    this.name = "TailscaleApiError";
  }
}

/** Encodes one path segment, dots included, so an ID never walks the path. */
export function seg(value: string): string {
  return encodeURIComponent(value).replace(/\./g, "%2E");
}

/**
 * Scope a route needs, by the trust credentials table (R-009); undefined for
 * the token exchange.
 */
export function scopeFor(method: HttpMethod, path: string): string | undefined {
  if (path.endsWith("/oauth/token")) return undefined;
  if (/\/tailnet\/[^/]+\/keys(\/|$)/.test(path)) return method === "GET" && /\/keys\/[^/]+$/.test(path) ? "auth_keys:read" : "auth_keys";
  if (/\/tailnet\/[^/]+\/acl\/validate$/.test(path)) return "policy_file:read";
  if (/\/tailnet\/[^/]+\/acl$/.test(path)) return method === "GET" ? "policy_file:read" : "policy_file";
  if (/\/tailnet\/[^/]+\/devices$/.test(path)) return "devices:core:read";
  if (/\/device\//.test(path)) return method === "GET" ? "devices:core:read" : "devices:core";
  return undefined;
}

/** One answer of the API. */
export interface ApiAnswer {
  status: number;
  headers: Headers;
  text: string;
}

export interface RequestOptions {
  json?: unknown;
  /** Raw body, sent with `contentType`. */
  text?: string;
  contentType?: string;
  accept?: string;
  headers?: Record<string, string>;
}

/** Scopes and lifetime the OAuth exchange answered. */
export interface Exchange {
  scope?: string[];
  expiresIn?: number;
}

export interface TailscaleApiClient {
  readonly kind: TailscaleCredential["kind"];
  /** Sends one request; a status of 400 or more throws `TailscaleApiError`. */
  request(method: HttpMethod, path: string, options?: RequestOptions): Promise<ApiAnswer>;
  getJson<T = any>(path: string): Promise<T>;
  sendJson<T = any>(method: "POST" | "DELETE", path: string, body?: unknown): Promise<T>;
  /** Exchanges the OAuth client for a token now; undefined for an API token. */
  exchange(): Promise<Exchange | undefined>;
  /** Masks every secret this client knows, and any `tskey-` value. */
  redact(text: string): string;
}

const DENIED = (scope?: string) => (scope ? `A credencial não tem a permissão ${scope}.` : "A credencial não tem permissão para esta ação.");

/** Creates a client for one credential. The access token lives only in this object. */
export function createApiClient(credential: TailscaleCredential, deps: TailscaleApiDeps = tailscaleApiDeps): TailscaleApiClient {
  let token: { value: string; until: number } | undefined;
  const secrets = credential.kind === "oauth" ? [credential.clientSecret, credential.clientId] : [credential.token];

  const redact = (text: string): string => {
    let out = text;
    for (const s of [...secrets, ...(token ? [token.value] : [])]) if (s.length >= 4) out = out.split(s).join("••••");
    return redactSecrets(out);
  };

  /** One HTTP call to the fixed origin, with the time limit and no redirect. */
  async function send(method: HttpMethod, path: string, headers: Record<string, string>, body?: string): Promise<ApiAnswer> {
    if (!path.startsWith("/api/v2/")) throw new TailscaleApiError("unexpected", ExitCode.GENERIC_ERROR, "Caminho fora da API do Tailscale.");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), REQUEST_TIMEOUT_MS);
    try {
      const response = await deps.fetch(`${TAILSCALE_API_ORIGIN}${path}`, { method, headers, redirect: "manual", signal: controller.signal, ...(body !== undefined ? { body } : {}) });
      return { status: response.status, headers: response.headers, text: await response.text() };
    } catch (e) {
      const name = (e as { name?: string })?.name;
      if (name === "TimeoutError" || name === "AbortError" || controller.signal.aborted) throw new TailscaleApiError("timeout", ExitCode.NETWORK_OR_API, `Não foi possível alcançar ${TAILSCALE_API_HOST}: o tempo de ${REQUEST_TIMEOUT_MS / 1000} s acabou.`);
      throw new TailscaleApiError("unreachable", ExitCode.NETWORK_OR_API, `Não foi possível alcançar ${TAILSCALE_API_HOST}. Confira a conexão com a internet.`);
    } finally {
      clearTimeout(timer);
    }
  }

  /** The server's own message, masked and cut, for the error text. */
  const reasonOf = (text: string): string => {
    let message = text;
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      if (typeof parsed?.message === "string") message = parsed.message;
    } catch {
      /* not JSON: use the text */
    }
    return redact(message.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()).slice(0, 300);
  };

  function failure(answer: ApiAnswer, method: HttpMethod, path: string): TailscaleApiError {
    const scope = scopeFor(method, path);
    const reason = reasonOf(answer.text);
    const suffix = reason ? ` Resposta do Tailscale: ${reason}` : "";
    const status = answer.status;
    if (status >= 300 && status < 400) return new TailscaleApiError("unexpected", ExitCode.NETWORK_OR_API, `${TAILSCALE_API_HOST} respondeu com um redirecionamento (${status}), que não é seguido.`, status);
    if (status === 401) return new TailscaleApiError("unauthorized", ExitCode.CREDENTIALS, "A credencial foi recusada pelo Tailscale. Confira se ela não foi revogada ou não venceu.", status);
    if (status === 403) return new TailscaleApiError("forbidden", ExitCode.CREDENTIALS, `${DENIED(scope)}${suffix}`, status, scope);
    if (status === 404) return new TailscaleApiError("not-found", ExitCode.NOT_FOUND, `O Tailscale não encontrou o recurso pedido.${suffix}`, status);
    if (status === 412) return new TailscaleApiError("precondition", ExitCode.CONFIG, `A versão lida mudou no Tailscale.${suffix}`, status);
    if (status === 429) return new TailscaleApiError("rate-limited", ExitCode.NETWORK_OR_API, `O Tailscale pediu para esperar antes de novos pedidos.${suffix}`, status);
    return new TailscaleApiError("unexpected", ExitCode.NETWORK_OR_API, `Resposta inesperada de ${TAILSCALE_API_HOST} (${status}).${suffix}`, status);
  }

  /** Exchanges the OAuth client for an access token (client credentials grant). */
  async function exchange(): Promise<Exchange | undefined> {
    if (credential.kind !== "oauth") return undefined;
    const body = new URLSearchParams({ client_id: credential.clientId, client_secret: credential.clientSecret, grant_type: "client_credentials" }).toString();
    const path = "/api/v2/oauth/token";
    const answer = await send("POST", path, { "content-type": "application/x-www-form-urlencoded", accept: "application/json" }, body);
    if (answer.status >= 300) throw failure(answer, "POST", path);
    let parsed: { access_token?: unknown; expires_in?: unknown; scope?: unknown };
    try {
      parsed = JSON.parse(answer.text);
    } catch {
      parsed = {};
    }
    if (typeof parsed.access_token !== "string" || !parsed.access_token) throw new TailscaleApiError("unauthorized", ExitCode.CREDENTIALS, "A credencial foi recusada pelo Tailscale: a troca não devolveu um token.");
    const seconds = typeof parsed.expires_in === "number" && parsed.expires_in > 0 ? parsed.expires_in : 3600;
    token = { value: parsed.access_token, until: deps.now() + seconds * 1000 - TOKEN_MARGIN_MS };
    const scope = typeof parsed.scope === "string" && parsed.scope.trim() ? parsed.scope.split(/[\s,]+/).filter(Boolean) : undefined;
    return { ...(scope ? { scope } : {}), expiresIn: seconds };
  }

  async function bearer(): Promise<string> {
    if (credential.kind === "api-token") return credential.token;
    if (!token || deps.now() >= token.until) await exchange();
    return token!.value;
  }

  async function request(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<ApiAnswer> {
    const body = options.json !== undefined ? JSON.stringify(options.json) : options.text;
    const contentType = options.json !== undefined ? "application/json" : options.contentType;
    const attempt = async () => send(method, path, { authorization: `Bearer ${await bearer()}`, accept: options.accept ?? "application/json", ...(contentType && body !== undefined ? { "content-type": contentType } : {}), ...(options.headers ?? {}) }, body);
    let answer = await attempt();
    // An OAuth token revoked or expired in the middle: one new token, once.
    if (answer.status === 401 && credential.kind === "oauth") {
      token = undefined;
      answer = await attempt();
    }
    // A 429 on a read: one wait and one new try.
    if (answer.status === 429 && method === "GET") {
      const after = Number(answer.headers.get("retry-after"));
      await deps.sleep(Math.min(Number.isFinite(after) && after > 0 ? after * 1000 : 1000, MAX_RETRY_WAIT_MS));
      answer = await attempt();
    }
    if (answer.status >= 300) throw failure(answer, method, path);
    return answer;
  }

  const parse = (answer: ApiAnswer): any => {
    if (!answer.text.trim()) return {};
    try {
      return JSON.parse(answer.text);
    } catch {
      throw new TailscaleApiError("unexpected", ExitCode.NETWORK_OR_API, `Resposta inesperada de ${TAILSCALE_API_HOST}: o corpo não é JSON.`, answer.status);
    }
  };

  return {
    kind: credential.kind,
    request,
    getJson: async (path) => parse(await request("GET", path)),
    sendJson: async (method, path, body) => parse(await request(method, path, body === undefined ? {} : { json: body })),
    exchange,
    redact,
  };
}
