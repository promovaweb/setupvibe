/**
 * Firewall of Proxmox in the MCP: the read and the changes, by default only
 * planned, the closed schemas, the digest of the rules, the parity with the
 * commands and the protection of the management port (spec 0102, AC-015 to
 * AC-017).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools";
import { parityRows } from "../parity";
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";
import { startMcpFixture } from "./fixtures/service-mcp";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const READ = "proxmox_firewall";
const ACTION = "proxmox_firewall_action";
/** Tools of later specs (0103). */
const AFTER = ["docker_swarm", "docker_swarm_action", "docker_log_history_sources", "docker_log_history_read", "docker_log_history_enable", "tailscale_network", "tailscale_network_action", "machines", "machines_action", "proxmox_cluster", "proxmox_cluster_action", "proxmox_files", "proxmox_files_action", "proxmox_disks", "proxmox_disks_action", "proxmox_node", "proxmox_node_action", "proxmox_metrics", "proxmox_groups", "proxmox_groups_action", "ansible_projects", "ansible_action", "proxmox_connection_edit"];
const TOOLS = [READ, ACTION];
const REAL = { dry_run: false, confirm: true };
/** The 24 commands, by the surface that has them. */
const READ_COMMANDS = { show: "summary", "rule list": "rules", "group list": "groups", "group show": "groups/:group", "alias list": "aliases", "ipset list": "ipsets", "ipset show": "ipsets/:name", macros: "macros", log: "log" };
const WRITE_COMMANDS = ["rule add", "rule set", "rule move", "rule remove", "group create", "group set", "group remove", "alias create", "alias set", "alias remove", "ipset create", "ipset remove", "ipset add", "ipset delete", "options set"];
const HTTPS = { resource: "rule", action: "add", direction: "in", rule_action: "ACCEPT", proto: "tcp", dport: "443", comment: "HTTPS" };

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

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let server: ReturnType<typeof cluster>;
let calls: string[][];
let clients: Client[];

/** Runs the argv of a tool through the real parser and the `proxmox` command, as `--json` answers it. */
async function runCli(argv: string[]): Promise<CliRun> {
  calls.push(argv);
  const fetch = async (raw: string, init: { method: string; body?: string }) => {
    const { pathname, search } = new URL(raw);
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
  };
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db, fetch, sleep: async () => {} })] } as Command;
  try {
    const { data } = (await withEdition(argv[0] as EditionId, async () => {
      const { command, args, options, path } = parse(root, argv.slice(1));
      return command.run!({ args, options, json: false, path, stdout: () => {}, stderr: () => {}, interactive: false } as never);
    })) as Result;
    return { exitCode: 0, envelope: { ok: true, data: JSON.parse(JSON.stringify(data)) } };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { exitCode: e.code, envelope: { ok: false, error: e.toJSON() } };
  }
}

type Reply = { structuredContent?: Record<string, any>; isError?: boolean; content: Array<{ text: string }> };

