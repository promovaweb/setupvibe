/**
 * HTTP API for Ansible playbook execution, ad-hoc commands, cancellation,
 * history reads and OpenAPI documentation (spec 0110, AC-016 to AC-018).
 * Every case scans responses, database tables (including `ansible_runs`),
 * logs and process arguments to verify no secret leaks.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { createRun, finishRun, getRun } from "../ansible/history";
import { ACTOR_ENV_VARIABLE } from "../ansible/playbooks";
import { openApiDocument } from "../service/api/openapi";
import { operationActor } from "../service/api/operations/runner";
import { ansibleDeps } from "../service/api/routes/ansible";
import { fixture, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";
import { SESSION_COOKIE, startApiFixture, until, type ApiFixture, type Reply } from "./fixtures/service-api";

const BASE = "/api/v1/ansible/projects";
const INFRA = `${BASE}/infra`;
const RUNS_BASE = "/api/v1/ansible/runs";
const NEW_SECRET = "s3cr3t-value-9911";
const target = { project: "infra", env: "producao" };

let fx: ApiFixture;
let lab: Lab;
let replies: string[] = [];

function wirePlaybookFixtures(l: Lab): void {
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

/** Runs `lab.cli` while forwarding `operationActor` through `SETUPVIBE_OPERATION_ACTOR`. */
function actorAwareExecutor(l: Lab) {
  return (argv: string[], onLine: (line: string) => void) => {
    const actor = operationActor.getStore();
    const prev = process.env[ACTOR_ENV_VARIABLE];
    if (actor !== undefined) process.env[ACTOR_ENV_VARIABLE] = actor;
    const done = l
      .cli(argv)
      .then(({ exitCode, lines }) => {
        lines.forEach(onLine);
        return { exitCode, stdout: lines.join("\n") };
      })
      .finally(() => {
        if (prev === undefined) delete process.env[ACTOR_ENV_VARIABLE];
        else process.env[ACTOR_ENV_VARIABLE] = prev;
      });
    return { done, kill: () => {} };
  };
}

async function start(customExecutor?: ApiFixture["exec"]["exec"]): Promise<void> {
  fx = await startApiFixture({
    edition: "linux",
    executor: customExecutor ?? ((...input) => actorAwareExecutor(lab)(input[0], input[1])),
  });
  lab = new Lab(fx.home);
  replies = [];
  Object.assign(ansibleDeps, lab.deps());
  await lab.registered(KEY);
  wirePlaybookFixtures(lab);
}

afterEach(async () => {
  for (const name of Object.keys(ansibleDeps)) delete (ansibleDeps as Record<string, unknown>)[name];
  lab?.close();
  await fx?.stop();
});

async function call(method: string, path: string, init: Parameters<ApiFixture["call"]>[2] = {}): Promise<Reply> {
  const reply = await fx.call(method, path, init);
  replies.push(reply.text);
  return reply;
}

function hidden(...values: string[]): void {
  const stored = JSON.stringify([
    fx.db.query("SELECT * FROM operations").all(),
    fx.db.query("SELECT * FROM operation_events").all(),
    fx.db.query("SELECT * FROM ansible_projects").all(),
    fx.db.query("SELECT * FROM ansible_runs").all(),
  ]);
  const all = [...replies, stored, fx.log(), lab.logs(), lab.received(), JSON.stringify(lab.argvs)].join("\n");
  for (const value of [SECRET, INLINE, KEY, ...values]) expect(all.includes(value), `found ${value}`).toBe(false);
}

const submit = (body: Record<string, unknown>, auth: "session" | "key" = "session") =>
  call("POST", "/api/v1/operations", { body, auth });

async function operate(
  body: { command: string[]; args?: string[]; options?: Record<string, unknown> },
  auth: "session" | "key" = "session",
) {
  const req = { command: ["ansible", ...body.command], ...(body.args ? { args: body.args } : {}), ...(body.options ? { options: body.options } : {}) };
  const planned = await submit({ ...req, dry_run: true }, auth);
  expect([planned.status, planned.json.data?.status], planned.text).toEqual([201, "planned"]);
  const started = await submit({ ...req, confirm: true, plan_id: planned.json.data.id }, auth);
  expect(started.status, started.text).toBe(202);
  await until(
    () => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(started.json.data.id) as { status: string }).status !== "running",
    10_000,
  );
  return {
    plan: planned.json.data.plan,
    op: (await call("GET", `/api/v1/operations/${started.json.data.id}`)).json.data,
  };
}

