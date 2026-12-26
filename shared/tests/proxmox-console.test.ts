/**
 * Console of Proxmox guests and nodes: the address in the web interface of
 * Proxmox and what each machine offers, through the commands and the real
 * parser, over a fake API and a fake `pvesh` (spec 0098, AC-001 to AC-003).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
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
import { addConnection } from "../proxmox/connections";
import { openServiceDb } from "../service/db";

const SECRET = "test-secret-0000";
const TOKEN_ID = "root@pam!setupvibe";
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let routes: Record<string, unknown>;
let calls: string[];

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-console-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  calls = [];
  const guests = [
    { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
    { vmid: 110, type: "qemu", name: "bare", status: "running", node: "pve1" },
    { vmid: 120, type: "qemu", name: "off", status: "stopped", node: "pve1" },
    { vmid: 130, type: "qemu", name: "base", status: "stopped", node: "pve1", template: 1 },
    { vmid: 200, type: "lxc", name: "app 01", status: "running", node: "pve1" },
  ];
  routes = {
    "/nodes": [{ node: "pve1", status: "online" }, { node: "pve3", status: "offline" }],
    "/cluster/resources": guests,
    "/cluster/status": [{ type: "cluster", name: "casa", nodes: 2 }, { type: "node", name: "pve1", ip: "192.0.2.11", local: 1, online: 1 }, { type: "node", name: "pve3", ip: "fd00::13", local: 0, online: 0 }],
  };
  for (const g of guests) {
    routes[`/nodes/pve1/${g.type}/${g.vmid}/status/current`] = { status: g.status };
    routes[`/nodes/pve1/${g.type}/${g.vmid}/config`] = { [g.type === "qemu" ? "name" : "hostname"]: g.name };
  }
  Object.assign(routes["/nodes/pve1/qemu/100/config"] as object, { serial0: "socket" });
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const add = (name = "casa", url = "https://pve.casa:8006") => addConnection({ name, url, tokenId: TOKEN_ID, secret: SECRET }, { db });
const addLocal = () => addConnection({ name: "node", local: true }, { db, which: () => true });

/** `setupvibe proxmox <argv>` in an interactive terminal that no session should reach. */
async function run(...argv: string[]) {
  const written: string[] = [];
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    fetch: async (raw, init) => {
      const path = new URL(raw).pathname.replace("/api2/json", "");
      calls.push(`${init.method} ${path}`);
      return path in routes ? Response.json({ data: routes[path] }) : Response.json({ data: null, message: `no route ${path}` }, { status: 500 });
    },
    run: async ([, , path]) => {
      calls.push(`pvesh ${path}`);
      return path! in routes ? { code: 0, stdout: JSON.stringify(routes[path!]), stderr: "" } : { code: 255, stdout: "", stderr: `no route ${path}` };
    },
    openSocket: () => { throw new Error("a session was opened"); },
    runProgram: () => { throw new Error("a program was run"); },
    terminal: { isTTY: true, columns: 80, rows: 24, setRawMode: () => {}, onData: () => () => {}, onResize: () => () => {}, write: (data) => { written.push(String(data)); } },
  });
  try {
    const { command, args, options, path } = parse(root, argv);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: true }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: `${text}${JSON.stringify(r.data)}${written.join("")}` };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: JSON.stringify(e.toJSON()) + written.join("") };
  }
}
/** No request that opens a session. */
const noSession = () => expect(calls.filter((c) => /termproxy|vncwebsocket|^POST/.test(c))).toEqual([]);

