/** SetupVibe MCP tools and mcp install (spec section 13). */
import "../../linux/src/edition.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { HOME_VARIABLE } from "../core/config/paths";
import { detectSystem } from "../system/detect";
import { lastEnvelope } from "../mcp/tools";
import { findAgent, mcpInstallPlan, mergeOpenCodeConfig, serverCommand } from "../commands/mcp-install";
import { describeCmd } from "../exec/runner";

describe("helpers", () => {
  // SPECSFY: SPEC-0008 AC-005 US-002 FR-002
  test("the last envelope wins over NDJSON events", () => {
    const out = `{"time":"t","action":"install","status":"ok"}\n{"ok":true,"command":"setupvibe install","data":{"x":1}}\n`;
    expect(lastEnvelope(out)).toEqual({ ok: true, command: "setupvibe install", data: { x: 1 } } as never);
    expect(lastEnvelope('{\n  "ok": false,\n  "error": "e"\n}')).toEqual({ ok: false, error: "e" } as never);
    expect(lastEnvelope("garbage")).toBeUndefined();
  });

  // SPECSFY: SPEC-0008 AC-011 US-004 FR-004
  test("server command for compiled and source runs", () => {
    expect(serverCommand(["/usr/local/bin/setupvibe"], "setupvibe", "linux")).toEqual(["/usr/local/bin/setupvibe", "linux", "mcp"]);
    expect(serverCommand(["/usr/bin/bun", "/repo/linux/src/main.ts"], "setupvibe", "linux")).toEqual(["setupvibe", "linux", "mcp"]);
  });

  // SPECSFY: SPEC-0008 AC-010 US-004 FR-004
  test("OpenCode config keeps other servers and settings", () => {
    const merged = mergeOpenCodeConfig({ theme: "x", mcp: { other: { type: "remote" } } }, ["setupvibe", "mcp"]);
    expect(merged).toEqual({ theme: "x", mcp: { other: { type: "remote" }, setupvibe: { type: "local", command: ["setupvibe", "mcp"], enabled: true } } });
  });

  // SPECSFY: SPEC-0008 AC-010 US-004 FR-004
  test("only installed agents get a step, each skipped when already configured", () => {
    const plan = mcpInstallPlan({ claude: "/home/test/.local/bin/claude", opencode: "/usr/bin/opencode" }, ["setupvibe", "mcp"], "/home/test");
    expect(plan.steps.map((s) => s.id)).toEqual(["claude-code", "opencode"]);
    expect(plan.skipped).toEqual(["codex"]);
    expect(describeCmd(plan.steps[0]!.commands[0]!)).toBe("/home/test/.local/bin/claude mcp add --scope user setupvibe -- setupvibe mcp");
    expect(describeCmd(plan.steps[0]!.skipIf!)).toBe("/home/test/.local/bin/claude mcp get setupvibe");
  });

  // SPECSFY: SPEC-0008 AC-011 US-004 FR-004
  test("agents are found in ~/.local/bin even outside PATH", () => {
    const home = mkdtempSync(join(tmpdir(), "sv-agent-"));
    mkdirSync(join(home, ".local", "bin"), { recursive: true });
    const executable = join(home, ".local", "bin", process.platform === "win32" ? "claude.exe" : "claude");
    writeFileSync(executable, "#!/bin/sh\n", { mode: 0o755 });
    expect(findAgent("claude", home, join(home, "empty"))).toBe(executable);
    expect(findAgent("not-an-agent-xyz", home, join(home, "empty"))).toBeUndefined();
    rmSync(home, { recursive: true, force: true });
  });
});