describe("API reads and OpenAPI", () => {
  // SPECSFY: AC-016
  test("AC-016 GET returns playbooks, playbook detail, runs and run with events without secrets", async () => {
    await start();
    const list = await call("GET", `${INFRA}/playbooks`);
    expect(list.status, list.text).toBe(200);
    expect(list.json.data.playbooks.map((p: { file: string }) => p.file)).toContain("playbooks/site.yml");

    const detail = await call("GET", `${INFRA}/playbook?file=playbooks/site.yml&env=producao`);
    expect(detail.status, detail.text).toBe(200);
    expect(detail.json.data).toMatchObject({
      project: "infra",
      environment: "producao",
      file: "playbooks/site.yml",
    });
    expect(detail.json.data.hosts.length).toBeGreaterThan(0);
    expect(detail.json.data.tasks.length).toBeGreaterThan(0);

    // Record a run in history and read it through the API.
    const created = createRun(
      {
        project: "infra",
        environment: "producao",
        kind: "run",
        target: "playbooks/site.yml",
        options: { limit: "web" },
        actor: "session",
      },
      { db: fx.db },
    );
    finishRun(
      created.id,
      {
        status: "succeeded",
        exitCode: 0,
        hosts: { "web-01": { ok: 1, changed: 1, failed: 0, unreachable: 0, skipped: 0, status: "changed" } },
        events: [
          { type: "play_start", play: "Configure web server", hosts: ["web"], checkMode: false },
          {
            type: "host_result",
            host: "web-01",
            task: "Write app config",
            action: "ansible.builtin.copy",
            status: "changed",
            changed: true,
            ignored: false,
            message: null,
            stdout: null,
            stderr: null,
            rc: null,
            diff: null,
            durationMs: 120,
            items: null,
            noLog: false,
          },
        ],
      },
      { db: fx.db },
    );

    const runs = await call("GET", `${INFRA}/runs?status=succeeded&limit=10`);
    expect(runs.status, runs.text).toBe(200);
    expect(runs.json.data.runs.map((r: { id: string }) => r.id)).toContain(created.id);

    const single = await call("GET", `${RUNS_BASE}/${created.id}`);
    expect(single.status, single.text).toBe(200);
    expect(single.json.data.run).toMatchObject({ id: created.id, status: "succeeded", actor: "session" });
    expect(single.json.data.run.events).toHaveLength(2);
    hidden();
  });

  // SPECSFY: AC-016
  test("AC-016 OpenAPI describes every new route and operation with examples", async () => {
    await start();
    const doc = (await call("GET", "/api/v1/openapi.json")).json;
    const at = `${BASE}/{project}`;
    for (const path of [`${at}/playbooks`, `${at}/playbook`, `${at}/runs`, `${RUNS_BASE}/{id}`]) {
      const op = doc.paths[path]?.get;
      expect(op, path).toBeDefined();
      expect(op.tags, path).toEqual(["ansible"]);
      expect(op.summary?.length, path).toBeGreaterThan(5);
      expect(op.description?.length, path).toBeGreaterThan(op.summary.length);
      const media = op.responses["200"].content["application/json"];
      expect(media.example ?? media.examples, `${path} example`).toBeDefined();
    }
    const opExamples = doc.paths["/api/v1/operations"].post.requestBody.content["application/json"].examples;
    expect(opExamples, "operations examples").toBeDefined();
    const serialized = JSON.stringify(opExamples);
    for (const cmd of ["syntax", "simulate", "run", "retry", "cancel", "adhoc"]) {
      expect(serialized, cmd).toContain(cmd);
    }
    for (const edition of ["remote", "omarchy", "linux", "server"] as const) {
      expect(openApiDocument(edition).paths[`${at}/playbooks`], edition).toBeDefined();
    }
    expect(openApiDocument("windows").paths[`${at}/playbooks`]).toBeUndefined();
  });
});

