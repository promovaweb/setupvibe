/**
 * Migration screen (spec 0048): the visibility rule, the read of what
 * SetupVibe 1 left on the machine, the API route, the MCP tool, the parity
 * row, the next step and the manuals. Every case reads a SetupVibe 1 home
 * built in a temporary folder (fixtures/v1-home.ts); nothing touches the
 * real HOME or ~/.setupvibe.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { withEdition, type EditionId } from "../core/app/edition";
import { HOME_VARIABLE } from "../core/config/paths";
import { nextStep, overview } from "../overview";
import { insideHome, v1Home, V1_TOKEN, type V1Home } from "./fixtures/v1-home";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api";

// Loaded at run time so a missing module or export fails an assertion, not the import.
const mig = (await import("../legacy/migration.ts").catch(() => ({}))) as {
  migrationAvailable?: (input: { capable: boolean; found: boolean; migrated: boolean }) => boolean;
  migrationReason?: (input: { capable: boolean; found: boolean; migrated: boolean }) => string;
  migrationStatus?: (options?: { home?: string; edition?: EditionId; config?: Record<string, unknown> }) => any;
  migrationDeps?: { home: () => string; exists: (p: string) => boolean };
};
const parity = (await import("../parity.ts")) as unknown as {
  parityRows: (edition: EditionId) => Array<{ tui: string; web: string; owner?: string; actions: Array<{ command?: string[]; route?: string; operation?: boolean; changes: boolean }> }>;
  webCommandAllowed: (edition: EditionId, argv: readonly string[]) => boolean;
};

const ROOT = join(import.meta.dir, "../..");
const fixtures: V1Home[] = [];
const saved = { ...(mig.migrationDeps ?? {}) };
let fx: ApiFixture | undefined;
afterEach(async () => {
  await fx?.stop();
  fx = undefined;
  if (mig.migrationDeps) Object.assign(mig.migrationDeps, saved);
  while (fixtures.length) fixtures.pop()!.remove();
});

/** A SetupVibe 1 home whose reads stay inside it. */
function machine(options: Parameters<typeof v1Home>[0] = {}): V1Home {
  const v1 = v1Home(options);
  fixtures.push(v1);
  if (mig.migrationDeps) {
    mig.migrationDeps.home = () => v1.home;
    mig.migrationDeps.exists = insideHome(v1.home, existsSync);
  }
  return v1;
}

