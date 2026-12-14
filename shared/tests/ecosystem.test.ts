import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "../../linux/src/edition.ts";
// The catalog commands resolve the active edition: register every edition (remote included) here so this file passes on its own (SPEC-0078 FR-004).
import "../../main.ts";
import developmentInventory from "../../linux/inventory.json" with { type: "json" };
import { withEdition } from "../core/app/edition.ts";
import { parse } from "../core/cli/parser.ts";
import type { Context } from "../core/cli/registry.ts";
import { catalogCommands, ecosystemArgv, ecosystemSkillCommand, withEcosystemInventory } from "../commands/ecosystem.ts";
import { type CatalogSkill, skillCatalog, toolCatalog } from "../ecosystem/catalog.ts";
import { operateSkills, requireCompatible, vercelArgs, type SkillEnvironment, type SkillRequest } from "../ecosystem/skills.ts";
import { itemSteps, verifyOutputMatches } from "../install/methods.ts";
import { resolveInstall, type Inventory } from "../inventory.ts";
import { selectItems } from "../auto/selection.ts";
import { outdatedItems } from "../ops/inventory-ops.ts";
import type { DetectedSystem } from "../system/detect.ts";

const base = (id: string, revision = "a".repeat(40)): CatalogSkill => ({
  id, source: "promovaweb/test", group: "promovaweb", revision,
  manifestHash: createHash("sha256").update(revision).digest("hex"),
});
const debian: DetectedSystem = { id: "debian", system: "debian", arch: "x64", version: "13", name: "Debian", wsl: false, headless: true, publicIp: false, variant: "remote-headless" };
const dirs: string[] = [];
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { force: true, recursive: true }); });

function environment(): SkillEnvironment {
  const home = mkdtempSync(join(tmpdir(), "sv-catalog-"));
  dirs.push(home);
  const project = join(home, "project with spaces");
  mkdirSync(project);
  return {
    edition: "remote", system: debian, home, project, state: join(home, "state"), cliVersion: "1.8.1", launcher: ["npx"],
    fetch: async (s, dest) => { mkdirSync(dest); writeFileSync(join(dest, "SKILL.md"), s.revision); },
  };
}
const req: SkillRequest = { action: "install", id: "test", scope: "project", agent: "codex", dryRun: false };

// SPECSFY: SPEC-0023 AC-007 US-003 FR-003 NFR-001
test("list and dry-run identify revision, agent and destination without writes", async () => {
  const env = environment();
  env.fetch = async () => { throw Error("must not execute"); };
  const list = await operateSkills({ ...req, action: "list", id: undefined }, env);
  expect(list.data.results.length).toBe(skillCatalog.length);
  const plan = await operateSkills({ ...req, id: "recommended", agent: "claude-code", scope: "user", dryRun: true }, env);
  const row = plan.data.results[0]!;
  expect(row.target).toBe(join(env.home, ".claude", "skills", "better-accessibility"));
  expect(row.argv).toContain("--package=skills@1.8.1");
  expect(row.argv).toContain(`https://github.com/${row.source}/tree/${row.revision}/skills/${row.id}`);
  expect(row.changes).toBe(true);
  expect(existsSync(env.state)).toBe(false);
  expect(existsSync(row.target)).toBe(false);
  for (const s of skillCatalog) {
    expect(s.revision).toMatch(/^[0-9a-f]{40}$/);
    expect(s.manifestHash).toMatch(/^[0-9a-f]{64}$/);
  }
});

// SPECSFY: SPEC-0023 AC-007 US-003 FR-003 NFR-001
test("install, reuse, update and remove only the managed generation", async () => {
  const env = environment();
  const first = [base("test")], next = [base("test", "b".repeat(40))];
  const installed = await operateSkills(req, env, first);
  const path = installed.data.results[0]!.target;
  expect(installed.code).toBe(0);
  const other = join(env.project, ".agents", "skills", "personal");
  mkdirSync(other);
  const noFetch = { ...env, fetch: async () => { throw Error("must not execute"); } };
  expect((await operateSkills(req, noFetch, first)).code).toBe(0);
  expect((await operateSkills({ ...req, action: "update", id: undefined }, noFetch, next)).code).toBe(3);
  expect(readFileSync(join(path, "SKILL.md"), "utf8")).toBe(first[0]!.revision);
  expect((await operateSkills({ ...req, action: "update", id: undefined }, env, next)).code).toBe(0);
  expect(readFileSync(join(path, "SKILL.md"), "utf8")).toBe(next[0]!.revision);
  expect((await operateSkills({ ...req, action: "remove" }, noFetch, next)).code).toBe(0);
  expect(existsSync(path)).toBe(false);
  expect(existsSync(other)).toBe(true);
});