describe("address of the console", () => {
  // SPECSFY: AC-001
  test("AC-001 a VM answers with the graphical type and the noVNC address", async () => {
    add();
    const r = await run("guest", "console", "110", "--link", "--json");
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ connection: "casa", vmid: 110, node: "pve1" });
    expect(r.data.console).toEqual({
      kind: "graphical", mode: null, text: false, reason: "no-serial", command: null,
      url: "https://pve.casa:8006/?console=kvm&novnc=1&vmid=110&vmname=bare&node=pve1&resize=off",
    });
    noSession();
  });

  // SPECSFY: AC-001
  test("AC-001 a container shows the xterm.js address, with its name encoded", async () => {
    add();
    const r = await run("guest", "console", "200", "--link");
    expect(r.code).toBe(0);
    expect(r.text).toContain("https://pve.casa:8006/?console=lxc&xtermjs=1&vmid=200&vmname=app%2001&node=pve1");
    expect(r.data.console).toMatchObject({ kind: "container", text: true, reason: null, command: "setupvibe proxmox guest console 200" });
    noSession();
  });

  // SPECSFY: AC-001
  test("AC-001 a node shows the address of its shell, and the reads of nodes and guests carry the same data", async () => {
    add();
    const r = await run("node", "console", "pve1", "--link");
    const url = "https://pve.casa:8006/?console=shell&xtermjs=1&node=pve1";
    expect(r.code).toBe(0);
    expect(r.text).toContain(url);
    expect(r.data).toEqual({ connection: "casa", node: "pve1", console: { url, command: "setupvibe proxmox node console pve1", online: true } });
    const nodes = await run("nodes");
    expect(nodes.data.nodes.map((n: any) => n.console)).toEqual([r.data.console, expect.objectContaining({ online: false })]);
    const shown = await run("guest", "show", "200");
    expect(shown.data.guest.console).toMatchObject({ kind: "container", text: true });
    // An API connection has its address: nothing more is asked to the server.
    expect(calls.some((c) => c.includes("/cluster/status"))).toBe(false);
    expect((await run("node", "console", "pve9", "--link")).code).toBe(ExitCode.NOT_FOUND);
  });
});

describe("what each machine offers", () => {
  // SPECSFY: AC-002
  test("AC-002 a VM with a serial port has the text console and the graphical address", async () => {
    add();
    const r = await run("guest", "console", "100", "--link", "--json");
    expect(r.data.console).toMatchObject({ kind: "serial", text: true, reason: null, command: "setupvibe proxmox guest console 100" });
    expect(r.data.console.url).toContain("console=kvm&novnc=1&vmid=100");
    expect((await run("guest", "show", "100")).text).toMatch(/^Console\s+serial port.*text console available/m);
    // A serial port of the host is not a console.
    (routes["/nodes/pve1/qemu/100/config"] as any).serial0 = "/dev/ttyS0";
    expect((await run("guest", "console", "100", "--link")).data.console).toMatchObject({ kind: "graphical", reason: "no-serial" });
  });

  // SPECSFY: AC-002
  test("AC-002 a VM without a serial port explains how to create it and opens nothing", async () => {
    add();
    const r = await run("guest", "console", "110");
    expect(r.code).toBe(ExitCode.USAGE);
    expect(r.text).toContain("qm set 110 --serial0 socket");
    expect(r.text).toContain("console=ttyS0");
    expect(r.text).toContain("https://pve.casa:8006/?console=kvm&novnc=1&vmid=110");
    noSession();
    expect((await run("guest", "show", "110")).text).toMatch(/^Console\s+graphical.*no text console/m);
  });

  // SPECSFY: AC-002
  test("AC-002 a stopped machine, a template and a missing machine fail with the reason", async () => {
    add();
    for (const [vmid, message, code] of [["120", /is stopped/, ExitCode.USAGE], ["130", /is a template/, ExitCode.USAGE], ["999", /No VM or container 999/, ExitCode.NOT_FOUND]] as const) {
      const r = await run("guest", "console", vmid);
      expect(r.text).toMatch(message);
      expect(r.code).toBe(code);
    }
    noSession();
    // The command stays: it is the one that explains.
    expect((await run("guest", "console", "120", "--link")).data.console).toMatchObject({ text: false, reason: "stopped", command: "setupvibe proxmox guest console 120" });
    expect((await run("guest", "console", "130", "--link")).data.console).toMatchObject({ text: false, reason: "template" });
  });
});