describe("tools over stdio", () => {
  let dir: string;
  let client: Client;
  const root = join(import.meta.dir, "../..");

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-mcp-"));
    client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(
      new StdioClientTransport({
        command: "bun",
        args: ["run", "linux/src/main.ts", "mcp"],
        cwd: root,
        env: { ...(process.env as Record<string, string>), [HOME_VARIABLE]: dir },
        stderr: "pipe",
      }),
    );
  });
  afterAll(async () => {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  });

  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const r = await client.callTool({ name, arguments: args });
    return { isError: Boolean(r.isError), data: r.structuredContent as { exitCode: number; ok: boolean; data?: Record<string, unknown>; error?: unknown; findings?: unknown[] } };
  };

  // SPECSFY: SPEC-0008 AC-001 US-001 FR-001
  test("the SetupVibe tools are registered", async () => {
    const names = (await client.listTools()).tools.map((t) => t.name);
    for (const n of ["system", "list", "check", "install", "remove", "update", "health"]) expect(names).toContain(n);
  });

  // SPECSFY: SPEC-0008 AC-004 US-002 FR-002
  test("list returns the inventory", async () => {
    const r = await call("list", { category: "ai" });
    expect(r.isError).toBe(false);
    expect((r.data.data!.items as { id: string }[]).map((i) => i.id)).toContain("claude-code");
  });

  // SPECSFY: SPEC-0008 AC-007 US-003 FR-003 NFR-001
  test("install defaults to a dry run and needs init", async () => {
    const r = await call("install", { items: ["go"] });
    expect(r.data.exitCode).toBe(3);
  });

  // SPECSFY: SPEC-0008 AC-008 US-003 FR-003 NFR-001
  test("a real removal needs confirm", async () => {
    const r = await call("remove", { items: ["go"], dry_run: false });
    expect(r.isError).toBe(true);
    expect(String(r.data.error)).toContain("confirm: true");
  });

  // SPECSFY: SPEC-0008 AC-005 US-002 FR-002
  test("health reports pending init", async () => {
    const r = await call("health");
    expect(r.data.ok).toBe(false);
    expect(JSON.stringify(r.data.findings)).toContain("setupvibe init");
  });
});

// SPECSFY: SPEC-0008 AC-012 US-004 FR-004
// SPECSFY: SPEC-0016 AC-013 AC-014 US-005 FR-005
test("unified MCP reads the saved edition and keeps per-request overrides independent", async () => {
  const home = mkdtempSync(join(tmpdir(), "sv-mcp-edition-"));
  const client = new Client({ name: "test", version: "0.0.0" });
  try {
    await client.connect(new StdioClientTransport({
      command: "bun",
      args: [join(import.meta.dir, "../..", "main.ts"), "mcp"],
      env: { ...(process.env as Record<string, string>), [HOME_VARIABLE]: home },
      stderr: "pipe",
    }));
    // Without a saved edition, Windows and macOS fall back to their native edition; Linux has none.
    const initial = await client.callTool({ name: "list", arguments: {} });
    if (process.platform === "win32" && detectSystem(["windows"]).windowsProduct !== "WinNT") {
      expect(initial).toMatchObject({ isError: true, structuredContent: { exitCode: 11 } });
    } else if (process.platform === "darwin" || process.platform === "win32") {
      expect(initial).toMatchObject({ isError: false, structuredContent: { exitCode: 0 } });
      const about = await client.callTool({ name: "about", arguments: {} });
      expect(about.structuredContent).toMatchObject({ edition: process.platform === "darwin" ? "macos" : "windows" });
    } else expect(initial).toMatchObject({ isError: true, structuredContent: { exitCode: 15 } });
    writeFileSync(join(home, "edition.json"), '{"schemaVersion":1,"edition":"linux"}\n');
    const [saved, explicit] = await Promise.all([
      client.callTool({ name: "about", arguments: {} }),
      client.callTool({ name: "about", arguments: { edition: "omarchy" } }),
    ]);
    expect(saved.structuredContent).toMatchObject({ edition: "linux" });
    expect(explicit.structuredContent).toMatchObject({ edition: "omarchy" });
    const invalid = await client.callTool({ name: "check", arguments: { edition: "omarchy" } });
    if (process.platform !== "linux" || !existsSync("/usr/share/omarchy")) {
      expect(invalid).toMatchObject({ isError: true, structuredContent: { exitCode: 11 } });
    }
  } finally {
    await client.close();
    rmSync(home, { recursive: true, force: true });
  }
});

