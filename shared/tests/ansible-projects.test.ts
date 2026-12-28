/** Ansible projects: register, create, list, show and remove (spec 0109, AC-001 to AC-003). */
import "../../main.ts";
import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, renameSync, statSync, symlinkSync } from "node:fs";
import { EDITIONS, withEdition } from "../core/app/edition";
import { ExitCode } from "../core/app/exit-codes";
import { commandShape } from "../core/cli/lookup";
import { getProject, listProjects } from "../ansible/projects";
import { openServiceDb, schemaVersion, serviceDbPath } from "../service/db";
import { Lab } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

describe("ansible projects", () => {
  // SPECSFY: AC-001
  test("AC-001 migration 0008 adds the table without touching the rest", () => {
    const db = openServiceDb();
    try {
      expect(schemaVersion(db)).toBeGreaterThanOrEqual(8);
      const columns = (db.query("PRAGMA table_info(ansible_projects)").all() as Array<{ name: string }>).map((c) => c.name);
      expect(columns).toEqual(["name", "path", "created_at", "read_at", "key_exports"]);
      expect(db.query("SELECT COUNT(*) AS n FROM ansible_projects").get()).toEqual({ n: 0 });
      expect(db.query("SELECT name FROM schema_migrations WHERE version = 8").get()).toEqual({ name: "ansible_projects" });
      expect(db.query("SELECT COUNT(*) AS n FROM proxmox_connections").get()).toEqual({ n: 0 });
    } finally { db.close(); }
  });

  // SPECSFY: AC-001
  test("AC-001 registers an existing folder by its real path and changes no file of it", async () => {
    const path = lab.project();
    const before = lab.snapshot("infra");
    symlinkSync(path, lab.path("atalho"));
    const added = await lab.run("project add", [lab.path("atalho")], { name: "infra" });
    expect(added.code).toBe(0);
    expect(getProject("infra")).toMatchObject({ name: "infra", path, readAt: null, keyExports: {} });
    expect(lab.snapshot("infra")).toEqual(before);
    expect(lab.calls).toEqual([]);
  });

  // SPECSFY: AC-001
  test("AC-001 --dry-run registers nothing, and the name defaults to the folder", async () => {
    const path = lab.project();
    const plan = await lab.run("project add", [path], { "dry-run": true });
    expect(plan.data).toMatchObject({ dryRun: true, project: { name: "infra", path } });
    expect(existsSync(serviceDbPath())).toBe(false);
    expect((await lab.run("project add", [path])).code).toBe(0);
    expect(listProjects().map((p) => p.name)).toEqual(["infra"]);
  });

  // SPECSFY: AC-001
  test("AC-001 show brings what it recognizes in the folder", async () => {
    await lab.registered();
    lab.write("infra/inventory/teste.yml", "all:\n  hosts:\n    t-01:\n");
    const shown = await lab.run("project show", ["infra"]);
    expect(shown.data.project).toMatchObject({
      name: "infra", exists: true, config: "ansible.cfg",
      environments: [{ name: "producao", sources: ["inventory/producao"] }, { name: "teste", sources: ["inventory/teste.yml"] }],
      playbooks: ["playbooks/site.yml"], roles: ["nginx"],
      collections: [{ name: "ansible.posix", version: "2.1.0" }, { name: "nada.falta", version: null }],
    });
    expect(getProject("infra")!.readAt).not.toBeNull();
  });

  // SPECSFY: AC-001
  test("AC-001 a single inventory is the environment default, from ansible.cfg or from the folder", async () => {
    lab.write("um/ansible.cfg", "[defaults]\ninventory = ./maquinas.ini ; the only one\n");
    lab.write("um/maquinas.ini", "web-01\n");
    lab.write("dois/inventory/hosts.yml", "all:\n  hosts:\n    web-01:\n");
    lab.write("dois/inventory/group_vars/all.yml", "a: 1\n");
    for (const name of ["um", "dois"]) await lab.run("project add", [lab.path(name)]);
    expect((await lab.run("project show", ["um"])).data.project.environments).toEqual([{ name: "default", sources: ["maquinas.ini"] }]);
    expect((await lab.run("project show", ["dois"])).data.project.environments).toEqual([{ name: "default", sources: ["inventory"] }]);
  });

  // SPECSFY: AC-001
  test("AC-001 list says which folder is gone, and add points the name to the new place", async () => {
    await lab.registered();
    expect((await lab.run("project list")).data.projects).toMatchObject([{ name: "infra", exists: true, environments: ["producao"] }]);
    renameSync(lab.path("infra"), lab.path("mudou"));
    const listed = await lab.run("project list");
    expect(listed.data.projects).toMatchObject([{ name: "infra", exists: false, environments: [] }]);
    expect(listed.text).toContain("folder is gone");
    expect((await lab.run("project add", [lab.path("mudou")], { name: "infra" })).code).toBe(0);
    expect(getProject("infra")!.path).toBe(lab.path("mudou"));
  });

  // SPECSFY: AC-001
  test("AC-001 remove takes the row, keeps the folder and says which key stays", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    expect((await lab.run("project remove", ["infra"])).code).toBe(ExitCode.USAGE);
    expect((await lab.run("project remove", ["infra"], { "dry-run": true })).data.dryRun).toBe(true);
    expect(listProjects()).toHaveLength(1);
    const removed = await lab.run("project remove", ["infra"], { yes: true });
    expect(removed.data).toMatchObject({ name: "infra", removed: true, keysKept: ["producao"] });
    expect(listProjects()).toEqual([]);
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-002
  test("AC-002 the plan of a new project lists every folder and file and writes nothing", async () => {
    const plan = await lab.run("project init", [lab.path("novo")], { env: "producao\nteste", "dry-run": true });
    expect(plan.data.files.map((f: { path: string }) => f.path)).toEqual([
      "ansible.cfg", ".gitignore",
      "inventory/producao/hosts.yml", "inventory/producao/group_vars/all/vars.yml",
      "inventory/teste/hosts.yml", "inventory/teste/group_vars/all/vars.yml", "playbooks/.gitkeep",
    ]);
    expect(plan.text).toContain("inventory/teste/hosts.yml");
    expect(existsSync(lab.path("novo"))).toBe(false);
    expect(existsSync(serviceDbPath())).toBe(false);
  });

  // SPECSFY: AC-002
  test("AC-002 --yes creates the project, registers it and it reads back with its environments", async () => {
    expect((await lab.run("project init", [lab.path("novo")], { env: "producao\nteste" })).code).toBe(ExitCode.USAGE);
    expect(existsSync(lab.path("novo"))).toBe(false);
    const made = await lab.run("project init", [lab.path("novo")], { env: "producao\nteste", yes: true });
    expect(made.code).toBe(0);
    expect(statSync(lab.path("novo/playbooks")).isDirectory()).toBe(true);
    expect(lab.read("novo/ansible.cfg")).toContain("inventory = inventory/producao");
    expect(lab.read("novo/ansible.cfg")).toContain("host_key_checking = True");
    expect((await lab.run("project show", ["novo"])).data.project.environments.map((e: { name: string }) => e.name)).toEqual(["producao", "teste"]);
  });

  // SPECSFY: AC-002
  test("AC-002 never overwrites: refuses naming the file, and keeps other files of the folder", async () => {
    lab.write("novo/README.md", "mine\n");
    lab.write("novo/.gitignore", "mine\n");
    const refused = await lab.run("project init", [lab.path("novo")], { env: "producao", yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain(".gitignore");
    expect(lab.snapshot("novo")).toEqual({ "/.gitignore": "mine\n", "/README.md": "mine\n" });
    lab.write("outro/README.md", "mine\n");
    expect((await lab.run("project init", [lab.path("outro")], { env: "producao", yes: true })).code).toBe(0);
    expect(lab.read("outro/README.md")).toBe("mine\n");
  });

  // SPECSFY: AC-002
  test("AC-002 refuses an environment name that is not a folder name", async () => {
    for (const env of ["../fora", "a b", "producao\nproducao", ""]) {
      expect((await lab.run("project init", [lab.path("novo")], { env, yes: true })).code, env).toBe(ExitCode.USAGE);
    }
    expect(existsSync(lab.path("novo"))).toBe(false);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses a folder that does not exist or is not a project", async () => {
    mkdirSync(lab.path("vazia"));
    const gone = await lab.run("project add", ["/nao/existe"]);
    expect(gone.code).toBe(ExitCode.NOT_FOUND);
    expect(gone.text).toContain("does not exist");
    const empty = await lab.run("project add", [lab.path("vazia")]);
    expect(empty.code).toBe(ExitCode.USAGE);
    expect(empty.text).toContain("does not look like an Ansible project");
    expect(listProjects()).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses a name in use, a folder already registered and an invalid name", async () => {
    await lab.registered();
    lab.write("outro/ansible.cfg", "[defaults]\n");
    const used = await lab.run("project add", [lab.path("outro")], { name: "infra" });
    expect(used.code).toBe(ExitCode.USAGE);
    expect(used.text).toContain("already in use");
    expect((await lab.run("project add", [lab.path("infra")], { name: "de-novo" })).text).toContain("infra");
    expect((await lab.run("project add", [lab.path("outro")], { name: "Com Espaço" })).code).toBe(ExitCode.USAGE);
    expect(listProjects()).toHaveLength(1);
  });

  // SPECSFY: AC-003
  test("AC-003 an unknown project answers with the ones that exist", async () => {
    await lab.registered();
    const shown = await lab.run("project show", ["nada"]);
    expect(shown.code).toBe(ExitCode.NOT_FOUND);
    expect(shown.text).toContain("infra");
  });

  // SPECSFY: AC-003
  test("AC-003 without Ansible the commands that need it say how the edition installs it", async () => {
    await lab.registered();
    for (const [path, args] of [["inventory show", []], ["ping", []], ["facts", ["web-01"]]] as const) {
      const r = await lab.run(path, [...args], {}, { missing: true });
      expect(r.code, path).toBe(ExitCode.NOT_FOUND);
      expect(r.text).toContain("setupvibe linux install ansible");
    }
    // Each edition has its own list of projects.
    await lab.run("project add", [lab.path("infra")], { name: "infra" }, { edition: "wsl" });
    // On Windows nothing to install would help: the hint takes the person into the distribution.
    expect((await lab.run("inventory show", [], {}, { missing: true, edition: "wsl" })).text).toContain("Install it with: setupvibe remote install ansible, inside the distribution, and use setupvibe remote ansible there");
    await lab.run("project add", [lab.path("infra")], { name: "infra" }, { edition: "omarchy" });
    expect((await lab.run("inventory show", [], {}, { missing: true, edition: "omarchy" })).text).toContain("setupvibe omarchy install ansible");
    expect(lab.calls).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 the module exists in the six editions and not on Windows", () => {
    for (const id of EDITIONS) expect(Boolean(withEdition(id, () => commandShape(id, ["ansible", "project", "add"]))), id).toBe(id !== "windows");
  });

  // SPECSFY: AC-003
  test("AC-003 a database from before the migration has no projects and is not changed by a read", async () => {
    const db = openServiceDb();
    db.exec("DROP TABLE ansible_projects; DELETE FROM schema_migrations WHERE version >= 8");
    db.close();
    expect(listProjects()).toEqual([]);
    const probe = new Database(serviceDbPath(), { readonly: true });
    expect(schemaVersion(probe)).toBe(7);
    probe.close();
  });
});
