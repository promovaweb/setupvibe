/** The six edition tools of spec 0023 (batch 6): registration per edition, dry run, confirmation, target and refusals. */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { withEdition, type EditionId } from "../core/app/edition.ts";
import { detectSystem } from "../system/detect.ts";
import { VIRTUAL_ACTIONS } from "../commands/virtualization.ts";
import { registerEditionOperations, publicRoutes, qemuPlan, wslPlan } from "../mcp/edition-operations.ts";
import type { CliRun } from "../mcp/tools.ts";

type Result = { structuredContent: Record<string, unknown>; isError?: boolean };
type Handler = (args: Record<string, unknown>) => Promise<Result>;
const SIX = ["remote_tailscale", "wsl_distro", "omarchy_qemu", "omarchy_pack", "edition_skills", "edition_ecosystem"];

/** Registers only the edition tools with a fake server and a recorded CLI. */
function setup(options: { defaultEdition?: EditionId; resolved?: EditionId; refusal?: string; reply?: (args: string[]) => CliRun } = {}) {
  const handlers: Record<string, Handler> = {}, calls: string[][] = [];
  const server = { registerTool: (name: string, _def: unknown, handler: Handler) => void (handlers[name] = handler) };
  const catalog = { tools: [] as Array<{ name: string; description: string }>, resources: [], prompts: [] };
  registerEditionOperations({ server, catalog, defaultEdition: options.defaultEdition } as never,
    async (args) => { calls.push(args); return options.reply?.(args) ?? { exitCode: 0, envelope: { ok: true, data: { args } } }; },
    (requested, fallback) => requested ?? fallback ?? options.resolved ?? "omarchy",
    () => options.refusal);
  const call = (name: string, input: Record<string, unknown>) => handlers[name]!(input).then(r => r.structuredContent as { ok: boolean; exitCode: number; dryRun?: boolean; edition?: string; error?: { message: string }; data?: any });
  return { handlers, calls, catalog, call };
}

describe("registration", () => {
  // SPECSFY: SPEC-0023 AC-016 US-006 FR-006
  test("none of the six with Linux or Server; each edition gets only its own", () => {
    const names = (id?: EditionId) => Object.keys(setup({ defaultEdition: id }).handlers).sort();
    expect(names("linux")).toEqual([]);
    expect(names("server")).toEqual([]);
    expect(names("remote")).toEqual(["edition_ecosystem", "edition_skills", "remote_tailscale"]);
    expect(names("macos")).toEqual(["edition_ecosystem", "edition_skills"]);
    expect(names("windows")).toEqual(["edition_ecosystem", "edition_skills", "wsl_distro"]);
    expect(names("wsl")).toEqual(["wsl_distro"]);
    expect(names("omarchy")).toEqual(["edition_ecosystem", "edition_skills", "omarchy_pack", "omarchy_qemu"]);
    // Without an edition at startup, all six register and each call checks the edition.
    expect(names(undefined)).toEqual([...SIX].sort());
    expect(setup().catalog.tools.map(t => t.name)).toEqual(SIX);
  });
});