describe("visibility and read", () => {
  // SPECSFY: SPEC-0048 AC-001 US-001 FR-001 NFR-002
  test("AC-001 a migração só é possível com a capacidade, o SetupVibe 1 encontrado e sem migração registrada", () => {
    expect(typeof mig.migrationAvailable).toBe("function");
    const results: string[] = [];
    for (const capable of [true, false])
      for (const found of [true, false])
        for (const migrated of [true, false]) if (mig.migrationAvailable!({ capable, found, migrated })) results.push(`${capable}/${found}/${migrated}`);
    expect(results).toEqual(["true/true/false"]);
    // The TUI, the API and the summary read the same function: the summary of a v1 home says so.
    const v1 = machine();
    expect(mig.migrationStatus!({ home: v1.home, edition: "linux", config: {} }).available).toBe(true);
  });

  // SPECSFY: SPEC-0048 AC-002 US-002 FR-002 NFR-001 NFR-002
  test("AC-002 a leitura mostra o que foi encontrado da v1 sem expor segredo", () => {
    expect(typeof mig.migrationStatus).toBe("function");
    const v1 = machine();
    const s = mig.migrationStatus!({ home: v1.home, edition: "linux", config: {} });
    expect(s.available).toBe(true);
    expect(s.reason).toBe("available");
    expect(s.edition).toBe("linux");
    expect(s.v1.found).toBe(true);
    expect(s.v1.edition).toBe("desktop");
    expect(s.target).toBe("linux");
    expect(s.v1.traces).toContain("~/.zshrc from SetupVibe 1");
    expect(s.files.map((f: { path: string; action: string }) => `${f.path}:${f.action}`)).toEqual(["~/.zshrc:convert", "~/.tmux.conf:convert", "~/.setupvibe/bin/ssh_copy_id:shortcut"]);
    expect(s.files[0].moved).toBe(2);
    expect(s.moved.zshrc).toContain("export GITHUB_TOKEN=****");
    expect(s.duplicates.map((d: { id: string; removable: boolean }) => `${d.id}:${d.removable}`)).toEqual(["go:true", "rbenv:true"]);
    expect(s.command).toBe("setupvibe linux migrate");
    const text = JSON.stringify(s);
    expect(text).not.toContain(V1_TOKEN);
    // Paths inside the home are written with ~, never with the folder of the person.
    expect(text).not.toContain(v1.home);
  });

  // SPECSFY: SPEC-0048 AC-003 US-001 FR-001 FR-002
  test("AC-003 sem migração possível a leitura diz o motivo", () => {
    expect(typeof mig.migrationStatus).toBe("function");
    const empty = machine({ empty: true });
    const none = mig.migrationStatus!({ home: empty.home, edition: "linux", config: {} });
    expect([none.available, none.reason]).toEqual([false, "not-found"]);
    const v1 = machine();
    const done = mig.migrationStatus!({ home: v1.home, edition: "linux", config: { migratedFromV1: { at: "2026-12-08T10:00:00.000Z", edition: "desktop" } } });
    expect([done.available, done.reason]).toEqual([false, "migrated"]);
    expect(done.migrated).toEqual({ at: "2026-12-08T10:00:00.000Z", edition: "desktop" });
    const omarchy = mig.migrationStatus!({ home: v1.home, edition: "omarchy", config: {} });
    expect([omarchy.available, omarchy.reason]).toEqual([false, "no-capability"]);
    expect(mig.migrationReason!({ capable: false, found: false, migrated: true })).toBe("no-capability");
  });
});

describe("service, MCP and parity", () => {
  // SPECSFY: SPEC-0048 AC-004 US-002 FR-002 FR-003 FR-008 NFR-001
  test("AC-004 a API serve a leitura da Migração", async () => {
    expect(mig.migrationDeps).toBeDefined();
    fx = await startApiFixture({ edition: "linux" });
    const v1 = machine({ home: fx.home });
    const reply = await fx.call("GET", "/api/v1/migration");
    expect(reply.status).toBe(200);
    expect(reply.json.ok).toBe(true);
    const direct = withEdition("linux", () => mig.migrationStatus!({ home: v1.home, edition: "linux" }));
    expect(reply.json.data).toEqual(direct);
    expect(reply.text).not.toContain(V1_TOKEN);
    const anonymous = await fx.call("GET", "/api/v1/migration", { auth: "none" });
    expect(anonymous.status).toBe(401);
    const openapi = await fx.call("GET", "/api/v1/openapi.json");
    expect(Object.keys(openapi.json.paths)).toContain("/api/v1/migration");
  });

  // SPECSFY: SPEC-0048 AC-005 US-002 FR-003 FR-008
  test("AC-005 a tool migration_status do MCP devolve a mesma leitura", async () => {
    const v1 = machine();
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(new StdioClientTransport({ command: "bun", args: ["run", "linux/src/main.ts", "mcp"], cwd: ROOT, env: { ...(process.env as Record<string, string>), HOME: v1.home, [HOME_VARIABLE]: v1.data }, stderr: "pipe" }));
    try {
      const tool = (await client.listTools()).tools.find((t) => t.name === "migration_status");
      expect(tool?.annotations?.readOnlyHint).toBe(true);
      const r = await client.callTool({ name: "migration_status", arguments: {} });
      const data = r.structuredContent as Record<string, any>;
      expect(r.isError).toBeFalsy();
      expect([data.available, data.reason]).toEqual([true, "available"]);
      expect(data.v1.found).toBe(true);
      expect(JSON.stringify(data)).not.toContain(V1_TOKEN);
    } finally {
      await client.close();
    }
    const manual = readFileSync(join(ROOT, "linux/docs/mcp.md"), "utf8");
    expect(manual).toContain("migration_status");
  }, 30_000);

  // SPECSFY: SPEC-0048 AC-006 US-003 FR-003 FR-006 NFR-001
  test("AC-006 a paridade registra a Migração e a operação migrate", () => {
    for (const edition of ["remote", "server", "linux"] as EditionId[]) {
      const row = parity.parityRows(edition).find((r) => r.tui === "migrate");
      expect(row?.web, edition).toBe("/migrate");
      expect(row?.actions.some((a) => a.route === "GET /api/v1/migration")).toBe(true);
      expect(row?.actions.some((a) => a.command?.join(" ") === "migrate" && a.operation && a.changes)).toBe(true);
      expect(parity.webCommandAllowed(edition, ["migrate"])).toBe(true);
      expect(parity.webCommandAllowed(edition, ["migrate", "--remove-legacy", "go,rbenv"])).toBe(true);
      expect(parity.webCommandAllowed(edition, ["self", "uninstall"])).toBe(false);
    }
    expect(parity.parityRows("omarchy").some((r) => r.tui === "migrate")).toBe(false);
  });
});