describe("API execution and cancellation", () => {
  // SPECSFY: AC-017
  test("AC-017 playbook syntax, simulate, run, retry and adhoc go through plan and confirm with live events and actor", async () => {
    await start();
    const sseAbort = new AbortController();
    const liveLines: string[] = [];
    const sseReady = fetch(`${fx.url}/api/v1/events?topics=operations`, {
      headers: { Cookie: SESSION_COOKIE },
      signal: sseAbort.signal,
    }).then(async (res) => {
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          liveLines.push(decoder.decode(value, { stream: true }));
        }
      } catch {
        // Aborted when the test ends.
      }
    }).catch(() => {});

    try {
      const syntax = await operate({ command: ["playbook", "syntax"], args: ["playbooks/site.yml"], options: target });
      expect(syntax.op).toMatchObject({ status: "succeeded", result: { ok: true, data: { valid: true } } });

      const run = await operate({
        command: ["playbook", "run"],
        args: ["playbooks/site.yml"],
        options: { ...target, tag: ["deploy"], var: ["release=1.2.3"], diff: true },
      });
      expect(run.plan).toMatchObject({ preview: true, data: { dryRun: true } });
      // playbook-run.jsonl has 1 failed task on web-01
      expect(run.op.status).toBe("failed");
      const runId = run.op.result.data.id as string;
      expect(runId).toBeTruthy();
      const storedRun = getRun(runId, { db: fx.db })!;
      expect(storedRun.actor).toBe("session");
      expect(run.op.events.some((e: { event: { host?: string } }) => e.event.host === "web-01")).toBe(true);
      await until(() => liveLines.join("").includes('"host":"web-01"'), 5000);
      expect(liveLines.join("")).toContain('"host":"web-01"');

      // Retry only failed machines with API key actor
      const retry = await operate({ command: ["playbook", "retry"], args: [runId] }, "key");
      expect(retry.plan).toMatchObject({ preview: true, data: { dryRun: true, plan: { parentRunId: runId } } });
      const retryRunId = retry.op.result.data.id as string;
      expect(getRun(retryRunId, { db: fx.db })!.actor).toStartWith("key:");

      // Simulate
      const sim = await operate({ command: ["playbook", "simulate"], args: ["playbooks/site.yml"], options: target });
      expect(sim.plan).toMatchObject({ preview: true, data: { dryRun: true } });
      expect(sim.op.result.data.kind).toBe("simulate");

      // Ad-hoc
      const adhoc = await operate({ command: ["adhoc"], args: ["web"], options: { ...target, module: "command", args: "uptime" } });
      expect(adhoc.plan).toMatchObject({ preview: true, data: { dryRun: true } });
      expect(adhoc.op).toMatchObject({ status: "succeeded", result: { ok: true, data: { kind: "adhoc" } } });
      hidden();
    } finally {
      sseAbort.abort();
      await sseReady;
    }
  });

  // SPECSFY: AC-017
  test("AC-017 DELETE cancels a running Ansible operation and marks history cancelled without lying while shutting down", async () => {
    let finishSlow: ((res: { exitCode: number; stdout: string }) => void) | undefined;
    const signaled: string[] = [];
    let slowRunId = "";

    await start((argv, onLine) => {
      if (argv.includes("--dry-run")) return actorAwareExecutor(lab)(argv, onLine);
      const created = createRun(
        { project: "infra", environment: "producao", kind: "run", target: "playbooks/site.yml", options: {}, actor: operationActor.getStore() ?? "cli" },
        { db: fx.db },
      );
      slowRunId = created.id;
      const done = new Promise<{ exitCode: number; stdout: string }>((resolve) => {
        finishSlow = resolve;
      });
      return {
        done,
        kill(signal) {
          signaled.push(signal);
          finishRun(slowRunId, { status: "cancelled", exitCode: 130, hosts: {} }, { db: fx.db });
          finishSlow?.({ exitCode: 130, stdout: JSON.stringify({ ok: false, error: { code: 130, name: "INTERRUPTED", message: "Cancelled." } }) });
        },
      };
    });

    const body = { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: target };
    const planned = await submit({ ...body, dry_run: true });
    expect(planned.status).toBe(201);
    const started = await submit({ ...body, confirm: true, plan_id: planned.json.data.id });
    expect(started.status).toBe(202);

    const cancelled = await call("DELETE", `/api/v1/operations/${started.json.data.id}`);
    expect(cancelled.status, cancelled.text).toBe(200);
    expect(cancelled.json.data.status).toBe("cancelled");
    expect(signaled).toEqual(["SIGINT"]);
    expect(getRun(slowRunId, { db: fx.db })!.status).toBe("cancelled");
    hidden();
  });

  // SPECSFY: AC-017
  test("AC-017 playbook cancel runs through POST /api/v1/operations even while another execution holds the slot", async () => {
    let finishSlow: ((res: { exitCode: number; stdout: string }) => void) | undefined;
    let activeRunId = "";

    await start((argv, onLine) => {
      if (argv.includes("--dry-run") || argv.includes("cancel")) {
        return actorAwareExecutor(lab)(argv, onLine);
      }
      const created = createRun(
        { project: "infra", environment: "producao", kind: "run", target: "playbooks/site.yml", options: {}, actor: "session", pid: process.pid },
        { db: fx.db },
      );
      activeRunId = created.id;
      return {
        done: new Promise((resolve) => { finishSlow = resolve; }),
        kill() {
          finishSlow?.({ exitCode: 130, stdout: JSON.stringify({ ok: false, error: { code: 130, name: "INTERRUPTED", message: "Cancelled." } }) });
        },
      };
    });

    const body = { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: target };
    const planned = await submit({ ...body, dry_run: true });
    const started = await submit({ ...body, confirm: true, plan_id: planned.json.data.id });
    expect(started.status).toBe(202);

    // Mark activeRunId as already finished right before cancel so cancelPlaybookRun does not SIGINT our test runner PID.
    finishRun(activeRunId, { status: "cancelled", exitCode: 130, hosts: {} }, { db: fx.db });

    // Even while `started` still holds the RunSlot, `playbook cancel` must NOT get 409 locked!
    const cancelPlan = await submit({ command: ["ansible", "playbook", "cancel"], args: [activeRunId], dry_run: true });
    expect(cancelPlan.status, cancelPlan.text).toBe(201);
    const cancelRun = await submit({ command: ["ansible", "playbook", "cancel"], args: [activeRunId], confirm: true, plan_id: cancelPlan.json.data.id });
    expect(cancelRun.status, cancelRun.text).toBe(202);

    // Clean up the slow operation
    finishSlow?.({ exitCode: 130, stdout: JSON.stringify({ ok: false, error: { code: 130, name: "INTERRUPTED", message: "Cancelled." } }) });
    await until(
      () => (fx.db.query("SELECT status FROM operations WHERE id = ?").get(started.json.data.id) as { status: string }).status !== "running",
      5000,
    );
    hidden();
  });
});

