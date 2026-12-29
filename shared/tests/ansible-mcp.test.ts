/**
 * Ansible tools of the MCP: the same ones over stdio and HTTP, the same data as
 * the commands, the plan and the confirmation of the changes, what they never
 * do, and the parity of the commands in the editions and surfaces (spec 0109,
 * AC-021 to AC-023). Every case looks for the values in all that was answered,
 * stored, logged and passed to a command.
 */
import "../../main.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, test } from "bun:test";
import { createAnsibleCommand } from "../commands/ansible";
import type { EditionId } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import type { Command } from "../core/cli/registry";
import { getCredential } from "../core/config/credentials";
import { buildServer } from "../core/mcp/server";
import { keyCredentialName, vaultDecrypt } from "../ansible/run";
import { registerSetupVibeTools } from "../mcp/tools";
import { ANSIBLE_SURFACES, ansibleSurfaces, parityRows } from "../parity";
import { fixture, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";
import { startAnsibleMcp } from "./fixtures/ansible/service";

const TOOLS = ["ansible_action", "ansible_projects"];
const EDITIONS = ["remote", "macos", "wsl", "omarchy", "linux", "server"] as const;
const SERVICE = ["remote", "omarchy", "linux", "server"] as const;
const ENV = "infra/inventory/producao";
const VAULT = `${ENV}/group_vars/all/vault.yml`;
const NEW = "n3w-value-7777";
const target = { project: "infra", environment: "producao" };
const cli = ["--project", "infra", "--env", "producao"];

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

/** The tools over stdio, whose commands run in this process, with the project of the lab. */
async function stdio(edition: EditionId = "linux"): Promise<Client> {
  if (!lab) {
    lab = new Lab();
    answers = [];
    await lab.registered();
  }
  const server = new McpServer({ name: "test", version: "1.0.0" });
  registerSetupVibeTools({ server, catalog: { tools: [], resources: [] }, defaultEdition: edition } as never, async (argv) => lab!.cli(argv));
  const client = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  clients.push(client);
  return client;
}

/** The service with the same project, whose executor runs the same commands. */
async function http(): Promise<Client> {
  fx = await startAnsibleMcp();
  lab = fx.lab;
  answers = [];
  await lab.registered();
  const client = await fx.client();
  clients.push(client);
  return client;
}

async function call(client: Client, name: string, input: Row): Promise<{ data: any; error: string; exitCode: number; isError: boolean; note?: string }> {
  const reply = (await client.callTool({ name, arguments: input })) as Row;
  answers.push(JSON.stringify(reply));
  const content = reply.structuredContent as Row | undefined;
  return { data: content?.data, exitCode: content?.exitCode, note: content?.note, isError: reply.isError === true, error: reply.isError ? (content ? JSON.stringify(content.error) : reply.content[0].text) : "" };
}
const read = (client: Client, input: Row) => call(client, "ansible_projects", input);
const act = (client: Client, input: Row) => call(client, "ansible_action", input);

function hidden(...values: string[]): void {
  const stored = fx ? JSON.stringify([fx.db.query("SELECT * FROM operations").all(), fx.db.query("SELECT * FROM operation_events").all(), fx.db.query("SELECT * FROM ansible_runs").all()]) + fx.log() : "";
  const all = [...answers, JSON.stringify(lab!.argvs), lab!.logs(), lab!.received(), stored].join("\n");
  for (const value of [SECRET, INLINE, KEY, ...values]) expect(all.includes(value), `found ${value}`).toBe(false);
}
const undated = (data: unknown) => JSON.parse(JSON.stringify(data, (name, value) => (name === "readAt" ? null : value)));
const vault = () => vaultDecrypt(lab!.read(VAULT), KEY)!;

/** Each read with the command that answers the same. */
const READS: Array<[Row, string[]]> = [
  [{ resource: "projects" }, ["project", "list"]],
  [{ resource: "project", project: "infra" }, ["project", "show", "infra"]],
  [{ resource: "inventory", ...target }, ["inventory", "show", ...cli]],
  [{ resource: "host", host: "web-01", ...target }, ["host", "show", "web-01", ...cli]],
  [{ resource: "secrets", group: "web", ...target }, ["secret", "list", ...cli, "--group", "web"]],
  [{ resource: "secret_scan", project: "infra" }, ["secret", "scan", "--project", "infra"]],
  [{ resource: "keys", project: "infra" }, ["key", "list", "--project", "infra"]],
  [{ resource: "doctor", project: "infra" }, ["doctor", "--project", "infra"]],
];

describe("reads", () => {
  // SPECSFY: AC-021
  test("AC-021 the tools exist over stdio in the six editions, and over HTTP in the ones with the service", async () => {
    for (const edition of EDITIONS) expect(buildServer({ defaultEdition: edition }).catalog.tools.map((t) => t.name).filter((n) => n.startsWith("ansible_")).sort(), edition).toEqual(TOOLS);
    const listed = (await (await http()).listTools()).tools.filter((t) => t.name.startsWith("ansible_"));
    expect(listed.map((t) => t.name).sort()).toEqual(TOOLS);
    const local = (await (await stdio()).listTools()).tools.filter((t) => t.name.startsWith("ansible_"));
    expect(local).toEqual(listed);
    expect(listed.find((t) => t.name === "ansible_projects")!.annotations).toMatchObject({ readOnlyHint: true });
    expect(listed.find((t) => t.name === "ansible_action")!.annotations).toMatchObject({ destructiveHint: true });
  });

  // SPECSFY: AC-021
  test("AC-021 each resource answers as its command, the same over stdio and HTTP, and records nothing", async () => {
    const overHttp = await http();
    const overStdio = await stdio();
    for (const [input, argv] of READS) {
      const label = String(input.resource);
      const expected = undated((await lab!.cli(["linux", "ansible", ...argv, "--json"])).envelope.data);
      const local = await read(overStdio, input);
      expect(undated(local.data), label).toEqual(expected);
      const remote = await read(overHttp, input);
      expect(undated(remote.data), label).toEqual(expected);
      expect([remote.isError, remote.exitCode], label).toEqual([local.isError, local.exitCode]);
      expect(lab!.argvs.at(-1), label).toEqual(["linux", "ansible", ...argv, "--json"]);
    }
    expect(fx!.db.query("SELECT COUNT(*) AS n FROM operations").get()).toEqual({ n: 0 });
    hidden();
  });

  // SPECSFY: AC-021
  test("AC-021 no answer brings a value or a key, even when Ansible gives them back", async () => {
    const client = await stdio();
    // The recorded inventory has the open values of the lab.
    expect(fixture("inventory.json")).toContain(SECRET);
    const host = await read(client, { resource: "host", host: "web-01", ...target });
    expect(JSON.stringify(host.data)).toContain("(secret)");
    const json = JSON.parse(fixture("ping.json"));
    const recorded = json.plays[0].tasks[0].hosts;
    json.plays[0].tasks[0].hosts = { "web-01": { ...recorded["down-01"], msg: `${SECRET} ${KEY} ${INLINE}` } };
    lab!.exec = (c) => (c.argv[0]!.endsWith("/ansible") ? { stdout: JSON.stringify(json), stderr: `${SECRET} ${KEY}`, code: 4 } : undefined);
    const pinged = await act(client, { resource: "connection", action: "ping", ...target, dry_run: false, confirm: true });
    expect(pinged).toMatchObject({ isError: true, exitCode: ExitCode.NETWORK_OR_API, data: { failed: 1, hosts: [{ host: "web-01", status: "down" }] } });
    lab!.exec = (c) => (c.argv[0]!.endsWith("ansible-inventory") ? { stderr: `[ERROR]: ${SECRET} ${KEY}`, code: 4 } : undefined);
    expect((await read(client, { resource: "inventory", ...target })).isError).toBe(true);
    hidden();
  });

  // SPECSFY: AC-021
  test("AC-021 a field of another resource and a missing one are refused before any command", async () => {
    const client = await stdio();
    for (const [input, text] of [
      [{ resource: "host" }, "needs host"], [{ resource: "project" }, "needs project"], [{ resource: "projects", host: "web-01" }, "does not take host"],
      [{ resource: "keys", environment: "producao" }, "does not take environment"], [{ resource: "secrets", group: "web", host: "web-01" }, "group or host"], [{ resource: "secrets", reveal: true }, "reveal"],
    ] as Array<[Row, string]>) {
      const reply = await read(client, input);
      expect([reply.isError, reply.error.includes(text)], `${text}: ${reply.error}`).toEqual([true, true]);
    }
    expect(lab!.argvs).toEqual([]);
    hidden();
  });
});

const add = { resource: "host", action: "add", host: "web-03", address: "10.0.0.13", groups: ["web", "db"], ...target };
const run = { dry_run: false, confirm: true };

describe("actions", () => {
  // SPECSFY: AC-022
  test("AC-022 adding a machine answers the plan by default and changes nothing", async () => {
    const client = await stdio();
    const before = lab!.snapshot("infra");
    const plan = await act(client, add);
    expect(plan.isError, plan.error).toBe(false);
    expect(plan.data).toMatchObject({ dryRun: true, project: "infra", environment: "producao", files: [{ path: "inventory/producao/hosts.yml" }] });
    expect(plan.data.files[0].diff).toContain("+");
    const unconfirmed = await act(client, { ...add, dry_run: false });
    expect([unconfirmed.isError, unconfirmed.exitCode, unconfirmed.error.includes("confirm: true")]).toEqual([true, ExitCode.USAGE, true]);
    expect(lab!.argvs).toHaveLength(1);
    expect(lab!.snapshot("infra")).toEqual(before);
    hidden();
  });

  // SPECSFY: AC-022
  test("AC-022 with dry_run false and confirm true the machine goes in, over HTTP as an operation of the agent", async () => {
    const client = await http();
    const plan = await act(client, add);
    const done = await act(client, { ...add, expect: plan.data.digest, ...run });
    expect(done.isError, done.error).toBe(false);
    expect(done.data).toMatchObject({ changed: true });
    expect(lab!.read(`${ENV}/hosts.yml`).match(/web-03:/g)).toHaveLength(2);
    expect(fx!.db.query("SELECT mode, status, actor FROM operations ORDER BY rowid").all()).toEqual([{ mode: "plan", status: "planned", actor: "mcp" }, { mode: "run", status: "succeeded", actor: "mcp" }]);
    hidden();
  });

  // SPECSFY: AC-022
  test("AC-022 generating a missing secret saves it and brings no value, and an existing one stays", async () => {
    const client = await http();
    const wanted = { resource: "secret", action: "generate", name: "redis_password", length: 40, ...target };
    expect((await act(client, wanted)).data).toMatchObject({ dryRun: true, length: 40 });
    const done = await act(client, { ...wanted, ...run });
    expect(done.data, done.error).toMatchObject({ changed: true, name: "redis_password", length: 40 });
    const value = /vault_redis_password: "?([A-Za-z0-9]{40})/.exec(vault())![1]!;
    const again = await act(client, { ...wanted, ...run });
    expect(again.isError).toBe(true);
    expect(vault()).toContain(value);
    expect((await act(client, { ...wanted, replace: true, ...run })).isError).toBe(true);
    expect(vault()).toContain(value);
    hidden(value);
  });

  // SPECSFY: AC-022
  test("AC-022 every action reaches its command, with the plan and with the run", async () => {
    const client = await stdio();
    const where = { ...target };
    const steps: Array<[Row, string[]]> = [
      [{ resource: "project", action: "init", path: lab!.path("novo projeto"), name: "novo", environments: ["um", "dois"] }, ["project", "init", lab!.path("novo projeto"), "--name", "novo", "--env", "um", "--env", "dois"]],
      [{ resource: "host", action: "add", host: "web-03", ...where, address: "10.0.0.13", groups: ["web", "db"] }, ["host", "add", "web-03", ...cli, "--address", "10.0.0.13", "--group", "web", "--group", "db"]],
      [{ resource: "host", action: "set", host: "web-03", ...where, port: 2200, groups: ["web"], remove_groups: ["db"] }, ["host", "set", "web-03", ...cli, "--port", "2200", "--group", "web", "--remove-group", "db"]],
      [{ resource: "host", action: "remove", host: "web-03", ...where }, ["host", "remove", "web-03", ...cli]],
      [{ resource: "group", action: "add", group: "cache", parent: "prod", ...where }, ["group", "add", "cache", ...cli, "--parent", "prod"]],
      [{ resource: "group", action: "remove", group: "cache", ...where }, ["group", "remove", "cache", ...cli]],
      [{ resource: "variable", action: "set", name: "ansible_ssh_common_args", value: "-o ConnectTimeout=5", group: "web", ...where }, ["var", "set", "ansible_ssh_common_args", ...cli, "--group", "web", "--value=-o ConnectTimeout=5"]],
      [{ resource: "variable", action: "remove", name: "ansible_ssh_common_args", group: "web", ...where }, ["var", "remove", "ansible_ssh_common_args", ...cli, "--group", "web"]],
      [{ resource: "secret", action: "generate", as: "become", host: "web-01", ...where }, ["secret", "generate", ...cli, "--host", "web-01", "--as", "become"]],
      [{ resource: "secret", action: "protect", name: "copy_open", file: "inventory/producao/group_vars/all/vars.yml", to: "moved_password", ...where }, ["secret", "protect", "copy_open", ...cli, "--file", "inventory/producao/group_vars/all/vars.yml", "--to", "moved_password"]],
    ];
    for (const [input, argv] of steps) {
      const label = `${input.resource} ${input.action}`;
      const plan = await act(client, input);
      expect([plan.isError, plan.data?.dryRun], `${label} ${plan.error}`).toEqual([false, true]);
      expect(lab!.argvs.at(-1), label).toEqual(["linux", "ansible", ...argv, "--dry-run"]);
      const done = await act(client, { ...input, ...run });
      expect(done.isError, `${label} ${done.error}`).toBe(false);
      expect(lab!.argvs.at(-1), label).toEqual(["linux", "ansible", ...argv, "--yes"]);
    }
    const added = { resource: "project", action: "add", path: lab!.path("novo projeto"), name: "de-novo" };
    expect((await act(client, added)).isError).toBe(true);
    hidden();
  });

  // SPECSFY: AC-022
  test("AC-022 the connection test and the facts only tell what they would run until confirmed", async () => {
    const client = await stdio();
    lab!.exec = (c) => (c.argv[0]!.endsWith("/ansible") ? { stdout: fixture("facts.json") } : undefined);
    const facts = { resource: "connection", action: "facts", host: "web-01", ...target };
    for (const input of [{ resource: "connection", action: "ping", limit: "web", ...target }, facts]) {
      expect((await act(client, input)).data, input.action).toMatchObject({ dryRun: true, steps: [{ id: `ansible-${input.action}` }] });
      expect((await act(client, { ...input, dry_run: false })).isError).toBe(true);
    }
    expect([lab!.argvs, lab!.calls]).toEqual([[], []]);
    expect((await act(client, { ...facts, ...run })).data).toMatchObject({ facts: { host: "web-01", system: "Debian" } });
    expect(lab!.argvs).toEqual([["linux", "ansible", "facts", "web-01", ...cli]]);
    hidden();
  });
});

/** Runs of `ansible`, without the client that only Ansible calls. */
function leaves(): Command[][] {
  const out: Command[][] = [];
  const walk = (c: Command, path: Command[]) => {
    if (c.run && !c.hidden) out.push([...path, c]);
    for (const s of c.subcommands ?? []) walk(s, [...path, c]);
  };
  for (const s of createAnsibleCommand().subcommands!) walk(s, []);
  return out;
}

describe("limits and parity", () => {
  // SPECSFY: AC-023
  test("AC-023 a value, a key and the removal of a secret or project are refused with where to do them", async () => {
    const client = await http();
    const before = lab!.snapshot("infra");
    const refused: Row[] = [
      { resource: "secret", action: "set", name: "db_password", value: NEW }, { resource: "secret", action: "set", name: "db_password" }, { resource: "secret", action: "show", name: "db_password" }, { resource: "secret", action: "reveal", name: "db_password" }, { resource: "secret", action: "remove", name: "db_password" },
      { resource: "secret", action: "generate", name: "x_password", value: NEW }, { resource: "secret", action: "generate", name: "x_password", password: NEW },
      { resource: "project", action: "remove", name: "infra" },
      ...["set", "generate", "rotate", "export", "import", "remove"].map((action) => ({ resource: "key", action, environment: "producao" })),
      { resource: "key", action: "set", key: NEW },
    ];
    for (const input of refused) {
      const reply = await act(client, { ...input, project: input.resource === "project" ? undefined : "infra", ...run });
      expect(reply.isError, JSON.stringify(input)).toBe(true);
      for (const place of ["CLI", "TUI", "web"]) expect(reply.error, JSON.stringify(input)).toContain(place);
    }
    expect(lab!.argvs).toEqual([]);
    expect(lab!.snapshot("infra")).toEqual(before);
    expect(getCredential(keyCredentialName("infra", "producao"))).toBe(KEY);
    hidden(NEW);
  });

  // SPECSFY: AC-023
  test("AC-023 a variable that would carry a secret is refused before it is recorded, without repeating it", async () => {
    const client = await http();
    for (const input of [{ name: "db_password", value: NEW }, { name: "motd", value: `x ${SECRET}` }, { name: "motd", value: KEY }, { name: "database", value: `postgres://u:${NEW}@db/x` }]) {
      const reply = await act(client, { resource: "variable", action: "set", ...input, ...target });
      expect([reply.isError, reply.exitCode], input.name).toEqual([true, ExitCode.USAGE]);
    }
    // Without the names of the project and of the environment, the only ones are looked at.
    expect((await act(client, { resource: "variable", action: "set", name: "motd", value: `x ${SECRET}` })).isError).toBe(true);
    expect(lab!.argvs).toEqual([]);
    expect(fx!.db.query("SELECT COUNT(*) AS n FROM operations").get()).toEqual({ n: 0 });
    expect(JSON.stringify(lab!.argvs)).not.toContain(NEW);
    hidden(NEW);
  });

  // SPECSFY: AC-023
  test("AC-023 the windows edition has no Ansible tool, and refuses the call of a server without an edition", async () => {
    expect(buildServer({ defaultEdition: "windows" }).catalog.tools.filter((t) => t.name.startsWith("ansible_"))).toEqual([]);
    const client = await stdio();
    const reply = await read(client, { resource: "projects", edition: "windows" });
    expect(reply).toMatchObject({ isError: true, exitCode: ExitCode.USAGE });
    expect(lab!.argvs).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 every command of ansible has its place, or the reason not to, in the six editions and the four surfaces", () => {
    const commands = leaves().map((path) => path.map((c) => c.name).join(" "));
    expect(ANSIBLE_SURFACES.map((row) => row.command).sort()).toEqual(commands.sort());
    for (const edition of EDITIONS) {
      const rows = ansibleSurfaces(edition);
      expect(rows.map((r) => r.command).sort(), edition).toEqual(commands);
      for (const row of rows) {
        const label = `${edition} ${row.command}`;
        expect(commandShape(edition, ["ansible", ...row.command.split(" ")]), label).toBeDefined();
        expect(Object.keys(row.surfaces).sort(), label).toEqual(["cli", "mcp", "tui", "web"]);
        for (const [surface, place] of Object.entries(row.surfaces)) expect(Boolean(place.at) !== Boolean(place.reason), `${label} ${surface}`).toBe(true);
        expect(row.surfaces.cli.at, label).toBe(`ansible ${row.command}`);
        expect(Boolean(row.surfaces.web.at), label).toBe((SERVICE as readonly string[]).includes(edition) && row.command !== "secret show");
      }
    }
    expect(ansibleSurfaces("windows")).toEqual([]);
  });

  // SPECSFY: AC-023
  test("AC-023 the places of the web and of the MCP are the ones that exist", async () => {
    const actions = parityRows("linux").find((r) => r.tui === "ansible")!.actions;
    for (const row of ansibleSurfaces("linux")) {
      const at = row.surfaces.web.at;
      if (at) expect(actions.some((a) => a.route === at || (a.operation === true && `operation ansible ${row.command}` === at && a.command?.slice(1).join(" ") === row.command)), `${row.command}: ${at}`).toBe(true);
    }
    // The tool answers each place, and refuses what has only a reason.
    const client = await stdio();
    const enums = Object.fromEntries((await client.listTools()).tools.filter((t) => t.name.startsWith("ansible_")).map((t) => [t.name, (t.inputSchema.properties as Row)]));
    for (const row of ANSIBLE_SURFACES) {
      if (!row.mcp) continue;
      const [tool, resource, action] = row.mcp.split(" ") as [string, string, string?];
      expect(enums[tool]!.resource.enum, row.command).toContain(resource);
      if (action) expect(enums[tool]!.action.enum, row.command).toContain(action);
    }
  });
});