describe("wsl_distro", () => {
  // SPECSFY: SPEC-0023 AC-017 US-006 FR-006 NFR-001
  test("writes start from the real --dry-run of the WSL edition, also from the Windows edition", async () => {
    const { calls, call } = setup({ defaultEdition: "windows" });
    const r = await call("wsl_distro", { operation: { action: "install", name: "Debian" } });
    expect(r).toMatchObject({ ok: true, edition: "windows", dryRun: true });
    expect(calls.at(-1)).toEqual(["wsl", "distro", "install", "Debian", "--dry-run"]);
    await call("wsl_distro", { operation: { action: "provision", name: "Debian", user: "ana", ssh_key: "C:\\Users\\ana\\.ssh\\id_ed25519.pub" } });
    expect(calls.at(-1)).toEqual(["wsl", "distro", "provision", "Debian", "--user=ana", "--ssh-key=C:\\Users\\ana\\.ssh\\id_ed25519.pub", "--dry-run"]);
    await call("wsl_distro", { operation: { action: "doctor" } });
    expect(calls.at(-1)).toEqual(["wsl", "doctor"]);
  });

  // SPECSFY: SPEC-0023 AC-017 US-006 FR-006 NFR-001
  test("applying needs confirm, and removing needs confirm_name equal to the name", async () => {
    const { calls, call } = setup({ defaultEdition: "wsl" });
    expect(await call("wsl_distro", { operation: { action: "install", name: "Debian", dry_run: false } })).toMatchObject({ ok: false, exitCode: 2 });
    expect(await call("wsl_distro", { operation: { action: "remove", name: "Debian", dry_run: false, confirm: true } })).toMatchObject({ ok: false, exitCode: 2 });
    expect(await call("wsl_distro", { operation: { action: "remove", name: "Debian", confirm_name: "debian", dry_run: false, confirm: true } })).toMatchObject({ ok: false, exitCode: 2 });
    expect(calls).toHaveLength(0);
    await call("wsl_distro", { operation: { action: "remove", name: "Debian" } });
    expect(calls.at(-1)).toEqual(["wsl", "distro", "remove", "Debian", "--confirm=Debian", "--dry-run"]);
    expect(await call("wsl_distro", { operation: { action: "remove", name: "Debian", confirm_name: "Debian", dry_run: false, confirm: true } })).toMatchObject({ ok: true, dryRun: false });
    expect(calls.at(-1)).toEqual(["wsl", "distro", "remove", "Debian", "--confirm=Debian"]);
  });

  test("actions without --dry-run return a plan in the common format and run nothing", async () => {
    const { calls, call } = setup({ defaultEdition: "wsl" });
    const r = await call("wsl_distro", { operation: { action: "export", name: "Debian", file: "D:\\backup\\debian.tar" } });
    expect(calls).toHaveLength(0);
    expect(r.data).toMatchObject({ dryRun: true, provider: "wsl", action: "distro export", target: "Debian",
      steps: [{ id: "run", argv: ["setupvibe", "wsl", "distro", "export", "Debian", "D:\\backup\\debian.tar"] }] });
  });

  test("every plan follows the dry-run flag of VIRTUAL_ACTIONS", () => {
    const wsl = { doctor: { action: "doctor" }, init: { action: "init" }, "distro list": { action: "list" }, "distro install": { action: "install", name: "D" },
      "distro status": { action: "status", name: "D" }, "distro start": { action: "start", name: "D" }, "distro stop": { action: "stop", name: "D" },
      "distro provision": { action: "provision", name: "D", user: "ana" }, "distro export": { action: "export", name: "D", file: "D:\\a.tar" },
      "distro import": { action: "import", name: "D", file: "D:\\a.tar", dir: "D:\\d" }, "distro remove": { action: "remove", name: "D" } };
    for (const [path, op] of Object.entries(wsl)) expect([path, wslPlan(op as never).dryRun]).toEqual([path, VIRTUAL_ACTIONS.wsl[path]!.dryRun === true]);
    const qemu = { doctor: { action: "doctor" }, init: { action: "init" }, "iso list": { action: "iso_list" }, "iso fetch": { action: "iso_fetch" },
      "vm list": { action: "vm_list" }, "vm status": { action: "status", name: "v" }, "vm create": { action: "create", name: "v" },
      "vm start": { action: "start", name: "v" }, "vm stop": { action: "stop", name: "v" }, "vm eject": { action: "eject", name: "v" },
      "vm provision": { action: "provision", name: "v", user: "ana" }, "vm rekey": { action: "rekey", name: "v", host_key_file: "/k.pub" }, "vm remove": { action: "remove", name: "v" } };
    for (const [path, op] of Object.entries(qemu)) expect([path, qemuPlan(op as never).dryRun]).toEqual([path, VIRTUAL_ACTIONS.qemu[path]!.dryRun === true]);
    // The shell and the console need a terminal and stay out of MCP.
    expect(Object.keys(VIRTUAL_ACTIONS.wsl).filter(k => !(k in wsl))).toEqual(["distro shell"]);
    expect(Object.keys(VIRTUAL_ACTIONS.qemu).filter(k => !(k in qemu))).toEqual(["vm console"]);
  });

  test("failures return the message without details, which may carry guest diagnostics", async () => {
    const { call } = setup({ defaultEdition: "wsl", reply: () => ({ exitCode: 3, envelope: { ok: false, error: { code: 3, message: "Check cat in the guest.", details: { diagnostic: "secret" } } } }) });
    const r = await call("wsl_distro", { operation: { action: "provision", name: "Debian", user: "ana" } });
    expect(r).toMatchObject({ ok: false, exitCode: 3, error: { name: "CONFIG", message: "Check cat in the guest." } });
    expect(JSON.stringify(r)).not.toContain("secret");
  });
});

