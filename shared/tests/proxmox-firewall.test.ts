/**
 * Firewall of Proxmox: options, rules, groups, aliases, IP sets, macros, log
 * and whether the management port is covered, through the commands and the real
 * parser, over a fake API (spec 0102, AC-001 to AC-004).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Result } from "../core/cli/registry";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, removeConnection } from "../proxmox/connections";
import { clientAddresses } from "../proxmox/firewall";
import { openServiceDb } from "../service/db";

const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof cluster>;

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

const connect = (url: string) => {
  removeConnection("casa", { db });
  addConnection({ name: "casa", url, tokenId: "root@pam!setupvibe", secret: "test-secret-0000", insecure: true }, { db });
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-firewall-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  // An address of the documentation, in no network of this machine: where SetupVibe connects from is not known.
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000", insecure: true }, { db });
  pve = cluster();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };

/** `setupvibe proxmox firewall <argv>`, from the parser to the result. */
async function firewall(...argv: string[]) {
  const server = pve;
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    run: async (command) => {
      const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
      const body = (await server.handle(VERBS[command[1]!]!, command[2]!, form).json()) as { data: unknown; message?: string };
      return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
    },
    fetch: async (url, init) => {
      const { pathname, search } = new URL(url);
      return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
    },
  });
  try {
    const { command, args, options, path } = parse(root, ["firewall", ...argv]);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result;
    return { code: r.code ?? 0, data: r.data as any, text: (typeof r.text === "function" ? r.text() : r.text) ?? "" };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message };
  }
}

/** Refused with the message and without another write. */
async function refused(argv: string[], message: RegExp, code: ExitCode = ExitCode.USAGE) {
  const before = pve.sent().length;
  const r = await firewall(...argv);
  expect(r.text).toMatch(message);
  expect(r.code).toBe(code);
  expect(pve.sent()).toHaveLength(before);
  return r;
}

const line = (text: string, start: string) => text.split("\n").find((l) => l.startsWith(start)) ?? "";

describe("proxmox firewall: options and rules", () => {
  // SPECSFY: AC-001
  test("AC-001 show brings the state, the policies and how many of each there are", async () => {
    const r = await firewall("show", "--json");
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ connection: "casa", firewall: { level: { kind: "cluster" }, enabled: true, effective: true, policyIn: "DROP", policyOut: "ACCEPT", counts: { rules: 5, groups: 2, aliases: 2, ipsets: 3 } } });
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 rule list brings every field, in the order the rules have", async () => {
    const r = await firewall("rule", "list");
    expect(r.data.rules.map((x: any) => x.pos)).toEqual([0, 1, 2, 3, 4]);
    expect(r.data.rules[2]).toMatchObject({ pos: 2, direction: "in", action: "ACCEPT", group: null, macro: null, proto: "tcp", source: "dc/escritorio", dest: null, sport: null, dport: "8080", iface: null, log: null, enabled: true, comment: "Painel", coversManagement: false });
    expect(r.data.rules[3]).toMatchObject({ direction: "group", action: null, group: "web", iface: "vmbr0" });
    expect(r.data.rules[4]).toMatchObject({ direction: "out", action: "DROP", enabled: false, log: "info" });
    expect(r.data.rules.map((x: any) => x.coversManagement)).toEqual([true, false, false, false, false]);
    expect(r.data.digest).toBe(digestOf(pve.rules[`${DC}/rules`]));
    expect(line(r.text, "2 ")).toMatch(/in\s+ACCEPT\s+-\s+tcp\s+dc\/escritorio\s+-\s+-\s+8080.*Painel/);
  });

  // SPECSFY: AC-001
  test("AC-001 --node and --guest read the options of each level", async () => {
    pve.options[NODE] = { log_level_in: "info", nosmurfs: 1 };
    const node = await firewall("show", "--node", "pve1");
    expect(node.data.firewall).toMatchObject({ level: { kind: "node", node: "pve1" }, enabled: true, policyIn: null, filters: null, other: { log_level_in: "info", nosmurfs: "1" }, counts: { rules: 0, groups: null } });
    const guest = await firewall("show", "--guest", "100");
    expect(guest.data.firewall).toMatchObject({ level: { kind: "guest", vmid: 100, node: "pve1" }, enabled: true, policyIn: "DROP", filters: { dhcp: false, ipfilter: true, macfilter: true, ndp: true, radv: false }, counts: { rules: 2, aliases: 1, ipsets: 1 } });
    expect(pve.calls.some((c) => c.path === `${VM}/options`)).toBe(true);
    const container = await firewall("show", "--guest", "101");
    expect(container.data.firewall).toMatchObject({ enabled: false, effective: false });
    expect(pve.calls.some((c) => c.path === "/nodes/pve2/lxc/101/firewall/options")).toBe(true);
    expect((await firewall("rule", "list", "--guest", "100")).data.rules).toHaveLength(2);
  });

  // SPECSFY: AC-001
  test("AC-001 a card without the option firewall is told, only when the firewall of the guest is on", async () => {
    expect((await firewall("show", "--guest", "100")).text).toMatch(/! .*net1.*firewall/);
    pve.options[VM]!.enable = 0;
    expect((await firewall("show", "--guest", "100")).text).not.toContain("net1");
  });
});

