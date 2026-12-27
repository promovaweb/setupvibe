/**
 * HTTP API of the history of use of Proxmox: the reads of a node, a guest and a
 * storage, the top consumers and the forecast, that nothing is written, the
 * OpenAPI document and the refusals (spec 0107, AC-012 to AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { withEdition, type EditionId } from "../core/app/edition";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const COMMANDS = ["node", "guest", "storage", "top", "forecast"];
const NOW = new Date("2026-12-27T12:00:00Z");
const EPOCH = NOW.getTime() / 1000;
const GB = 1024 ** 3;
const DAY = 86_400;

type Row = Record<string, any>;
const history = (count: number, step: number, row: (i: number) => Row): Row[] => Array.from({ length: count }, (_, i) => ({ time: EPOCH - (count - i) * step, ...row(i) }));
const guestUse = (cpu: number): Row => ({ cpu, mem: 2 * GB, maxmem: 4 * GB, disk: GB, maxdisk: 8 * GB, netin: 100, netout: 50, diskread: 10, diskwrite: 20 });
/** The size grows in the middle, so `totals` comes. */
const filling = history(60, DAY / 2, (i) => ({ used: (50 + i / 2) * GB, total: (i < 30 ? 90 : 100) * GB }));

/** pve3 is offline; `local` is one storage on each node and `nas` is shared. */
function cluster() {
  const storage = (name: string, node: string, more: Row = {}) => ({ storage: name, node, type: "storage", plugintype: "dir", content: "images", status: "available", disk: 80 * GB, maxdisk: 100 * GB, shared: 0, ...more });
  const self = {
    history: {
      "/nodes/pve1/rrddata": history(1440, 60, (i) => ({ cpu: (i % 10) / 10, iowait: 0.01, loadavg: 1, memused: 4 * GB, memtotal: 16 * GB, swapused: 0, swaptotal: 8 * GB, rootused: 30 * GB, roottotal: 100 * GB, netin: 100, netout: 50 })),
      "/nodes/pve1/qemu/100/rrddata": history(70, 1800, () => guestUse(0.2)),
      "/nodes/pve2/lxc/101/rrddata": history(70, 1800, (i) => guestUse(i === 5 ? 0.9 : 0.1)),
      "/nodes/pve1/storage/local/rrddata": filling,
      "/nodes/pve2/storage/local/rrddata": filling,
      "/nodes/pve1/storage/nas/rrddata": filling,
    } as Record<string, Row[]>,
    /** Refusals by path. */
    fail: {} as Record<string, { status: number; message: string }>,
    calls: [] as Array<{ method: string; path: string; query: Row }>,
    handle(method: string, path: string, query: Row): Response {
      self.calls.push({ method, path, query });
      const ok = (data: unknown) => Response.json({ data });
      const refusal = self.fail[path];
      if (refusal) return Response.json({ data: null, message: refusal.message }, { status: refusal.status });
      if (path === "/nodes") return ok(["pve1", "pve2", "pve3"].map((node) => ({ node, status: node === "pve3" ? "offline" : "online" })));
      if (path === "/cluster/resources") {
        return ok(query.type === "vm"
          ? [{ vmid: 100, type: "qemu", name: "web", status: "running", node: "pve1", maxcpu: 2 }, { vmid: 101, type: "lxc", name: "dns", status: "running", node: "pve2", maxcpu: 1 }]
          : [storage("local", "pve1"), storage("local", "pve2"), storage("nas", "pve1", { shared: 1 })]);
      }
      if (self.history[path]) return ok(self.history[path]);
      return Response.json({ data: null, message: `no route ${method} ${path}` }, { status: 500 });
    },
  };
  return self;
}

const savedKey = process.env[MASTER_KEY_VARIABLE];
let fx: ApiFixture;
let server: ReturnType<typeof cluster>;
let down = false;

const pve: ProxmoxDeps = {
  now: () => NOW,
  fetch: async (raw, init) => {
    if (down) throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    const { pathname, searchParams } = new URL(raw);
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(searchParams));
  },
};