test("Codex and OpenCode retain shared skills while another agent owns them", async () => {
  const env = environment();
  const catalog = [base("test")];
  const first = await operateSkills(req, env, catalog);
  const target = first.data.results[0]!.target;
  env.fetch = async () => { throw Error("must not download again"); };
  const shared = await operateSkills({ ...req, agent: "opencode" }, env, catalog);
  expect(shared.data.results[0]!.owners).toEqual(["codex", "opencode"]);
  const removed = await operateSkills({ ...req, action: "remove" }, env, catalog);
  expect(removed.data.results[0]!.owners).toEqual(["opencode"]);
  expect(existsSync(target)).toBe(true);
  await operateSkills({ ...req, action: "remove", agent: "opencode" }, env, catalog);
  expect(existsSync(target)).toBe(false);
});

// SPECSFY: SPEC-0023 AC-009 US-003 FR-003
test("group failures preserve external and modified copies", async () => {
  const env = environment();
  const local = join(env.project, ".agents", "skills", "local");
  mkdirSync(local, { recursive: true });
  const catalog = [base("local"), base("test"), base("divergent")];
  catalog[2]!.manifestHash = "0".repeat(64);
  const pack = { ...req, id: "promovaweb" };
  const installed = await operateSkills(pack, env, catalog);
  expect(installed.code).toBe(10);
  expect(installed.data.results.map(r => r.status)).toEqual(["failed", "installed", "failed"]);
  const path = installed.data.results[1]!.target;
  writeFileSync(join(path, "notes.txt"), "note");
  const removed = await operateSkills({ ...pack, action: "remove" }, env, catalog);
  expect(removed.code).toBe(10);
  expect(readFileSync(join(path, "notes.txt"), "utf8")).toBe("note");
  expect(existsSync(local)).toBe(true);
  expect(existsSync(installed.data.results[2]!.target)).toBe(false);
});

test("existing links cannot escape the project", async () => {
  const env = environment();
  symlinkSync(env.home, join(env.project, ".agents"), "junction");
  expect((await operateSkills(req, env, [base("test")])).code).toBe(3);
  expect(existsSync(join(env.home, "skills"))).toBe(false);
});

test("concurrent installations contend for the same destination", async () => {
  const env = environment();
  const fetch = env.fetch!;
  const started = Promise.withResolvers<void>(), finish = Promise.withResolvers<void>();
  env.fetch = async (s, path) => { started.resolve(); await finish.promise; await fetch(s, path); };
  const first = operateSkills(req, env, [base("test")]);
  await started.promise;
  try { expect((await operateSkills(req, env, [base("test")])).code).toBe(30); }
  finally { finish.resolve(); }
  expect((await first).code).toBe(0);
});

// SPECSFY: SPEC-0023 AC-009 US-003 FR-003
test("validate host, options and catalog IDs and explain guest execution", async () => {
  const env = environment();
  expect(() => requireCompatible("remote", { ...debian, system: "wsl", wsl: true })).not.toThrow();
  expect(() => requireCompatible("wsl", debian)).toThrow(/distro/);
  expect(() => requireCompatible("macos", debian)).toThrow();
  expect(() => requireCompatible("remote", { ...debian, arch: "ia32" })).toThrow();
  expect(() => requireCompatible("omarchy", { ...debian, system: "omarchy", id: "arch" })).not.toThrow();
  await expect(operateSkills({ ...req, id: "../../skills" }, env)).rejects.toMatchObject({ code: 6 });
  await expect(operateSkills({ ...req, id: undefined }, env)).rejects.toMatchObject({ code: 2 });
  expect(() => vercelArgs(base("test"), "latest")).toThrow();
  expect(existsSync(env.state)).toBe(false);
});

test("parser preserves skill -- list and validates catalog verbs and flags", () => {
  const root = { name: "setupvibe", description: "", subcommands: [ecosystemSkillCommand] };
  const raw = parse(root, ecosystemArgv(["--json", "skill", "--", "list", "-g"]));
  expect(raw.path).toEqual(["skill", "vercel"]);
  expect(raw.args).toEqual(["list", "-g"]);
  const structured = parse(root, ecosystemArgv(["skill", "install", "promovaweb", "--agent", "opencode", "--dry-run"]));
  expect(structured.options).toMatchObject({ agent: "opencode", "dry-run": true });
  expect(() => parse(root, ["skill", "install", "test", "--scope", "../"])).toThrow();
  expect(() => parse(root, ["skill", "add", "dono/repo"])).toThrow();
});

