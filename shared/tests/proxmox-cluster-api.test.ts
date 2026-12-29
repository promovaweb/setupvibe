/**
 * HTTP API of the cluster and of the high availability of Proxmox: the reads,
 * the operations, the entry in a cluster that is only planned, the OpenAPI
 * document, the refusals and what only root@pam does (spec 0103, AC-012 to
 * AC-014).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createProxmoxCommand } from "../commands/proxmox";
import { AppError } from "../core/app/errors";
import { withEdition, type EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { parse } from "../core/cli/parser";
import type { Command, Result } from "../core/cli/registry";
import { MASTER_KEY_VARIABLE } from "../core/config/paths";
import { addConnection, type ProxmoxDeps } from "../proxmox/connections";
import { openApiDocument } from "../service/api/openapi";
import { operationCatalog } from "../service/api/operations/catalog";
import { proxmoxDeps } from "../service/api/routes/proxmox";
import type { Executor } from "../service/api/runtime";
import { startApiFixture, until, type ApiFixture } from "./fixtures/service-api";

const WITH = ["remote", "omarchy", "linux", "server"] as const;
const WITHOUT = ["macos", "windows", "wsl"] as const;
const OPERATIONS = [
  "cluster create", "cluster join", "cluster node remove", "cluster options set",
  "ha group create", "ha group remove", "ha group set", "ha resource add", "ha resource migrate", "ha resource relocate", "ha resource remove", "ha resource set",
];
const PASSWORD = "S3nha-Do/Outro&Nó!";
const FINGERPRINT = Array.from({ length: 32 }, () => "AB").join(":");
const UPID = "UPID:pve1:0000AAAA:0000BBBB:676E0000:clustercreate:lab:root@pam:";
const JOIN = { hostname: "10.10.0.11", fingerprint: FINGERPRINT };

type Row = Record<string, any>;

/** A cluster of three nodes, with pve3 off, as in proxmox-cluster-write.test.ts. */
function cluster() {
  const self = {
    status: [
      { type: "cluster", id: "cluster", name: "lab", nodes: 3, version: 5, quorate: 1 },
      { type: "node", name: "pve1", nodeid: 1, ip: "10.10.0.11", local: 1, online: 1 },
      { type: "node", name: "pve2", nodeid: 2, ip: "10.10.0.12", local: 0, online: 1 },
      { type: "node", name: "pve3", nodeid: 3, local: 0, online: 0 },
    ] as Row[],
    corosync: ["pve1", "pve2", "pve3"].map((name, i) => ({ name, node: name, nodeid: String(i + 1), quorum_votes: "1", ring0_addr: `10.10.0.1${i + 1}` })) as Row[],
    options: { mac_prefix: "BC:24:11", description: "Lab", migration: { type: "secure", network: "10.0.0.0/8" }, email_from: "pve@example.com", http_proxy: `http://ana:${PASSWORD}@proxy.example.com:3128`, "next-id": "lower=100" } as Row,
    guests: [
      { vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" },
      { vmid: 102, type: "qemu", node: "pve2", name: "banco", status: "running" },
      { vmid: 103, type: "qemu", node: "pve3", name: "antiga", status: "running" },
    ] as Row[],
    resources: [{ sid: "vm:102", type: "vm", state: "started", group: "restrito", max_restart: 1, comment: "Banco", digest: "d1" }] as Row[],
    groups: [
      { group: "principal", type: "group", nodes: "pve1:2,pve2:1", digest: "g1" },
      { group: "restrito", type: "group", nodes: "pve1,pve2", restricted: 1, comment: "Só estes", digest: "g1" },
    ] as Row[],
    /** Proxmox VE 9, which has rules in place of groups. */
    rules: false,
    calls: [] as Array<{ method: string; path: string; form: Record<string, string> }>,
    /** Writes as `METHOD path` and form, without the digest. */
    sent: () => self.calls.filter((c) => c.method !== "GET").map(({ method, path, form: { digest: _, ...form } }) => [`${method} ${path}`, form]),
    handle(method: string, path: string, form: Record<string, string>): Response {
      self.calls.push({ method, path, form });
      const ok = (data: unknown = null) => Response.json({ data });
      const no = (message: string, status = 500) => Response.json({ data: null, message }, { status });
      const nodes = self.status.filter((s) => s.type === "node");
      if (path === "/nodes") return ok(nodes.map((s) => ({ node: s.name, status: s.online ? "online" : "offline" })));
      if (path === "/cluster/resources") return ok(self.guests);
      if (path === "/cluster/status") return ok(self.status);
      if (path === "/cluster/config/nodes") return ok(self.corosync);
      if (path === "/cluster/config/join" && self.status[0]!.type !== "cluster") return no("node is not in a cluster, no join info available!", 424);
      if (path === "/cluster/config/join") return ok({ preferred_node: "pve1", config_digest: "x", totem: { cluster_name: "lab", secauth: "on" }, nodelist: [{ name: "pve1", nodeid: "1", quorum_votes: "1", pve_addr: "10.10.0.11", pve_fp: FINGERPRINT }] });
      if (path === "/cluster/config" && method === "POST") return ok(UPID);
      if (path === `/nodes/pve1/tasks/${UPID}/status`) return ok({ status: "stopped", exitstatus: "OK" });
      if (path.startsWith("/cluster/config/nodes/") && method === "DELETE") return ok();
      if (path === "/cluster/options") return ok(method === "GET" ? self.options : null);
      if (path === "/cluster/ha/status/current") return ok([
        { type: "quorum", node: "pve1", status: "OK", quorate: 1 }, { type: "master", node: "pve1", status: "pve1 (active, Sun Dec 27 10:00:00 2026)" }, { type: "lrm", node: "pve1", status: "pve1 (active, Sun Dec 27 10:00:00 2026)" },
        ...self.resources.map((r) => ({ type: "service", sid: r.sid, node: "pve2", state: "started" })),
      ]);
      if (path === "/cluster/ha/groups" && method === "GET" && self.rules) return no("cannot index groups: ha groups have been migrated to rules");
      if (path === "/cluster/ha/groups") return ok(method === "GET" ? self.groups : null);
      if (path === "/cluster/ha/resources") return ok(method === "GET" ? self.resources : null);
      if (/^\/cluster\/ha\/resources\/[^/]+\/(migrate|relocate)$/.test(path)) return ok({ sid: "vm:102", "requested-node": form.node });
      if (/^\/cluster\/ha\/(resources|groups)\/[^/]+$/.test(path) && method !== "GET") return ok();
      if (method === "GET" && /\/(qemu|lxc)\/\d+\/config$/.test(path)) return ok({ digest: "x" });
      throw new Error(`no route ${method} ${path}`);
    },
  };
  return self;
}

/** A server alone and without machines, which can create a cluster or join one. */
const alone = () => {
  server.status = [{ type: "node", name: "pve1", nodeid: 0, ip: "10.10.0.11", local: 1, online: 1 }];
  server.guests = [];
};

const savedKey = process.env[MASTER_KEY_VARIABLE];
const VERBS: Record<string, string> = { get: "GET", create: "POST", set: "PUT", delete: "DELETE" };
let fx: ApiFixture;
let server: ReturnType<typeof cluster>;
/** Status of every answer of the server, or `down`. */
let failure: number | "down" | undefined;

/** The API of the connection `casa` and the pvesh of the connection `no`, over the same server. */
const pve: ProxmoxDeps = {
  fetch: async (raw, init) => {
    if (failure === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
    const { pathname, search } = new URL(raw);
    // Proxmox denies no one the list of machines: it only leaves out the ones the token does not see.
    if (failure && !pathname.endsWith("/cluster/resources")) return Response.json({ data: null, message: "Permission check failed" }, { status: failure });
    return server.handle(init.method, decodeURIComponent(pathname.replace("/api2/json", "")), Object.fromEntries(new URLSearchParams(init.body ?? search)));
  },
  isRoot: () => true,
  run: async (command) => {
    const form = Object.fromEntries(command.slice(3, -2).flatMap((word, i, all) => (i % 2 ? [] : [[word.slice(2), all[i + 1]!]])));
    const body = (await server.handle(VERBS[command[1]!]!, command[2]!, form).json()) as { data: unknown; message?: string };
    return body.message ? { code: 2, stdout: "", stderr: body.message } : { code: 0, stdout: JSON.stringify(body.data), stderr: "" };
  },
};

/** Runs the words after the edition in the registered command. */
async function runCommand(argv: string[]): Promise<Result> {
  const root = { name: "setupvibe", description: "", subcommands: [createProxmoxCommand({ db: fx.db, ...pve, sleep: async () => {} })] } as Command;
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
  addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, { db: fx.db });
  addConnection({ name: "no", local: true }, { db: fx.db, which: () => true });
}
/** `action` is the words after `proxmox`. */
const operate = (action: string, args: string[] = [], options: Record<string, unknown> = {}, extra: Record<string, unknown> = {}, auth?: "none") =>
  fx.call("POST", "/api/v1/operations", { body: { command: ["proxmox", ...action.split(" ")], args, options: { connection: "casa", ...options }, ...extra }, ...(auth ? { auth } : {}) });
const read = (path: string, auth?: "none", connection = "casa") => fx.call("GET", `/api/v1/proxmox/${connection}/${path}`, auth ? { auth } : {});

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

/** Everything the service keeps of the operations. */
const stored = () => JSON.stringify(fx.db.query("SELECT * FROM operations").all());

beforeEach(() => {
  delete process.env[MASTER_KEY_VARIABLE];
  server = cluster();
  failure = undefined;
  Object.assign(proxmoxDeps, pve);
});
afterEach(async () => {
  await fx?.stop();
  for (const key of Object.keys(proxmoxDeps)) delete (proxmoxDeps as Record<string, unknown>)[key];
  if (savedKey === undefined) delete process.env[MASTER_KEY_VARIABLE];
  else process.env[MASTER_KEY_VARIABLE] = savedKey;
});

/** Each read with the command that answers the same. */
const READS: Array<[string, string[]]> = [
  ["cluster/status", ["cluster", "status"]], ["cluster/options", ["cluster", "options", "show"]], ["cluster/join-info", ["cluster", "join-info"]],
  ["ha/status", ["ha", "status"]], ["ha/resources", ["ha", "resource", "list"]], ["ha/resources/102", ["ha", "resource", "show", "102"]], ["ha/groups", ["ha", "group", "list"]], ["ha/groups/restrito", ["ha", "group", "show", "restrito"]],
];

describe("reads", () => {
  // SPECSFY: AC-012
  test("AC-012 each read brings the data of its command, and writes nothing", async () => {
    await start();
    for (const [path, argv] of READS) {
      const reply = await read(path);
      expect(reply.status, `${path} ${reply.text}`).toBe(200);
      expect(reply.json.data, path).toEqual((await runCommand(["proxmox", ...argv, "--connection", "casa"])).data);
    }
    expect((await read("cluster/status")).json.data).toMatchObject({ connection: "casa", cluster: { clustered: true, name: "lab", quorate: true, votes: { expected: 3, total: 2, needed: 2 }, nodes: [{ name: "pve1", local: true }, { name: "pve2" }, { name: "pve3", online: false }] } });
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-012
  test("AC-012 the detail of a resource and of a group, and a server that has rules in place of groups", async () => {
    await start();
    expect((await read("ha/resources/102")).json.data).toMatchObject({ connection: "casa", resource: { sid: "vm:102", name: "banco", group: "restrito", node: "pve2" } });
    expect((await read("ha/groups/restrito")).json.data).toMatchObject({ connection: "casa", supported: true, group: { group: "restrito", restricted: true, usedBy: ["vm:102"] } });
    server.rules = true;
    expect((await read("ha/groups")).json.data).toEqual({ connection: "casa", supported: false, groups: [] });
    const gone = await read("ha/groups/restrito");
    expect([gone.status, gone.json.data]).toEqual([200, { connection: "casa", supported: false, group: null }]);
  });

  // SPECSFY: AC-012
  test("AC-012 no read has a password: the proxy comes masked", async () => {
    await start();
    const replies = [];
    for (const [path] of READS) replies.push((await read(path)).text);
    expect(replies[1]).toContain("http://***@proxy.example.com:3128");
    for (const form of [PASSWORD, encodeURIComponent(PASSWORD), "secauth", "password"]) expect(replies.join("\n")).not.toContain(form);
  });

  // SPECSFY: AC-012
  test("AC-012 the document describes the routes, their parameters and every field", async () => {
    await start();
    const bodies: Array<[string, any]> = [];
    for (const [path, reply] of [
      ["cluster/status", "cluster/status"], ["cluster/options", "cluster/options"], ["cluster/join-info", "cluster/join-info"], ["ha/status", "ha/status"], ["ha/resources", "ha/resources"], ["ha/resources/{vmid}", "ha/resources/102"], ["ha/groups", "ha/groups"], ["ha/groups/{group}", "ha/groups/restrito"],
    ] as const) bodies.push([path, (await read(reply)).json.data]);
    /** The keys of a schema are the ones of the data, all the way down, and each field has a description. */
    const compare = (schema: any, data: any, at: string) => {
      const kind = Array.isArray(data) ? "array" : "object";
      const own = schema.anyOf?.find((s: any) => s.type === kind) ?? schema;
      if (Array.isArray(data)) {
        for (const item of data) if (typeof item === "object") compare(own.items, item, `${at}[]`);
        return;
      }
      expect(Object.keys(own.properties).sort(), at).toEqual(Object.keys(data).sort());
      for (const [name, field] of Object.entries(own.properties as Record<string, any>)) {
        if (name !== "connection") expect(field.description, `${at}.${name}`).toBeTruthy();
        if (data[name] !== null && typeof data[name] === "object") compare(field, data[name], `${at}.${name}`);
      }
    };
    for (const edition of WITH) {
      const paths = openApiDocument(edition).paths as Record<string, any>;
      const at = (path: string) => paths[`/api/v1/proxmox/{connection}/${path}`].get;
      for (const [path, body] of bodies) {
        expect(at(path).summary.length, path).toBeLessThanOrEqual(80);
        expect(Object.keys(at(path).responses), path).toEqual(expect.arrayContaining(["200", "400", "401", "403", "404", "502"]));
        compare(at(path).responses["200"].content["application/json"].schema.properties.data, body, path);
        expect(at(path).parameters.map((p: Row) => p.name).sort(), path).toEqual(["connection", ...(path.match(/\{(\w+)\}/)?.slice(1) ?? [])].sort());
      }
      const described = bodies.map(([path]) => at(path).description).join("\n");
      for (const command of OPERATIONS) expect(described, command).toContain(`proxmox ${command}`);
      for (const text of ["confirm-name", "confirm-node", "pvecm add"]) expect(described).toContain(text);
    }
    for (const edition of WITHOUT) expect(Object.keys(openApiDocument(edition).paths as object).filter((p) => /\/(cluster|ha)\//.test(p)), edition).toEqual([]);
  });
});

describe("operations", () => {
  // SPECSFY: AC-013
  test("AC-013 the catalog takes every write, each one with a real plan, and no read", async () => {
    for (const edition of WITH) {
      const entries = operationCatalog(edition).filter((e) => e.path[0] === "proxmox" && ["cluster", "ha"].includes(e.path[1]!));
      expect(entries.map((e) => e.path.slice(1).join(" ")).sort(), edition).toEqual(OPERATIONS);
      expect(entries.every((e) => e.dryRun && !e.readOnly)).toBe(true);
      const having = (option: string) => entries.filter((e) => e.options.includes(option)).map((e) => e.path.slice(1).join(" ")).sort();
      expect(having("--confirm-name")).toEqual(["cluster create"]);
      expect(having("--confirm-node")).toEqual(["cluster node remove"]);
    }
    await start();
    for (const action of ["cluster status", "cluster options show", "cluster join-info", "ha status", "ha resource list", "ha resource show", "ha group list", "ha group show"]) {
      const reply = await operate(action);
      expect([reply.status, reply.json.error?.code], action).toEqual([403, "command_not_allowed"]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 each one plans without writing, and runs with the confirmation", async () => {
    await start("server", realCommand);
    for (const [action, args, options, write, prepare] of [
      ["cluster options set", [], { "migration-network": "10.10.0.0/24", "migration-type": "insecure", "max-workers": 8 }, ["PUT /cluster/options", { migration: "type=insecure,network=10.10.0.0/24", max_workers: "8" }]],
      ["ha resource add", ["100"], { group: "principal", state: "stopped", "max-restart": 0, "max-relocate": 3, comment: "-web" }, ["POST /cluster/ha/resources", { sid: "vm:100", group: "principal", state: "stopped", max_restart: "0", max_relocate: "3", comment: "-web" }]],
      ["ha resource set", ["102"], { state: "disabled" }, ["PUT /cluster/ha/resources/vm:102", { state: "disabled" }]],
      ["ha resource remove", ["102"], {}, ["DELETE /cluster/ha/resources/vm:102", {}]],
      ["ha resource migrate", ["102"], { target: "pve1" }, ["POST /cluster/ha/resources/vm:102/migrate", { node: "pve1" }]],
      ["ha resource relocate", ["102"], { target: "pve1" }, ["POST /cluster/ha/resources/vm:102/relocate", { node: "pve1" }]],
      ["ha group create", ["novo"], { nodes: ["pve1:2", "pve2"], restricted: true, nofailback: true, comment: "Novo" }, ["POST /cluster/ha/groups", { group: "novo", nodes: "pve1:2,pve2", restricted: "1", nofailback: "1", comment: "Novo" }]],
      ["ha group set", ["restrito"], { nodes: "pve1,pve3", "no-restricted": true }, ["PUT /cluster/ha/groups/restrito", { nodes: "pve1,pve3", restricted: "0" }]],
      ["ha group remove", ["principal"], {}, ["DELETE /cluster/ha/groups/principal", {}]],
      ["cluster create", ["lab"], { connection: "no", link0: "10.10.0.11", "confirm-name": "lab" }, ["POST /cluster/config", { clustername: "lab", link0: "10.10.0.11" }], alone],
      ["cluster node remove", ["pve3"], { connection: "no", "confirm-node": "pve3" }, ["DELETE /cluster/config/nodes/pve3", {}]],
    ] as Array<[string, string[], Record<string, unknown>, unknown, (() => void)?]>) {
      server = cluster();
      prepare?.();
      const planned = await operate(action, args, options, { dry_run: true });
      expect([planned.status, planned.json.data?.status], `${action} ${planned.text}`).toEqual([201, "planned"]);
      expect(planned.json.data.plan.data, action).toMatchObject({ dryRun: true });
      expect(server.sent(), action).toEqual([]);
      const done = await execute(action, args, options);
      expect(done.status, `${action} ${JSON.stringify(done.result)}`).toBe("succeeded");
      expect(server.sent(), action).toEqual([write as never]);
    }
  }, 60_000);

  // SPECSFY: AC-013
  test("AC-013 an empty value takes the field out, only where the command does so", async () => {
    await start("server", realCommand);
    const empty = Object.fromEntries(["keyboard", "language", "console", "migration-type", "migration-network", "bwlimit", "mac-prefix", "email-from", "http-proxy", "ha-shutdown-policy", "description", "max-workers"].map((name) => [name, ""]));
    expect((await execute("cluster options set", [], empty)).status).toBe("succeeded");
    expect((await execute("ha resource set", ["102"], { group: "", comment: "" })).status).toBe("succeeded");
    expect((await execute("ha resource add", ["100"], { group: "", comment: "" })).status).toBe("succeeded");
    expect((await execute("ha group set", ["restrito"], { comment: "" })).status).toBe("succeeded");
    expect((await execute("ha group create", ["novo"], { nodes: "pve1", comment: "" })).status).toBe("succeeded");
    expect(server.sent()).toEqual([
      ["PUT /cluster/options", { delete: "email_from,http_proxy,description,migration" }], ["PUT /cluster/ha/resources/vm:102", { delete: "group,comment" }], ["POST /cluster/ha/resources", { sid: "vm:100" }],
      ["PUT /cluster/ha/groups/restrito", { delete: "comment" }], ["POST /cluster/ha/groups", { group: "novo", nodes: "pve1" }],
    ]);
    for (const [action, args, option] of [["ha resource set", ["102"], "state"], ["ha resource set", ["102"], "max-restart"], ["ha resource migrate", ["102"], "target"], ["ha group set", ["restrito"], "nodes"], ["cluster create", ["lab"], "link0"], ["cluster create", ["lab"], "confirm-name"], ["cluster node remove", ["pve3"], "confirm-node"]] as Array<[string, string[], string]>) {
      const reply = await operate(action, args, { [option]: "" });
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], `${action} ${option}`).toEqual([400, "invalid_argument", `--${option}`]);
    }
  }, 30_000);

  // SPECSFY: AC-013
  test("AC-013 no operation takes a password, nor a proxy with one: 400, and the value is nowhere", async () => {
    await start();
    const replies = [];
    for (const action of OPERATIONS) {
      for (const option of ["password", "password-stdin", "password-env"]) {
        const reply = await operate(action, [], { [option]: PASSWORD }, { dry_run: true });
        expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], `${action} ${option}`).toEqual([400, "unknown_option", `--${option}`]);
        replies.push(reply.text);
      }
    }
    for (const proxy of [`http://ana:${PASSWORD}@proxy.example.com:3128`, `ana:${PASSWORD}@proxy`]) {
      const reply = await operate("cluster options set", [], { "http-proxy": proxy }, { dry_run: true });
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], reply.text).toEqual([400, "invalid_argument", "--http-proxy"]);
      replies.push(reply.text);
    }
    expect([replies.join("\n"), stored()].join("\n")).not.toContain(PASSWORD);
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-013
  test("AC-013 the plan of the entry in a cluster has the warnings and the pvecm add, on both kinds of connection", async () => {
    await start("server", realCommand);
    alone();
    server.guests = [{ vmid: 100, type: "qemu", node: "pve1", name: "web", status: "running" }];
    for (const connection of ["casa", "no"]) {
      const planned = await operate("cluster join", [], { ...JOIN, connection, link0: "10.10.0.14" }, { dry_run: true });
      expect([planned.status, planned.json.data?.status], planned.text).toEqual([201, "planned"]);
      const { plan } = planned.json.data.plan.data;
      expect(plan).toMatchObject({ node: "pve1", hostname: "10.10.0.11", links: ["10.10.0.14"], guests: [{ vmid: 100, name: "web" }], command: `pvecm add 10.10.0.11 --fingerprint ${FINGERPRINT} --link0 10.10.0.14` });
      expect(plan.warning).toMatch(/must have no machine.*100.*replaced by the one of the cluster.*connection .*drops/s);
      expect(plan.refusal).toContain("pvecm add");
    }
    expect(server.sent()).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 the entry itself ends as failed, with the reason and the pvecm add, and nothing is sent", async () => {
    await start("server", realCommand);
    alone();
    for (const [connection, reason] of [["casa", "only root@pam itself"], ["no", "pvesh takes the password"]] as const) {
      const done = await execute("cluster join", [], { ...JOIN, connection });
      expect([done.status, done.exit_code]).toEqual(["failed", ExitCode.USAGE]);
      expect(done.result.error.message).toContain(reason);
      expect(done.result.error.message).toContain(`pvecm add 10.10.0.11 --fingerprint ${FINGERPRINT}`);
    }
    expect(server.sent()).toEqual([]);
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 without a session or a key everything is 401 and nothing runs", async () => {
    await start();
    const replies = [await operate("ha resource remove", ["102"], {}, {}, "none"), await operate("cluster node remove", ["pve3"], {}, {}, "none")];
    for (const [path] of READS) replies.push(await read(path, "none"));
    for (const reply of replies) expect([reply.status, reply.json.error.code]).toEqual([401, "session_required"]);
    expect([fx.exec.runs, server.calls]).toEqual([[], []]);
  });

  // SPECSFY: AC-014
  test("AC-014 what does not exist is 404, with what does", async () => {
    await start();
    for (const [path] of READS) {
      const reply = await read(path, undefined, "sumiu");
      expect([reply.status, reply.json.error.code], path).toEqual([404, "connection_not_found"]);
    }
    expect(server.calls).toEqual([]);
    for (const [path, text] of [["ha/groups/nada", "Existing: principal, restrito"], ["ha/resources/100", "In it: vm:102"], ["ha/resources/999", "In it: vm:102"]] as const) {
      const reply = await read(path);
      expect([reply.status, reply.json.error?.code], `${path} ${reply.text}`).toEqual([404, "not_found"]);
      expect(reply.json.error.message, path).toContain(text);
    }
    alone();
    const join = await read("cluster/join-info");
    expect([join.status, join.json.error?.code]).toEqual([404, "not_found"]);
    expect(join.json.error.message).toContain("not in a cluster");
  });

  // SPECSFY: AC-014
  test("AC-014 an invalid id and a parameter that the read does not have are 400 before any request", async () => {
    await start();
    for (const vmid of ["web", "1", "vm:102"]) {
      const reply = await read(`ha/resources/${vmid}`);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.field], `${vmid} ${reply.text}`).toEqual([400, "invalid_argument", "vmid"]);
    }
    for (const [path] of READS) expect((await read(`${path}?password=${encodeURIComponent(PASSWORD)}`)).status, path).toBe(400);
    expect((await read(`cluster/join-info?password=${encodeURIComponent(PASSWORD)}`)).text).not.toContain("S3nha");
    expect(server.calls).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 an option that the command does not have is 400 unknown_option", async () => {
    await start();
    for (const [action, args, options, option] of [
      ["cluster join", [], { ...JOIN, "confirm-node": "pve1" }, "--confirm-node"], ["cluster create", ["lab"], { "confirm-node": "lab" }, "--confirm-node"], ["cluster node remove", ["pve3"], { force: true }, "--force"], ["cluster options set", [], { "next-id": "1" }, "--next-id"],
      ["ha resource add", ["100"], { target: "pve1" }, "--target"], ["ha resource migrate", ["102"], { state: "started" }, "--state"], ["ha group create", ["novo"], { "no-restricted": true }, "--no-restricted"], ["ha group remove", ["principal"], { nodes: "pve1" }, "--nodes"],
    ] as Array<[string, string[], Record<string, unknown>, string]>) {
      const reply = await operate(action, args, options);
      expect([reply.status, reply.json.error?.code, reply.json.error?.details.option], action).toEqual([400, "unknown_option", option]);
    }
    expect(fx.exec.runs).toEqual([]);
  });

  // SPECSFY: AC-014
  test("AC-014 a node that is on, the one of the connection, the quorum and the typed name end as failed", async () => {
    await start("server", realCommand);
    const noQuorum = () => {
      server.status[2]!.online = 0;
      server.corosync[1]!.quorum_votes = "3";
    };
    const remove = (node: string) => ["cluster node remove", [node], { connection: "no", "confirm-node": node }] as const;
    for (const [[action, args, options], text, prepare] of [
      [remove("pve2"), "pve2 is online"], [remove("pve1"), "is the node of this connection"], [remove("pve9"), "Existing: pve1, pve2, pve3"], [remove("pve3"), "would have no quorum", noQuorum],
      [["cluster node remove", ["pve3"], { connection: "no" }], "--confirm-node pve3"], [["cluster node remove", ["pve3"], { connection: "no", "confirm-node": "pve2" }], "--confirm-node pve3"],
      [["cluster create", ["lab"], { connection: "no" }], "--confirm-name lab", alone], [["cluster create", ["lab"], { connection: "no", "confirm-name": "lib" }], "--confirm-name lab", alone], [["cluster create", ["novo"], { connection: "no", "confirm-name": "novo" }], "already in the cluster lab"],
    ] as Array<[readonly [string, string[], Record<string, unknown>], string, (() => void)?]>) {
      server = cluster();
      prepare?.();
      const planned = await operate(action, args, options, { dry_run: true });
      const ended = planned.json.data?.status === "planned" ? await execute(action, args, options) : planned.json.data;
      expect([planned.status, ended?.status], `${action} ${planned.text}`).toEqual([201, "failed"]);
      expect(ended.result.error.message, action).toContain(text);
      expect(server.sent(), action).toEqual([]);
    }
  }, 30_000);

  // SPECSFY: AC-014
  test("AC-014 a token creates no cluster and removes no node: the plan and the refusal have the pvecm command", async () => {
    await start("server", realCommand);
    for (const [action, args, options, command, prepare] of [
      ["cluster create", ["lab"], { link0: "10.10.0.11", "confirm-name": "lab" }, "pvecm create lab --link0 10.10.0.11", alone], ["cluster node remove", ["pve3"], { "confirm-node": "pve3" }, "pvecm delnode pve3"],
    ] as Array<[string, string[], Record<string, unknown>, string, (() => void)?]>) {
      server = cluster();
      prepare?.();
      const planned = await operate(action, args, options, { dry_run: true });
      expect(planned.json.data.plan.data.plan, action).toMatchObject({ command, refusal: expect.stringContaining("only root@pam itself") });
      const done = await execute(action, args, options);
      expect([done.status, done.exit_code], action).toEqual(["failed", ExitCode.USAGE]);
      expect(done.result.error.message, action).toContain(command);
      expect(server.sent(), action).toEqual([]);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a server that does not answer is 502 with the kind, and a missing permission is 403 with its name", async () => {
    await start();
    for (const [path] of READS) {
      failure = "down";
      const down = await read(path);
      expect([down.status, down.json.error?.code], `${path} ${down.text}`).toEqual([502, "unreachable"]);
      failure = 403;
      const denied = await read(path);
      expect(denied.status, `${path} ${denied.text}`).toBe(403);
      expect(denied.json.error.message, path).toContain("Sys.Audit on /");
    }
  });
});
