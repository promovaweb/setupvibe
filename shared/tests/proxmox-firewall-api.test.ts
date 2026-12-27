/**
 * HTTP API of the firewall of Proxmox: the reads of the three levels, the
 * operations, the OpenAPI document, the refusals and the protection of the
 * management port (spec 0102, AC-012 to AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection } from "../proxmox/connections";
import type { ProxmoxFetch } from "../proxmox/transport";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = [
  "alias create", "alias remove", "alias set", "group create", "group remove", "group set", "ipset add", "ipset create", "ipset delete", "ipset remove",
  "options set", "rule add", "rule move", "rule remove", "rule set",
];
const BASE = "/api/v1/proxmox/casa/firewall";

type Row = Record<string, any>;
const DC = "/cluster/firewall";
const NODE = "/nodes/pve1/firewall";
const VM = "/nodes/pve1/qemu/100/firewall";
const digestOf = (value: unknown) => createHash("sha1").update(JSON.stringify(value)).digest("hex");

/**
 * The firewall as `pve-firewall` keeps it: a new rule always enters first,
 * `moveto` counts before the rule leaves its place, a group with rules is not
 * removed, and a digest that is not the present one refuses the change.
 */
function cluster() {
  const self = {
    nodes: [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }] as Row[],
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
      { vmid: 101, type: "lxc", node: "pve2", name: "dns", status: "running" },
    ] as Row[],
    options: { [DC]: { enable: 1, policy_in: "DROP" }, [VM]: { enable: "1", ipfilter: 1 } } as Record<string, Row>,
    rules: {
      [`${DC}/rules`]: [
        { type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", enable: 1, comment: "Gerência" },
        { type: "in", action: "ACCEPT", macro: "SSH", source: "+gerencia", enable: "1" },
        { type: "in", action: "ACCEPT", proto: "tcp", dport: "8080", source: "dc/escritorio", enable: 1, comment: "Painel" },
        { type: "group", action: "web", enable: 1, iface: "vmbr0" },
        { type: "out", action: "DROP", proto: "udp", dport: "25", enable: 0, log: "info" },
      ],
      [`${DC}/groups/web`]: [{ type: "in", action: "ACCEPT", macro: "HTTPS", enable: 1 }, { type: "in", action: "ACCEPT", proto: "tcp", dport: "80", enable: 1 }],
      [`${DC}/groups/solto`]: [{ type: "in", action: "ACCEPT", macro: "DNS", enable: 1 }, { type: "in", action: "DROP", enable: 0 }],
      [`${VM}/rules`]: [{ type: "in", action: "ACCEPT", proto: "tcp", dport: "22", source: "casa", enable: 1 }, { type: "group", action: "web", enable: 1 }],
    } as Record<string, Row[]>,
    groups: [{ group: "web", comment: "Servidores web" }, { group: "solto" }] as Row[],
    aliases: { [DC]: [{ name: "escritorio", cidr: "203.0.113.0/24", comment: "Sede" }, { name: "livre", cidr: "198.51.100.7" }], [VM]: [{ name: "casa", cidr: "203.0.113.9" }] } as Record<string, Row[]>,
    ipsets: {
      [DC]: [{ name: "gerencia", comment: "Quem administra", entries: [{ cidr: "10.0.0.0/24", comment: "Rede" }, { cidr: "10.0.0.9", nomatch: 1 }] }, { name: "vago", entries: [] }, { name: "cheio", entries: [{ cidr: "livre" }] }],
      [VM]: [{ name: "bloqueio", entries: [{ cidr: "192.0.2.66" }] }],
    } as Record<string, Row[]>,
    log: ["100 6 tap100i0-IN 27/Dec/2026:02:00:00 +0000 policy DROP: SRC=192.0.2.1", "0 6 PVEFW-HOST-IN 27/Dec/2026:02:00:01 +0000 policy DROP: SRC=192.0.2.2", "100 6 tap100i0-IN 27/Dec/2026:02:00:02 +0000 policy DROP: SRC=192.0.2.3"],
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string> }>,
    /** Runs before each request, to change something in the middle. */
    before: (_method: string, _path: string): void => {},
    /** Writes as `METHOD path` and form, without the digest. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map(({ method, path, form: { digest: _, ...form } }) => [`${method} ${path}`, form]),
    digests: () => self.calls.filter((c) => c.method !== "GET").map((c) => c.form.digest),
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.before(method, path);
      self.calls.push({ method, path, form });
      const ok = (data: unknown = null) => Response.json({ data });
      const no = (message: string, status = 500) => Response.json({ data: null, message }, { status });
      const refusal = self.fail[`${method} ${path}`] ?? self.fail[path];
      if (refusal) return no(refusal.message, refusal.status);
      const listed = (rows: Row[]) => { const digest = digestOf(rows); return rows.map((r) => ({ ...r, digest })); };
      const stale = (value: unknown) => form.digest !== undefined && form.digest !== digestOf(value);
      const changed = () => no("detected modified configuration - file changed by other user? Try again.");
      const values = Object.fromEntries(Object.entries(form).filter(([k]) => !["digest", "delete", "moveto", "pos", "rename"].includes(k)));

      if (path === "/nodes") return ok(self.nodes);
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/status") return ok([{ type: "node", name: "pve1", ip: "192.0.2.10", local: 1 }, { type: "node", name: "pve2", ip: "192.0.2.11", local: 0 }]);
      if (path === "/nodes/pve1/qemu/100/config") return ok({ net0: "virtio=BC:24:11:00:00:01,bridge=vmbr0,firewall=1", net1: "virtio=BC:24:11:00:00:02,bridge=vmbr1" });
      if (path === "/nodes/pve2/lxc/101/config") return ok({ net0: "name=eth0,bridge=vmbr0" });
      if (path === `${DC}/macros`) return ok([{ macro: "SSH", descr: "Secure shell traffic" }, { macro: "HTTPS", descr: "WWW over SSL" }, { macro: "PMG", descr: "Proxmox Mail Gateway web interface" }]);

      const [, base, rest] = path.match(/^(.*?\/firewall)\/(.+)$/) ?? [];
      if (base === undefined || rest === undefined) throw new Error(`no route ${method} ${path}`);
      if (rest === "refs") {
        const refs = (scope: string, from: string) => [
          ...(self.ipsets[from] ?? []).map((s) => ({ type: "ipset", name: s.name, ref: `+${s.name}`, scope })),
          ...(self.aliases[from] ?? []).map((a) => ({ type: "alias", name: a.name.toLowerCase(), ref: a.name.toLowerCase(), scope })),
        ];
        return ok([...refs("dc", DC), ...(base === DC ? [] : refs("guest", base)), { type: "ipset", name: "rede-all", ref: "+rede-all", scope: "sdn" }]);
      }
      if (rest === "log") {
        const rows = self.log.filter((l) => base === NODE || l.startsWith("100 "));
        return ok(rows.length ? rows.map((t, i) => ({ n: i + 1, t })) : [{ n: 1, t: "no content" }]);
      }
      if (rest === "options") {
        const now = (self.options[base] ??= {});
        if (method === "GET") return ok({ ...now, digest: digestOf(now) });
        if (stale(now)) return changed();
        Object.assign(now, values);
        return ok();
      }
      if (rest === "groups") {
        if (method === "GET") return ok(listed(self.groups));
        if (form.rename === undefined) { self.groups.push(values); self.rules[`${path}/${form.group}`] = []; return ok(); }
        if (stale(self.groups)) return changed();
        const group = self.groups.find((g) => g.group === form.rename)!;
        self.rules[`${path}/${form.group}`] = self.rules[`${path}/${form.rename}`]!;
        Object.assign(group, values);
        return ok();
      }
      if (/^(rules|groups\/[^/]+)(\/\d+)?$/.test(rest)) {
        const at = rest.match(/\/(\d+)$/)?.[1];
        const key = at === undefined ? path : path.replace(/\/\d+$/, "");
        const rules = (self.rules[key] ??= []);
        if (at === undefined) {
          if (method === "GET") return ok(listed(rules).map((r, pos) => ({ ...r, pos })));
          if (method === "POST") { rules.unshift(values); return ok(); }
          if (rules.length) return no("Security group is not empty");
          delete self.rules[key];
          self.groups = self.groups.filter((g) => !key.endsWith(`/${g.group}`));
          return ok();
        }
        if (stale(rules)) return changed();
        const pos = Number(at);
        if (method === "DELETE") { rules.splice(pos, 1); return ok(); }
        if (form.moveto !== undefined) {
          const to = Number(form.moveto);
          const next = rules.flatMap((r, i) => (i === pos ? [] : i === to ? [rules[pos]!, r] : [r]));
          if (to >= rules.length) next.push(rules[pos]!);
          self.rules[key] = next;
          return ok();
        }
        Object.assign(rules[pos]!, values);
        for (const field of (form.delete ?? "").split(",").filter(Boolean)) delete rules[pos]![field];
        return ok();
      }
      const [kind, name, ...cidr] = rest.split("/");
      if (kind === "aliases") {
        const aliases = (self.aliases[base] ??= []);
        if (name === undefined) { if (method === "GET") return ok(listed(aliases)); aliases.push(values); return ok(); }
        if (stale(aliases)) return changed();
        if (method === "PUT") Object.assign(aliases.find((a) => a.name === name)!, values);
        else self.aliases[base] = aliases.filter((a) => a.name !== name);
        return ok();
      }
      if (kind === "ipset") {
        const sets = (self.ipsets[base] ??= []);
        if (name === undefined) { if (method === "GET") return ok(listed(sets.map(({ entries: _, ...s }) => s))); sets.push({ ...values, entries: [] }); return ok(); }
        const set = sets.find((s) => s.name === name)!;
        if (method === "GET") return ok(listed(set.entries));
        if (method === "POST") { set.entries.unshift(values); return ok(); }
        if (!cidr.length) { if (set.entries.length && form.force !== "1") return no(`IPSet '${name}' is not empty`); self.ipsets[base] = sets.filter((s) => s !== set); return ok(); }
        if (stale(set.entries)) return changed();
        set.entries = set.entries.filter((e: Row) => e.cidr !== cidr.join("/"));
        return ok();
      }
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let server: ReturnType<typeof cluster>;
/** Status of every answer of the server, or `down`. */
let failure: number | "down" | undefined;