describe("API refusals", () => {
  // SPECSFY: AC-018
  test("AC-018 secret in --var, --args or other text options returns 400 before storing the operation without repeating it", async () => {
    await start();
    const refused: Array<Record<string, unknown>> = [
      { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: { ...target, var: [`db_password=${NEW_SECRET}`] } },
      { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: { ...target, var: [`note=has ${SECRET}`] } },
      { command: ["ansible", "playbook", "simulate"], args: ["playbooks/site.yml"], options: { ...target, var: [`api_token=${NEW_SECRET}`] } },
      { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: { ...target, "start-at": `task ${SECRET}` } },
      { command: ["ansible", "playbook", "run"], args: ["playbooks/site.yml"], options: { ...target, limit: `web-${SECRET}` } },
      { command: ["ansible", "adhoc"], args: ["web"], options: { ...target, args: `curl -H 'Authorization: Bearer ${NEW_SECRET}'` } },
      { command: ["ansible", "adhoc"], args: ["web"], options: { ...target, args: `echo ${SECRET}` } },
      { command: ["ansible", "adhoc"], args: ["web"], options: { ...target, args: `password=${NEW_SECRET}` } },
    ];
    for (const body of refused) {
      const reply = await submit({ ...body, dry_run: true });
      expect([reply.status, reply.json.error?.code], `${JSON.stringify(body)} -> ${reply.text}`).toEqual([400, "invalid_argument"]);
    }
    expect((fx.db.query("SELECT COUNT(*) AS n FROM operations").get() as { n: number }).n).toBe(0);
    expect(lab.argvs).toEqual([]);
    hidden(NEW_SECRET);
  });

  // SPECSFY: AC-018
  test("AC-018 missing playbook, execution or project returns 404 with the cause", async () => {
    await start();
    const noPlaybook = await call("GET", `${INFRA}/playbook?file=playbooks/missing.yml&env=producao`);
    expect([noPlaybook.status, noPlaybook.json.error.code]).toEqual([404, "not_found"]);
    expect(noPlaybook.json.error.message).toContain("missing.yml");

    const noRun = await call("GET", `${RUNS_BASE}/nonexistent-run-id`);
    expect([noRun.status, noRun.json.error.code]).toEqual([404, "not_found"]);
    expect(noRun.json.error.message).toContain("nonexistent-run-id");

    const noProjectPlaybooks = await call("GET", `${BASE}/nada/playbooks`);
    expect([noProjectPlaybooks.status, noProjectPlaybooks.json.error.code]).toEqual([404, "not_found"]);

    const noProjectRuns = await call("GET", `${BASE}/nada/runs`);
    expect([noProjectRuns.status, noProjectRuns.json.error.code]).toEqual([404, "not_found"]);
    hidden();
  });
});