describe("tool handlers (task 16)", () => {
  const { registerSetupVibeTools } = require("../mcp/tools") as typeof import("../mcp/tools");
  type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown>; isError?: boolean }>;
  const handlers: Record<string, Handler> = {};
  const calls: string[][] = [];
  const resources: Record<string, (uri: URL) => Promise<{ contents: Array<{ text: string }> }>> = {};
  const server = {
    registerTool: (name: string, _def: unknown, handler: Handler) => void (handlers[name] = handler),
    registerResource: (name: string, _uri: string, _meta: unknown, read: (uri: URL) => Promise<{ contents: Array<{ text: string }> }>) => void (resources[name] = read),
  };
  const catalog = { tools: [] as Array<{ name: string; description: string }>, resources: [] as Array<{ uri: string; name: string; description: string }> };
  registerSetupVibeTools({ server, catalog, defaultEdition: "linux" } as never, async (args) => {
    calls.push(args);
    return { exitCode: 0, envelope: { ok: true, data: { args } } };
  });

  // SPECSFY: SPEC-0008 AC-001 US-001 FR-001
  // SPECSFY: SPEC-0013 AC-008 US-003 FR-003
  test("every tool is registered and listed in the catalog", () => {
    expect(Object.keys(handlers).sort()).toEqual([
      "ansible_action", "ansible_projects", "bundle_install", "bundles", "check",
      "docker_container_remove", "docker_container_restart", "docker_container_start", "docker_container_stop", "docker_containers",
      "docker_image_remove", "docker_images", "docker_info", "docker_log_history_enable", "docker_log_history_read", "docker_log_history_sources", "docker_logs",
      "docker_network_remove", "docker_networks",
      "docker_service_remove", "docker_service_restart", "docker_service_scale", "docker_services",
      "docker_stack_adopt", "docker_stack_candidates", "docker_stack_deploy", "docker_stack_graph", "docker_stack_release", "docker_stack_remove", "docker_stack_save", "docker_stack_show", "docker_stacks",
      "docker_swarm", "docker_swarm_action",
      "docker_volume_remove", "docker_volumes",
      "doctor", "health", "init", "install", "item", "language_set", "language_versions", "languages", "list", "logs", "machine", "machines", "machines_action", "migrate", "migration_status",
      "proxmox_access", "proxmox_access_action", "proxmox_backup_action", "proxmox_backup_job_action", "proxmox_backup_jobs", "proxmox_backup_restore", "proxmox_backup_uncovered", "proxmox_backup_update", "proxmox_backups", "proxmox_bridges", "proxmox_cluster", "proxmox_cluster_action", "proxmox_connection_add", "proxmox_connection_edit", "proxmox_connection_remove", "proxmox_connection_test", "proxmox_connections", "proxmox_console", "proxmox_disks", "proxmox_disks_action", "proxmox_files", "proxmox_files_action", "proxmox_firewall", "proxmox_firewall_action", "proxmox_groups", "proxmox_groups_action", "proxmox_guest", "proxmox_guest_action", "proxmox_guest_boot", "proxmox_guest_clone", "proxmox_guest_cloudinit", "proxmox_guest_cloudinit_action", "proxmox_guest_config", "proxmox_guest_create", "proxmox_guest_disk", "proxmox_guest_media", "proxmox_guest_migrate", "proxmox_guest_nic", "proxmox_guest_remove", "proxmox_guests", "proxmox_image_catalog", "proxmox_image_manage", "proxmox_images", "proxmox_metrics", "proxmox_network", "proxmox_network_action", "proxmox_node", "proxmox_node_action", "proxmox_nodes", "proxmox_snapshot_action", "proxmox_snapshots", "proxmox_storage", "proxmox_storage_action", "proxmox_storage_config",
      "remove", "report", "system", "tailscale", "tailscale_manage", "tailscale_network", "tailscale_network_action", "update", "upgrade",
    ]);
    // Spec 0049: tailscale_manage joins the four editions with the service.
    // Spec 0051: bundles and bundle_install.
    // Spec 0052: item, the sheet of one inventory item.
    // Spec 0068: upgrade, self-updater from root SEMVER.
    // Spec 0087: 17 docker_* tools for parity across CLI, TUI, web and MCP.
    // Spec 0088 + 0089: 9 docker_stack* tools for Swarm stack parity (export removed).
    // Spec 0090: 9 proxmox_* tools.
    // Spec 0091: 4 more, for snapshots, clone and removal.
    // Spec 0092: 4 more, for backups, restore and migration.
    // Spec 0093: 4 more, for the backup jobs and the change of a backup.
    // Spec 0094: 4 more, for images, bridges, creation and configuration.
    // Spec 0095: 4 more, for the template catalog, the images, the disks and the network cards.
    // Spec 0096: 2 more, for the media of the CD drive and the boot order.
    // Spec 0097: 2 more, for the read and the changes of the cloud-init.
    // Spec 0098: 1 more, for the address of the consoles.
    // Spec 0099: 2 more, for the read and the changes of the network of a node.
    // Spec 0100: 2 more, for the read and the changes of the defined storages.
    // Spec 0101: 2 more, for the read and the changes of the access control.
    // Spec 0102: 2 more, for the read and the changes of the firewall.
    // Spec 0104: 2 more, for the read and the changes of the files of the storages.
    // Spec 0105: 2 more, for the read and the changes of the physical disks, without what erases data.
    // Spec 0106: 2 more, for the read and the changes of a node, without its power.
    // Spec 0107: 1 more, for the history of use, which only reads.
    // Spec 0108: 2 more, for the reads and the changes of the pools, the tags and the groups, without what takes several machines down.
    // Spec 0109: 2 more, for the reads and the changes of the Ansible projects.
    // Spec 0115: 3 more, for the sources, the read and turning on the local log history, without turning it off or clearing it.
    // Spec 0120: 1 more, to edit a connection, only its token and the check of the certificate.
    // Spec 0117: 2 more, for the reads of the one Tailscale credential and the approval of a machine.
    // Spec 0118: 2 more, for managed SSH machines reads, live status and Tailscale install.
    expect(catalog.tools.length).toBe(114);
    expect(catalog.resources.map((r) => r.name)).toEqual(["inventory", "selection"]);
  });

  // SPECSFY: SPEC-0008 AC-007 US-003 FR-003 NFR-001
  test("install with external passes the tool and its version", async () => {
    await handlers.install!({ items: ["terraform@1.13.4"], dry_run: true, force: false, external: true });
    expect(calls.at(-1)).toEqual(["linux", "install", "--external", "terraform@1.13.4", "--dry-run"]);
  });

  // SPECSFY: SPEC-0008 AC-009 US-003 FR-003 NFR-001
  test("doctor, report and init run the CLI; init and migrate default to a dry run", async () => {
    await handlers.doctor!({});
    await handlers.report!({});
    await handlers.init!({ dry_run: true });
    await handlers.migrate!({ dry_run: true, confirm: false });
    expect(calls.slice(-4)).toEqual([["linux", "doctor"], ["linux", "report"], ["linux", "init", "--dry-run"], ["linux", "migrate", "--dry-run"]]);
  });

  // SPECSFY: SPEC-0008 AC-008 US-003 FR-003 NFR-001
  // SPECSFY: SPEC-0012 AC-006 US-002 FR-002
  test("a real migrate needs confirm: true and passes the leftovers to remove", async () => {
    const refused = await handlers.migrate!({ dry_run: false, confirm: false });
    expect(refused.isError).toBe(true);
    await handlers.migrate!({ dry_run: false, confirm: true, remove_legacy: ["go", "rbenv"] });
    expect(calls.at(-1)).toEqual(["linux", "migrate", "--remove-legacy", "go,rbenv"]);
  });

  // SPECSFY: SPEC-0002 AC-012 US-004 FR-004
  // SPECSFY: SPEC-0008 AC-006 US-002 FR-002
  test("logs lists the runs and refuses an unknown one; the resources return JSON", async () => {
    const r = await handlers.logs!({});
    expect(Array.isArray(r.structuredContent.runs)).toBe(true);
    const unknown = await handlers.logs!({ run: "no-such-run.log" });
    expect(unknown.isError).toBe(true);
    const inv = JSON.parse((await resources.inventory!(new URL("setupvibe://inventory"))).contents[0]!.text);
    expect(inv.items.length).toBeGreaterThan(10);
    const sel = JSON.parse((await resources.selection!(new URL("setupvibe://selection"))).contents[0]!.text);
    expect(sel).toHaveProperty("items");
  });

  // SPECSFY: SPEC-0008 AC-004 US-002 FR-002
  test("read-only tools pass their filters to the CLI", async () => {
    await handlers.system!({});
    await handlers.list!({ category: "ai" });
    await handlers.check!({ items: ["node"] });
    expect(calls.slice(-3)).toEqual([["linux", "system", "--no-update-check"], ["linux", "list", "--category", "ai"], ["linux", "check", "node"]]);
  });

  // SPECSFY: SPEC-0008 AC-007 US-003 FR-003 NFR-001
  test("install and update default to a dry run; force and dry_run false are passed", async () => {
    await handlers.install!({ items: ["go"], dry_run: true, force: false });
    await handlers.install!({ items: ["go"], dry_run: false, force: true });
    await handlers.update!({ dry_run: true });
    expect(calls.slice(-3)).toEqual([["linux", "install", "go", "--dry-run"], ["linux", "install", "go", "--force"], ["linux", "update", "--dry-run"]]);
  });

  // SPECSFY: SPEC-0008 AC-008 US-003 FR-003 NFR-001
  test("a real removal needs confirm; the dry run does not", async () => {
    const refused = await handlers.remove!({ items: ["go"], dry_run: false, confirm: false, include_native: false });
    expect(refused.isError).toBe(true);
    await handlers.remove!({ items: ["go"], dry_run: true, confirm: false, include_native: true });
    expect(calls.at(-1)).toEqual(["linux", "remove", "go", "--yes", "--dry-run", "--include-native"]);
  });

  // SPECSFY: SPEC-0008 AC-005 US-002 FR-002
  test("health returns the doctor findings without running the CLI", async () => {
    const before = calls.length;
    const r = await handlers.health!({});
    expect(Array.isArray(r.structuredContent.findings)).toBe(true);
    expect(calls.length).toBe(before);
  });
});