test("catalog resolves Node, mise pins, exact versions and update selection", () => {
  const raw: Inventory = { ...(developmentInventory as Inventory), edition: "remote" };
  const inventory = withEcosystemInventory(raw);
  expect(inventory.items.length).toBeGreaterThan(raw.items.length);
  const implicit = selectItems({ inventory, system: "debian", headless: true });
  const original = selectItems({ inventory: raw, system: "debian", headless: true });
  expect(implicit).toEqual(original);
  expect(implicit.items.some(i => i.category === "promovaweb")).toBe(false);
  const requested = selectItems({ inventory, system: "debian", headless: true, only: ["clickupfy"] });
  expect(requested.items.filter(i => i.category === "promovaweb").map(i => i.id)).toEqual(["clickupfy"]);
  const item = inventory.items.find(i => i.id === "clickupfy")!;
  expect(withEcosystemInventory(inventory).items).toEqual(inventory.items);
  expect(inventory.items.filter(i => i.category === "promovaweb").length).toBe(toolCatalog.length);
  expect(raw.items).not.toContain(item);
  expect(resolveInstall(item, "windows")?.method).toBe("mise");
  expect(resolveInstall(inventory.items.find(i => i.id === "stacksfy")!, "windows")?.method).toBe("unsupported");
  const selected = selectItems({ inventory, system: "debian", ids: ["clickupfy"], headless: true });
  expect(selected.items.map(i => i.id)).toEqual(["node", "clickupfy"]);
  const steps = itemSteps(item, "debian", { arch: "arm64", inventory, home: "/home/dev" });
  expect(steps[0]!.commands[0]!.argv).toContain("npm:@promovaweb/clickupfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/clickupfy@1.2.0]@1.2.0");
  expect(verifyOutputMatches(item, "clickupfy v1.2.0")).toBe(true);
  expect(verifyOutputMatches(item, "clickupfy 1.2.01")).toBe(false);
  expect(verifyOutputMatches(item, "clickupfy 1.2.0-beta")).toBe(false);
  expect(outdatedItems([{ id: "clickupfy", version: "1.0.0", status: "ok" }], inventory)[0]!.item.id).toBe(item.id);
});

test("implicit selection preserves existing items in every catalog edition", () => {
  for (const [edition, system] of [["remote", "debian"], ["macos", "macos"], ["windows", "windows"], ["omarchy", "omarchy"]] as const) {
    const base: Inventory = { ...(developmentInventory as Inventory), edition, systems: [system] };
    const extended = withEcosystemInventory(base);
    const input = { system, headless: false };
    expect(selectItems({ ...input, inventory: extended })).toEqual(selectItems({ ...input, inventory: base }));
    expect(selectItems({ ...input, inventory: extended, only: ["clickupfy"] }).items.filter(i => i.category === "promovaweb").map(i => i.id)).toEqual(["clickupfy"]);
  }
});

test("listing includes only public distributions and skill libraries", async () => {
  const commands = catalogCommands(["list", "install"].map(name => ({ name, description: "", run: () => ({ data: {}, text: "Catálogo" }) })), () => debian);
  const ctx: Context = { path: [], json: true, args: [], options: { category: "promovaweb" }, interactive: false, stderr() {}, stdout() {} };
  const result = await withEdition("remote", () => commands[0]!.run!(ctx));
  expect(result.text).toContain("Private distributions are excluded from the public catalog.");
  expect(result.data).toMatchObject({ projects: [{ ids: ["brandfy", "companify", "termfy", "herdrfy"], kind: "skills" }] });
  expect(toolCatalog.map(t => t.id).sort()).toEqual(["astrofy", "clickupfy", "designfy", "discordfy", "ebookfy", "inboundfy", "mvpfy", "pagespeedfy", "specsfy", "stacksfy"]);
  await expect(withEdition("remote", () => commands[1]!.run!({ ...ctx, args: ["brandfy"] }))).rejects.toMatchObject({ code: 6 });
});

test("Antigravity shares the universal skill path and ownership in both scopes", async () => {
  for (const scope of ["project", "user"] as const) {
    const env = environment();
    const catalog = [base("test")];
    const request = { ...req, id: "test", scope, agent: "antigravity-cli" as const };
    const result = await operateSkills(request, env, catalog);
    const target = join(scope === "project" ? env.project : env.home, ".agents", "skills", "test");
    expect(result.code).toBe(0);
    expect(result.data.results[0]!.target).toBe(target);
    expect(readFileSync(join(target, "SKILL.md"), "utf8")).toBe(catalog[0]!.revision);
    env.fetch = async () => { throw Error("must reuse the installed generation"); };
    await operateSkills({ ...request, agent: "codex" }, env, catalog);
    const removed = await operateSkills({ ...request, action: "remove" }, env, catalog);
    expect(removed.code).toBe(0);
    expect(removed.data.results[0]!.owners).toEqual(["codex"]);
    expect(existsSync(target)).toBe(true);
    await operateSkills({ ...request, agent: "codex", action: "remove" }, env, catalog);
    expect(existsSync(target)).toBe(false);
  }
});

test("catalog wrappers preserve explicit external installs", async () => {
  let called = false;
  const [command] = catalogCommands([{ name: "install", description: "", run: () => {
    called = true;
    return { data: {}, text: "ok" };
  } }]);
  await withEdition("remote", () => command!.run!({ path: [], json: true, interactive: false, stdout() {}, stderr() {}, args: ["brandfy"], options: { external: true } }));
  expect(called).toBe(true);
});