async function start(edition: EditionId = "server") {
  fx = await startApiFixture({ edition });
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
}
const read = (path: string, { auth, connection = "casa" }: { auth?: "none"; connection?: string } = {}) => fx.call("GET", `/api/v1/proxmox/${connection}/metrics/${path}`, auth ? { auth } : {});
const data = async (path: string): Promise<Row> => {
  const reply = await read(path);
  expect(reply.status, `${path} ${reply.text}`).toBe(200);
  return reply.json.data;
};
/** Data of `proxmox metrics <argv> --json`. */
async function command(...argv: string[]): Promise<Row> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, ...pve })] } as Command;
  const { command: found, args, options, path } = parse(root, ["proxmox", "metrics", ...argv, "--connection", "casa"]);
  return ((await withEdition("server", () => found.run!({ args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false }))) as Result).data as Row;
}

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  server = cluster();
  down = false;
  Object.assign(proxmoxDeps, pve);
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

const SERIES = ["cf", "metric", "points", "timeframe"];
/** Each read with the command that answers the same and its parameters. */
const READS: Array<[string, string[], string[]]> = [
  ["node?node=pve1", ["node", "pve1"], ["node", ...SERIES]],
  ["guest?vmid=101", ["guest", "101"], ["vmid", ...SERIES]],
  ["storage?storage=local&node=pve1", ["storage", "local", "--node", "pve1"], ["node", "storage", ...SERIES]],
  ["top", ["top"], ["by", "limit", "metric", "node", "timeframe"]],
  ["forecast", ["forecast"], ["node", "storage", "threshold", "timeframe"]],
];

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 each read brings the data of its command", async () => {
    await start();
    for (const [path, argv] of READS) expect(await data(path), path).toEqual(await command(...argv));
    expect(await data("node?node=pve1")).toMatchObject({ connection: "casa", metrics: { target: { kind: "node", name: "pve1" }, timeframe: "day", cf: "average", series: { length: 8 } } });
    expect((await data("top")).top.consumers.map((c: Row) => c.vmid)).toEqual([100, 101]);
    expect((await data("forecast")).forecast).toMatchObject({ threshold: 100, estimate: true, storages: [{ state: "filling" }, {}, {}] });
  });

  // SPECSFY: AC-012
  test("AC-012 every parameter works as the option of the command", async () => {
    await start();
    for (const [path, argv] of [
      ["node?node=pve1&timeframe=week&cf=max&points=30", ["node", "pve1", "--timeframe", "week", "--cf", "max", "--points", "30"]],
      ["guest?vmid=100&timeframe=hour&metric=net-in", ["guest", "100", "--timeframe", "hour", "--metric", "net-in"]],
      ["storage?storage=nas&timeframe=year&metric=usage&points=10", ["storage", "nas", "--timeframe", "year", "--metric", "usage", "--points", "10"]],
      ["top?metric=network&by=max&node=pve2&limit=1&timeframe=month", ["top", "--metric", "network", "--by", "max", "--node", "pve2", "--limit", "1", "--timeframe", "month"]],
      ["top?by=max", ["top", "--by", "max"]],
      ["forecast?storage=local&node=pve2&threshold=90&timeframe=year", ["forecast", "--storage", "local", "--node", "pve2", "--threshold", "90", "--timeframe", "year"]],
    ] as Array<[string, string[]]>) {
      const answered = await data(path);
      const own = server.calls;
      server.calls = [];
      expect(answered, path).toEqual(await command(...argv));
      // The same requests: no parameter was lost on the way.
      expect(own, path).toEqual(server.calls);
      server.calls = [];
    }
    await data("node?node=pve1&timeframe=week&cf=max");
    expect(server.calls.at(-1)!.query).toEqual({ timeframe: "week", cf: "MAX" });
    expect((await data("top?by=max")).top.consumers.map((c: Row) => c.vmid)).toEqual([101, 100]);
  });

  // SPECSFY: AC-012
  test("AC-012 metric takes more than one, repeated or with commas", async () => {
    await start();
    const both = await command("node", "pve1", "--metric", "cpu", "--metric", "memory");
    for (const query of ["metric=cpu&metric=memory", "metric=cpu,memory", "metric=memory,cpu&metric=cpu"]) {
      const answered = await data(`node?node=pve1&${query}`);
      expect(answered.metrics.series.map((s: Row) => s.metric), query).toEqual(["cpu", "memory"]);
      expect(answered, query).toEqual(both);
    }
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the routes, their parameters and every field", async () => {
    await start();
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, value: any, at: string) => {
      const own = schema.anyOf?.find((s: any) => s.type === (Array.isArray(value) ? "array" : "object")) ?? schema;
      if (Array.isArray(value)) {
        for (const item of value) if (item !== null && typeof item === "object") compare(own.items, item, `${at}[]`);
        return;
      }
      expect(Object.keys(own.properties).sort(), at).toEqual(Object.keys(value).sort());
      for (const [name, field] of Object.entries(own.properties as Record<string, any>)) {
        if (name !== "connection") expect(field.description, `${at}.${name}`).toBeTruthy();
        if (value[name] !== null && typeof value[name] === "object") compare(field, value[name], `${at}.${name}`);
      }
    };
    const bodies: Array<[string, string[], Row]> = [];
    for (const [path, , params] of READS) bodies.push([path.split("?")[0]!, params, await data(path)]);
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      for (const [path, params, body] of bodies) {
        const route = paths[`/api/v1/proxmox/{connection}/metrics/${path}`];
        expect(Object.keys(route), path).toEqual(["get"]);
        const { summary, description, responses, parameters } = route.get;
        expect(summary.length, path).toBeLessThanOrEqual(80);
        expect(description, path).toContain(`proxmox metrics ${path}`);
        expect(description, path).toMatch(/Sys\.Audit|VM\.Audit|Datastore\.Audit/);
        expect(Object.keys(responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        expect(parameters.map((p: Row) => p.name).sort(), path).toEqual(["connection", ...params].sort());
        for (const p of parameters) if (p.name !== "connection") expect(p.description, `${path} ${p.name}`).toBeTruthy();
        compare(responses["200"].content["application/json"].schema.properties.data, body, path);
      }
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => p.includes("/metrics/")), edition).toEqual([]);
  });
});

