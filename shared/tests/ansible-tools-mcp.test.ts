/**
 * MCP tools and parity of Galaxy, the modules, the check and the templates
 * (spec 0113, AC-023 to AC-025), over stdio and over HTTP.
 */
import "../../main.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { forgetModules } from "../ansible/modules";
import type { AnsibleCall } from "../ansible/run";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { registerSetupVibeTools } from "../mcp/tools";
import { ANSIBLE_SURFACES, ansibleSurfaces, parityRows } from "../parity";
import { openApiDocument } from "../service/api/openapi";
import { fixture, INLINE, KEY, Lab, SECRET, type Answer } from "./fixtures/ansible/harness";
import { startAnsibleMcp } from "./fixtures/ansible/service";

const EDITIONS = ["remote", "macos", "wsl", "omarchy", "linux", "server"] as const;
const NEW_SECRET = "m3p-secret-7731";
const PLAYBOOK = "- name: Firewall\n  hosts: all\n  tasks:\n    - command: uptime\n      become: yes\n";

type Row = Record<string, any>;
let lab: Lab | undefined;
let fx: Awaited<ReturnType<typeof startAnsibleMcp>> | undefined;
let clients: Client[] = [];
let replies: string[] = [];
let collections: Record<string, Record<string, { version: string }>> = {};
let modules: Record<string, string> = {};
const temporary = process.env.TMPDIR;

function answers(l: Lab, call: AnsibleCall): Answer | undefined {
  const [program, ...args] = [call.argv[0]!.split("/").at(-1), ...call.argv.slice(1)];
  if (program === "git") return { code: 1 };
  if (program === "ansible-galaxy") {
    const root = ".ansible/collections/ansible_collections";
    if (args[1] === "install") {
      l.write(`${root}/ansible/posix/MANIFEST.json`, JSON.stringify({ collection_info: { namespace: "ansible", name: "posix", version: "2.1.0" } }));
      l.write(`${root}/ansible.posix-2.1.0.info/GALAXY.yml`, "name: ansible.posix\nserver: https://galaxy.ansible.com/api/\nversion: 2.1.0\n");
      collections = { [l.path(root)]: { "ansible.posix": { version: "2.1.0" } } };
      return {};
    }
    return args[0] === "collection" ? { stdout: JSON.stringify(collections) } : { stdout: `# ${l.path("infra/roles")}\n` };
  }
  if (program === "ansible-doc") {
    if (args[0] === "--list") return { stdout: args[2] === "ansible.builtin" ? JSON.stringify(modules) : "{}" };
    const all = JSON.parse(fixture("doc-user.json"));
    return { stdout: JSON.stringify(all[args.at(-1)!] ? all : {}) };
  }
  if (program === "ansible-lint") {
    if (args.some((a) => a.startsWith("--fix"))) l.write(join(call.cwd, "playbooks/a.yml").slice(l.home.length + 1), `---\n${PLAYBOOK.replace("yes", "true")}`);
    return call.cwd === l.path("infra") ? { code: 2, stdout: fixture("lint-findings.json") } : { stdout: fixture("lint-clean.json") };
  }
  return undefined;
}

async function prepare(l: Lab): Promise<void> {
  replies = [];
  collections = {};
  modules = JSON.parse(fixture("doc-list-builtin.json"));
  for (let i = 0; i < 260; i++) modules[`ansible.builtin.extra_${String(i).padStart(3, "0")}`] = "Extra module";
  mkdirSync(l.path("tmp"));
  process.env.TMPDIR = l.path("tmp");
  l.write("env/bin/ansible-lint", "#!/bin/sh\n", 0o755);
  const plain = l.deps.bind(l);
  l.deps = (extra) => plain({ env: { HOME: l.home, PATH: "/usr/bin" }, which: (p) => (p === "ansible-lint" ? l.path("env/bin/ansible-lint") : `/usr/bin/${p}`), ...extra });
  await l.registered();
  l.write("infra/requirements.yml", "collections:\n  - name: ansible.posix\n    version: 2.1.0\n");
  l.write("infra/playbooks/a.yml", PLAYBOOK);
  l.exec = (call) => answers(l, call);
  forgetModules();
  l.calls.length = 0;
  l.argvs.length = 0;
}

