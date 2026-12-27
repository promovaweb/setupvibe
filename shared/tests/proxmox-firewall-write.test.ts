/**
 * Changes of the firewall of Proxmox: rules, groups, aliases, IP sets and
 * options, the digest of the lists and the protection of the management port,
 * through the commands and the real parser, over a fake API that keeps the
 * firewall as Proxmox does (spec 0102, AC-005 to AC-011).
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

const HTTPS = ["rule", "add", "--direction", "in", "--action", "ACCEPT", "--proto", "tcp", "--dport", "443", "--comment", "HTTPS"];
const order = (key = `${DC}/rules`) => pve.rules[key]!.map((r) => r.comment ?? r.macro ?? r.dport ?? r.action);

describe("proxmox firewall rule add", () => {
  // SPECSFY: AC-005
  test("AC-005 the plan shows the rule, the level, the position and that it starts on, and writes nothing", async () => {
    const plan = await firewall(...HTTPS, "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data).toMatchObject({ dryRun: true, plan: { level: { kind: "cluster" }, pos: 0, rule: { direction: "in", action: "ACCEPT", proto: "tcp", dport: "443", enabled: true, comment: "HTTPS" }, needsAllowLockout: false, method: "POST", path: `${DC}/rules` } });
    for (const part of ["datacenter", "in ACCEPT", "443", "HTTPS", "on"]) expect(plan.text).toContain(part);
    expect(plan.text).toMatch(/! .*accepts from anywhere/i);
    expect(pve.sent()).toEqual([]);
    await refused(HTTPS, /needs confirmation.*--yes/);
  });

  // SPECSFY: AC-005
  test("AC-005 sends the type, the action, the protocol, the port and enable", async () => {
    const done = await firewall(...HTTPS, "--yes");
    expect(done.code).toBe(0);
    expect(pve.sent()).toEqual([[`POST ${DC}/rules`, { type: "in", action: "ACCEPT", proto: "tcp", dport: "443", comment: "HTTPS", enable: "1" }]]);
    await firewall(...HTTPS, "--disable", "--yes");
    expect(pve.sent()[1]![1]).toMatchObject({ enable: "0" });
  });

  // SPECSFY: AC-005
  test("AC-005 macro, source and position 0 on a node", async () => {
    const r = await firewall("rule", "add", "--direction", "in", "--action", "ACCEPT", "--macro", "ssh", "--source", "+gerencia", "--pos", "0", "--node", "pve1", "--yes");
    expect(r.text).not.toMatch(/anywhere/);
    expect(pve.sent()).toEqual([[`POST ${NODE}/rules`, { type: "in", action: "ACCEPT", macro: "SSH", source: "+gerencia", pos: "0", enable: "1" }]]);
  });

  // SPECSFY: AC-005
  test("AC-005 --use-group sends the group to the machine", async () => {
    await firewall("rule", "add", "--use-group", "web", "--guest", "100", "--iface", "net0", "--yes");
    await firewall("rule", "add", "--use-group", "web", "--guest", "101", "--yes");
    expect(pve.sent()).toEqual([
      [`POST ${VM}/rules`, { type: "group", action: "web", iface: "net0", enable: "1" }],
      ["POST /nodes/pve2/lxc/101/firewall/rules", { type: "group", action: "web", enable: "1" }],
    ]);
  });

  // SPECSFY: AC-005
  test("AC-005 another position: Proxmox puts it first, so it enters off, moves and is turned on", async () => {
    const r = await firewall(...HTTPS, "--pos", "2", "--yes");
    expect(r.code).toBe(0);
    expect(order()).toEqual(["Gerência", "SSH", "HTTPS", "Painel", "web", "25"]);
    expect(pve.rules[`${DC}/rules`]![2]!.enable).toBe("1");
    expect(pve.sent().map(([request, form]) => [request, (form as Row).enable, (form as Row).moveto])).toEqual([[`POST ${DC}/rules`, "0", undefined], [`PUT ${DC}/rules/0`, undefined, "3"], [`PUT ${DC}/rules/2`, "1", undefined]]);
    expect(pve.digests().slice(1).every(Boolean)).toBe(true);
    await firewall(...HTTPS, "--pos", "6", "--disable", "--yes");
    expect(order()[6]).toBe("HTTPS");
    expect(pve.sent()).toHaveLength(5);
    await refused([...HTTPS, "--pos", "9", "--yes"], /--pos.*0 to 7/);
  });

  // SPECSFY: AC-005
  test("AC-005 a failure after the rule entered says that it is there, and off", async () => {
    pve.fail[`PUT ${DC}/rules/0`] = { status: 500, message: "got lock timeout" };
    const r = await firewall(...HTTPS, "--pos", "2", "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toMatch(/got lock timeout.*created.*off/);
  });
});

describe("proxmox firewall rule set", () => {
  // SPECSFY: AC-006
  test("AC-006 the plan shows the rule of the position with the present and the new value", async () => {
    const plan = await firewall("rule", "set", "2", "--dport", "8443", "--dry-run");
    expect(plan.data.plan).toMatchObject({ pos: 2, rule: { comment: "Painel", dport: "8080" }, changes: [{ field: "dport", current: "8080", next: "8443" }] });
    expect(plan.text).toContain("8080 → 8443");
    expect(plan.text).toMatch(/in ACCEPT.*dc\/escritorio.*Painel/);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-006
  test("AC-006 sends only what changed, with the digest that was read", async () => {
    const digest = digestOf(pve.rules[`${DC}/rules`]);
    await firewall("rule", "set", "2", "--dport", "8443", "--proto", "tcp", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${DC}/rules/2`, { dport: "8443" }]]);
    expect(pve.digests()).toEqual([digest]);
  });

  // SPECSFY: AC-006
  test("AC-006 turns a rule off and on", async () => {
    await firewall("rule", "set", "2", "--disable", "--yes");
    await firewall("rule", "set", "4", "--enable", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${DC}/rules/2`, { enable: "0" }], [`PUT ${DC}/rules/4`, { enable: "1" }]]);
    await refused(["rule", "set", "2", "--enable", "--disable", "--yes"], /not both/);
  });

  // SPECSFY: AC-006
  test("AC-006 an empty value takes the field out", async () => {
    const plan = await firewall("rule", "set", "2", "--source=", "--comment=", "--dry-run");
    expect(plan.text).toContain("dc/escritorio → not set");
    expect(plan.text).toMatch(/anywhere/);
    await firewall("rule", "set", "2", "--source=", "--comment=", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${DC}/rules/2`, { delete: "source,comment" }]]);
    // What stays has to be a rule: a port without its protocol is not.
    await refused(["rule", "set", "2", "--proto=", "--yes"], /--proto/);
  });

  // SPECSFY: AC-006
  test("AC-006 the same values send nothing, and no value is refused", async () => {
    const same = await firewall("rule", "set", "2", "--dport", "8080", "--enable", "--log=", "--yes");
    expect(same.data.changed).toBe(false);
    expect(same.text).toMatch(/nothing to do/);
    expect(pve.sent()).toEqual([]);
    await refused(["rule", "set", "2", "--yes"], /Nothing to change/);
  });

  // SPECSFY: AC-006
  test("AC-006 a rule that uses a group only has the group, the interface, the comment and the state", async () => {
    await firewall("rule", "set", "3", "--use-group", "solto", "--iface=", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${DC}/rules/3`, { action: "solto", delete: "iface" }]]);
    await refused(["rule", "set", "3", "--dport", "80", "--yes"], /uses a group.*--dport/);
    await refused(["rule", "set", "2", "--use-group", "web", "--yes"], /does not use a group/);
  });
});

describe("proxmox firewall rule move and remove", () => {
  // SPECSFY: AC-007
  test("AC-007 move sends moveto, and the plan shows the present and the new order", async () => {
    const plan = await firewall("rule", "move", "4", "--to", "0", "--dry-run");
    expect(plan.data.plan.order).toEqual({ current: [0, 1, 2, 3, 4], next: [4, 0, 1, 2, 3] });
    expect(plan.text).toMatch(/out DROP.*25/);
    await firewall("rule", "move", "4", "--to", "0", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${DC}/rules/4`, { moveto: "0" }]]);
    expect(order()).toEqual(["25", "Gerência", "SSH", "Painel", "web"]);
  });

  // SPECSFY: AC-007
  test("AC-007 --to is where the rule ends, also when it goes down the list", async () => {
    await firewall("rule", "move", "1", "--to", "3", "--yes");
    expect(order()).toEqual(["Gerência", "Painel", "web", "SSH", "25"]);
    await firewall("rule", "move", "1", "--to", "4", "--yes");
    expect(order()).toEqual(["Gerência", "web", "SSH", "25", "Painel"]);
    expect((await firewall("rule", "move", "1", "--to", "1", "--yes")).data.changed).toBe(false);
    expect(pve.sent()).toHaveLength(2);
  });

  // SPECSFY: AC-007
  test("AC-007 remove shows the whole rule and sends the digest", async () => {
    const digest = digestOf(pve.rules[`${DC}/rules`]);
    const plan = await firewall("rule", "remove", "2", "--dry-run");
    expect(plan.data.plan.rule).toMatchObject({ comment: "Painel", dport: "8080" });
    expect(plan.text).toContain("Painel");
    await firewall("rule", "remove", "2", "--yes");
    expect(pve.sent()).toEqual([[`DELETE ${DC}/rules/2`, {}]]);
    expect(pve.digests()).toEqual([digest]);
  });

  // SPECSFY: AC-007
  test("AC-007 a list that changed in the middle is refused by its digest, with how to read it again", async () => {
    pve.before = (method) => { if (method !== "GET") pve.rules[`${DC}/rules`]!.unshift({ type: "in", action: "DROP", enable: 0 }); };
    for (const argv of [["remove", "2"], ["set", "2", "--disable"], ["move", "4", "--to", "2"]]) {
      const size = pve.rules[`${DC}/rules`]!.length;
      const r = await firewall("rule", ...argv, "--yes");
      expect(r.code).toBe(ExitCode.NETWORK_OR_API);
      expect(r.text).toMatch(/detected modified configuration.*Nothing was changed.*proxmox firewall rule list/);
      expect(pve.rules[`${DC}/rules`]).toHaveLength(size + 1);
    }
  });

  // SPECSFY: AC-007
  test("AC-007 --expect ties the run to the list of the plan", async () => {
    const { digest } = (await firewall("rule", "list")).data;
    pve.rules[`${DC}/rules`]!.push({ type: "in", action: "DROP", enable: 0 });
    for (const argv of [["remove", "2"], ["set", "2", "--disable"], ["move", "4", "--to", "2"]]) await refused(["rule", ...argv, "--expect", digest, "--yes"], /changed since.*rule list/);
    await firewall("rule", "remove", "2", "--expect", (await firewall("rule", "list")).data.digest, "--yes");
    expect(pve.sent()).toHaveLength(1);
  });

  // SPECSFY: AC-007
  test("AC-007 a position that does not exist is refused with the ones that do", async () => {
    for (const argv of [["remove", "9"], ["set", "9", "--disable"], ["move", "9", "--to", "0"]]) await refused(["rule", ...argv, "--yes"], /No rule 9 .*0 to 4/, ExitCode.NOT_FOUND);
    await refused(["rule", "move", "1", "--to", "5", "--yes"], /--to.*0 to 4/);
    await refused(["rule", "move", "1", "--yes"], /--to/);
    await refused(["rule", "remove", "um", "--yes"], /position/);
    await refused(["rule", "remove", "0", "--guest", "101", "--yes"], /no rules/, ExitCode.NOT_FOUND);
  });
});

describe("proxmox firewall group", () => {
  // SPECSFY: AC-008
  test("AC-008 create sends the name and the comment", async () => {
    await firewall("group", "create", "banco", "--comment", "Servidores de banco", "--yes");
    expect(pve.sent()).toEqual([[`POST ${DC}/groups`, { group: "banco", comment: "Servidores de banco" }]]);
    await refused(["group", "create", "web", "--yes"], /already exists/);
  });

  // SPECSFY: AC-008
  test("AC-008 a rule enters in a group, which takes neither an interface nor another group", async () => {
    await firewall("rule", "add", "--group", "web", "--direction", "in", "--action", "ACCEPT", "--macro", "HTTPS", "--yes");
    expect(pve.sent()).toEqual([[`POST ${DC}/groups/web`, { type: "in", action: "ACCEPT", macro: "HTTPS", enable: "1" }]]);
    await firewall("rule", "remove", "1", "--group", "web", "--yes");
    expect(pve.sent()[1]).toEqual([`DELETE ${DC}/groups/web/1`, {}]);
    await refused(["rule", "add", "--group", "web", "--use-group", "solto", "--yes"], /group.*another group/);
    await refused(["rule", "add", "--group", "web", "--direction", "in", "--action", "DROP", "--iface", "net0", "--yes"], /--iface/);
  });

  // SPECSFY: AC-008
  test("AC-008 set changes the comment and the name, with the digest", async () => {
    const plan = await firewall("group", "set", "web", "--comment", "Web", "--dry-run");
    expect(plan.text).toContain("Servidores web → Web");
    await firewall("group", "set", "web", "--comment", "Web", "--yes");
    await firewall("group", "set", "web", "--rename", "sites", "--yes");
    expect(pve.sent()).toEqual([[`POST ${DC}/groups`, { group: "web", rename: "web", comment: "Web" }], [`POST ${DC}/groups`, { group: "sites", rename: "web" }]]);
    expect(pve.digests().every(Boolean)).toBe(true);
    expect((await firewall("group", "set", "sites", "--comment", "Web", "--yes")).data.changed).toBe(false);
    await refused(["group", "set", "sites", "--rename", "solto", "--yes"], /already exists/);
  });

  // SPECSFY: AC-008
  test("AC-008 a group in use is not removed, and the refusal says where", async () => {
    const r = await refused(["group", "remove", "web", "--yes"], /in use.*datacenter rule 3.*guest 100 rule 1/);
    expect(r.data.usedBy).toHaveLength(2);
    // What could not be read may use it too.
    pve.nodes[1]!.status = "offline";
    await refused(["group", "remove", "solto", "--yes"], /node pve2.*could not be read/);
  });

  // SPECSFY: AC-008
  test("AC-008 the plan lists the rules that go, and they go first, since Proxmox only removes an empty group", async () => {
    const plan = await firewall("group", "remove", "solto", "--dry-run");
    expect(plan.data.plan.rules).toHaveLength(2);
    expect(plan.text).toMatch(/in ACCEPT DNS/);
    expect((await firewall("group", "remove", "solto", "--yes")).code).toBe(0);
    expect(pve.sent().map(([request]) => request)).toEqual([`DELETE ${DC}/groups/solto/1`, `DELETE ${DC}/groups/solto/0`, `DELETE ${DC}/groups/solto`]);
    expect(pve.digests().slice(0, 2).every(Boolean)).toBe(true);
    expect(pve.groups.map((g) => g.group)).toEqual(["web"]);
  });
});

describe("proxmox firewall alias, ipset and options", () => {
  // SPECSFY: AC-009
  test("AC-009 alias create, set and remove", async () => {
    await firewall("alias", "create", "filial", "--cidr", "198.51.100.0/24", "--yes");
    await firewall("alias", "create", "nuvem", "--cidr", "2001:db8::/32", "--comment", "Nuvem", "--guest", "100", "--yes");
    await firewall("alias", "set", "escritorio", "--cidr", "203.0.113.128/25", "--yes");
    await firewall("alias", "remove", "filial", "--yes");
    expect(pve.sent()).toEqual([
      [`POST ${DC}/aliases`, { name: "filial", cidr: "198.51.100.0/24" }],
      [`POST ${VM}/aliases`, { name: "nuvem", cidr: "2001:db8::/32", comment: "Nuvem" }],
      [`PUT ${DC}/aliases/escritorio`, { cidr: "203.0.113.128/25", comment: "Sede" }],
      [`DELETE ${DC}/aliases/filial`, {}],
    ]);
    expect(pve.digests().slice(2).every(Boolean)).toBe(true);
    expect((await firewall("alias", "set", "livre", "--cidr", "198.51.100.7/32", "--yes")).data.changed).toBe(false);
  });

  // SPECSFY: AC-009
  test("AC-009 an alias in use, by a rule or by an IP set, is not removed", async () => {
    await refused(["alias", "remove", "escritorio", "--yes"], /in use.*datacenter rule 2/);
    await refused(["alias", "remove", "livre", "--yes"], /in use.*IP set cheio/);
    await refused(["alias", "remove", "casa", "--guest", "100", "--yes"], /in use.*guest 100 rule 0/);
    // The machine has its own alias with this name, and its rule uses that one.
    await firewall("alias", "create", "casa", "--cidr", "192.0.2.1", "--yes");
    expect((await firewall("alias", "remove", "casa", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-009
  test("AC-009 IP set create, add and delete of an entry", async () => {
    await firewall("ipset", "create", "parceiros", "--comment", "Quem visita", "--yes");
    await firewall("ipset", "add", "parceiros", "10.0.0.0/24", "--yes");
    await firewall("ipset", "add", "parceiros", "10.0.0.7", "--nomatch", "--comment", "Fora", "--yes");
    await firewall("ipset", "delete", "parceiros", "10.0.0.0/24", "--yes");
    expect(pve.sent()).toEqual([
      [`POST ${DC}/ipset`, { name: "parceiros", comment: "Quem visita" }],
      [`POST ${DC}/ipset/parceiros`, { cidr: "10.0.0.0/24" }],
      [`POST ${DC}/ipset/parceiros`, { cidr: "10.0.0.7", nomatch: "1", comment: "Fora" }],
      [`DELETE ${DC}/ipset/parceiros/10.0.0.0/24`, {}],
    ]);
    await refused(["ipset", "add", "parceiros", "10.0.0.7/32", "--yes"], /already/);
    await refused(["ipset", "delete", "parceiros", "10.9.9.9", "--yes"], /No entry "10\.9\.9\.9".*10\.0\.0\.7/, ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-009
  test("AC-009 an IP set in use is not removed, and one with entries needs --force", async () => {
    await refused(["ipset", "remove", "gerencia", "--force", "--yes"], /in use.*datacenter rule 1/);
    await refused(["ipset", "remove", "cheio", "--yes"], /1 entry.*--force/);
    const plan = await firewall("ipset", "remove", "cheio", "--dry-run");
    expect(plan.data.plan).toMatchObject({ needsForce: true, entries: [{ cidr: "livre" }] });
    await firewall("ipset", "remove", "cheio", "--force", "--yes");
    await firewall("ipset", "remove", "vago", "--yes");
    expect(pve.sent()).toEqual([[`DELETE ${DC}/ipset/cheio`, { force: "1" }], [`DELETE ${DC}/ipset/vago`, {}]]);
  });

  // SPECSFY: AC-009
  test("AC-009 options set shows the present and the new policy, and sends only what changed", async () => {
    const plan = await firewall("options", "set", "--policy-in", "REJECT", "--policy-out", "ACCEPT", "--dry-run");
    expect(plan.data.plan.changes).toEqual([{ field: "policyIn", current: "DROP", next: "REJECT" }]);
    expect(plan.text).toContain("DROP → REJECT");
    await firewall("options", "set", "--policy-in", "REJECT", "--yes");
    expect(pve.sent()).toEqual([[`PUT ${DC}/options`, { policy_in: "REJECT" }]]);
    expect(pve.digests().every(Boolean)).toBe(true);
    expect((await firewall("options", "set", "--enable", "--yes")).data.changed).toBe(false);
  });

  // SPECSFY: AC-009
  test("AC-009 the options of a machine and of a node", async () => {
    const plan = await firewall("options", "set", "--guest", "101", "--enable", "--ipfilter", "--no-macfilter", "--dry-run");
    expect(plan.text).toMatch(/! .*policy.*DROP/);
    await firewall("options", "set", "--guest", "101", "--enable", "--ipfilter", "--no-macfilter", "--yes");
    await firewall("options", "set", "--node", "pve2", "--disable", "--yes");
    expect(pve.sent()).toEqual([["PUT /nodes/pve2/lxc/101/firewall/options", { enable: "1", ipfilter: "1", macfilter: "0" }], ["PUT /nodes/pve2/firewall/options", { enable: "0" }]]);
    await refused(["options", "set", "--dhcp", "--yes"], /--dhcp.*--guest/);
    await refused(["options", "set", "--node", "pve1", "--policy-in", "DROP", "--yes"], /--policy-in.*datacenter/);
    await refused(["options", "set", "--yes"], /Nothing to change/);
  });
});

describe("proxmox firewall: the management port stays open", () => {
  const LOCKED = /may become unreachable.*--allow-lockout/s;

  // SPECSFY: AC-010
  test("AC-010 turning the firewall on without a rule for 8006 is refused, with the command of the rule", async () => {
    pve.options[DC] = {};
    pve.rules[`${DC}/rules`]!.shift();
    const r = await refused(["options", "set", "--enable", "--yes"], LOCKED);
    expect(r.text).toMatch(/SetupVibe.*web interface/);
    expect(r.text).toContain("proxmox firewall rule add --direction in --action ACCEPT --proto tcp --dport 8006");
    const plan = await firewall("options", "set", "--enable", "--dry-run");
    expect(plan.code).toBe(0);
    expect(plan.data.plan.needsAllowLockout).toBe(true);
    expect(plan.text).toMatch(/Needs\s+--allow-lockout/);
    expect((await firewall("options", "set", "--enable", "--allow-lockout", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([[`PUT ${DC}/options`, { enable: "1" }]]);
  });

  // SPECSFY: AC-010
  test("AC-010 with a rule for the address of the connection it goes on, and the plan says which one", async () => {
    connect("https://127.0.0.1");
    pve.options[DC] = {};
    pve.rules[`${DC}/rules`]![0]!.source = "127.0.0.0/8";
    const plan = await firewall("options", "set", "--enable", "--dry-run");
    expect(plan.data.plan).toMatchObject({ needsAllowLockout: false, management: { covered: true, by: { place: "datacenter rule 0" } } });
    expect(plan.text).toMatch(/datacenter rule 0/);
    expect((await firewall("options", "set", "--enable", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 a source is not a certain cover when the address of the connection is not known", async () => {
    pve.options[DC] = {};
    pve.rules[`${DC}/rules`]![0]!.source = "10.0.0.0/8";
    const r = await refused(["options", "set", "--enable", "--yes"], LOCKED);
    expect(r.text).toMatch(/datacenter rule 0.*not known/);
  });

  // SPECSFY: AC-010
  test("AC-010 a rule of one interface does not open the way, and is protected like the others", async () => {
    await refused(["rule", "set", "0", "--iface", "vmbr0", "--yes"], LOCKED);
    pve.rules[`${DC}/rules`]![0]!.iface = "vmbr0";
    await refused(["rule", "remove", "0", "--yes"], LOCKED);
    pve.options[DC] = {};
    const r = await refused(["options", "set", "--enable", "--yes"], LOCKED);
    expect(r.text).toMatch(/datacenter rule 0 accepts it only on vmbr0/);
    const plan = await firewall("options", "set", "--enable", "--dry-run");
    expect(plan.data.plan).toMatchObject({ needsAllowLockout: true, management: { covered: false, by: null } });
    expect((await firewall("options", "set", "--enable", "--allow-lockout", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 the refusal tells what Proxmox accepts by itself, which does not count as a cover", async () => {
    pve.ipsets[DC]!.push({ name: "management", entries: [{ cidr: "10.0.0.0/24" }] });
    const r = await refused(["rule", "remove", "0", "--yes"], LOCKED);
    expect(r.text).toMatch(/IP set management and from the local network of the node.*Tailscale/);
    expect((await firewall("rule", "remove", "0", "--dry-run")).data.plan.management.reason).toMatch(/IP set management/);
  });

  // SPECSFY: AC-010
  test("AC-010 the policy DROP or REJECT with the firewall on follows the same rule", async () => {
    pve.options[DC] = { enable: 1, policy_in: "ACCEPT" };
    expect((await firewall("options", "set", "--policy-in", "DROP", "--dry-run")).data.plan.needsAllowLockout).toBe(false);
    pve.rules[`${DC}/rules`]!.shift();
    await refused(["options", "set", "--policy-in", "DROP", "--yes"], LOCKED);
    await refused(["options", "set", "--policy-in", "REJECT", "--yes"], LOCKED);
    pve.options[DC]!.enable = 0;
    expect((await firewall("options", "set", "--policy-in", "DROP", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 removing, turning off, changing or moving the only rule after a DROP is refused", async () => {
    pve.rules[`${DC}/rules`]!.splice(1, 0, { type: "in", action: "DROP", proto: "tcp", dport: "8000:8100", enable: 1 });
    const attempts = [["remove", "0"], ["set", "0", "--disable"], ["set", "0", "--dport", "8007"], ["set", "0", "--source", "10.0.0.0/8"], ["set", "0", "--action", "DROP"], ["move", "0", "--to", "3"], ["move", "1", "--to", "0"]];
    for (const argv of attempts) await refused(["rule", ...argv, "--yes"], LOCKED);
    await refused(["rule", "add", "--direction", "in", "--action", "DROP", "--yes"], LOCKED);
    // What does not touch the cover goes on.
    expect((await firewall("rule", "set", "0", "--comment", "Painel do Proxmox", "--yes")).code).toBe(0);
    expect((await firewall("rule", "remove", "3", "--yes")).code).toBe(0);
    expect((await firewall("rule", "remove", "0", "--allow-lockout", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 with another rule that covers it, or with the firewall off, the rule goes", async () => {
    pve.rules[`${DC}/rules`]!.push({ type: "in", action: "ACCEPT", macro: "PMG", enable: 1 });
    expect((await firewall("rule", "remove", "0", "--yes")).code).toBe(0);
    pve.options[DC]!.enable = 0;
    expect((await firewall("rule", "remove", "4", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 the only rule that may let SetupVibe in is protected too", async () => {
    pve.rules[`${DC}/rules`]![0]!.source = "10.0.0.0/8";
    pve.rules[`${DC}/rules`]!.push({ type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", source: "192.168.0.0/16", enable: 1 });
    await refused(["rule", "remove", "0", "--yes"], LOCKED);
    await refused(["rule", "remove", "5", "--yes"], LOCKED);
  });

  // SPECSFY: AC-010
  test("AC-010 the cover may be in a group, an alias or an IP set, and changing them follows the same rule", async () => {
    connect("https://127.0.0.1");
    pve.rules[`${DC}/rules`]!.shift();
    delete pve.rules[`${DC}/rules`]![2]!.iface;
    pve.rules[`${DC}/groups/web`]!.push({ type: "in", action: "ACCEPT", proto: "tcp", dport: "8006", source: "dc/livre", enable: 1 });
    pve.aliases[DC]![1]!.cidr = "127.0.0.1";
    expect((await firewall("show")).data.firewall.management).toMatchObject({ covered: true, by: { place: "datacenter rule 2, group web rule 2" } });
    await refused(["rule", "remove", "2", "--group", "web", "--yes"], LOCKED);
    await refused(["rule", "remove", "2", "--yes"], LOCKED);
    await refused(["alias", "set", "livre", "--cidr", "10.0.0.1", "--yes"], LOCKED);
    pve.rules[`${DC}/groups/web`]![2]!.source = "+vago";
    pve.ipsets[DC]![1]!.entries = [{ cidr: "127.0.0.0/8" }];
    await refused(["ipset", "delete", "vago", "127.0.0.0/8", "--yes"], LOCKED);
    await refused(["ipset", "add", "vago", "127.0.0.1", "--nomatch", "--yes"], LOCKED);
    expect((await firewall("ipset", "add", "vago", "10.0.0.0/8", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-010
  test("AC-010 the rules of the node of the connection count, and the ones of another node or of a machine do not", async () => {
    await refused(["rule", "add", "--node", "pve1", "--direction", "in", "--action", "DROP", "--yes"], LOCKED);
    expect((await firewall("rule", "add", "--node", "pve2", "--direction", "in", "--action", "DROP", "--yes")).code).toBe(0);
    expect((await firewall("rule", "add", "--guest", "100", "--direction", "in", "--action", "DROP", "--yes")).code).toBe(0);
    // A rule that enters in another position is judged by where it ends.
    expect((await firewall("rule", "add", "--direction", "in", "--action", "DROP", "--pos", "1", "--yes")).code).toBe(0);
    pve.options[NODE] = { enable: 0 };
    pve.rules[`${DC}/rules`]!.shift();
    await refused(["options", "set", "--node", "pve1", "--enable", "--yes"], LOCKED);
  });

  // SPECSFY: AC-010
  test("AC-010 on a local connection the refusal is a warning of the plan", async () => {
    removeConnection("casa", { db });
    addConnection({ name: "no", local: true }, { db, which: () => true });
    const plan = await firewall("rule", "remove", "0", "--dry-run");
    expect(plan.data.plan.needsAllowLockout).toBe(false);
    expect(plan.text).toMatch(/! .*may become unreachable/);
    expect((await firewall("rule", "remove", "0", "--yes")).code).toBe(0);
    expect(pve.sent()).toEqual([[`DELETE ${DC}/rules/0`, {}]]);
  });
});

describe("proxmox firewall: refused before it is sent", () => {
  const ACCEPT = ["rule", "add", "--direction", "in", "--action", "ACCEPT"];

  // SPECSFY: AC-011
  test("AC-011 direction, action, protocol, ports, interface and log", async () => {
    for (const [argv, message] of [
      [["rule", "add", "--direction", "lado", "--action", "ACCEPT"], /--direction.*lado/],
      [["rule", "add", "--direction", "in", "--action", "PASSA"], /--action.*PASSA/],
      [["rule", "add", "--action", "DROP"], /--direction/],
      [["rule", "add"], /--direction.*--use-group/],
      [[...ACCEPT, "--dport", "443"], /--dport.*--proto.*--macro/],
      [[...ACCEPT, "--proto", "gre", "--dport", "443"], /gre.*ports/],
      [[...ACCEPT, "--proto", "tcp", "--dport", "80-90"], /80:90/],
      [[...ACCEPT, "--proto", "tcp", "--dport", "90:80"], /--dport/],
      [[...ACCEPT, "--proto", "tcp", "--dport", "70000"], /70000/],
      [[...ACCEPT, "--log", "alto"], /--log/],
      [[...ACCEPT, "--pos", "-1"], /--pos/],
      [["rule", "add", "--use-group", "web", "--dport", "80"], /--use-group.*--dport/],
      [[...ACCEPT, "--iface", "vmbr0", "--guest", "100"], /--iface.*net0/],
    ] as Array<[string[], RegExp]>) await refused([...argv, "--yes"], message);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 addresses, and the names that a rule cites", async () => {
    for (const source of ["10.0.0.300", "10.0.0.5/24", "10.0.0.1,fd00::1", "10.0.0.9-10.0.0.1", "10.0.0.1,", "10.0.0.0/33"]) await refused([...ACCEPT, "--source", source, "--yes"], /--source/);
    await refused([...ACCEPT, "--macro", "Nada", "--yes"], /No macro "Nada"/, ExitCode.NOT_FOUND);
    await refused([...ACCEPT, "--source", "+nada", "--yes"], /No IP set "nada".*gerencia/, ExitCode.NOT_FOUND);
    await refused([...ACCEPT, "--dest", "nada", "--yes"], /No alias "nada".*escritorio/, ExitCode.NOT_FOUND);
    await refused([...ACCEPT, "--source", "+bloqueio", "--yes"], /No IP set "bloqueio"/, ExitCode.NOT_FOUND);
    await refused(["rule", "add", "--use-group", "nada", "--yes"], /No group "nada"/, ExitCode.NOT_FOUND);
    // The machine sees its own names and the ones of the datacenter.
    for (const source of ["+bloqueio", "+gerencia", "guest/casa", "dc/escritorio", "+sdn/rede-all"]) expect((await firewall(...ACCEPT, "--source", source, "--guest", "100", "--yes")).code).toBe(0);
  });

  // SPECSFY: AC-011
  test("AC-011 names, addresses and policies of the objects", async () => {
    for (const [argv, message] of [
      [["group", "create", "1web"], /Invalid name.*1web/],
      [["group", "create", "um-nome-comprido-demais"], /18/],
      [["ipset", "create", "a"], /Invalid name/],
      [["alias", "create", "filial", "--cidr", "nada"], /--cidr.*nada/],
      [["alias", "create", "filial"], /--cidr/],
      [["alias", "create", "escritorio", "--cidr", "10.0.0.1"], /already exists/],
      [["alias", "create", "filial", "--cidr", "10.0.0.1", "--node", "pve1"], /--node/],
      [["ipset", "add", "gerencia", "0.0.0.0/0"], /every address/],
      [["ipset", "add", "gerencia", "10.0.0.300"], /10\.0\.0\.300/],
      [["options", "set", "--policy-in", "TALVEZ"], /--policy-in.*TALVEZ/],
    ] as Array<[string[], RegExp]>) await refused([...argv, "--yes"], message);
    expect(pve.sent()).toEqual([]);
  });

  // SPECSFY: AC-011
  test("AC-011 the refusal of Proxmox arrives whole, and names the privilege that is missing", async () => {
    pve.fail[`POST ${DC}/rules`] = { status: 400, message: "Parameter verification failed. dport: invalid port 'zzz'" };
    const r = await firewall(...HTTPS, "--yes");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("Parameter verification failed. dport: invalid port 'zzz'");
    pve.fail = { [`POST ${DC}/rules`]: { status: 403, message: "Permission check failed (/, Sys.Modify)" }, [`POST ${VM}/rules`]: { status: 403, message: "Permission check failed" } };
    expect(await firewall(...HTTPS, "--yes")).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringMatching(/needs the privilege Sys\.Modify on \//) });
    expect(await firewall(...HTTPS, "--guest", "100", "--yes")).toMatchObject({ code: ExitCode.PERMISSION, text: expect.stringMatching(/VM\.Config\.Network on \/vms\/100/) });
  });
});