describe("login and mode of the console of a container", () => {
  const LOGIN = /asks for the login of the container.*without a password.*`pct enter 200`/;
  const config = () => routes["/nodes/pve1/lxc/200/config"] as Record<string, unknown>;

  // SPECSFY: AC-002
  test("AC-002 a container says that its console asks for a login and how to enter without a password", async () => {
    add();
    for (const [cmode, mode] of [[undefined, "tty"], ["tty", "tty"], ["console", "console"]] as const) {
      config().cmode = cmode;
      const r = await run("guest", "console", "200", "--link");
      expect(r.data.console.mode).toBe(mode);
      expect(r.text).toMatch(LOGIN);
    }
    // The mode comes with the configuration: it is read once.
    expect(calls.filter((c) => c.endsWith("/lxc/200/config"))).toHaveLength(3);
    noSession();
  });

  // SPECSFY: AC-002
  test("AC-002 a container in the shell mode has no login, so there is no notice", async () => {
    add();
    config().cmode = "shell";
    const r = await run("guest", "console", "200", "--link");
    expect(r.data.console).toMatchObject({ kind: "container", mode: "shell", text: true });
    expect(r.text).not.toContain("pct enter");
  });

  // SPECSFY: AC-002
  test("AC-002 a VM has no mode, and neither it nor a container that is off has the notice", async () => {
    add();
    const vm = await run("guest", "console", "100", "--link");
    expect(vm.data.console.mode).toBeNull();
    expect(vm.text).not.toContain("pct enter");
    (routes["/nodes/pve1/lxc/200/status/current"] as any).status = "stopped";
    const off = await run("guest", "console", "200", "--link");
    expect(off.data.console).toMatchObject({ mode: "tty", reason: "stopped" });
    expect(off.text).not.toContain("pct enter");
  });
});

describe("address without a secret", () => {
  // SPECSFY: AC-003
  test("AC-003 the address has no token, ticket or user, and the text says that Proxmox asks for the login", async () => {
    add();
    add("trabalho", "https://pve.work:8006");
    for (const argv of [["guest", "console", "100"], ["guest", "console", "200"], ["node", "console", "pve1"]]) {
      const r = await run(...argv, "--connection", "casa", "--link");
      expect(r.text).toMatch(/login/);
      expect(r.data.console.command).toEndWith("--connection casa");
      for (const secret of [SECRET, TOKEN_ID, "root", "ticket", "PVEVNC"]) expect(r.data.console.url).not.toContain(secret);
      expect(r.all).not.toContain(SECRET);
    }
    noSession();
  });

  // SPECSFY: AC-003
  test("AC-003 a local connection uses the address of the node, or says that there is none", async () => {
    addLocal();
    expect((await run("guest", "console", "200", "--link")).data.console.url).toStartWith("https://192.0.2.11:8006/?console=lxc&");
    expect((await run("node", "console", "pve3", "--link")).data.console.url).toStartWith("https://[fd00::13]:8006/?console=shell&");
    calls = [];
    expect((await run("nodes")).data.nodes[0].console.url).toStartWith("https://192.0.2.11:8006/");
    expect(calls.filter((c) => c === "pvesh /cluster/status")).toHaveLength(1);
    // Without the address, and even without the answer, the read goes on.
    routes["/cluster/status"] = [{ type: "node", name: "pve1", local: 1 }];
    const none = await run("guest", "console", "200", "--link");
    expect(none).toMatchObject({ code: 0, data: { console: { url: null, text: true } } });
    expect(none.text).toMatch(/no address/i);
    delete routes["/cluster/status"];
    expect((await run("nodes")).data.nodes[0].console).toMatchObject({ url: null, online: true });
  });

  // SPECSFY: AC-003
  test("AC-003 IPv6 keeps the brackets and the port", async () => {
    add("casa", "https://[fd00::10]:8006");
    expect((await run("guest", "console", "200", "--link")).data.console.url).toStartWith("https://[fd00::10]:8006/?console=lxc&");
    expect((await run("node", "console", "pve1", "--link")).data.console.url).toStartWith("https://[fd00::10]:8006/?console=shell&");
  });
});
