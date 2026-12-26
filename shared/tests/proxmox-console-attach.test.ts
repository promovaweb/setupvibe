/**
 * Console session of Proxmox guests and nodes, through the commands and the
 * real parser: the request, the WebSocket, the protocol of the terminal, every
 * end, the programs of the node and the secrets, with a fake API, socket,
 * terminal, clock and program runner (spec 0098, AC-004 to AC-009).
 */
import "../../main.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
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

// Evident fakes: neither may appear anywhere.
const TICKET = "PVEVNC:falso-123";
const SECRET = "test-secret-0000";
const TOKEN_ID = "root@pam!setupvibe";
const saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
let home: string;
let db: Database;
let pve: ReturnType<typeof world>;

/** Fake server, socket, terminal, clock and programs, with everything they saw in `events`. */
function world() {
  const self = {
    guests: [
      { vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1" },
      { vmid: 200, type: "lxc", name: "app", status: "running", node: "pve1" },
      { vmid: 300, type: "qemu", name: "far", status: "running", node: "pve2" },
    ],
    /** Requests, with the form of a write. */
    calls: [] as string[],
    events: [] as string[],
    /** Refusal of `termproxy`. */
    refusal: null as { status: number; message: string } | null,
    termproxy: { port: 5901, ticket: TICKET, user: TOKEN_ID, upid: "UPID:pve1:1:2:3:vncproxy:200:root@pam:" } as unknown,
    socket: null as null | { url: string; init: any; on: any; sent: Buffer[]; closed: number },
    openSocket(url: string, init: any, on: any) {
      const socket = { url, init, on, sent: [] as Buffer[], closed: 0 };
      self.socket = socket;
      self.events.push("socket");
      return { send: (data: string | Uint8Array) => { socket.sent.push(Buffer.from(data as Uint8Array)); self.events.push(`send ${Buffer.from(data as Uint8Array)}`); }, close: () => { socket.closed += 1; } };
    },
    tty: true, raw: false, columns: 100, rows: 30, output: [] as Buffer[],
    failWrite: false,
    keys: new Set<(data: Uint8Array) => void>(), resizes: new Set<() => void>(),
    timers: new Set<{ ms: number; every: boolean; fn: () => void }>(),
    programs: [] as string[][], programCode: 0,
    /** Console mode of the container; without it, the one of Proxmox. */
    cmode: undefined as string | undefined,
    answer(method: string, path: string, params: string): Response {
      self.calls.push(`${method} ${path}${params ? `?${params}` : ""}`);
      const ok = (data: unknown) => Response.json({ data });
      if (path.endsWith("/termproxy")) return self.refusal ? Response.json({ data: null, message: self.refusal.message }, { status: self.refusal.status }) : ok(self.termproxy);
      return ok(self.read(path));
    },
    read(path: string): unknown {
      if (path === "/nodes") return [{ node: "pve1", status: "online" }, { node: "pve2", status: "online" }, { node: "pve3", status: "offline" }];
      if (path === "/cluster/resources") return self.guests;
      if (path === "/cluster/status") return [{ type: "node", name: "pve1", ip: "192.0.2.11", local: 1 }, { type: "node", name: "pve2", ip: "192.0.2.12", local: 0 }];
      if (path.endsWith("/status/current")) return { status: "running" };
      if (path.endsWith("/config")) return path.includes("/qemu/") ? { serial0: "socket" } : { hostname: "app", cmode: self.cmode };
      throw new Error(`no route ${path}`);
    },
    text: () => Buffer.concat(self.output).toString(),
    type: (data: string | Uint8Array) => { for (const key of [...self.keys]) key(Buffer.from(data as Uint8Array)); },
    /** Everything the terminal and the clock must be left with. */
    clean: () => ({ raw: self.raw, keys: self.keys.size, resizes: self.resizes.size, timers: self.timers.size }),
  };
  return self;
}
const CLEAN = { raw: false, keys: 0, resizes: 0, timers: 0 };

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-pve-attach-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  delete process.env[MASTER_KEY_VARIABLE];
  db = openServiceDb({ path: join(home, "service.db") });
  pve = world();
});
afterEach(() => {
  db.close();
  rmSync(home, { recursive: true, force: true });
  for (const [name, value] of [[HOME_VARIABLE, saved.home], [MASTER_KEY_VARIABLE, saved.key]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const addCasa = (insecure = false) => addConnection({ name: "casa", url: "https://pve.casa", tokenId: TOKEN_ID, secret: SECRET, insecure }, { db });
const addLocal = () => addConnection({ name: "node", local: true }, { db, which: () => true });

/** `setupvibe proxmox <argv>`; `err` has what went to stderr. */
async function run(...argv: string[]) {
  const w = pve;
  const err: string[] = [];
  const schedule = (every: boolean) => (ms: number, fn: () => void) => {
    const timer = { ms, every, fn };
    w.timers.add(timer);
    return () => { w.timers.delete(timer); };
  };
  const listen = <T>(set: Set<T>) => (fn: T) => { set.add(fn); return () => { set.delete(fn); }; };
  const root = createProxmoxCommand({
    db, isRoot: () => true,
    fetch: async (raw, init) => {
      const { pathname, search } = new URL(raw);
      return w.answer(init.method, pathname.replace("/api2/json", ""), init.body ?? search.slice(1));
    },
    run: async (args) => { w.calls.push(args.join(" ")); return { code: 0, stdout: JSON.stringify(w.read(args[2]!)), stderr: "" }; },
    openSocket: (url, init, on) => w.openSocket(url, init, on),
    schedule: { after: schedule(false), every: schedule(true) },
    runProgram: async (args) => { w.programs.push(args); w.events.push("program"); return w.programCode; },
    terminal: {
      get isTTY() { return w.tty; }, get columns() { return w.columns; }, get rows() { return w.rows; },
      setRawMode: (on) => { w.raw = on; w.events.push(`raw ${on}`); },
      onData: listen(w.keys), onResize: listen(w.resizes),
      write: (data) => { if (w.failWrite) throw new Error(`write failed ${TICKET}`); w.output.push(Buffer.from(data as Uint8Array)); w.events.push("write"); },
    },
  });
  try {
    const { command, args, options, path } = parse(root, argv);
    const r = (await withEdition("linux", () => command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: (t) => { err.push(t); }, interactive: w.tty }))) as Result;
    const text = (typeof r.text === "function" ? r.text() : r.text) ?? "";
    return { code: r.code ?? 0, data: r.data as any, text, all: `${text}${JSON.stringify(r.data)}${err.join("")}${w.text()}` };
  } catch (e) {
    if (!(e instanceof AppError)) throw e;
    return { code: e.code, data: e.details as any, text: e.message, all: `${JSON.stringify(e.toJSON())}${e.stack}${Bun.inspect(e)}${err.join("")}${w.text()}` };
  }
}
type Outcome = Awaited<ReturnType<typeof run>>;

/** Waits for the socket, or for the command to end without one. */
async function untilSocket(running: Promise<Outcome>) {
  let ended = false;
  void running.finally(() => { ended = true; });
  while (!pve.socket && !ended) await Bun.sleep(1);
  if (!pve.socket) throw new Error(`no socket: ${(await running).text}`);
  return pve.socket;
}
/** A session up to the `OK` of Proxmox. */
async function attached(...argv: string[]) {
  const running = run(...argv);
  const socket = await untilSocket(running);
  socket.on.open();
  socket.on.message(Buffer.from("OK"));
  return { running, socket };
}
const texts = (socket: { sent: Buffer[] }) => socket.sent.map(String);

describe("text session through the API", () => {
  // SPECSFY: AC-004
  test("AC-004 a container asks for termproxy, opens the WebSocket with the credential and authenticates", async () => {
    addCasa();
    const running = run("guest", "console", "200");
    const socket = await untilSocket(running);
    expect(pve.calls.filter((c) => c.startsWith("POST"))).toEqual(["POST /nodes/pve1/lxc/200/termproxy"]);
    expect(socket.url).toBe(`wss://pve.casa:8006/api2/json/nodes/pve1/lxc/200/vncwebsocket?port=5901&vncticket=${encodeURIComponent(TICKET)}`);
    expect(socket.init).toEqual({ headers: { Authorization: `PVEAPIToken=${TOKEN_ID}=${SECRET}` } });
    expect(socket.sent).toHaveLength(0);
    socket.on.open();
    expect(texts(socket)).toEqual([`${TOKEN_ID}:${TICKET}\n`]);
    // Nothing reaches the terminal before the OK, which may come in two parts.
    expect(pve.raw).toBe(false);
    socket.on.message(Buffer.from("O"));
    expect(pve.raw).toBe(false);
    socket.on.message(Buffer.from("Kapp login: "));
    expect(pve.raw).toBe(true);
    expect(pve.text()).toEndWith("app login: ");
    pve.type("\x1d");
    expect((await running).code).toBe(0);
  });

  // SPECSFY: AC-004
  test("AC-004 a VM asks for its serial port, and an --insecure connection skips the certificate here too", async () => {
    addCasa(true);
    const { running, socket } = await attached("guest", "console", "100");
    expect(pve.calls.filter((c) => c.startsWith("POST"))).toEqual(["POST /nodes/pve1/qemu/100/termproxy?serial=serial0"]);
    expect(socket.url).toContain("/nodes/pve1/qemu/100/vncwebsocket?port=5901&");
    expect(socket.init.tls).toEqual({ rejectUnauthorized: false });
    pve.type("\x1d");
    await running;
  });

  // SPECSFY: AC-004
  test("AC-004 the machine and the key that leaves are shown before the terminal is attached", async () => {
    addCasa();
    const running = run("guest", "console", "200");
    const socket = await untilSocket(running);
    expect(pve.text()).toMatch(/container 200 \(app\).*pve1.*Ctrl\+\]/);
    socket.on.open();
    socket.on.message(Buffer.from("OK"));
    expect(pve.events.indexOf("write")).toBeLessThan(pve.events.indexOf("raw true"));
    pve.type("\x1d");
    await running;
  });
});

describe("protocol of the terminal", () => {
  // SPECSFY: AC-005
  test("AC-005 keys go with their size in bytes, and the window size right after the authentication", async () => {
    addCasa();
    const { running, socket } = await attached("guest", "console", "200");
    expect(texts(socket)[1]).toBe("1:100:30:");
    pve.type("ls\r");
    pve.type("é€");
    expect(texts(socket).slice(2)).toEqual(["0:3:ls\r", "0:5:é€"]);
    // A character cut between two reads goes on byte by byte.
    pve.type(new Uint8Array([0xc3]));
    expect(socket.sent.at(-1)).toEqual(Buffer.from([0x30, 0x3a, 0x31, 0x3a, 0xc3]));
    pve.columns = 120;
    pve.rows = 40;
    for (const resize of pve.resizes) resize();
    expect(texts(socket).at(-1)).toBe("1:120:40:");
    pve.type("\x1d");
    await running;
  });

  // SPECSFY: AC-005
  test("AC-005 the output reaches the terminal unchanged and a quiet session is kept alive every 30 s", async () => {
    addCasa();
    const { running, socket } = await attached("guest", "console", "200");
    const before = pve.output.length;
    const bytes = Buffer.from([0x1b, 0x5b, 0x33, 0x31, 0x6d, 0xff, 0x00, 0xc3]);
    socket.on.message(bytes);
    expect(pve.output.slice(before)).toEqual([bytes]);
    const [timer, ...others] = [...pve.timers];
    expect(others).toEqual([]);
    expect(timer).toMatchObject({ ms: 30_000, every: true });
    timer!.fn();
    expect(texts(socket).at(-1)).toBe("2");
    pve.type("\x1d");
    await running;
  });

  // SPECSFY: AC-005
  test("AC-005 Ctrl+] closes the session and is not sent, but what came before it is", async () => {
    addCasa();
    const { running, socket } = await attached("guest", "console", "200");
    const sent = socket.sent.length;
    pve.type("ab\x1dcd");
    const r = await running;
    expect(r).toMatchObject({ code: 0, data: { ended: "escape" } });
    expect(texts(socket).slice(sent)).toEqual(["0:2:ab"]);
    expect(socket.closed).toBe(1);
    expect(pve.clean()).toEqual(CLEAN);
  });
});

describe("end of the session and failures", () => {
  // SPECSFY: AC-006
  test("AC-006 a session closed by the machine succeeds, and a broken one says so; both give the terminal back", async () => {
    addCasa();
    const first = await attached("guest", "console", "200");
    expect(pve.raw).toBe(true);
    first.socket.on.close();
    expect(await first.running).toMatchObject({ code: 0, data: { ended: "closed" } });
    expect(pve.clean()).toEqual(CLEAN);

    pve = world();
    const second = await attached("guest", "console", "200");
    second.socket.on.error(new Error(`socket broke ${TICKET}`));
    const broken = await second.running;
    expect(broken).toMatchObject({ code: ExitCode.NETWORK_OR_API, data: { ended: "error" } });
    expect(broken.text).toContain("socket broke");
    expect(broken.all).not.toContain(TICKET);
    expect(pve.clean()).toEqual(CLEAN);

    // A failure inside the session itself.
    pve = world();
    const third = await attached("guest", "console", "200");
    pve.failWrite = true;
    third.socket.on.message(Buffer.from("x"));
    pve.failWrite = false;
    expect(await third.running).toMatchObject({ code: ExitCode.NETWORK_OR_API, data: { ended: "error" } });
    expect(third.socket.closed).toBe(1);
    expect(pve.clean()).toEqual(CLEAN);
  });

  // SPECSFY: AC-006
  test("AC-006 a refused authentication fails with the cause: another answer, a closed socket or no answer", async () => {
    addCasa();
    for (const end of [(s: any) => s.on.message(Buffer.from("NO")), (s: any) => s.on.close(), () => { [...pve.timers][0]!.fn(); }]) {
      pve = world();
      const running = run("guest", "console", "200");
      const socket = await untilSocket(running);
      socket.on.open();
      end(socket);
      const r = await running;
      expect(r.code).toBe(ExitCode.NETWORK_OR_API);
      expect(r.text).toMatch(/did not accept the session|did not answer/);
      expect(r.text).toContain("--link");
      expect(pve.events).not.toContain("raw true");
      expect(socket.closed).toBe(1);
      expect(pve.clean()).toEqual(CLEAN);
    }
  });

  // SPECSFY: AC-006
  test("AC-006 without an interactive terminal it is refused before any request and points to --link", async () => {
    addCasa();
    pve.tty = false;
    for (const argv of [["guest", "console", "200"], ["node", "console", "pve1"]]) {
      const r = await run(...argv);
      expect(r.code).toBe(ExitCode.USAGE);
      expect(r.text).toContain("--link");
    }
    expect(pve.calls).toEqual([]);
    expect((await run("guest", "console", "200", "--link")).code).toBe(0);
  });

  // SPECSFY: AC-006
  test("AC-006 a 403 of termproxy is a permission failure with the message of Proxmox", async () => {
    addCasa();
    pve.refusal = { status: 403, message: "Permission check failed (/vms/200, VM.Console)" };
    const r = await run("guest", "console", "200");
    expect(r.code).toBe(ExitCode.PERMISSION);
    expect(r.text).toContain("/vms/200, VM.Console");
    expect(pve.socket).toBeNull();
    pve.refusal = null;
    pve.termproxy = { port: 5901, user: TOKEN_ID, ticket: null };
    expect(await run("guest", "console", "200")).toMatchObject({ code: ExitCode.NETWORK_OR_API, text: expect.stringContaining("unexpected format") });
    expect(pve.clean()).toEqual(CLEAN);
  });

  // SPECSFY: AC-006
  test("AC-006 a WebSocket that does not open in 10 s fails with the limit, in the normal mode", async () => {
    addCasa();
    const running = run("guest", "console", "200");
    const socket = await untilSocket(running);
    const [timer] = [...pve.timers];
    expect(timer).toMatchObject({ ms: 10_000, every: false });
    timer!.fn();
    const r = await running;
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("10 s");
    expect(socket.closed).toBe(1);
    expect(pve.events.some((e) => e.startsWith("raw"))).toBe(false);
    expect(pve.clean()).toEqual(CLEAN);
    // What arrives late changes nothing.
    socket.on.open();
    socket.on.message(Buffer.from("OK"));
    expect(socket.sent).toHaveLength(0);
    expect(pve.raw).toBe(false);
  });
});

describe("console on the node itself", () => {
  // SPECSFY: AC-007
  test("AC-007 a VM runs qm terminal, after its key to leave is shown", async () => {
    addLocal();
    expect((await run("guest", "console", "100")).code).toBe(0);
    expect(pve.programs).toEqual([["qm", "terminal", "100"]]);
    expect(pve.text()).toMatch(/VM 100 \(web\).*Ctrl\+O/);
    expect(pve.events.indexOf("write")).toBeLessThan(pve.events.indexOf("program"));
    expect(pve.calls.some((c) => c.includes("termproxy"))).toBe(false);
    expect(pve.socket).toBeNull();
  });

  // SPECSFY: AC-007
  test("AC-007 a container runs pct console, and the command ends with the code of the program", async () => {
    addLocal();
    pve.programCode = 3;
    const r = await run("guest", "console", "200");
    expect(pve.programs).toEqual([["pct", "console", "200"]]);
    expect(pve.text()).toMatch(/container 200 \(app\).*Ctrl\+A.*q/);
    expect(r.code).toBe(3);
  });

  // SPECSFY: AC-007
  test("AC-007 a container in the shell mode leaves with exit, without the notice of the login", async () => {
    addLocal();
    pve.cmode = "shell";
    expect((await run("guest", "console", "200")).code).toBe(0);
    expect(pve.programs).toEqual([["pct", "console", "200"]]);
    expect(pve.text()).toMatch(/container 200 \(app\).*Type exit to leave/);
    expect(pve.text()).not.toMatch(/Ctrl\+A|pct enter/);
  });

  // SPECSFY: AC-007
  test("AC-007 the tty and console modes keep Ctrl+A and q, and tell of the login before the program", async () => {
    addLocal();
    for (const cmode of ["tty", "console"]) {
      pve = world();
      pve.cmode = cmode;
      await run("guest", "console", "200");
      expect(pve.text()).toMatch(/Ctrl\+A and then q/);
      expect(pve.text()).toMatch(/login of the container.*`pct enter 200`/);
      expect(pve.events.lastIndexOf("write")).toBeLessThan(pve.events.indexOf("program"));
    }
    pve = world();
    await run("guest", "console", "100");
    expect(pve.text()).not.toContain("pct enter");
  });

  // SPECSFY: AC-007
  test("AC-007 through the API the notice of the login follows the mode, and Ctrl+] leaves in every one", async () => {
    addCasa();
    for (const [cmode, told] of [[undefined, true], ["shell", false]] as const) {
      pve = world();
      pve.cmode = cmode;
      const running = run("guest", "console", "200");
      const socket = await untilSocket(running);
      expect(pve.text()).toContain("Ctrl+]");
      expect(pve.text().includes("`pct enter 200`")).toBe(told);
      socket.on.open();
      socket.on.message(Buffer.from("OK"));
      pve.type("\x1d");
      expect((await running).code).toBe(0);
    }
  });

  // SPECSFY: AC-007
  test("AC-007 a machine on another node of the cluster is refused, with its node and its address", async () => {
    addLocal();
    const r = await run("guest", "console", "300");
    expect(r.code).toBe(ExitCode.USAGE);
    expect(r.text).toContain("pve2");
    expect(r.text).toContain("https://192.0.2.12:8006/?console=kvm&novnc=1&vmid=300");
    expect(pve.programs).toEqual([]);
  });
});

describe("shell of a node", () => {
  // SPECSFY: AC-008
  test("AC-008 through the API it follows the same protocol", async () => {
    addCasa();
    const { running, socket } = await attached("node", "console", "pve1");
    expect(pve.calls.filter((c) => c.startsWith("POST"))).toEqual(["POST /nodes/pve1/termproxy"]);
    expect(socket.url).toStartWith("wss://pve.casa:8006/api2/json/nodes/pve1/vncwebsocket?port=5901&");
    expect(pve.text()).toMatch(/node pve1.*Ctrl\+\]/);
    pve.type("id\r");
    expect(texts(socket)).toEqual([`${TOKEN_ID}:${TICKET}\n`, "1:100:30:", "0:3:id\r"]);
    pve.type("\x1d");
    expect(await running).toMatchObject({ code: 0, data: { ended: "escape" } });
  });

  // SPECSFY: AC-008
  test("AC-008 a local connection says that the terminal is already there, and refuses another node", async () => {
    addLocal();
    const here = await run("node", "console", "pve1");
    expect(here.code).toBe(0);
    expect(here.text).toMatch(/already on node pve1/);
    const other = await run("node", "console", "pve2");
    expect(other.code).toBe(ExitCode.USAGE);
    expect(other.text).toMatch(/pve2.*connection through the API/);
    expect(pve.programs).toEqual([]);
    expect(pve.socket).toBeNull();
  });

  // SPECSFY: AC-008
  test("AC-008 a missing node is refused with the ones that exist, and an offline one with its state", async () => {
    addCasa();
    const missing = await run("node", "console", "pve9");
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.text).toContain("pve1, pve2, pve3");
    const offline = await run("node", "console", "pve3");
    expect(offline.code).toBe(ExitCode.NETWORK_OR_API);
    expect(offline.text).toMatch(/pve3 is offline/);
    expect(pve.calls.some((c) => c.startsWith("POST"))).toBe(false);
  });
});

