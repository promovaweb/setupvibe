/**
 * The tag:setupvibe tag in the tailnet policy (spec 0117, T035).
 *
 * The policy is HuJSON: JSON with `//` and `/* *\/` comments and trailing
 * commas. The scanner here keeps the position of every token, so the edit
 * inserts one line (or one `tagOwners` block) into the original text and
 * leaves every other byte as it was: comments, commas, spacing and order.
 *
 * Safety: after the edit the new text is read again, and its value must be
 * the old value plus the tag. When the text cannot be edited with that
 * guarantee (`tagOwners` twice or not an object, a policy that is not an
 * object or does not parse, a policy above 1 MiB, a validation that fails,
 * a read without `ETag`), nothing is written and the snippet to paste in the
 * admin console comes back with the reason. The write sends `If-Match` with
 * the version read, and any refusal reads the policy again to explain.
 */
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { TailscaleApiError, type TailscaleApiClient } from "./api.ts";

/** The tag SetupVibe puts on the machines it enrolls (DEC-004). */
export const TAG = "tag:setupvibe";
/** Above this size only the snippet is offered. */
export const MAX_POLICY_BYTES = 1024 * 1024;
const ACL_PATH = "/api/v2/tailnet/-/acl";
const TAG_MEMBER = `"${TAG}": []`;

// --- Scanner and parser -------------------------------------------------------

type Node =
  | { kind: "object"; start: number; end: number; members: Member[] }
  | { kind: "array"; start: number; end: number; items: Node[] }
  | { kind: "scalar"; start: number; end: number; value: unknown };

interface Member {
  key: string;
  keyStart: number;
  value: Node;
}

class HujsonError extends Error {}

/** Recursive descent over the text, skipping whitespace and comments. */
function parseNode(text: string): Node {
  let i = 0;
  const fail = (what: string): never => {
    throw new HujsonError(`${what} na posição ${i}`);
  };
  const skip = () => {
    for (;;) {
      const c = text[i];
      if (c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\ufeff") i++;
      else if (c === "/" && text[i + 1] === "/") {
        const end = text.indexOf("\n", i);
        i = end === -1 ? text.length : end;
      } else if (c === "/" && text[i + 1] === "*") {
        const end = text.indexOf("*/", i + 2);
        if (end === -1) fail("comentário sem fim");
        i = end + 2;
      } else return;
    }
  };
  const readString = (): string => {
    const start = i;
    i++;
    while (i < text.length) {
      const c = text[i];
      if (c === "\\") i += 2;
      else if (c === '"') {
        i++;
        try {
          return JSON.parse(text.slice(start, i)) as string;
        } catch {
          return fail("texto inválido");
        }
      } else if (c === "\n") fail("texto quebrado");
      else i++;
    }
    return fail("texto sem fim");
  };
  const value = (): Node => {
    skip();
    const start = i;
    const c = text[i];
    if (c === "{") {
      i++;
      const members: Member[] = [];
      for (;;) {
        skip();
        if (text[i] === "}") break;
        if (text[i] !== '"') fail("chave esperada");
        const keyStart = i;
        const key = readString();
        skip();
        if (text[i] !== ":") fail("dois-pontos esperado");
        i++;
        members.push({ key, keyStart, value: value() });
        skip();
        if (text[i] === ",") i++;
        else if (text[i] !== "}") fail("vírgula ou fecha-chave esperado");
      }
      i++;
      return { kind: "object", start, end: i, members };
    }
    if (c === "[") {
      i++;
      const items: Node[] = [];
      for (;;) {
        skip();
        if (text[i] === "]") break;
        items.push(value());
        skip();
        if (text[i] === ",") i++;
        else if (text[i] !== "]") fail("vírgula ou fecha-colchete esperado");
      }
      i++;
      return { kind: "array", start, end: i, items };
    }
    if (c === '"') return { kind: "scalar", start, end: (readString(), i), value: JSON.parse(text.slice(start, i)) };
    const literal = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(text.slice(i, i + 64));
    if (!literal) fail("valor inesperado");
    i += literal![0].length;
    return { kind: "scalar", start, end: i, value: JSON.parse(literal![0]) };
  };
  const root = value();
  skip();
  if (i !== text.length) fail("texto depois do fim");
  return root;
}

function toValue(node: Node): unknown {
  if (node.kind === "scalar") return node.value;
  if (node.kind === "array") return node.items.map(toValue);
  const out: Record<string, unknown> = {};
  for (const m of node.members) out[m.key] = toValue(m.value);
  return out;
}

/** Reads a HuJSON text into a plain value; throws on a syntax error. */
export function parseHujson(text: string): unknown {
  return toValue(parseNode(text));
}

/** Deep equality where object key order does not count. */
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, k) => same(x, b[k]));
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b as object, k) && same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

// --- Edit ---------------------------------------------------------------------