describe("omarchy_qemu", () => {
  test("create and remove pass their options; remove keeps the disk unless asked", async () => {
    const { calls, call } = setup({ defaultEdition: "omarchy" });
    await call("omarchy_qemu", { operation: { action: "create", name: "dev", memory_mib: 4096, disk_gib: 30, cpus: 2, ssh_port: 2222 } });
    expect(calls.at(-1)).toEqual(["omarchy", "qemu", "vm", "create", "dev", "--cpus=2", "--memory=4096M", "--disk=30G", "--ssh-port=2222", "--dry-run"]);
    await call("omarchy_qemu", { operation: { action: "iso_fetch" } });
    expect(calls.at(-1)).toEqual(["omarchy", "qemu", "iso", "fetch", "debian", "--dry-run"]);
    expect(await call("omarchy_qemu", { operation: { action: "remove", name: "dev", confirm_name: "other", dry_run: false, confirm: true } })).toMatchObject({ exitCode: 2 });
    await call("omarchy_qemu", { operation: { action: "remove", name: "dev", confirm_name: "dev", delete_disk: true, dry_run: false, confirm: true } });
    expect(calls.at(-1)).toEqual(["omarchy", "qemu", "vm", "remove", "dev", "--confirm=dev", "--delete-disk"]);
    await call("omarchy_qemu", { operation: { action: "vm_list" } });
    expect(calls.at(-1)).toEqual(["omarchy", "qemu", "vm", "list"]);
  });

  // SPECSFY: SPEC-0023 AC-018 US-006 FR-006
  test("invalid names, unknown keys and an edition outside the tool are refused before the CLI", async () => {
    const { calls, call } = setup({ resolved: "remote" });
    expect(await call("omarchy_qemu", { operation: { action: "status", name: "../etc" } })).toMatchObject({ exitCode: 2 });
    expect(await call("omarchy_qemu", { operation: { action: "vm_list", extra: true } })).toMatchObject({ exitCode: 2 });
    expect(await call("omarchy_qemu", { operation: { action: "vm_list" } })).toMatchObject({ ok: false, exitCode: 2, edition: "remote" });
    expect(calls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0023 AC-018 US-006 FR-006
  test("a host refusal, such as Windows Server, comes out with 11 before the CLI", async () => {
    const { calls, call } = setup({ defaultEdition: "windows", refusal: "Windows Server is not supported." });
    expect(await call("wsl_distro", { operation: { action: "list" } })).toMatchObject({ ok: false, exitCode: 11, error: { message: "Windows Server is not supported." } });
    expect(calls).toHaveLength(0);
  });
});

describe("omarchy_pack, edition_skills and edition_ecosystem", () => {
  test("the pack uses its own --dry-run and keeps the blocked plan of a failure", async () => {
    const blocked = { blocked: true, steps: [{ id: "theme", stage: "conflict" }] };
    const { calls, call } = setup({ defaultEdition: "omarchy", reply: args => args.includes("--backup-existing") ? { exitCode: 3, envelope: { ok: false, error: { code: 3, message: "blocked" }, data: blocked } } : { exitCode: 0, envelope: { ok: true, data: {} } } });
    await call("omarchy_pack", { operation: { action: "remove", components: ["theme"] } });
    expect(calls.at(-1)).toEqual(["omarchy", "pack", "remove", "promovaweb", "--component=theme", "--dry-run"]);
    const r = await call("omarchy_pack", { operation: { action: "install", backup_existing: true } });
    expect(r).toMatchObject({ ok: false, exitCode: 3, data: blocked });
    await call("omarchy_pack", { operation: { action: "show" } });
    expect(calls.at(-1)).toEqual(["omarchy", "pack", "show", "promovaweb"]);
    expect(await call("omarchy_pack", { operation: { action: "install", components: ["nope"] } })).toMatchObject({ exitCode: 2 });
  });

  test("skills go by agent and scope; list has no dry run and writes do", async () => {
    const { calls, call } = setup({ defaultEdition: "remote" });
    await call("edition_skills", { operation: { action: "list" } });
    expect(calls.at(-1)).toEqual(["remote", "skill", "list", "--agent=codex", "--scope=project"]);
    await call("edition_skills", { operation: { action: "install", id: "promovaweb", agent: "claude-code", scope: "user" } });
    expect(calls.at(-1)).toEqual(["remote", "skill", "install", "promovaweb", "--agent=claude-code", "--scope=user", "--dry-run"]);
    expect(await call("edition_skills", { operation: { action: "install", id: "not-in-catalog" } })).toMatchObject({ exitCode: 2 });
  });

  test("the ecosystem lists the catalog and installs only catalog IDs", async () => {
    const { calls, call } = setup({ defaultEdition: "macos" });
    await call("edition_ecosystem", { operation: { action: "list" } });
    expect(calls.at(-1)).toEqual(["macos", "list", "--category=promovaweb"]);
    await call("edition_ecosystem", { operation: { action: "install", id: "specsfy", dry_run: false, confirm: true } });
    expect(calls.at(-1)).toEqual(["macos", "install", "specsfy"]);
    expect(await call("edition_ecosystem", { operation: { action: "install", id: "go" } })).toMatchObject({ exitCode: 2 });
  });
});

describe("remote_tailscale", () => {
  test("serve routes leave without proxies or credentials; serve writes start from a dry run", async () => {
    const status = { installed: true, state: "Running", health: ["warn"], serve: ["https://dev.ts.net/app → http://127.0.0.1:3000", "https://u:p@dev.ts.net → x", "free text"] };
    const { calls, call } = setup({ defaultEdition: "remote", reply: args => ({ exitCode: 0, envelope: { ok: true, data: args.includes("status") ? status : { argv: args } } }) });
    expect((await call("remote_tailscale", { operation: { action: "status" } })).data).toEqual({ installed: true, state: "Running", healthCount: 1, serve: ["https://dev.ts.net/app"] });
    await call("remote_tailscale", { operation: { action: "serve_add", port: 3000 } });
    expect(calls.at(-1)).toEqual(["remote", "tailscale", "serve", "add", "--path=/", "--port=3000", "--dry-run"]);
    await call("remote_tailscale", { operation: { action: "serve_remove", path: "/app", http: true, dry_run: false, confirm: true } });
    expect(calls.at(-1)).toEqual(["remote", "tailscale", "serve", "remove", "--path=/app", "--http"]);
    expect(publicRoutes(["service svc-a", "https://h.ts.net → x (Funnel)"])).toEqual(["service svc-a", "https://h.ts.net/ (Funnel)"]);
  });
});

describe("edition tools in the main registry (registry)", () => {
  const { registerSetupVibeTools, editionInput } = require("../mcp/tools.ts") as typeof import("../mcp/tools.ts");
  type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown>; isError?: boolean }>;
  function registry(defaultEdition: string) {
    const handlers: Record<string, Handler> = {}, calls: string[][] = [];
    const resources: Record<string, (uri: URL) => Promise<{ contents: Array<{ text: string }> }>> = {};
    const server = {
      registerTool: (name: string, _def: unknown, handler: Handler) => void (handlers[name] = handler),
      registerResource: (name: string, _uri: string, _meta: unknown, read: (uri: URL) => Promise<{ contents: Array<{ text: string }> }>) => void (resources[name] = read),
    };
    const catalog = { tools: [] as Array<{ name: string; description: string }>, resources: [] as Array<{ uri: string; name: string; description: string }> };
    registerSetupVibeTools({ server, catalog, defaultEdition } as never, async (args) => { calls.push(args); return { exitCode: 0, envelope: { ok: true, data: {} } }; });
    return { handlers, calls, resources, catalog };
  }

  // SPECSFY: SPEC-0011 AC-011 US-004 FR-004
  // SPECSFY: SPEC-0016 AC-015 US-005 FR-005
  // SPECSFY: SPEC-0026 AC-006 US-002 FR-002 NFR-001
  test("the edition field no longer names Desktop as the Windows and macOS default", () => {
    expect(editionInput.description).toContain("native edition");
    expect(editionInput.description).not.toContain("Desktop on Windows");
  });

  // SPECSFY: SPEC-0016 AC-015 US-005 FR-005
  test("Omarchy and WSL list their edition tools next to the common ones", () => {
    expect(Object.keys(registry("omarchy").handlers)).toEqual(expect.arrayContaining(["omarchy_qemu", "omarchy_pack", "edition_skills", "edition_ecosystem", "health"]));
    const wsl = registry("wsl").handlers;
    expect(Object.keys(wsl)).toContain("wsl_distro");
    expect(Object.keys(wsl)).not.toContain("edition_skills");
  });

  test("health in the WSL edition is the WSL doctor; outside Windows the edition is refused before the CLI", async () => {
    const { handlers, calls } = registry("wsl");
    const r = await handlers.health!({});
    if (process.platform === "win32" && detectSystem(["windows"]).windowsProduct === "WinNT") expect(calls.at(-1)).toEqual(["wsl", "doctor"]);
    else { expect(r.structuredContent.exitCode).toBe(11); expect(calls).toHaveLength(0); }
  });

  test("the selection resource reads the state of the server edition", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-mcp-selection-"));
    const previous = process.env[HOME_VARIABLE];
    process.env[HOME_VARIABLE] = home;
    try {
      mkdirSync(join(home, "editions", "wsl"), { recursive: true });
      writeFileSync(join(home, "selection.json"), '{"schemaVersion":1,"items":[{"id":"node"}]}');
      writeFileSync(join(home, "editions", "wsl", "selection.json"), '{"schemaVersion":1,"items":[{"id":"wsl"}]}');
      const read = async (id: string) => JSON.parse((await registry(id).resources.selection!(new URL("setupvibe://selection"))).contents[0]!.text);
      expect(await read("wsl")).toMatchObject({ items: [{ id: "wsl" }] });
      expect(await withEdition("omarchy", () => read("omarchy"))).toMatchObject({ items: [{ id: "node" }] });
    } finally {
      if (previous === undefined) delete process.env[HOME_VARIABLE]; else process.env[HOME_VARIABLE] = previous;
      rmSync(home, { recursive: true, force: true });
    }
  });
});