describe("next step and manuals", () => {
  // SPECSFY: SPEC-0048 AC-018 US-004 FR-001 FR-007
  test("AC-018 o próximo passo aponta para a Migração enquanto ela é possível", () => {
    const base = { hasInventory: true, virtual: undefined, v1Pending: true, initOk: false, failed: 2, outdated: 0, done: 5 };
    expect(nextStep(base)).toEqual({ key: "overview.nextMigrate", target: "migrate" });
    const v1 = machine();
    const before = [process.env.HOME, process.env[HOME_VARIABLE]];
    process.env.HOME = v1.home;
    process.env[HOME_VARIABLE] = v1.data;
    try {
      expect(withEdition("linux", () => overview().next)).toEqual({ key: "overview.nextMigrate", target: "migrate" });
      // Omarchy has no migrate command: the next step does not talk about it.
      expect(withEdition("omarchy", () => overview().next.target)).not.toBe("migrate");
      v1.markMigrated();
      expect(withEdition("linux", () => overview().next.key)).not.toBe("overview.nextMigrate");
    } finally {
      [["HOME", before[0]], [HOME_VARIABLE, before[1]]].forEach(([key, value]) => (value === undefined ? delete process.env[key!] : (process.env[key!] = value)));
    }
  });

  // SPECSFY: SPEC-0048 AC-019 US-003 FR-008 NFR-003
  test("AC-019 a documentação cobre a tela, a rota, a tool e a tecla", () => {
    const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
    for (const dir of ["linux/docs", "server/docs", "remote/docs", "platforms/macos/docs", "platforms/windows/docs"]) {
      expect(read(`${dir}/tui.md`), dir).toContain("Migração");
      expect(read(`${dir}/tui.md`), dir).toContain("`M`");
      expect(read(`${dir}/en/tui.md`), dir).toContain("Migration");
      expect(read(`${dir}/mcp.md`), dir).toContain("migration_status");
    }
    for (const dir of ["linux/docs", "server/docs", "remote/docs"]) expect(read(`${dir}/migration.md`), dir).toContain("/migrate");
    expect(read("docs/user/10-vindo-do-setupvibe-1.md")).toContain("tela Migração");
    const web = read("docs/user/12-servico-web-api-e-mcp.md");
    expect(web).toContain("GET /api/v1/migration");
    expect(web).toContain("/migrate");
    expect(read("docs/comandos.md")).toContain("migration_status");
  });
});