describe("proxmox firewall: groups, aliases and IP sets", () => {
  // SPECSFY: AC-002
  test("AC-002 group list brings the comment, how many rules and where it is used", async () => {
    const r = await firewall("group", "list");
    const web = r.data.groups.find((g: any) => g.group === "web");
    expect(web).toMatchObject({ comment: "Servidores web", rules: 2 });
    expect(web.usedBy.map((u: any) => u.place)).toEqual(["datacenter rule 3", "guest 100 rule 1"]);
    expect(r.data.groups.find((g: any) => g.group === "solto")).toMatchObject({ comment: null, usedBy: [] });
    expect(line(r.text, "web")).toMatch(/2.*datacenter rule 3, guest 100 rule 1.*Servidores web/);
  });

  // SPECSFY: AC-002
  test("AC-002 the rules of a group come with rule list --group and with group show", async () => {
    const r = await firewall("rule", "list", "--group", "web");
    expect(r.data.rules.map((x: any) => x.macro ?? x.dport)).toEqual(["HTTPS", "80"]);
    const shown = await firewall("group", "show", "web");
    expect(shown.data.group).toMatchObject({ group: "web", comment: "Servidores web" });
    expect(shown.data.group.rules).toHaveLength(2);
    expect(shown.text).toContain("HTTPS");
  });

  // SPECSFY: AC-002
  test("AC-002 alias list and ipset show bring names, addresses, entries and comments", async () => {
    const aliases = await firewall("alias", "list");
    expect(aliases.data.aliases).toEqual([{ name: "escritorio", cidr: "203.0.113.0/24", comment: "Sede" }, { name: "livre", cidr: "198.51.100.7", comment: null }]);
    const set = await firewall("ipset", "show", "gerencia");
    expect(set.data.ipset).toMatchObject({ name: "gerencia", comment: "Quem administra", entries: [{ cidr: "10.0.0.0/24", nomatch: false, comment: "Rede" }, { cidr: "10.0.0.9", nomatch: true, comment: null }] });
    expect(set.text).toMatch(/10\.0\.0\.9\s+left out/);
    expect((await firewall("ipset", "list")).data.ipsets.map((s: any) => [s.name, s.entries])).toEqual([["cheio", 1], ["gerencia", 2], ["vago", 0]]);
  });

  // SPECSFY: AC-002
  test("AC-002 --guest reads the aliases and the IP sets of the machine", async () => {
    expect((await firewall("alias", "list", "--guest", "100")).data.aliases).toEqual([{ name: "casa", cidr: "203.0.113.9", comment: null }]);
    expect((await firewall("ipset", "show", "bloqueio", "--guest", "100")).data.ipset.entries).toHaveLength(1);
    await refused(["alias", "list", "--node", "pve1"], /--node/);
  });
});

