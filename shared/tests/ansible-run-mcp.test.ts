/**
 * MCP tools for Ansible playbooks, ad-hoc commands, cancellation, history reads
 * and surface parity across the six editions (spec 0110, AC-019 to AC-021).
 * Every case verifies no secret leaks over stdio or HTTP.
 */
import "../../main.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, test } from "bun:test";
import { createRun, finishRun, getRun } from "../ansible/history";
import { ACTOR_ENV_VARIABLE } from "../ansible/playbooks";
import type { EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { registerSetupVibeTools } from "../mcp/tools";
import { ANSIBLE_SURFACES, ansibleSurfaces, parityRows } from "../parity";
import { openApiDocument } from "../service/api/openapi";
import { operationActor } from "../service/api/operations/runner";
import { fixture, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";
import { startAnsibleMcp } from "./fixtures/ansible/service";

const EDITIONS = ["remote", "macos", "wsl", "omarchy", "linux", "server"] as const;
const NEW_SECRET = "m3p-secret-8844";
const target = { project: "infra", environment: "producao" };

type Row = Record<string, any>;
let lab: Lab | undefined;
let fx: Awaited<ReturnType<typeof startAnsibleMcp>> | undefined;
let clients: Client[] = [];
let answers: string[] = [];

afterEach(async () => {
  for (const client of clients) await client.close();
  clients = [];
  if (fx) await fx.stop();
  else lab?.close();
  lab = fx = undefined;
});

function wirePlaybooks(l: Lab): void {
  l.write(
    "infra/playbooks/site.yml",
    [
      "- name: Configure web server",
      "  hosts: web",
      "  tasks:",
      "    - name: Check service status",
      "      ansible.builtin.debug:",
      "        msg: ok",
      "      tags: [deploy]",
    ].join("\n") + "\n",
  );
  l.exec = (call) => {
    const bin = call.argv[0]!;
    if (bin.endsWith("ansible-playbook")) {
      if (call.argv.includes("--syntax-check")) return { stdout: fixture("syntax-ok.txt"), code: 0 };
      if (call.argv.includes("--list-tasks")) return { stdout: fixture("list-tasks.txt"), code: 0 };
      if (call.argv.includes("--list-tags")) return { stdout: fixture("list-tags.txt"), code: 0 };
      if (call.argv.includes("--list-hosts")) return { stdout: fixture("list-hosts.txt"), code: 0 };
      return { stdout: fixture("playbook-run.jsonl").replace("service ok", `service ok ${SECRET}`), code: 2 };
    }
    if (bin.endsWith("/ansible")) {
      if (call.argv.includes("--list-hosts")) return { stdout: fixture("adhoc-hosts.txt"), code: 0 };
      return { stdout: fixture("adhoc-run.jsonl").replace("hello-from-adhoc", `hello ${SECRET}`), code: 0 };
    }
    return undefined;
  };
}

async function stdio(edition: EditionId = "linux"): Promise<Client> {
  if (!lab) {
    lab = new Lab();
    answers = [];
    await lab.registered();
    wirePlaybooks(lab);
  }
  const server = new McpServer({ name: "test", version: "1.0.0" });
  registerSetupVibeTools(
    { server, catalog: { tools: [], resources: [] }, defaultEdition: edition } as never,
    async (argv) => {
      const prev = process.env[ACTOR_ENV_VARIABLE];
      process.env[ACTOR_ENV_VARIABLE] = "mcp";
      try {
        return await lab!.cli(argv);
      } finally {
        if (prev === undefined) delete process.env[ACTOR_ENV_VARIABLE];
        else process.env[ACTOR_ENV_VARIABLE] = prev;
      }
    },
  );
  const client = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  clients.push(client);
  return client;
}

async function http(): Promise<Client> {
  fx = await startAnsibleMcp();
  lab = fx.lab;
  answers = [];
  await lab.registered();
  wirePlaybooks(lab);
  const origCli = lab.cli.bind(lab);
  lab.cli = async (argv) => {
    const actor = operationActor.getStore();
    const prev = process.env[ACTOR_ENV_VARIABLE];
    if (actor !== undefined) process.env[ACTOR_ENV_VARIABLE] = actor;
    try {
      return await origCli(argv);
    } finally {
      if (prev === undefined) delete process.env[ACTOR_ENV_VARIABLE];
      else process.env[ACTOR_ENV_VARIABLE] = prev;
    }
  };
  const client = await fx.client();
  clients.push(client);
  return client;
}

async function call(client: Client, name: string, input: Row) {
  const reply = (await client.callTool({ name, arguments: input })) as Row;
  answers.push(JSON.stringify(reply));
  const content = reply.structuredContent as Row | undefined;
  return {
    data: content?.data,
    exitCode: content?.exitCode,
    isError: reply.isError === true,
    error: reply.isError ? (content ? JSON.stringify(content.error) : reply.content[0].text) : "",
  };
}
const read = (client: Client, input: Row) => call(client, "ansible_projects", input);
const act = (client: Client, input: Row) => call(client, "ansible_action", input);

function hidden(...values: string[]): void {
  const stored = fx
    ? JSON.stringify([
      fx.db.query("SELECT * FROM operations").all(),
      fx.db.query("SELECT * FROM operation_events").all(),
      fx.db.query("SELECT * FROM ansible_runs").all(),
    ]) + fx.log()
    : "";
  const all = [...answers, JSON.stringify(lab!.argvs), lab!.logs(), lab!.received(), stored].join("\n");
  for (const value of [SECRET, INLINE, KEY, ...values]) expect(all.includes(value), `found ${value}`).toBe(false);
}

describe("MCP reads", () => {
  // SPECSFY: AC-019
  test("AC-019 ansible_projects reads playbooks, playbook, runs and run with newest events, time filter and size cap", async () => {
    const overHttp = await http();
    const overStdio = await stdio();

    const playbooks = await read(overHttp, { resource: "playbooks", project: "infra" });
    expect(playbooks.isError, playbooks.error).toBe(false);
    expect(playbooks.data.playbooks.map((p: { file: string }) => p.file)).toContain("playbooks/site.yml");

    const detail = await read(overStdio, { resource: "playbook", file: "playbooks/site.yml", ...target });
    expect(detail.isError, detail.error).toBe(false);
    expect(detail.data).toMatchObject({ project: "infra", environment: "producao", file: "playbooks/site.yml" });

    // Create a run with many events to verify newest-events window and time filter
    const run = createRun(
      { project: "infra", environment: "producao", kind: "run", target: "playbooks/site.yml", options: {}, actor: "mcp" },
      { db: fx!.db },
    );
    const events = Array.from({ length: 12 }, (_, i) => ({
      type: "host_result" as const,
      host: "web-01",
      task: `Task ${i + 1}`,
      action: "ansible.builtin.debug",
      status: "ok" as const,
      changed: false,
      ignored: false,
      message: `ok-${i + 1}`,
      stdout: null,
      stderr: null,
      rc: null,
      diff: null,
      durationMs: 5,
      items: null,
      noLog: false,
    }));
    finishRun(run.id, { status: "succeeded", exitCode: 0, hosts: {}, events }, { db: fx!.db });

    const runs = await read(overHttp, { resource: "runs", project: "infra", status: "succeeded", limit: 10 });
    expect(runs.isError, runs.error).toBe(false);
    expect(runs.data.runs.map((r: { id: string }) => r.id)).toContain(run.id);

    const capped = await read(overHttp, { resource: "run", execution: run.id, max_events: 3 });
    expect(capped.isError, capped.error).toBe(false);
    expect(capped.data.run.events).toHaveLength(3);
    expect(capped.data.run.events.map((e: { task: string }) => e.task)).toEqual(["Task 10", "Task 11", "Task 12"]);
    expect(capped.data.run.eventsTruncated).toBe(true);

    // Future `since` filters out older runs/events
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const filtered = await read(overHttp, { resource: "run", execution: run.id, since: future });
    expect(filtered.isError, filtered.error).toBe(false);
    expect(filtered.data.run.events).toEqual([]);

    const recent = await read(overHttp, { resource: "run", execution: run.id, since: "15m" });
    expect(recent.isError, recent.error).toBe(false);
    expect(recent.data.run.events.length).toBeGreaterThan(0);

    expect(fx!.db.query("SELECT COUNT(*) AS n FROM operations").get()).toEqual({ n: 0 });
    hidden();
  });
});

describe("MCP actions", () => {
  // SPECSFY: AC-020
  test("AC-020 playbook run, simulate, retry and adhoc default to dry_run plan without connecting, and run with confirm", async () => {
    const client = await http();

    // Descriptions explicitly state connection / machine-change behavior
    const actionTool = (await client.listTools()).tools.find((t) => t.name === "ansible_action")!;
    expect(actionTool.description).toContain("syntax");
    expect(actionTool.description).toContain("simulate");
    expect(actionTool.description).toContain("adhoc");
    expect(actionTool.description).toContain("connect");

    // Syntax never connects or changes machines
    const syntax = await act(client, { resource: "playbook", action: "syntax", file: "playbooks/site.yml", ...target });
    expect(syntax.isError, syntax.error).toBe(false);
    expect(syntax.data).toMatchObject({ valid: true });

    // Default dry_run: true returns only plan for simulate, run and adhoc
    for (const input of [
      { resource: "playbook", action: "simulate", file: "playbooks/site.yml", ...target },
      { resource: "playbook", action: "run", file: "playbooks/site.yml", ...target, vars: ["release=2.0.0"], tags: ["deploy"] },
      { resource: "adhoc", action: "run", target: "web", args: "uptime", ...target },
    ]) {
      const plan = await act(client, input);
      expect(plan.isError, `${input.resource} ${input.action}: ${plan.error}`).toBe(false);
      expect(plan.data.dryRun, `${input.resource} ${input.action}`).toBe(true);
      const unconfirmed = await act(client, { ...input, dry_run: false });
      expect([unconfirmed.isError, unconfirmed.exitCode], `${input.resource} ${input.action}`).toEqual([true, ExitCode.USAGE]);
    }
    expect(fx!.db.query("SELECT COUNT(*) AS n FROM ansible_runs").get()).toEqual({ n: 0 });

    // Confirmed adhoc runs and records actor "mcp"
    const adhoc = await act(client, { resource: "adhoc", action: "run", target: "web", args: "uptime", ...target, dry_run: false, confirm: true });
    expect(adhoc.isError, adhoc.error).toBe(false);
    expect(adhoc.data.id).toBeTruthy();
    expect(getRun(adhoc.data.id, { db: fx!.db })!.actor).toBe("mcp");

    // Confirmed playbook run records failure on web-01; retry plans then runs
    const run = await act(client, { resource: "playbook", action: "run", file: "playbooks/site.yml", ...target, dry_run: false, confirm: true });
    expect(run.data.id).toBeTruthy();
    expect(getRun(run.data.id, { db: fx!.db })!.actor).toBe("mcp");

    const retryPlan = await act(client, { resource: "playbook", action: "retry", execution: run.data.id });
    expect(retryPlan.isError, retryPlan.error).toBe(false);
    expect(retryPlan.data.dryRun).toBe(true);

    const retryRun = await act(client, { resource: "playbook", action: "retry", execution: run.data.id, dry_run: false, confirm: true });
    expect(retryRun.data.parentRunId).toBe(run.data.id);

    // Cancel through MCP (even when another operation is marked running in service.db)
    const cancelPlan = await act(client, { resource: "playbook", action: "cancel", execution: run.data.id });
    expect(cancelPlan.isError, cancelPlan.error).toBe(false);
    expect(cancelPlan.data.dryRun).toBe(true);

    fx!.db.query("INSERT INTO operations (id, edition, mode, status, command, args, options, actor, created_at, started_at) VALUES (?, 'linux', 'run', 'running', ?, '[]', '{}', 'session', ?, ?)").run(
      "busy-op-id",
      JSON.stringify(["ansible", "playbook", "run"]),
      new Date().toISOString(),
      new Date().toISOString(),
    );
    try {
      const cancelled = await act(client, { resource: "playbook", action: "cancel", execution: run.data.id, dry_run: false, confirm: true });
      expect(cancelled.isError, cancelled.error).toBe(false);
      expect(cancelled.data).toMatchObject({ id: run.data.id, alreadyFinished: true });
    } finally {
      fx!.db.query("DELETE FROM operations WHERE id = ?").run("busy-op-id");
    }
    hidden();
  });

  // SPECSFY: AC-020
  test("AC-020 secret in vars, args or text fields is refused over stdio and HTTP before recording", async () => {
    const overHttp = await http();
    const overStdio = await stdio();
    const cases: Row[] = [
      { resource: "playbook", action: "run", file: "playbooks/site.yml", ...target, vars: [`db_password=${NEW_SECRET}`] },
      { resource: "playbook", action: "run", file: "playbooks/site.yml", ...target, vars: { note: `x ${SECRET}` } },
      { resource: "playbook", action: "simulate", file: "playbooks/site.yml", ...target, start_at: `task ${SECRET}` },
      { resource: "adhoc", action: "run", target: "web", ...target, args: `password=${NEW_SECRET}` },
      { resource: "adhoc", action: "run", target: "web", ...target, args: `echo ${SECRET}` },
    ];
    for (const input of cases) {
      for (const client of [overStdio, overHttp]) {
        const reply = await act(client, input);
        expect([reply.isError, reply.exitCode], `${JSON.stringify(input)}: ${reply.error}`).toEqual([true, ExitCode.USAGE]);
      }
    }
    expect(fx!.db.query("SELECT COUNT(*) AS n FROM operations").get()).toEqual({ n: 0 });
    expect(lab!.argvs).toEqual([]);
    hidden(NEW_SECRET);
  });
});

describe("parity", () => {
  // SPECSFY: AC-021
  test("AC-021 every new playbook, adhoc and history command has a valid parity row across the six editions", async () => {
    const expected = [
      "playbook list",
      "playbook show",
      "playbook syntax",
      "playbook simulate",
      "playbook run",
      "playbook retry",
      "playbook cancel",
      "adhoc",
      "history list",
      "history show",
    ];
    for (const cmd of expected) {
      expect(ANSIBLE_SURFACES.some((row) => row.command === cmd), cmd).toBe(true);
    }
    const client = await stdio();
    const tools = Object.fromEntries(
      (await client.listTools()).tools
        .filter((t) => t.name.startsWith("ansible_"))
        .map((t) => [t.name, t.inputSchema.properties as Row]),
    );
    const openApi = openApiDocument("linux").paths;
    const webActions = parityRows("linux").find((r) => r.tui === "ansible")!.actions;

    for (const edition of EDITIONS) {
      const rows = ansibleSurfaces(edition);
      for (const cmd of expected) {
        const row = rows.find((r) => r.command === cmd);
        expect(row, `${edition} ${cmd}`).toBeDefined();
        expect(commandShape(edition, ["ansible", ...cmd.split(" ")]), `${edition} ${cmd}`).toBeDefined();
        expect(row!.surfaces.mcp.at, `${edition} ${cmd} mcp`).toBeTruthy();
        expect(row!.surfaces.tui.at, `${edition} ${cmd} tui`).toBeTruthy();
        const [tool, resource, action] = row!.surfaces.mcp.at!.split(" ") as [string, string, string?];
        expect(tools[tool]!.resource.enum, `${cmd} resource`).toContain(resource);
        if (action) expect(tools[tool]!.action.enum, `${cmd} action`).toContain(action);
      }
    }

    // Every web route in ANSIBLE_SURFACES for the new commands exists in OpenAPI
    for (const cmd of expected) {
      const surface = ANSIBLE_SURFACES.find((r) => r.command === cmd)!;
      if (surface.web && surface.web !== "operation") {
        const [method, path] = surface.web.split(" ") as [string, string];
        const openPath = path.replace(/:([A-Za-z_]+)/g, "{$1}");
        expect(openApi[openPath]?.[method.toLowerCase()], `${cmd} ${surface.web}`).toBeDefined();
      } else if (surface.web === "operation") {
        expect(webActions.some((a) => a.operation === true && a.command?.slice(1).join(" ") === cmd), cmd).toBe(true);
      }
    }
  });
});