const lineStart = (text: string, at: number) => text.lastIndexOf("\n", at - 1) + 1;
const indentAt = (text: string, at: number) => /^[ \t]*/.exec(text.slice(lineStart(text, at)))![0];

/**
 * Inserts lines as the first member of an object. When the opening brace
 * ends its line (maybe with a `//` comment), the lines go right below it,
 * with the indentation of the members; otherwise they go inline after it.
 */
function insertFirst(text: string, obj: Extract<Node, { kind: "object" }>, lines: (indent: string, unit: string) => string[], inline: string): string {
  const after = obj.start + 1;
  const lineEnd = text.indexOf("\n", after);
  const rest = text.slice(after, lineEnd === -1 ? text.length : lineEnd);
  const unit = /\n\t/.test(text) ? "\t" : "  ";
  if (lineEnd !== -1 && /^[ \t]*(\/\/.*)?\r?$/.test(rest)) {
    const first = obj.members[0];
    const indent = first && lineStart(text, first.keyStart) > obj.start ? indentAt(text, first.keyStart) : indentAt(text, obj.start) + unit;
    const eol = rest.endsWith("\r") ? "\r\n" : "\n";
    return text.slice(0, lineEnd + 1) + lines(indent, unit).map((l) => indent + l + eol).join("") + text.slice(lineEnd + 1);
  }
  return text.slice(0, after) + inline + (obj.members.length ? ", " : "") + text.slice(after);
}

/** The snippet to paste in the admin console. */
export function snippetFor(hasTagOwners: boolean): string {
  return hasTagOwners ? `${TAG_MEMBER},` : `"tagOwners": {\n  ${TAG_MEMBER},\n},`;
}

/** Line diff of the old and new texts, with two lines of context. */
export function lineDiff(before: string, after: string): string {
  const a = before.split("\n");
  const b = after.split("\n");
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  let s = 0;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const ctx = 2;
  return [
    "--- política atual",
    "+++ política nova",
    `@@ linha ${p + 1} @@`,
    ...a.slice(Math.max(0, p - ctx), p).map((l) => ` ${l}`),
    ...a.slice(p, a.length - s).map((l) => `-${l}`),
    ...b.slice(p, b.length - s).map((l) => `+${l}`),
    ...a.slice(a.length - s, Math.min(a.length, a.length - s + ctx)).map((l) => ` ${l}`),
  ].join("\n");
}

export type TagEdit =
  | { status: "present"; snippet: string }
  | { status: "insert"; text: string; diff: string; snippet: string }
  | { status: "unsafe"; reason: string; snippet: string };

/** Plans the tag in a policy text: already there, the edited text, or why it cannot be edited. */
export function planTagEdit(text: string): TagEdit {
  const unsafe = (reason: string, hasTagOwners = false): TagEdit => ({ status: "unsafe", reason, snippet: snippetFor(hasTagOwners) });
  if (Buffer.byteLength(text, "utf8") > MAX_POLICY_BYTES) return unsafe("A política passa de 1 MiB; cole o trecho no painel do Tailscale.");
  let root: Node;
  try {
    root = parseNode(text);
  } catch (e) {
    return unsafe(`A política não abre como HuJSON (${(e as Error).message}); cole o trecho no painel do Tailscale.`);
  }
  if (root.kind !== "object") return unsafe("A política não é um objeto; cole o trecho no painel do Tailscale.");
  const owners = root.members.filter((m) => m.key.toLowerCase() === "tagowners");
  if (owners.length > 1) return unsafe("tagOwners aparece mais de uma vez na política; junte os blocos e cole o trecho dentro de um só.", true);
  const before = toValue(root) as Record<string, unknown>;
  let next: string;
  const expected = structuredClone(before) as Record<string, Record<string, unknown>>;
  if (owners.length === 1) {
    const value = owners[0]!.value;
    if (value.kind !== "object") return unsafe("tagOwners não é um objeto na política; corrija no painel do Tailscale e cole o trecho.", true);
    if (value.members.some((m) => m.key.toLowerCase() === TAG)) return { status: "present", snippet: snippetFor(true) };
    next = insertFirst(text, value, () => [`${TAG_MEMBER},`], TAG_MEMBER);
    expected[owners[0]!.key]![TAG] = [];
  } else {
    next = insertFirst(text, root, (_indent, unit) => [`"tagOwners": {`, `${unit}${TAG_MEMBER},`, `},`], `"tagOwners": {${TAG_MEMBER}}`);
    expected.tagOwners = { [TAG]: [] };
  }
  let after: unknown;
  try {
    after = parseHujson(next);
  } catch {
    return unsafe("A edição não produziu um HuJSON válido; nada foi gravado.", owners.length === 1);
  }
  if (!same(after, expected)) return unsafe("A leitura da política editada não bate com a original mais a etiqueta; nada foi gravado.", owners.length === 1);
  return { status: "insert", text: next, diff: lineDiff(text, next), snippet: snippetFor(owners.length === 1) };
}