describe("only reads", () => {
  // SPECSFY: AC-013
  test("AC-013 no command of the history is an operation", async () => {
    for (const edition of WITH) expect(operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && e.path[1] === "metrics"), edition).toEqual([]);
    await start();
    for (const name of COMMANDS) {
      for (const extra of [{}, { dry_run: true }]) {
        const reply = await fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", "metrics", name], args: [], options: { connection: "casa" }, ...extra } });
        expect([reply.status, reply.json.error?.code], name).toEqual([403, "command_not_allowed"]);
      }
    }
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-013
  test("AC-013 the routes take no other method, as the other reads", async () => {
    await start();
    for (const [path] of READS) {
      for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
        const [reply, neighbour] = [await fx.call(method, `/api/v1/proxmox/casa/metrics/${path}`, { body: {} }), await fx.call(method, "/api/v1/proxmox/casa/disks", { body: {} })];
        expect([404, 405], `${method} ${path}`).toContain(reply.status);
        expect(reply.status, `${method} ${path}`).toBe(neighbour.status);
      }
    }
    expect(server.calls).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 only GET reaches Proxmox, and nothing is recorded", async () => {
    await start();
    for (const [path] of READS) await data(path);
    expect(server.calls.length).toBeGreaterThan(READS.length);
    expect([...new Set(server.calls.map((c) => c.method))]).toEqual(["GET"]);
    expect(fx.db.query("SELECT * FROM operations").all()).toEqual([]);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401, and nothing is read", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await read(path, { auth: "none" });
      expect([reply.status, reply.json.error.code], path).toEqual([401, "session_required"]);
    }
    expect(server.calls).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a connection, a node, a guest or a storage that does not exist is 404", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await read(path, { connection: "sumiu" });
      expect([reply.status, reply.json.error.code], path).toEqual([404, "connection_not_found"]);
    }
    expect(server.calls).toEqual([]);
    for (const [path, code, text] of [
      ["node?node=pve9", "not_found", "pve1"], ["storage?storage=local&node=pve9", "not_found", "pve1"], ["top?node=pve9", "not_found", "pve1"], ["forecast?node=pve9", "not_found", "pve1"],
      ["storage?storage=nada", "not_found", "nas"], ["storage?storage=nas&node=pve2", "not_found", "pve1"], ["forecast?storage=nada", "not_found", "nas"],
      // As in the other routes of a guest.
      ["guest?vmid=999", "guest_not_found", "999"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([404, code]);
      expect(reply.json.error.message, path).toContain(text);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a value that is missing or invalid is 400 with its field, before any request", async () => {
    await start();
    for (const [path, field] of [
      ["node", "node"], ["node?node=", "node"], ["guest", "vmid"], ["guest?vmid=", "vmid"], ["guest?vmid=abc", "vmid"], ["storage", "storage"], ["storage?storage=", "storage"],
      ["node?node=pve1&timeframe=decade", "timeframe"], ["guest?vmid=100&timeframe=decade", "timeframe"], ["storage?storage=nas&timeframe=decade", "timeframe"], ["top?timeframe=decade", "timeframe"], ["forecast?timeframe=decade", "timeframe"],
      ["node?node=pve1&cf=min", "cf"], ["node?node=pve1&metric=disk-read", "metric"], ["node?node=pve1&metric=cpu,nada", "metric"], ["node?node=pve1&metric=nada&metric=cpu", "metric"], ["node?node=pve1&metric=", "metric"], ["guest?vmid=100&metric=load", "metric"], ["storage?storage=nas&metric=cpu", "metric"],
      ["node?node=pve1&points=501", "points"], ["guest?vmid=100&points=0", "points"], ["storage?storage=nas&points=x", "points"],
      ["top?metric=load", "metric"], ["top?by=min", "by"], ["top?limit=51", "limit"], ["top?limit=0", "limit"], ["forecast?threshold=101", "threshold"], ["forecast?threshold=0", "threshold"],
    ] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
      expect(reply.json.error.message, path).not.toContain("--");
    }
    // A field that the read does not have is refused, not left out.
    for (const path of ["node?node=pve1&vmid=100", "guest?vmid=100&node=pve1", "top?points=10", "top?cf=max", "forecast?metric=usage"]) expect((await read(path)).status, path).toBe(400);
    expect(server.calls).toEqual([]);
    // What only the server tells: a storage of each node, and a metric that a VM does not have.
    for (const [path, field] of [["storage?storage=local", "node"], ["guest?vmid=100&metric=rootfs", "metric"]] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${path} ${reply.text}`).toEqual([400, "invalid_argument", field]);
      expect(reply.json.error.message, path).not.toContain("--");
    }
  });

  // SPECSFY: AC-014
  test("AC-014 there are never more than 500 points in each metric", async () => {
    await start();
    for (const [query, most] of [["", 70], ["&points=500", 500], ["&points=1", 1]] as const) {
      const { times, epochs, series } = (await data(`node?node=pve1${query}`)).metrics;
      expect(times.length, query).toBeLessThanOrEqual(most);
      expect(times.length, query).toBeGreaterThan(0);
      for (const list of [epochs, ...series.map((s: Row) => s.values)]) expect(list, query).toHaveLength(times.length);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a permission that is missing is 403 with the privilege", async () => {
    await start();
    for (const [path, route, privilege] of [
      ["node?node=pve1", "/nodes/pve1/rrddata", "Sys.Audit on /nodes/pve1"], ["guest?vmid=100", "/nodes/pve1/qemu/100/rrddata", "VM.Audit on /vms/100"], ["storage?storage=nas", "/nodes/pve1/storage/nas/rrddata", "Datastore.Audit on /storage/nas"],
      ["top?node=pve1", "/nodes/pve1/qemu/100/rrddata", "VM.Audit on /vms/100"], ["forecast?storage=nas", "/nodes/pve1/storage/nas/rrddata", "Datastore.Audit on /storage/nas"],
    ] as const) {
      server.fail = { [route]: { status: 403, message: "Permission check failed" } };
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(403);
      expect(reply.json.error.message, path).toContain(privilege);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a server or a node that does not answer is 502 with the kind of the failure", async () => {
    await start();
    const offline = await read("node?node=pve3");
    expect([offline.status, offline.json.error.code], offline.text).toEqual([502, "unreachable"]);
    // One guest that fails does not take the others down.
    server.fail = { "/nodes/pve1/qemu/100/rrddata": { status: 500, message: "got timeout" } };
    const { top } = await data("top");
    expect(top.consumers.map((c: Row) => c.vmid)).toEqual([101]);
    expect(top.warnings.join()).toContain("guest 100");
    down = true;
    for (const [path] of READS) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.kind], `${path} ${reply.text}`).toEqual([502, "unreachable", "unreachable"]);
    }
  });
});