afterEach(async () => {
  for (const client of clients) await client.close();
  clients = [];
  if (temporary === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = temporary;
  forgetModules();
  if (fx) await fx.stop();
  else lab?.close();
  lab = fx = undefined;
});

async function stdio(): Promise<Client> {
  if (!lab) await prepare((lab = new Lab()));
  const server = new McpServer({ name: "test", version: "1.0.0" });
  registerSetupVibeTools({ server, catalog: { tools: [], resources: [] }, defaultEdition: "linux" } as never, (argv) => lab!.cli(argv));
  const client = new Client({ name: "test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  clients.push(client);
  return client;
}

async function http(): Promise<Client> {
  fx = await startAnsibleMcp();
  lab = fx.lab;
  await prepare(lab);
  const client = await fx.client();
  clients.push(client);
  return client;
}

async function call(client: Client, name: string, input: Row) {
  const reply = (await client.callTool({ name, arguments: input })) as Row;
  replies.push(JSON.stringify(reply));
  const content = reply.structuredContent as Row | undefined;
  return { data: content?.data, exitCode: content?.exitCode, isError: reply.isError === true, error: reply.isError ? (content ? JSON.stringify(content.error) : reply.content[0].text) : "" };
}
const read = (client: Client, input: Row) => call(client, "ansible_projects", input);
const act = (client: Client, input: Row) => call(client, "ansible_action", input);
const operations = () => fx!.db.query("SELECT * FROM operations").all() as Row[];

function hidden(...values: string[]): void {
  const all = [...replies, JSON.stringify(lab!.argvs), lab!.logs(), lab!.received(), fx ? JSON.stringify(operations()) + fx.log() : ""].join("\n");
  for (const value of [SECRET, INLINE, KEY, ...values]) expect(all.includes(value), `found ${value}`).toBe(false);
}

describe("MCP reads", () => {
  // SPECSFY: AC-023
  test("AC-023 the reads of Galaxy, modules and templates answer over HTTP and stdio, with search and pages of up to 200", async () => {
    const overHttp = await http();
    for (const client of [overHttp, await stdio()]) {
      const galaxy = await read(client, { resource: "galaxy", project: "infra" });
      expect(galaxy.isError, galaxy.error).toBe(false);
      expect(galaxy.data.collections).toContainEqual(expect.objectContaining({ name: "ansible.posix", missing: true }));

      const found = await read(client, { resource: "modules", project: "infra", search: "extra_01" });
      expect(found.data).toMatchObject({ total: 10, page: 1, perPage: 50, loading: false });
      const page = await read(client, { resource: "modules", limit: 200 });
      expect(page.data.items).toHaveLength(200);
      expect((await read(client, { resource: "modules", limit: 200, page: 2 })).data.items.length).toBeLessThanOrEqual(200);
      expect((await read(client, { resource: "modules" })).data.items).toHaveLength(50);
      expect((await read(client, { resource: "modules", limit: 201 })).isError).toBe(true);

      const module = await read(client, { resource: "module", module: "ansible.builtin.user" });
      expect(module.data).toMatchObject({ name: "ansible.builtin.user" });
      const templates = await read(client, { resource: "templates" });
      expect(templates.data.templates).toHaveLength(7);
      const template = await read(client, { resource: "template", template: "vps-setup" });
      expect(template.data.template.variables.map((v: Row) => v.name)).toContain("admin_public_key");

      const wrong = await read(client, { resource: "templates", search: "x" });
      expect([wrong.exitCode, wrong.error]).toEqual([2, expect.stringContaining("does not take search")]);
      expect((await read(client, { resource: "module" })).error).toContain("needs module");
    }
    expect(operations()).toEqual([]);
    hidden();
  });
});

describe("MCP actions", () => {
  // SPECSFY: AC-024
  test("AC-024 install answers only the plan by default, and installs what the requirements ask with dry_run false and confirm", async () => {
    const client = await http();
    const installs = () => lab!.calls.filter((c) => c.argv[2] === "install");
    const input = { resource: "galaxy", action: "install", project: "infra" };
    const plan = await act(client, input);
    expect(plan.isError, plan.error).toBe(false);
    expect(plan.data).toMatchObject({ dryRun: true, items: [{ name: "ansible.posix", action: "install" }] });
    const unconfirmed = await act(client, { ...input, dry_run: false });
    expect([unconfirmed.exitCode, unconfirmed.error]).toEqual([ExitCode.USAGE, expect.stringContaining("confirm: true")]);
    expect(installs()).toEqual([]);

    const stale = await act(client, { ...input, expect: "0".repeat(64), dry_run: false, confirm: true });
    expect(stale.exitCode).toBe(ExitCode.CONFIG);
    expect(installs()).toEqual([]);

    const done = await act(client, { ...input, expect: plan.data.digest, dry_run: false, confirm: true });
    expect(done.isError, done.error).toBe(false);
    expect(done.data).toMatchObject({ ok: true, added: [{ name: "ansible.posix" }] });
    expect(installs()[0]!.argv.slice(1)).toEqual(["collection", "install", "-r", "requirements.yml"]);

    const removed = await act(client, { resource: "galaxy", action: "remove", name: "ansible.posix", kind: "collection", dry_run: false, confirm: true });
    expect(removed.isError, removed.error).toBe(false);
    expect(existsSync(lab!.path(".ansible/collections/ansible_collections/ansible/posix"))).toBe(false);
    hidden();
  });

  // SPECSFY: AC-024
  test("AC-024 a name or an address from outside of the requirements is refused, over HTTP and stdio", async () => {
    const overHttp = await http();
    for (const client of [overHttp, await stdio()]) {
      for (const action of ["install", "upgrade"]) {
        for (const extra of [{ name: "evil.collection" }, { name: "https://evil.dev/x.git" }, { file: "other.yml" }, { args: "evil.collection" }]) {
          const reply = await act(client, { resource: "galaxy", action, ...extra, dry_run: false, confirm: true });
          expect([reply.isError, reply.exitCode], JSON.stringify(extra)).toEqual([true, 2]);
          expect(reply.error).toContain("requirements.yml");
        }
      }
    }
    expect(lab!.argvs).toEqual([]);
    expect(operations()).toEqual([]);
  });

  // SPECSFY: AC-024
  test("AC-024 the check reads, the correction and a template plan first, and a secret stops before anything is recorded", async () => {
    const client = await http();
    const check = await act(client, { resource: "lint", action: "run" });
    expect(check.isError, check.error).toBe(false);
    expect(check.data.ok).toBe(false);
    expect(operations()).toEqual([]);

    const fix = { resource: "lint", action: "fix", rules: ["yaml"] };
    expect((await act(client, fix)).data).toMatchObject({ dryRun: true, rules: ["yaml"], changes: [{ path: "playbooks/a.yml" }] });
    expect(lab!.read("infra/playbooks/a.yml")).toBe(PLAYBOOK);
    expect((await act(client, { ...fix, dry_run: false, confirm: true })).data).toMatchObject({ written: ["playbooks/a.yml"] });

    const apply = { resource: "template", action: "apply", template: "server-check", target: "web", variables: { disk_warn_percent: 70, certificate_paths: ["/etc/ssl/a,b.pem"] } };
    expect((await act(client, apply)).data).toMatchObject({ dryRun: true, target: { name: "web" } });
    expect(existsSync(lab!.path("infra/playbooks/server-check.yml"))).toBe(false);
    const applied = await act(client, { ...apply, dry_run: false, confirm: true });
    expect(applied.isError, applied.error).toBe(false);
    expect(lab!.read("infra/playbooks/server-check.yml")).toContain('certificate_paths: ["/etc/ssl/a,b.pem"]');

    const before = operations().length;
    for (const variables of [{ db_password: NEW_SECRET }, { admin_user: SECRET }, { team_users: [{ name: "ana", password: NEW_SECRET }] }]) {
      const refused = await act(client, { resource: "template", action: "apply", template: "team-access", target: "web", variables });
      expect([refused.isError, refused.exitCode], refused.error).toEqual([true, 2]);
    }
    expect(operations()).toHaveLength(before);
    hidden(NEW_SECRET);
  });

  // SPECSFY: AC-024
  test("AC-024 the description tells what uses the network and what writes in the project", async () => {
    const tool = (await (await stdio()).listTools()).tools.find((t) => t.name === "ansible_action")!;
    for (const part of [/galaxy install and upgrade[^.]*network/, /galaxy remove[^.]*without the network/, /lint run[^.]*writes nothing/, /lint fix[^.]*writes[^.]*project/, /template apply[^.]*writes[^.]*project/]) expect(tool.description).toMatch(part);
  });
});

describe("parity", () => {
  // SPECSFY: AC-025
  test("AC-025 every new command has its row, with the web, the MCP and the TUI, in the six editions", async () => {
    const expected = ["galaxy list", "galaxy install", "galaxy upgrade", "galaxy remove", "module list", "module show", "lint run", "lint fix", "template list", "template show", "template apply"];
    const tools = Object.fromEntries((await (await stdio()).listTools()).tools.map((t) => [t.name, t.inputSchema.properties as Row]));
    const paths = openApiDocument("linux").paths as Row;
    const actions = parityRows("linux").find((r) => r.tui === "ansible")!.actions;
    for (const command of expected) {
      const surface = ANSIBLE_SURFACES.find((r) => r.command === command)!;
      expect(surface, command).toBeDefined();
      for (const edition of EDITIONS) {
        const row = ansibleSurfaces(edition).find((r) => r.command === command)!;
        expect(commandShape(edition, ["ansible", ...command.split(" ")]), `${edition} ${command}`).toBeDefined();
        expect(row.surfaces.tui.at, `${edition} ${command}`).toBe("ansible");
        expect(Boolean(row.surfaces.web.at), `${edition} ${command}`).toBe(!["macos", "wsl"].includes(edition));
        const [tool, resource, action] = row.surfaces.mcp.at!.split(" ") as [string, string, string?];
        expect(tools[tool]!.resource.enum, command).toContain(resource);
        if (action) expect(tools[tool]!.action.enum, command).toContain(action);
      }
      if (surface.web === "operation") expect(actions.some((a) => a.operation === true && a.command?.slice(1).join(" ") === command), command).toBe(true);
      else {
        const [method, path] = surface.web!.split(" ") as [string, string];
        expect(paths[path.replace(/:(\w+)/g, "{$1}")]?.[method.toLowerCase()], command).toBeDefined();
      }
    }
    // Checking only reads; the rest of the operations change something and take a confirmation.
    expect(ANSIBLE_SURFACES.filter((r) => expected.includes(r.command) && r.changes !== false).map((r) => r.command)).toEqual(["galaxy install", "galaxy upgrade", "galaxy remove", "lint fix", "template apply"]);
  });
});