const pve: ProxmoxFetch = async (raw, init) => {
  if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  if (failure) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
  const { pathname, search } = new URL(raw);
  return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, fetch: pve, sleep: async () => {} })] } as Command;
  const { command, args, options, path } = parse(root, argv);
  return (await withEdition("server", () => command.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
}

/** Executor that runs the registered command in this process and answers its envelope as `core/cli/index.ts` prints it. */
const realCommand: Executor = (argv, onLine) => {
  const done = (async () => {
    const write = process.stdout.write;
    // The run log prints its events straight to the output of the process.
    process.stdout.write = ((chunk: string | Uint8Array) => {
      for (const line of String(chunk).split("\n")) if (line.trim()) onLine(line);
      return true;
    }) as typeof process.stdout.write;
    let exitCode = 0;
    let envelope: unknown;
    try {
      const { code = 0, data, text } = await runCommand(argv.slice(1));
      exitCode = code;
      envelope = code ? { ok: false, error: new AppError(code, String(text)).toJSON(), data } : { ok: true, data };
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      exitCode = e.code;
      envelope = { ok: false, error: e.toJSON() };
    } finally {
      process.stdout.write = write;
    }
    const stdout = JSON.stringify(envelope);
    onLine(stdout);
    return { exitCode, stdout };
  })();
  return { done, kill: () => {} };
};

async function start(edition: EditionId = "server", executor?: Executor) {
  fx = await startApiFixture({ edition, executor });
  // An address of the documentation, in no network of this machine: where SetupVibe connects from is not known.
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
/** `action` is the words after `proxmox firewall`. */
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", "firewall", ...action.split(" ")], args, options, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, auth?: "none") => fx.call("GET", `${BASE}/${path}`, auth ? { auth } : {});

/** Plans and runs an operation, and returns it when it ends. */
async function execute(action: string, args: string[] = [], options: Record<string, unknown> = {}) {
  const planned = await operate(action, args, options, { dry_run: true });
  expect(planned.json.data?.status, planned.text).toBe("planned");
  const run = await operate(action, args, options, { confirm: true, plan_id: planned.json.data.id });
  expect(run.status, run.text).toBe(202);
  const { id } = run.json.data;
  await until(() => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(id) as { status: string }).status !== "running");
  return (await fx.call("GET", `/api/v1/operations/${id}`)).json.data;
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  server = cluster();
  failure = undefined;
  Object.assign(proxmoxDeps, { fetch: pve, which: () => false });
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

/** Each read with the command that answers the same. */
const READS: Array<[string, string[]]> = [
  ["summary", ["show"]], ["summary?node=pve1", ["show", "--node", "pve1"]], ["summary?guest=100", ["show", "--guest", "100"]],
  ["rules", ["rule", "list"]], ["rules?node=pve1", ["rule", "list", "--node", "pve1"]], ["rules?guest=100", ["rule", "list", "--guest", "100"]], ["rules?group=web", ["rule", "list", "--group", "web"]],
  ["groups", ["group", "list"]], ["groups/web", ["group", "show", "web"]],
  ["aliases", ["alias", "list"]], ["aliases?guest=100", ["alias", "list", "--guest", "100"]],
  ["ipsets", ["ipset", "list"]], ["ipsets?guest=100", ["ipset", "list", "--guest", "100"]], ["ipsets/gerencia", ["ipset", "show", "gerencia"]], ["ipsets/bloqueio?guest=100", ["ipset", "show", "bloqueio", "--guest", "100"]],
  ["macros", ["macros"]], ["log?node=pve1", ["log", "--node", "pve1"]], ["log?guest=100&lines=1", ["log", "--guest", "100", "--lines", "1"]],
];

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 each read brings the data of its command, and writes nothing", async () => {
    await start();
    for (const [path, argv] of READS) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual((await runCommand(["proxmox", "firewall", ...argv])).data);
    }
    expect((await read("summary")).json.data).toMatchObject({ connection: "casa", firewall: { level: { kind: "cluster" }, enabled: true, policyIn: "DROP", management: { covered: true, by: { place: "datacenter rule 0" } } } });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 node, guest and group choose the level", async () => {
    await start();
    expect((await read("rules")).json.data).toMatchObject({ level: { kind: "cluster" }, digest: digestOf(server.rules[`${DC}/rules`]), rules: [{ pos: 0, coversManagement: true }, { pos: 1, macro: "SSH" }, {}, { group: "web", action: null }, { enabled: false }] });
    expect((await read("rules?node=pve1")).json.data).toEqual({ connection: "casa", level: { kind: "node", node: "pve1" }, rules: [], digest: null });
    expect((await read("rules?guest=100")).json.data).toMatchObject({ level: { kind: "guest", vmid: 100, node: "pve1", type: "vm", name: "web" }, rules: [{ dport: "22", source: "casa" }, { group: "web" }] });
    expect((await read("rules?group=web")).json.data).toMatchObject({ level: { kind: "group", group: "web" }, rules: [{ macro: "HTTPS" }, { dport: "80" }] });
    expect((await read("summary?guest=100")).json.data.firewall).toMatchObject({ level: { kind: "guest", vmid: 100 }, filters: { ipfilter: true }, cardsWithout: ["net1"] });
    expect((await read("aliases?guest=100")).json.data).toEqual({ connection: "casa", aliases: [{ name: "casa", cidr: "203.0.113.9", comment: null }] });
  });

  // SPECSFY: AC-012
  test("AC-012 the log brings the last lines of a node or of a machine", async () => {
    await start();
    expect((await read("log?node=pve1")).json.data).toMatchObject({ connection: "casa", level: { kind: "node", node: "pve1" }, lines: [{ n: 1 }, { n: 2 }, { n: 3 }] });
    const last = (await read("log?guest=100&lines=1")).json.data;
    expect(last.lines).toHaveLength(1);
    expect(last.lines[0].text).toContain("SRC=192.0.2.3");
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the routes, their parameters and every field", async () => {
    await start();
    server.ipsets[DC]!.push({ name: "management", entries: [{ cidr: "10.0.0.0/24" }] });
    const bodies: Array<[string, any]> = [];
    for (const [path, reply] of [
      ["summary", "summary"], ["summary", "summary?node=pve1"], ["summary", "summary?guest=100"], ["rules", "rules"], ["rules", "rules?group=web"], ["groups", "groups"], ["groups/{group}", "groups/web"],
      ["aliases", "aliases"], ["ipsets", "ipsets"], ["ipsets/{name}", "ipsets/gerencia"], ["macros", "macros"], ["log", "log?guest=100"],
    ] as const) bodies.push([path, (await read(reply)).json.data]);
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, data: any, at: string) => {
      if (Array.isArray(data)) {
        const list = schema.anyOf?.find((s: any) => s.type === "array") ?? schema;
        if (data.length && typeof data[0] === "object") for (const item of data) compare(list.items, item, `${at}[]`);
        return;
      }
      const options = (schema.anyOf ?? schema.oneOf)?.filter((s: any) => s.type === "object") ?? [schema];
      // The level is one of four: the one with the same kind.
      const object = options.find((s: any) => s.properties?.kind?.const === data.kind) ?? options[0];
      if (!object.properties) return expect(object.additionalProperties, at).toBeTruthy();
      expect(Object.keys(object.properties).sort(), at).toEqual(Object.keys(data).sort());
      for (const [name, field] of Object.entries(object.properties as Record<string, any>)) {
        if (name !== "connection") expect(field.description, `${at}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${at}.${name}`);
      }
    };
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const at = (path: string) => paths[`/api/v1/proxmox/{connection}/firewall/${path}`].get;
      for (const [path, body] of bodies) {
        expect(at(path).summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(at(path).responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        compare(at(path).responses["200"].content["application/json"].schema.properties.data, body, path);
      }
      for (const [path, names] of [["summary", ["guest", "node"]], ["rules", ["group", "guest", "node"]], ["aliases", ["guest"]], ["ipsets", ["guest"]], ["ipsets/{name}", ["guest", "name"]], ["groups/{group}", ["group"]], ["log", ["guest", "lines", "node"]]] as const) {
        const { parameters } = at(path) as { parameters: Array<{ name: string; in: string; description?: string }> };
        expect(parameters.map((p) => p.name).sort(), path).toEqual(["connection", ...names].sort());
        for (const parameter of parameters) if (parameter.in === "query") expect(parameter.description, `${path} ${parameter.name}`).toBeTruthy();
      }
      const described = ["summary", "rules", "groups", "aliases", "ipsets"].map((p) => at(p).description).join("\n");
      for (const command of OPERATIONS) expect(described, command).toContain(`proxmox firewall ${command}`);
      expect(described).toContain("allow-lockout");
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => p.includes("/firewall/")), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes every write, each one with a real plan, and no read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "firewall");
      expect(entries.map((e) => e.path.slice(2).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
      const having = (option: string) => entries.filter((e) => e.options.includes(option)).map((e) => e.path.slice(2).join(" ")).sort();
      expect(having("--allow-lockout")).toEqual(["alias set", "ipset add", "ipset delete", "options set", "rule add", "rule move", "rule remove", "rule set"]);
      expect(having("--expect")).toEqual(["rule move", "rule remove", "rule set"]);
      expect(having("--force")).toEqual(["ipset remove"]);
    }
    await start();
    for (const action of ["show", "rule list", "group list", "group show", "alias list", "ipset list", "ipset show", "macros", "log"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each one plans without writing, and runs with the confirmation", async () => {
    await start("server", realCommand);
    for (const [action, args, options, write] of [
      ["rule add", [], { direction: "in", action: "ACCEPT", proto: "tcp", dport: 443, comment: "HTTPS" }, [`POST ${DC}/rules`, { type: "in", action: "ACCEPT", proto: "tcp", dport: "443", comment: "HTTPS", enable: "1" }]],
      ["rule add", [], { "use-group": "web", guest: 100, disable: true }, [`POST ${VM}/rules`, { type: "group", action: "web", enable: "0" }]],
      ["rule set", ["2"], { dport: "8443", disable: true, expect: digestOf(server.rules[`${DC}/rules`]) }, [`PUT ${DC}/rules/2`, { dport: "8443", enable: "0" }]],
      ["rule move", ["4"], { to: 1 }, [`PUT ${DC}/rules/4`, { moveto: "1" }]],
      ["rule remove", ["1"], { group: "web" }, [`DELETE ${DC}/groups/web/1`, {}]],
      ["group create", ["novo"], { comment: "Novo" }, [`POST ${DC}/groups`, { group: "novo", comment: "Novo" }]],
      ["group set", ["web"], { rename: "sites" }, [`POST ${DC}/groups`, { group: "sites", rename: "web" }]],
      ["alias create", ["sede"], { cidr: "198.51.100.0/24" }, [`POST ${DC}/aliases`, { name: "sede", cidr: "198.51.100.0/24" }]],
      ["alias set", ["casa"], { guest: 100, cidr: "203.0.113.10" }, [`PUT ${VM}/aliases/casa`, { cidr: "203.0.113.10" }]],
      ["alias remove", ["casa"], { guest: 101 }, undefined],
      ["ipset create", ["vpn"], { comment: "VPN" }, [`POST ${DC}/ipset`, { name: "vpn", comment: "VPN" }]],
      ["ipset remove", ["cheio"], { force: true }, [`DELETE ${DC}/ipset/cheio`, { force: "1" }]],
      ["ipset add", ["vago", "10.9.0.0/24"], { nomatch: true, comment: "-fora" }, [`POST ${DC}/ipset/vago`, { cidr: "10.9.0.0/24", nomatch: "1", comment: "-fora" }]],
      ["ipset delete", ["gerencia", "10.0.0.0/24"], {}, [`DELETE ${DC}/ipset/gerencia/10.0.0.0/24`, {}]],
      ["options set", [], { guest: 100, "policy-in": "REJECT", "no-ipfilter": true, dhcp: true }, [`PUT ${VM}/options`, { policy_in: "REJECT", dhcp: "1", ipfilter: "0" }]],
    ] as Array<[string, string[], Record<string, unknown>, unknown]>) {
      server = cluster();
      // An alias that no rule uses, in the other machine.
      server.aliases["/nodes/pve2/lxc/101/firewall"] = [{ name: "casa", cidr: "203.0.113.9" }];
      const planned = await operate(action, args, options, { dry_run: true });
      expect([planned.status, planned.json.data?.status], `${action} ${planned.text}`).toEqual([201, "planned"]);
      expect(planned.json.data.plan.data, action).toMatchObject({ dryRun: true });
      expect(server.sent(), action).toEqual([]);
      const done = await execute(action, args, options);
      expect(done.status, `${action} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(server.sent(), action).toEqual([(write ?? ["DELETE /nodes/pve2/lxc/101/firewall/aliases/casa", {}]) as never]);
    }
    // A group goes with its rules, the last one first.
    server = cluster();
    expect((await execute("group remove", ["solto"])).status).toBe("succeeded");
    expect(server.sent().map(([line]) => line)).toEqual([`DELETE ${DC}/groups/solto/1`, `DELETE ${DC}/groups/solto/0`, `DELETE ${DC}/groups/solto`]);
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 a rule that changed in the middle ends as failed, with how to read it again", async () => {
    await start("server", realCommand);
    const { digest } = (await read("rules")).json.data;
    server.rules[`${DC}/rules`]!.unshift({ type: "in", action: "ACCEPT", macro: "HTTPS", enable: 1 });
    for (const [action, args, options] of [["rule set", ["3"], { dport: "8443" }], ["rule move", ["4"], { to: 3 }], ["rule remove", ["3"], {}]] as Array<[string, string[], Record<string, unknown>]>) {
      const done = await execute(action, args, { ...options, expect: digest });
      expect([done.status, done.exit_code], action).toEqual(["failed", ExitCode.USAGE]);
      expect(done.result.error.message, action).toContain("proxmox firewall rule list");
    }
    expect(server.sent()).toEqual([]);
    // And one that changes between the plan and the request is refused by Proxmox.
    server.before = (method) => { if (method === "DELETE") server.rules[`${DC}/rules`]!.unshift({ type: "in", action: "DROP", enable: 0 }); };
    const rules = structuredClone(server.rules[`${DC}/rules`]!);
    const done = await execute("rule remove", ["3"]);
    expect(done.status).toBe("failed");
    expect(done.result.error.message).toContain("Nothing was changed. Read it again with");
    expect(server.rules[`${DC}/rules`]!.slice(1)).toEqual(rules);
  }, 30_000);

  // SPECSFY: AC-013
  test("AC-013 an empty value takes the field out, only where the command does so", async () => {
    await start("server", realCommand);
    expect((await execute("rule set", ["2"], { source: "", comment: "", proto: "udp" })).status).toBe("succeeded");
    expect(server.rules[`${DC}/rules`]![2]).toEqual({ type: "in", action: "ACCEPT", proto: "udp", dport: "8080", enable: 1 });
    expect((await execute("rule set", ["3"], { iface: "" })).status).toBe("succeeded");
    expect(server.rules[`${DC}/rules`]![3]!.iface).toBeUndefined();
    expect((await execute("rule set", ["4"], { log: "", proto: "", dport: "" })).status).toBe("succeeded");
    expect(server.rules[`${DC}/rules`]![4]).toEqual({ type: "out", action: "DROP", enable: 0 });
    for (const [action, args] of [["group set", ["web"]], ["alias set", ["escritorio"]]] as Array<[string, string[]]>) expect((await execute(action, args, { comment: "" })).status, action).toBe("succeeded");
    expect(server.groups[0]!.comment).toBe("");
    expect(server.sent().at(-1)).toEqual([`PUT ${DC}/aliases/escritorio`, { cidr: "203.0.113.0/24", comment: "" }]);
    for (const [action, args, option] of [["rule set", ["2"], "direction"], ["rule set", ["2"], "expect"], ["rule move", ["2"], "to"], ["group set", ["web"], "rename"], ["alias set", ["livre"], "cidr"], ["options set", [], "policy-in"], ["rule remove", ["2"], "node"]] as Array<[string, string[], string]>) {
      const reply = await operate(action, args, { [option]: "" });
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], `${action} ${option}`).toEqual([400, "invalid_argument", `--${option}`]);
    }
  }, 30_000);
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    const replies = [await operate("rule remove", ["0"], {}, {}, "none")];
    for (const [path] of READS) replies.push(await read(path, "none"));
    for (const reply of replies) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 what does not exist is 404, with what does", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await fx.call("GET", `/api/v1/proxmox/sumiu/firewall/${path}`);
      expect([reply.status, reply.json.error.code], path).toEqual([404, "connection_not_found"]);
    }
    expect(server.calls).toEqual([]);
    for (const [path, text] of [["rules?group=nada", "Existing: solto, web"], ["groups/nada", "Existing: solto, web"], ["ipsets/nada", "Existing: cheio, gerencia, vago"], ["ipsets/gerencia?guest=100", "Existing: bloqueio"], ["summary?node=pve9", "Existing: pve1, pve2"]] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([404, "not_found"]);
      expect(reply.json.error.message, path).toContain(text);
    }
    const guest = await read("rules?guest=999");
    expect([guest.status, guest.json.error?.code]).toEqual([404, "guest_not_found"]);
  });

  // SPECSFY: AC-014
  test("AC-014 two levels, or an invalid value, are 400 before any request", async () => {
    await start();
    for (const [path, field] of [
      ["summary?node=pve1&guest=100", "node"], ["rules?node=pve1&guest=100", "node"], ["rules?guest=100&group=web", "guest"], ["rules?node=pve1&group=web", "node"], ["log?node=pve1&guest=100", "node"],
      ["rules?guest=web", "guest"], ["summary?guest=1", "guest"], ["aliases?guest=x", "guest"], ["ipsets?guest=x", "guest"], ["ipsets/gerencia?guest=x", "guest"],
      ["log", "node"], ["log?node=pve1&lines=0", "lines"], ["log?node=pve1&lines=dez", "lines"], ["log?guest=100&lines=1.5", "lines"], ["log?guest=100&lines=", "lines"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
      expect(reply.json.error.message, path).not.toContain("--");
    }
    // A parameter that the read does not have is not left out in silence.
    for (const path of ["aliases?node=pve1", "groups?guest=100", "macros?node=pve1", "summary?group=web"]) expect((await read(path)).status, path).toBe(400);
    expect(server.calls).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 an option that the command does not have is 400 unknown_option", async () => {
    await start();
    for (const [action, args, options, option] of [
      ["rule add", [], { expect: "x" }, "--expect"], ["rule remove", ["0"], { force: true }, "--force"], ["rule move", ["0"], { pos: 1 }, "--pos"], ["group remove", ["web"], { "allow-lockout": true }, "--allow-lockout"],
      ["alias create", ["x1"], { node: "pve1" }, "--node"], ["ipset remove", ["vago"], { "allow-lockout": true }, "--allow-lockout"], ["options set", [], { group: "web" }, "--group"], ["options set", [], { log: "info" }, "--log"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const reply = await operate(action, args, options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 what may close the management port ends as failed, and goes with allow-lockout", async () => {
    await start("server", realCommand);
    const off = () => { server.options[DC] = {}; server.rules[`${DC}/rules`]!.shift(); };
    const keep = () => {};
    for (const [prepare, action, args, options, line] of [
      [off, "options set", [], { enable: true }, `PUT ${DC}/options`], [keep, "rule remove", ["0"], {}, `DELETE ${DC}/rules/0`], [keep, "rule set", ["0"], { disable: true }, `PUT ${DC}/rules/0`],
      [keep, "rule add", [], { direction: "in", action: "DROP" }, `POST ${DC}/rules`],
    ] as Array<[() => void, string, string[], Record<string, unknown>, string]>) {
      server = cluster();
      prepare();
      const planned = await operate(action, args, options, { dry_run: true });
      expect(planned.json.data.plan.data.plan, action).toMatchObject({ needsAllowLockout: true, management: { covered: false } });
      const failed = await execute(action, args, options);
      expect([failed.status, failed.exit_code], action).toEqual(["failed", ExitCode.USAGE]);
      expect(failed.result.error.message, action).toMatch(/may become unreachable.*proxmox firewall rule add .*--dport 8006/s);
      expect(server.sent(), action).toEqual([]);
      expect((await execute(action, args, { ...options, "allow-lockout": true })).status, action).toBe("succeeded");
      expect(server.sent().map(([sent]) => sent), action).toEqual([line]);
    }
  }, 30_000);

  // SPECSFY: AC-014
  test("AC-014 what the plan refuses ends as failed, with the reason", async () => {
    await start("server", realCommand);
    for (const [action, args, options, text] of [
      ["group remove", ["web"], {}, "in use"], ["alias remove", ["escritorio"], {}, "in use"], ["ipset remove", ["cheio"], {}, "--force"], ["rule remove", ["9"], {}, "positions are 0 to 4"],
      ["rule add", [], { direction: "in" }, "needs --direction and --action"], ["rule add", [], { node: "pve1", guest: 100, direction: "in", action: "ACCEPT" }, "only one of"], ["options set", [], { dhcp: true }, "option of a machine"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const planned = await operate(action, args, options, { dry_run: true });
      const ended = planned.json.data?.status === "planned" ? await execute(action, args, options) : planned.json.data;
      expect([planned.status, ended?.status], `${action} ${planned.text}`).toEqual([201, "failed"]);
      expect(ended.result.error.message, action).toContain(text);
    }
    expect(server.sent()).toEqual([]);
  }, 30_000);

  // SPECSFY: AC-014
  test("AC-014 a server that does not answer is 502 with the kind, and a missing permission is 403", async () => {
    await start();
    for (const [path] of READS) {
      failure = "down";
      const down = await read(path);
      expect([down.status, down.json.error?.code], `${path} ${down.text}`).toEqual([502, "unreachable"]);
      failure = 403;
      const denied = await read(path);
      expect(denied.status, `${path} ${denied.text}`).toBe(403);
    }
    failure = undefined;
    server.fail[`${VM}/log`] = { status: 403, message: "Permission check failed" };
    expect((await read("log?guest=100")).json.error.message).toContain("VM.Console on /vms/100");
    server.nodes[1]!.status = "offline";
    expect((await read("rules?node=pve2")).status).toBe(502);
  });
});