describe("proxmox firewall: macros, log and exposure", () => {
  // SPECSFY: AC-003
  test("AC-003 macros brings the ones of Proxmox with their description", async () => {
    const r = await firewall("macros");
    expect(r.data.macros).toEqual([{ macro: "HTTPS", description: "WWW over SSL" }, { macro: "PMG", description: "Proxmox Mail Gateway web interface" }, { macro: "SSH", description: "Secure shell traffic" }]);
    expect(line(r.text, "SSH")).toContain("Secure shell traffic");
  });

  // SPECSFY: AC-003
  test("AC-003 log brings the last lines of the node or of the machine, and has none for the datacenter", async () => {
    const node = await firewall("log", "--node", "pve1", "--lines", "2");
    expect(node.data.lines.map((l: any) => l.n)).toEqual([2, 3]);
    expect(node.text).toContain("SRC=192.0.2.3");
    expect((await firewall("log", "--guest", "100")).data.lines).toHaveLength(2);
    pve.log = [];
    expect((await firewall("log", "--node", "pve1")).data.lines).toEqual([]);
    await refused(["log"], /datacenter.*--node.*--guest/);
    await refused(["log", "--node", "pve1", "--lines", "0"], /--lines/);
  });

  // SPECSFY: AC-003
  test("AC-003 show tells which rule accepts 8006 and 22, and from where", async () => {
    const r = await firewall("show");
    expect(r.data.firewall.management).toMatchObject({ covered: true, by: { place: "datacenter rule 0", source: null } });
    expect(r.data.firewall.ssh).toMatchObject({ covered: false, by: null });
    expect(r.data.firewall.ssh.reason).toMatch(/datacenter rule 1.*not known/);
    expect(r.text).toMatch(/8006.*datacenter rule 0.*anywhere/);
  });

  // SPECSFY: AC-003
  test("AC-003 a source covers when it has the address SetupVibe connects from", async () => {
    const rule = pve.rules[`${DC}/rules`]![0]!;
    connect("https://127.0.0.1");
    for (const [source, covered] of [["127.0.0.0/8", true], ["127.0.0.1-127.0.0.9", true], ["10.0.0.0/8", false], ["0.0.0.0/0", true]] as const) {
      rule.source = source;
      expect([source, (await firewall("show")).data.firewall.management.covered]).toEqual([source, covered]);
    }
    rule.source = "+gerencia";
    pve.ipsets[DC]![0]!.entries = [{ cidr: "127.0.0.0/8" }, { cidr: "127.0.0.1", nomatch: 1 }];
    expect((await firewall("show")).data.firewall.management.covered).toBe(false);
    pve.ipsets[DC]![0]!.entries = [{ cidr: "127.0.0.0/8", nomatch: 1 }, { cidr: "127.0.0.1" }];
    expect((await firewall("show")).data.firewall.management.covered).toBe(true);
    rule.source = "dc/escritorio";
    pve.aliases[DC]![0]!.cidr = "127.0.0.1";
    expect((await firewall("show")).data.firewall.management.covered).toBe(true);
  });

  // SPECSFY: AC-003
  test("AC-003 port, range, list, macro and a used group count; a DROP before, another protocol and a rule that is off do not", async () => {
    const covered = async (...rules: Row[]) => { pve.rules[`${DC}/rules`] = rules.map((r) => ({ type: "in", action: "ACCEPT", enable: 1, ...r })); return (await firewall("show")).data.firewall.management.covered; };
    expect(await covered({ proto: "tcp", dport: "8000:9000" })).toBe(true);
    expect(await covered({ proto: "6", dport: "22,8006" })).toBe(true);
    expect(await covered({ macro: "PMG" })).toBe(true);
    expect(await covered({})).toBe(true);
    expect(await covered({ proto: "udp", dport: "8006" })).toBe(false);
    expect(await covered({ macro: "HTTPS" })).toBe(false);
    expect(await covered({ enable: 0 })).toBe(false);
    expect(await covered({ type: "out" })).toBe(false);
    expect(await covered({ action: "DROP" }, {})).toBe(false);
    pve.rules[`${DC}/groups/web`]!.push({ type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", enable: 1 });
    expect(await covered({ type: "group", action: "web" })).toBe(true);
    // The rules of the node come before the ones of the datacenter.
    pve.rules[`${NODE}/rules`] = [{ type: "in", action: "DROP", enable: 1 }];
    expect(await covered({})).toBe(false);
  });

  // SPECSFY: AC-003
  test("AC-003 a rule of one interface is not a certain cover, alone or in a group, and the reason names it", async () => {
    pve.rules[`${DC}/rules`]![0]!.iface = "vmbr0";
    const { management } = (await firewall("show")).data.firewall;
    expect(management).toMatchObject({ covered: false, by: null });
    expect(management.reason).toMatch(/datacenter rule 0 accepts it only on vmbr0.*may not be the interface/);
    expect((await firewall("rule", "list")).data.rules[0].coversManagement).toBe(false);
    pve.rules[`${DC}/rules`] = [{ type: "group", action: "web", enable: 1, iface: "vmbr1" }];
    pve.rules[`${DC}/groups/web`] = [{ type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", enable: 1 }];
    const grouped = (await firewall("show")).data.firewall.management;
    expect(grouped).toMatchObject({ covered: false, by: null });
    expect(grouped.reason).toMatch(/group web rule 0 accepts it only on vmbr1/);
    // Another rule without an interface is the one that covers.
    pve.rules[`${DC}/rules`]!.push({ type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", enable: 1 });
    expect((await firewall("show")).data.firewall.management).toMatchObject({ covered: true, by: { place: "datacenter rule 1", source: null } });
  });

  // SPECSFY: AC-003
  test("AC-003 without a cover, the reason tells what Proxmox accepts by itself, and builtin has the IP set management", async () => {
    pve.rules[`${DC}/rules`]!.shift();
    const none = (await firewall("show")).data.firewall;
    expect(none.builtin).toEqual({ exists: false, entries: [] });
    for (const { reason } of [none.management, none.ssh]) expect(reason).toMatch(/Proxmox itself accepts ports 8006 and 22 from the IP set management and from the local network of the node.*another network, such as Tailscale, needs a rule/);
    pve.ipsets[DC]!.push({ name: "management", entries: [{ cidr: "10.0.0.0/24", comment: "Rede" }, { cidr: "10.0.0.9", nomatch: 1 }] });
    const shown = await firewall("show", "--guest", "100");
    expect(shown.data.firewall.builtin).toEqual({ exists: true, entries: [{ cidr: "10.0.0.0/24", nomatch: false, comment: "Rede" }, { cidr: "10.0.0.9", nomatch: true, comment: null }] });
    expect(shown.data.firewall.management.covered).toBe(false);
    expect(line(shown.text, "Built-in")).toMatch(/management.*10\.0\.0\.0\/24, not 10\.0\.0\.9/);
    pve.fail[`${DC}/ipset`] = { status: 403, message: "Permission check failed" };
    expect((await firewall("show", "--guest", "100")).data.firewall.builtin).toBeNull();
  });

  // SPECSFY: AC-003
  test("AC-003 a DROP comes before what Proxmox accepts by itself, and a cover has no reason", async () => {
    expect((await firewall("show")).data.firewall.management.reason).toBeNull();
    pve.rules[`${DC}/rules`] = [{ type: "in", action: "DROP", enable: 1 }];
    const { reason } = (await firewall("show")).data.firewall.management;
    expect(reason).toMatch(/datacenter rule 0 drops port 8006.*also before what Proxmox itself accepts from the IP set management/);
  });

  // SPECSFY: AC-003
  test("AC-003 with the firewall of the datacenter off, every level says that the rules are not in effect", async () => {
    pve.options[DC] = {};
    for (const argv of [["show"], ["show", "--node", "pve1"], ["show", "--guest", "100"]]) {
      const r = await firewall(...argv);
      expect(r.data.firewall.effective).toBe(false);
      expect(r.text).toMatch(/! The firewall of the datacenter is off.*not in effect/);
    }
  });

  // SPECSFY: AC-003
  test("AC-003 the address SetupVibe connects from is only known in a network of this machine", () => {
    const own = { eth0: [{ address: "192.168.1.7", cidr: "192.168.1.7/24" }], wg0: [{ address: "10.9.0.2", cidr: "10.9.0.2/32" }], lan6: [{ address: "fd00::7", cidr: "fd00::7/64" }] };
    expect(clientAddresses("https://192.168.1.10:8006", own)).toEqual(["192.168.1.7"]);
    expect(clientAddresses("https://[fd00::10]:8006", own)).toEqual(["fd00::7"]);
    for (const url of ["https://10.9.0.1:8006", "https://pve.example.com:8006", null]) expect(clientAddresses(url, own)).toEqual([]);
  });
});

describe("proxmox firewall: reads that fail", () => {
  // SPECSFY: AC-004
  test("AC-004 what does not exist is refused with what exists", async () => {
    await refused(["rule", "list", "--node", "nada"], /No node "nada".*pve1, pve2/, ExitCode.NOT_FOUND);
    await refused(["rule", "list", "--guest", "999"], /999/, ExitCode.NOT_FOUND);
    await refused(["rule", "list", "--group", "nada"], /No group "nada".*solto, web/, ExitCode.NOT_FOUND);
    await refused(["ipset", "show", "nada"], /No IP set "nada".*gerencia/, ExitCode.NOT_FOUND);
    await refused(["group", "show", "nada"], /No group "nada"/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-004
  test("AC-004 only one level at a time, before any request", async () => {
    await refused(["show", "--node", "pve1", "--guest", "100"], /only one.*--node.*--guest/i);
    await refused(["rule", "list", "--guest", "100", "--group", "web"], /only one/i);
    await refused(["show", "--guest", "dez"], /vmid/);
    expect(pve.calls).toEqual([]);
  });

  // SPECSFY: AC-004
  test("AC-004 a token without permission is told the privilege that is missing", async () => {
    const denied = { status: 403, message: "Permission check failed" };
    pve.fail = { [`${DC}/rules`]: denied, [`${VM}/rules`]: denied, [`${NODE}/log`]: denied, [`${VM}/log`]: denied };
    await refused(["rule", "list"], /Permission check failed.*Sys\.Audit on \//, ExitCode.PERMISSION);
    await refused(["rule", "list", "--guest", "100"], /VM\.Audit on \/vms\/100/, ExitCode.PERMISSION);
    await refused(["log", "--node", "pve1"], /Sys\.Syslog on \/nodes\/pve1/, ExitCode.PERMISSION);
    await refused(["log", "--guest", "100"], /VM\.Console on \/vms\/100/, ExitCode.PERMISSION);
  });

  // SPECSFY: AC-004
  test("AC-004 a token that only sees the machine reads it, without what the datacenter has", async () => {
    pve.fail = Object.fromEntries(["options", "rules", "aliases"].map((p) => [`${DC}/${p}`, { status: 403, message: "Permission check failed" }]));
    const r = await firewall("show", "--guest", "100");
    expect(r.code).toBe(0);
    expect(r.data.firewall).toMatchObject({ enabled: true, effective: null, management: { covered: false, by: null } });
    expect(r.data.firewall.management.reason).toMatch(/could not be read.*Sys\.Audit on \//);
  });

  // SPECSFY: AC-004
  test("AC-004 a node that is offline does not take the read of the datacenter down", async () => {
    pve.nodes[1]!.status = "offline";
    pve.fail["/nodes/pve2/firewall/rules"] = { status: 595, message: "No route to host" };
    await refused(["show", "--node", "pve2"], /pve2 is offline/, ExitCode.NETWORK_OR_API);
    await refused(["rule", "list", "--guest", "101"], /pve2 is offline/, ExitCode.NETWORK_OR_API);
    expect((await firewall("show")).code).toBe(0);
    const groups = await firewall("group", "list");
    expect(groups.code).toBe(0);
    expect(groups.data.notRead).toEqual(["node pve2"]);
    expect(groups.text).toMatch(/! .*node pve2/);
  });
});