/** Client of the stdio assembly over a transport in memory: the SDK checks each call against the schema, as over stdio. */
async function connect(edition: EditionId | undefined = "server"): Promise<Client> {
  const [near, far] = InMemoryTransport.createLinkedPair();
  await buildServer({ defaultEdition: edition, runCli }).server.connect(far);
  const client = new Client({ name: "sv-test", version: "1.0.0" });
  await client.connect(near);
  clients.push(client);
  return client;
}
const call = async (name: string, input: Record<string, unknown>, client?: Client) => (await (client ?? (await connect())).callTool({ name, arguments: input })) as unknown as Reply;
const action = (input: Record<string, unknown>, client?: Client) => call(ACTION, input, client);
const succeeded = (reply: Reply) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(false);
  return reply.structuredContent!.data;
};
const refusedBy = (reply: Reply, ...texts: string[]) => {
  expect(reply.isError, JSON.stringify(reply)).toBe(true);
  for (const text of texts) expect(reply.content[0]!.text).toContain(text);
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-firewall-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  // An address of the documentation, in no network of this machine: where SetupVibe connects from is not known.
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db });
  server = cluster();
  calls = [];
  clients = [];
});
afterEach(async () => {
  for (const client of clients) await client.close();
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("tools", () => {
  // SPECSFY: AC-015
  test("AC-015 the four editions have the two tools, whatever the Docker access, and SetupVibe registers 91", () => {
    for (const edition of WITH) {
      for (const dockerTools of ["all", "actions", "none"] as const) {
        const listed = buildServer({ defaultEdition: edition, dockerTools }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("proxmox_"));
        expect(listed, `${edition} ${dockerTools}`).toEqual(expect.arrayContaining(TOOLS));
        expect(listed.filter((n) => !AFTER.includes(n))).toHaveLength(42);
      }
    }
    // Without the tools of the base of the server (skill, config), as in mcp-tools.test.ts.
    const catalog = { tools: [], resources: [] };
    registerSetupVibeTools({ server: { registerTool: () => {}, registerResource: () => {} }, catalog, defaultEdition: "server" } as never);
    expect((catalog.tools as Array<{ name: string }>).filter((t) => !AFTER.includes(t.name))).toHaveLength(91);
  });

  // SPECSFY: AC-015
  test("AC-015 each resource answers as its command, in each level", async () => {
    const client = await connect();
    for (const [input, argv] of [
      [{ resource: "summary" }, ["show"]], [{ resource: "summary", node: "pve1" }, ["show", "--node", "pve1"]], [{ resource: "summary", guest: 100 }, ["show", "--guest", "100"]],
      [{ resource: "rules" }, ["rule", "list"]], [{ resource: "rules", node: "pve1" }, ["rule", "list", "--node", "pve1"]], [{ resource: "rules", guest: 100 }, ["rule", "list", "--guest", "100"]], [{ resource: "rules", group: "web" }, ["rule", "list", "--group", "web"]],
      [{ resource: "groups" }, ["group", "list"]], [{ resource: "groups", name: "web" }, ["group", "show", "web"]], [{ resource: "aliases" }, ["alias", "list"]], [{ resource: "aliases", guest: 100 }, ["alias", "list", "--guest", "100"]],
      [{ resource: "ipsets" }, ["ipset", "list"]], [{ resource: "ipsets", name: "gerencia" }, ["ipset", "show", "gerencia"]], [{ resource: "ipsets", guest: 100, name: "bloqueio" }, ["ipset", "show", "bloqueio", "--guest", "100"]],
      [{ resource: "macros" }, ["macros"]], [{ resource: "log", node: "pve1" }, ["log", "--node", "pve1"]], [{ resource: "log", guest: 100, lines: 1 }, ["log", "--guest", "100", "--lines", "1"]],
    ] as Array<[Record<string, unknown>, string[]]>) {
      const data = succeeded(await call(READ, input, client));
      expect(calls.at(-1), JSON.stringify(input)).toEqual(["server", "proxmox", "firewall", ...argv]);
      expect(data).toEqual((await runCli(["server", "proxmox", "firewall", ...argv])).envelope!.data);
    }
    expect(succeeded(await call(READ, { resource: "rules", connection: "casa" }, client))).toMatchObject({ connection: "casa", digest: digestOf(server.rules[`${DC}/rules`]), rules: [{ pos: 0, comment: "Gerência" }, {}, {}, {}, {}] });
    expect(calls.at(-1)).toEqual(["server", "proxmox", "firewall", "rule", "list", "--connection", "casa"]);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 a read refuses what is not of the resource, two levels and a log without one", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "summary", group: "web" }, "summary does not take group"], [{ resource: "summary", name: "x" }, "summary does not take name"], [{ resource: "groups", guest: 100 }, "groups does not take guest"], [{ resource: "aliases", node: "pve1" }, "aliases does not take node"],
      [{ resource: "macros", node: "pve1" }, "macros does not take node"], [{ resource: "rules", lines: 5 }, "rules does not take lines"], [{ resource: "log", group: "web" }, "log does not take group"],
      [{ resource: "rules", node: "pve1", guest: 100 }, "only one of node and guest"], [{ resource: "rules", guest: 100, group: "web" }, "only one of guest and group"], [{ resource: "log" }, "log needs node or guest"],
      [{}, "resource"], [{ resource: "options" }, "resource"], [{ resource: "groups", name: "--json" }, "name"], [{ resource: "log", node: "pve1", lines: 0 }, "lines"], [{ resource: "rules", vmid: 100 }, "vmid"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await call(READ, input, client), text);
    expect(calls).toEqual([]);
    refusedBy(await call(READ, { resource: "groups", name: "nada" }, client), "Existing: solto, web");
  });

  // SPECSFY: AC-015
  test("AC-015 HTTP has the same schema as stdio, sends the same command and records only the writes", async () => {
    const stdio = await connect();
    const inputs = [[READ, { resource: "rules", guest: 100 }], [READ, { resource: "groups", name: "web" }], [ACTION, HTTPS], [ACTION, { ...HTTPS, ...REAL }]] as const;
    for (const [name, input] of inputs) await call(name, input, stdio);
    const fx = await startMcpFixture({ edition: "server" });
    try {
      const http = await fx.client();
      const schemas = async (client: Client) => (await client.listTools()).tools.filter((t) => TOOLS.includes(t.name)).map((t) => [t.name, t.inputSchema, t.annotations] as const).sort((a, b) => a[0].localeCompare(b[0]));
      expect(await schemas(http)).toEqual(await schemas(stdio));
      expect((await schemas(http)).map((t) => t[2] as unknown)).toEqual([{ readOnlyHint: true }, { destructiveHint: true }]);
      for (const [name, input] of inputs) expect((await call(name, input, http)).isError, name).toBe(false);
      expect(fx.exec.runs.map((r) => r.argv.filter((word) => word !== "--json"))).toEqual(calls);
      const runs = fx.db.query("SELECT actor, status, command FROM operations WHERE mode = 'run'").all() as Array<Record<string, string>>;
      expect(runs.map((r) => [r.actor, r.status, JSON.parse(r.command!)])).toEqual([["mcp", "succeeded", ["proxmox", "firewall", "rule", "add"]]]);
    } finally {
      await fx.stop();
    }
  });
});

describe("actions with a plan", () => {
  // SPECSFY: AC-016
  test("AC-016 without dry_run the answer is the plan and nothing is saved", async () => {
    expect(succeeded(await action(HTTPS))).toMatchObject({ dryRun: true, plan: { pos: 0, level: { kind: "cluster" }, rule: { direction: "in", action: "ACCEPT", dport: "443" } } });
    // `confirm` alone does not run anything.
    expect(succeeded(await action({ resource: "group", action: "remove", group: "solto", confirm: true }))).toMatchObject({ dryRun: true, plan: { name: "solto" } });
    expect(calls.map((argv) => argv.at(-1))).toEqual(["--dry-run", "--dry-run"]);
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-016
  test("AC-016 with confirm it runs, and every field reaches its option", async () => {
    const client = await connect();
    for (const [input, line, params] of [
      [HTTPS, `POST ${DC}/rules`, { type: "in", action: "ACCEPT", proto: "tcp", dport: "443", comment: "HTTPS", enable: "1" }],
      [{ resource: "rule", action: "add", node: "pve1", direction: "out", rule_action: "REJECT", proto: "udp", source: "10.0.0.0/8", dest: "+gerencia", sport: "1000:2000", dport: "53", iface: "vmbr0", log: "info", comment: "-dns", enabled: false }, `POST ${NODE}/rules`, { type: "out", action: "REJECT", proto: "udp", source: "10.0.0.0/8", dest: "+gerencia", sport: "1000:2000", dport: "53", iface: "vmbr0", log: "info", comment: "-dns", enable: "0" }],
      [{ resource: "rule", action: "add", guest: 100, use_group: "web", enabled: true }, `POST ${VM}/rules`, { type: "group", action: "web", enable: "1" }],
      [{ resource: "rule", action: "add", group: "web", direction: "in", rule_action: "ACCEPT", macro: "SSH" }, `POST ${DC}/groups/web`, { type: "in", action: "ACCEPT", macro: "SSH", enable: "1" }],
      [{ resource: "rule", action: "set", pos: 2, dport: "8443", enabled: false }, `PUT ${DC}/rules/2`, { dport: "8443", enable: "0" }],
      [{ resource: "rule", action: "set", pos: 2, source: "" }, `PUT ${DC}/rules/2`, { delete: "source" }],
      [{ resource: "rule", action: "move", pos: 4, to: 1 }, `PUT ${DC}/rules/4`, { moveto: "1" }],
      [{ resource: "rule", action: "remove", pos: 1, group: "web" }, `DELETE ${DC}/groups/web/1`, {}],
      [{ resource: "group", action: "create", group: "novo", comment: "Novo" }, `POST ${DC}/groups`, { group: "novo", comment: "Novo" }],
      [{ resource: "group", action: "set", group: "web", rename: "sites", comment: "" }, `POST ${DC}/groups`, { group: "sites", rename: "web", comment: "" }],
      [{ resource: "alias", action: "create", name: "sede", cidr: "198.51.100.0/24", comment: "-x" }, `POST ${DC}/aliases`, { name: "sede", cidr: "198.51.100.0/24", comment: "-x" }],
      [{ resource: "alias", action: "set", guest: 100, name: "casa", cidr: "203.0.113.10" }, `PUT ${VM}/aliases/casa`, { cidr: "203.0.113.10" }],
      [{ resource: "alias", action: "remove", name: "sobra" }, `DELETE ${DC}/aliases/sobra`, {}],
      [{ resource: "ipset", action: "create", guest: 100, name: "vpn", comment: "VPN" }, `POST ${VM}/ipset`, { name: "vpn", comment: "VPN" }],
      [{ resource: "ipset", action: "remove", name: "cheio", force: true }, `DELETE ${DC}/ipset/cheio`, { force: "1" }],
      [{ resource: "ipset_entry", action: "add", name: "vago", cidr: "10.9.0.0/24", nomatch: true, comment: "Fora" }, `POST ${DC}/ipset/vago`, { cidr: "10.9.0.0/24", nomatch: "1", comment: "Fora" }],
      [{ resource: "ipset_entry", action: "delete", guest: 100, name: "bloqueio", cidr: "192.0.2.66" }, `DELETE ${VM}/ipset/bloqueio/192.0.2.66`, {}],
      [{ resource: "options", action: "set", guest: 100, enabled: false, policy_in: "REJECT", policy_out: "DROP", dhcp: true, ipfilter: false, macfilter: false, ndp: false, radv: true }, `PUT ${VM}/options`, { enable: "0", policy_in: "REJECT", policy_out: "DROP", dhcp: "1", ipfilter: "0", macfilter: "0", ndp: "0", radv: "1" }],
      [{ resource: "options", action: "set", node: "pve2", enabled: false }, "PUT /nodes/pve2/firewall/options", { enable: "0" }],
    ] as Array<[Record<string, unknown>, string, Record<string, string>]>) {
      server = cluster();
      server.aliases[DC]!.push({ name: "sobra", cidr: "198.51.100.9" });
      succeeded(await action({ ...input, connection: "casa", ...REAL }, client));
      expect(server.sent(), JSON.stringify(input)).toEqual([[line, params]]);
      expect(calls.at(-1)!.at(-1)).toBe("--yes");
    }
    server = cluster();
    succeeded(await action({ ...HTTPS, pos: 2, ...REAL }, client));
    expect(server.rules[`${DC}/rules`]!.map((r) => r.dport ?? r.macro ?? r.action)).toEqual(["8006", "SSH", "443", "8080", "web", "25"]);
  });

  // SPECSFY: AC-016
  test("AC-016 set, move and remove take the digest of the plan, and refuse a list that changed", async () => {
    const client = await connect();
    for (const input of [{ resource: "rule", action: "set", pos: 2, dport: "8443" }, { resource: "rule", action: "move", pos: 4, to: 1 }, { resource: "rule", action: "remove", pos: 2 }]) {
      server = cluster();
      const { digest } = succeeded(await action(input, client)).plan;
      expect(digest).toBe(digestOf(server.rules[`${DC}/rules`]));
      server.rules[`${DC}/rules`]!.push({ type: "in", action: "ACCEPT", macro: "HTTPS", enable: 1 });
      refusedBy(await action({ ...input, expect: digest, ...REAL }, client), "changed since they were read", "rule list");
      expect(server.sent()).toEqual([]);
      server.rules[`${DC}/rules`]!.pop();
      succeeded(await action({ ...input, expect: digest, ...REAL }, client));
      expect(server.digests(), input.action).toEqual([digest]);
    }
  });

  // SPECSFY: AC-016
  test("AC-016 a field of another action is refused, not ignored, also when false or empty, and the schema is closed", async () => {
    const client = await connect();
    const values: Record<string, unknown> = {
      node: "pve1", guest: 100, group: "web", pos: 0, to: 1, expect: "abc123", direction: "in", rule_action: "ACCEPT", use_group: "web", macro: "", proto: "", source: "", dest: "", sport: "", dport: "", iface: "", log: "", comment: "", enabled: false,
      name: "vago", cidr: "10.0.0.1", rename: "sites", nomatch: false, force: false, policy_in: "DROP", policy_out: "DROP", dhcp: false, ipfilter: false, macfilter: false, ndp: false, radv: false,
    };
    const level = ["node", "guest", "group"];
    const rule = ["direction", "rule_action", "use_group", "macro", "proto", "source", "dest", "sport", "dport", "iface", "log", "comment", "enabled"];
    for (const [resource, name, own] of [
      ["rule", "add", [...level, ...rule, "pos"]], ["rule", "set", [...level, ...rule, "pos", "expect"]], ["rule", "move", [...level, "pos", "to", "expect"]], ["rule", "remove", [...level, "pos", "expect"]],
      ["group", "create", ["group", "comment"]], ["group", "set", ["group", "comment", "rename"]], ["group", "remove", ["group"]],
      ["alias", "create", ["guest", "name", "cidr", "comment"]], ["alias", "set", ["guest", "name", "cidr", "comment"]], ["alias", "remove", ["guest", "name"]],
      ["ipset", "create", ["guest", "name", "comment"]], ["ipset", "remove", ["guest", "name", "force"]], ["ipset_entry", "add", ["guest", "name", "cidr", "nomatch", "comment"]], ["ipset_entry", "delete", ["guest", "name", "cidr"]],
      ["options", "set", ["node", "guest", "enabled", "policy_in", "policy_out", "dhcp", "ipfilter", "macfilter", "ndp", "radv"]],
    ] as Array<[string, string, string[]]>) {
      for (const field of Object.keys(values).filter((f) => !own.includes(f))) refusedBy(await action({ resource, action: name, [field]: values[field] }, client), `${resource} ${name} does not take ${field}`);
    }
    const { properties } = (await client.listTools()).tools.find((t) => t.name === ACTION)!.inputSchema;
    expect(Object.keys(properties!).sort()).toEqual(["action", "confirm", "connection", "dry_run", "edition", "resource", ...Object.keys(values)].sort());
    for (const [field, value] of Object.entries({ position: 1, vmid: 100, node: "--yes", guest: 5, group: "-x", use_group: "a b", rule_action: "accept", direction: "forward", log: "alto", comment: "a\nb", pos: -1, expect: "", enabled: "no" })) refusedBy(await action({ ...HTTPS, [field]: value }, client), field);
    expect(calls).toEqual([]);
  });
});

describe("editions, parity and refusals", () => {
  // SPECSFY: AC-017
  test("AC-017 macos, windows and wsl have none of them and refuse the call of a server without an edition", async () => {
    for (const edition of WITHOUT) expect(buildServer({ defaultEdition: edition }).catalog.tools.filter((t) => TOOLS.includes(t.name)), edition).toEqual([]);
    const [near, far] = InMemoryTransport.createLinkedPair();
    await buildServer({ runCli }).server.connect(far);
    const open = new Client({ name: "sv-test", version: "1.0.0" });
    await open.connect(near);
    clients.push(open);
    for (const [name, input] of [[READ, { resource: "rules" }], [ACTION, HTTPS]] as const) expect((await call(name, { edition: "macos", ...input }, open)).structuredContent, name).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect([calls, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-017
  test("AC-017 the table has the 24 commands in the four editions, and each one has its tool", async () => {
    for (const edition of WITH) {
      const { actions } = parityRows(edition).find((r) => r.tui === "proxmox")!;
      for (const [name, route] of Object.entries(READ_COMMANDS)) {
        expect(commandShape(edition, ["proxmox", "firewall", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
        expect(actions.find((a) => a.label === `proxmox firewall ${name}`), `${edition} ${name}`).toMatchObject({ route: `GET /api/v1/proxmox/:connection/firewall/${route}`, changes: false });
      }
      for (const name of WRITE_COMMANDS) {
        expect(commandShape(edition, ["proxmox", "firewall", ...name.split(" ")]), `${edition} ${name}`).toBeDefined();
        expect(actions.find((a) => a.command?.join(" ") === `proxmox firewall ${name}`), `${edition} ${name}`).toMatchObject({ operation: true, changes: true, required: ["--yes"] });
      }
    }
    const client = await connect();
    for (const input of [{ resource: "summary" }, { resource: "rules" }, { resource: "groups" }, { resource: "groups", name: "web" }, { resource: "aliases" }, { resource: "ipsets" }, { resource: "ipsets", name: "vago" }, { resource: "macros" }, { resource: "log", node: "pve1" }]) await call(READ, input, client);
    for (const input of [
      HTTPS, { resource: "rule", action: "set", pos: 0, comment: "x" }, { resource: "rule", action: "move", pos: 0, to: 1 }, { resource: "rule", action: "remove", pos: 0 },
      { resource: "group", action: "create", group: "novo" }, { resource: "group", action: "set", group: "web", comment: "x" }, { resource: "group", action: "remove", group: "solto" },
      { resource: "alias", action: "create", name: "sede", cidr: "10.0.0.1" }, { resource: "alias", action: "set", name: "livre", comment: "x" }, { resource: "alias", action: "remove", name: "livre" },
      { resource: "ipset", action: "create", name: "vpn" }, { resource: "ipset", action: "remove", name: "vago" }, { resource: "ipset_entry", action: "add", name: "vago", cidr: "10.0.0.1" }, { resource: "ipset_entry", action: "delete", name: "cheio", cidr: "livre" },
      { resource: "options", action: "set", enabled: true },
    ]) await action(input, client);
    const called = calls.map((argv) => (["show", "macros", "log"].includes(argv[3]!) ? argv[3]! : argv.slice(3, 5).join(" ")));
    expect(called.sort()).toEqual([...Object.keys(READ_COMMANDS), ...WRITE_COMMANDS].sort());
  });

  // SPECSFY: AC-017
  test("AC-017 what may close the management port is refused, with where a person allows it, and there is no allow_lockout", async () => {
    const client = await connect();
    for (const [input, prepare] of [
      [{ resource: "options", action: "set", enabled: true }, () => { server.options[DC] = {}; server.rules[`${DC}/rules`]!.shift(); }], [{ resource: "rule", action: "remove", pos: 0 }], [{ resource: "rule", action: "set", pos: 0, enabled: false }],
      [{ resource: "rule", action: "add", direction: "in", rule_action: "DROP" }],
    ] as Array<[Record<string, unknown>, (() => void)?]>) {
      server = cluster();
      prepare?.();
      const plan = await action(input, client);
      expect(succeeded(plan).plan.needsAllowLockout, JSON.stringify(input)).toBe(true);
      for (const text of ["CLI", "TUI", "web"]) expect(plan.structuredContent!.note).toContain(text);
      refusedBy(await action({ ...input, ...REAL }, client), "may become unreachable", "never runs it", "CLI", "TUI", "web");
      expect(server.sent()).toEqual([]);
    }
    expect((await action(HTTPS, client)).structuredContent!.note).toBeUndefined();
    calls = [];
    for (const input of [HTTPS, { resource: "options", action: "set", enabled: true }]) refusedBy(await action({ ...input, allow_lockout: true, ...REAL }, client), "allow_lockout", "CLI", "TUI", "web");
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what an action needs is asked for, and a real run needs confirm", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "rule", pos: 0 }, "action"], [{ action: "remove", pos: 0 }, "resource"], [{ resource: "rule", action: "create" }, "rule takes add, set, move, remove"], [{ resource: "group", action: "add" }, "group takes create, set, remove"], [{ resource: "alias", action: "delete" }, "alias takes create, set, remove"],
      [{ resource: "ipset", action: "set" }, "ipset takes create, remove"], [{ resource: "ipset_entry", action: "remove" }, "ipset_entry takes add, delete"], [{ resource: "options", action: "remove" }, "options takes set"],
      [{ resource: "rule", action: "add" }, "direction and rule_action, or use_group"], [{ resource: "rule", action: "add", direction: "in" }, "direction and rule_action, or use_group"], [{ resource: "rule", action: "remove" }, "needs pos"], [{ resource: "rule", action: "move", pos: 1 }, "needs to"],
      [{ resource: "group", action: "remove" }, "needs group"], [{ resource: "alias", action: "create", name: "sede" }, "needs cidr"], [{ resource: "ipset", action: "create" }, "needs name"], [{ resource: "ipset_entry", action: "add" }, "needs name and cidr"],
      [{ resource: "rule", action: "set", pos: 0 }, "Nothing to change"], [{ resource: "group", action: "set", group: "web" }, "Nothing to change"], [{ resource: "alias", action: "set", name: "livre", guest: 100 }, "Nothing to change"], [{ resource: "options", action: "set", node: "pve1" }, "Nothing to change"],
      [{ ...HTTPS, node: "pve1", guest: 100 }, "only one of node and guest"], [{ ...HTTPS, node: "pve1", guest: 100, group: "web" }, "only one of node, guest and group"], [{ resource: "options", action: "set", node: "pve1", guest: 100, enabled: true }, "only one of node and guest"],
      [{ ...HTTPS, dry_run: false }, "confirm: true"], [{ resource: "rule", action: "remove", pos: 0, dry_run: false }, "confirm: true"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action(input, client), text);
    expect(calls).toEqual([]);
  });

  // SPECSFY: AC-017
  test("AC-017 what only the command can check comes back with its reason, and nothing is sent", async () => {
    const client = await connect();
    for (const [input, text] of [
      [{ resource: "group", action: "create", group: "web" }, "already exists"], [{ resource: "group", action: "remove", group: "web" }, "in use"], [{ resource: "ipset", action: "remove", name: "cheio" }, "--force"], [{ resource: "rule", action: "remove", pos: 9 }, "positions are 0 to 4"],
      [{ ...HTTPS, dport: "99999" }, "99999"], [{ ...HTTPS, group: "web", iface: "vmbr0" }, "iface"], [{ resource: "alias", action: "set", name: "nada", comment: "x" }, "Existing: escritorio, livre"], [{ resource: "options", action: "set", dhcp: true }, "option of a machine"],
    ] as Array<[Record<string, unknown>, string]>) refusedBy(await action({ ...input, ...REAL }, client), text);
    expect(server.sent()).toEqual([]);
  });
});