// --- API ----------------------------------------------------------------------

/** Reads the policy in HuJSON with its version (`ETag`). */
export async function readPolicy(client: TailscaleApiClient): Promise<{ text: string; etag?: string }> {
  const answer = await client.request("GET", ACL_PATH, { accept: "application/hujson" });
  const etag = answer.headers.get("etag") ?? undefined;
  return { text: answer.text, ...(etag ? { etag } : {}) };
}

export interface Validation {
  ok: boolean;
  message?: string;
}

const clean = (client: TailscaleApiClient, text: string) => client.redact(text.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()).slice(0, 500);

/** Validates a policy text with the API before any write. */
export async function validatePolicy(client: TailscaleApiClient, text: string): Promise<Validation> {
  let answer;
  try {
    answer = await client.request("POST", `${ACL_PATH}/validate`, { text, contentType: "application/hujson" });
  } catch (e) {
    if (e instanceof TailscaleApiError && e.status === 400) return { ok: false, message: e.message };
    throw e;
  }
  let body: { message?: unknown; data?: unknown } = {};
  try {
    body = answer.text.trim() ? JSON.parse(answer.text) : {};
  } catch {
    body = {};
  }
  if (typeof body.message === "string" && body.message.trim()) {
    const extra = Array.isArray(body.data) ? body.data.map((d) => JSON.stringify(d)).join("; ") : "";
    return { ok: false, message: clean(client, `${body.message}${extra ? ` ${extra}` : ""}`) };
  }
  return { ok: true };
}

/** `If-Match` takes the version between quotes, as the API gave it. */
const quoted = (etag: string) => (/^(W\/)?".*"$/.test(etag) ? etag : `"${etag}"`);

export interface PreparePlan {
  status: TagEdit["status"];
  changed: boolean;
  diff?: string;
  snippet: string;
  reason?: string;
  validation?: Validation;
  etag?: string;
  /** The edited text, kept for the write; not shown. */
  text?: string;
  canWrite: boolean;
}

/** Reads, plans and validates the tag edit. Nothing is written here. */
export async function planPrepare(client: TailscaleApiClient): Promise<PreparePlan> {
  const policy = await readPolicy(client);
  const edit = planTagEdit(policy.text);
  if (edit.status === "present") return { status: "present", changed: false, snippet: edit.snippet, canWrite: false };
  if (edit.status === "unsafe") return { status: "unsafe", changed: false, snippet: edit.snippet, reason: edit.reason, canWrite: false };
  const validation = await validatePolicy(client, edit.text);
  const base = { status: edit.status, changed: true, diff: edit.diff, snippet: edit.snippet, validation, text: edit.text } as const;
  if (!validation.ok) return { ...base, reason: `O Tailscale não validou a política nova: ${validation.message ?? "sem detalhe"}.`, canWrite: false };
  if (!policy.etag) return { ...base, reason: "A leitura não trouxe a versão da política (ETag); sem ela a gravação não é segura. Cole o trecho no painel do Tailscale.", canWrite: false };
  return { ...base, etag: policy.etag, canWrite: true };
}

/**
 * Writes the edited text over the version read. Any refusal reads the
 * policy again and explains; there is no second try.
 */
export async function writePrepared(client: TailscaleApiClient, plan: PreparePlan): Promise<void> {
  if (!plan.canWrite || !plan.text || !plan.etag) throw error.config(plan.reason ?? "Nada a gravar.");
  try {
    await client.request("POST", ACL_PATH, { text: plan.text, contentType: "application/hujson", accept: "application/hujson", headers: { "if-match": quoted(plan.etag) } });
  } catch (e) {
    const now = await readPolicy(client).catch(() => undefined);
    const changed = e instanceof TailscaleApiError && e.status === 412 ? true : now?.etag !== undefined && now.etag !== plan.etag;
    const present = now ? planTagEdit(now.text).status === "present" : undefined;
    const state = present === undefined ? "Não foi possível reler a política." : present ? "A política atual já tem a etiqueta." : "A política atual ainda não tem a etiqueta.";
    if (changed) throw error.config(`A política mudou depois da leitura e nada foi gravado. ${state} Rode tailscale network prepare --dry-run de novo para rever o plano.`, { snippet: plan.snippet });
    const reason = e instanceof Error ? e.message : String(e);
    throw new TailscaleApiError(e instanceof TailscaleApiError ? e.kind : "unexpected", (e as { code?: ExitCode })?.code ?? ExitCode.NETWORK_OR_API, `O Tailscale recusou a gravação da política: ${reason} ${state}`, e instanceof TailscaleApiError ? e.status : undefined, e instanceof TailscaleApiError ? e.scope : undefined);
  }
}