describe("the ticket never appears", () => {
  const FORBIDDEN = [TICKET, encodeURIComponent(TICKET), "falso-123", SECRET];
  /** Everything under the home of the test: run logs, database and vault. */
  const written = () => readdirSync(home, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => readFileSync(join(f.parentPath, f.name), "latin1")).join("\n");

  // SPECSFY: AC-009
  test("AC-009 a session leaves it out of the output, the logs and the history of operations", async () => {
    addCasa();
    const { running, socket } = await attached("guest", "console", "200");
    pve.type("ls\r");
    socket.on.close();
    const r = await running;
    expect(r.code).toBe(0);
    for (const secret of FORBIDDEN) {
      expect(r.all).not.toContain(secret);
      expect(written()).not.toContain(secret);
    }
    const tables = (db.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{ name: string }>).map((t) => t.name);
    for (const table of tables) expect(JSON.stringify(db.query(`SELECT * FROM "${table}"`).all())).not.toContain("falso-123");
  });

  // SPECSFY: AC-009
  test("AC-009 a WebSocket error names the path, without the ticket or the credential", async () => {
    addCasa();
    // Bun quotes the whole address in the message of the error.
    const quoted = (reason: string) => new Error(`WebSocket connection to 'wss://pve.casa:8006/x/vncwebsocket?port=5901&vncticket=${encodeURIComponent(TICKET)}' failed: ${reason} ${SECRET} ${TICKET}`);
    for (const [error, message] of [[quoted("Expected 101 status code: 403"), /101 status code: 403/], [Object.assign(quoted("self signed certificate"), { code: "DEPTH_ZERO_SELF_SIGNED_CERT" }), /certificate.*--insecure/s]] as const) {
      pve = world();
      const running = run("guest", "console", "200");
      (await untilSocket(running)).on.error(error);
      const r = await running;
      expect(r.code).toBe(ExitCode.NETWORK_OR_API);
      expect(r.text).toMatch(message);
      expect(r.text).toContain("/nodes/pve1/lxc/200/vncwebsocket");
      for (const secret of FORBIDDEN) expect(r.all).not.toContain(secret);
    }
    const { maskSession } = await import("../proxmox/console");
    expect(maskSession(`GET /x?port=1&vncticket=PVEVNC%3Aoutro&a=1 ${TICKET} ${SECRET}`, [TICKET, SECRET, ""])).toBe("GET /x?port=1&vncticket=***&a=1 *** ***");
  });

  // SPECSFY: AC-009
  test("AC-009 the session has no JSON mode: it points to --link --json before any request", async () => {
    addCasa();
    for (const argv of [["guest", "console", "200"], ["node", "console", "pve1"]]) {
      const r = await run(...argv, "--json");
      expect(r.code).toBe(ExitCode.USAGE);
      expect(r.text).toContain("--link --json");
    }
    expect(pve.calls).toEqual([]);
  });
});
