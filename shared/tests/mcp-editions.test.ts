/** Exercita o contrato MCP pela conexão cliente/servidor e pelo entry point real do SetupVibe. */
import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { EditionId } from "../core/app/edition.ts";
import { type Catalog } from "../core/mcp/server.ts";
import { mcpEdition, type CliRun } from "../mcp/tools.ts";
import { registerEditionOperations } from "../mcp/edition-operations.ts";
import { detectSystem } from "../system/detect.ts";
import { editionRefusal } from "../commands/edition.ts";
import { ALL_SYSTEMS } from "../inventory.ts";

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { for (const close of cleanup.splice(0).reverse()) await close(); });

async function connect(defaultEdition?: EditionId, run?: (args: string[]) => Promise<CliRun>) {
  const server = new McpServer({ name: "edicoes", version: "1" });
  const catalog: Catalog = { name: "edicoes", version: "1", tools: [], prompts: [], resources: [] };
  const calls: string[][] = [];
  registerEditionOperations({ server, catalog, defaultEdition }, async args => {
    calls.push(args);
    return run ? run(args) : { exitCode: 0, envelope: { ok: true, data: args } };
  }, mcpEdition);
  const client = new Client({ name: "teste", version: "1" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  cleanup.push(() => client.close());
  const call = (name: string, operation: object, edition?: EditionId) => client.callTool({
    name, arguments: { operation, ...(edition ? { edition } : {}) },
  });
  return { client, catalog, calls, call };
}

test("o catálogo anunciado corresponde às operações registradas para cada edição", async () => {
  const names = ["remote_tailscale", "wsl_distro", "omarchy_qemu", "omarchy_pack", "edition_skills", "edition_ecosystem"];
  for (const [edition, expected] of [
    [undefined, names], ["remote", [names[0], ...names.slice(4)]], ["wsl", [names[1]]],
    ["windows", [names[1], ...names.slice(4)]], ["omarchy", names.slice(2)],
    ["macos", names.slice(4)], ["desktop", []], ["server", []],
  ] as const) {
    const { client, catalog } = await connect(edition);
    const tools = client.getServerCapabilities()?.tools ? (await client.listTools()).tools : [];
    expect(tools.map(t => t.name).sort()).toEqual([...expected].sort() as string[]);
    expect(catalog.tools.map(t => t.name)).toEqual([...expected] as string[]);
    for (const tool of tools) expect(tool.inputSchema.additionalProperties).toBe(false);
  }
});

test("rejeita opções livres, atalhos interativos, campos de outra ação e nomes que parecem flags", async () => {
  const { call, client, calls } = await connect();
  const refused = [
    call("wsl_distro", { action: "status", name: "--version" }),
    call("wsl_distro", { action: "shell", name: "Debian" }),
    call("wsl_distro", { action: "status", name: "Debian", options: { yes: true } }),
    call("wsl_distro", { action: "import", name: "dev", file: "--opencli", dir: "C:\\dev" }),
    call("omarchy_qemu", { action: "console", name: "dev" }),
    call("omarchy_qemu", { action: "create", name: "dev", ssh_port: "--help" }),
    call("omarchy_qemu", { action: "provision", name: "dev", user: "dev", identity_file: "--version" }),
    call("omarchy_pack", { action: "update", backup_existing: true }),
    call("remote_tailscale", { action: "login" }),
    call("remote_tailscale", { action: "serve_add", path: "--yes", port: 3000 }),
    call("remote_tailscale", { action: "serve_add", port: 65536 }),
    call("edition_skills", { action: "install", id: "--help" }, "remote"),
    call("edition_skills", { action: "list" }, "desktop"),
    call("edition_ecosystem", { action: "install", id: "npm:externo" }, "remote"),
    call("wsl_distro", { action: "list" }, "remote"),
    client.callTool({ name: "wsl_distro", arguments: { operation: { action: "list" }, args: ["--version"] } }),
  ];
  for (const r of await Promise.all(refused)) expect(r.isError).toBe(true);
  expect(calls).toEqual([]);
});

test("planos nativos precedem a confirmação e mantêm a edição e a seleção de cada chamada", async () => {
  const { call, calls } = await connect();
  const pack = { action: "install", components: ["portal"], backup_existing: true };
  await Promise.all([
    call("omarchy_pack", pack),
    call("remote_tailscale", { action: "serve_add", port: 8080, path: "/app" }),
    call("edition_skills", { action: "update", agent: "opencode", scope: "user" }, "macos"),
    call("edition_ecosystem", { action: "install", id: "clickupfy" }, "windows"),
  ]);
  expect(calls).toContainEqual(["omarchy", "pack", "install", "promovaweb", "--component=portal", "--backup-existing", "--dry-run"]);
  expect(calls).toContainEqual(["remote", "tailscale", "serve", "add", "--path=/app", "--port=8080", "--dry-run"]);
  expect(calls).toContainEqual(["macos", "skill", "update", "--agent=opencode", "--scope=user", "--dry-run"]);
  expect(calls).toContainEqual(["windows", "install", "clickupfy", "--dry-run"]);
  expect(await call("omarchy_pack", { ...pack, dry_run: false })).toMatchObject({ isError: true, structuredContent: { exitCode: 2 } });
  expect(calls).toHaveLength(4);
  await call("omarchy_pack", { ...pack, dry_run: false, confirm: true });
  expect(calls.at(-1)).toEqual(["omarchy", "pack", "install", "promovaweb", "--component=portal", "--backup-existing"]);
});

test("a prévia da virtualização só consulta e a exclusão exige o nome exato", async () => {
  const { call, calls } = await connect();
  const rem = { action: "remove", name: "Linux Aluno" };
  expect(await call("wsl_distro", rem)).toMatchObject({ structuredContent: { data: { plan: rem } } });
  expect(calls.at(-1)).toEqual(["wsl", "distro", "status", "Linux Aluno"]);
  const apply = { ...rem, dry_run: false, confirm: true };
  for (const confirm_name of [undefined, "Ubuntu"]) {
    expect(await call("wsl_distro", { ...apply, confirm_name })).toMatchObject({ isError: true, structuredContent: { exitCode: 2 } });
  }
  expect(calls).toHaveLength(1);
  await call("wsl_distro", { ...apply, confirm_name: rem.name });
  expect(calls.at(-1)).toEqual(["wsl", "distro", "remove", "Linux Aluno", "--confirm=Linux Aluno"]);
  const vm = { action: "remove", name: "lab", dry_run: false, confirm_name: "lab", confirm: true };
  await call("omarchy_qemu", vm);
  expect(calls.at(-1)).toEqual(["omarchy", "qemu", "vm", "remove", "lab", "--confirm=lab"]);
  await call("omarchy_qemu", { ...vm, delete_disk: true });
  expect(calls.at(-1)).toContain("--delete-disk");
  await call("omarchy_qemu", { action: "create", name: "lab", memory_mib: 4096, disk_gib: 25, ssh_port: 2222, dry_run: false, confirm: true });
  expect(calls.at(-1)).toEqual(["omarchy", "qemu", "vm", "create", "lab", "--memory=4096M", "--disk=25G", "--ssh-port=2222"]);
});

test("as respostas de rede omitem o pareamento, o conteúdo dos handlers e diagnósticos brutos", async () => {
  const secret = "segredo-de-teste";
  const routes = ["https://no.exemplo/app → http://user:" + secret + "@localhost:123"];
  const { call } = await connect("remote", async args => {
    if (args.includes("netcheck")) return { exitCode: 5, envelope: { ok: false, error: { diagnostic: secret } } };
    const data = args.includes("status") ? { installed: true, state: "NeedsLogin", health: [secret], authUrl: secret, serve: routes } : { routes };
    return { exitCode: 0, envelope: { ok: true, data } };
  });
  for (const action of ["status", "serve_list", "netcheck"]) {
    const r = await call("remote_tailscale", { action });
    expect(JSON.stringify(r)).not.toContain(secret);
    if (action !== "netcheck") expect(JSON.stringify(r)).toContain("https://no.exemplo/app");
  }
});

test("o dispatch real aceita a prévia Remote no host compatível e recusa a edição incompatível", async () => {
  const home = mkdtempSync(join(tmpdir(), "sv-mcp-edicoes-"));
  cleanup.push(() => rmSync(home, { recursive: true, force: true }));
  const client = new Client({ name: "teste-stdio", version: "1" });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [join(import.meta.dir, "../../main.ts"), "mcp"],
    stderr: "pipe", env: { ...process.env as Record<string, string>, HOME: home, USERPROFILE: home, SETUPVIBE_HOME: home },
  }));
  cleanup.push(() => client.close());
  const tools = (await client.listTools()).tools.map(t => t.name);
  expect(tools).toContain("wsl_distro");
  expect(tools).not.toContain("virtual");
  const call = (name: string, operation: object, edition?: EditionId) => client.callTool({ name, arguments: { operation, edition } });
  const system = detectSystem(ALL_SYSTEMS);
  const invalid = process.platform === "win32" ? await call("omarchy_qemu", { action: "vm_list" }) : await call("wsl_distro", { action: "list" });
  expect(invalid).toMatchObject({ isError: true, structuredContent: { exitCode: 11 } });
  const plan = await call("remote_tailscale", { action: "serve_add", port: 3000, path: "/app" });
  if (editionRefusal("remote", system)) expect(plan).toMatchObject({ isError: true, structuredContent: { exitCode: 11 } });
  else if (process.getuid?.() === 0) expect(plan).toMatchObject({ isError: true, structuredContent: { exitCode: 12 } });
  else {
    expect(plan).toMatchObject({ isError: false, structuredContent: { data: { argv: [
      "tailscale", "serve", "--bg", "--https=443", "--set-path=/app", "http://127.0.0.1:3000",
    ] } } });
    const skills = await call("edition_skills", { action: "install", id: "brandfy-setup", scope: "user" }, "remote");
    expect(skills).toMatchObject({ isError: false, structuredContent: { data: {
      edition: "remote", dryRun: true, results: [{ id: "brandfy-setup" }],
    } } });
  }
});
