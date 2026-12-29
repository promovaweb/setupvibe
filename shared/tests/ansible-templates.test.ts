/** Ready playbooks of Ansible: list, show, plan, apply and the rules of each one (spec 0113, AC-014 to AC-019). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { listPlaybooks } from "../ansible/playbooks";
import { readRequirements, requireProject, type AnsibleProject } from "../ansible/projects";
import { applyTemplate, listTemplates, planTemplate, showTemplate, type TemplateRequest } from "../ansible/templates";
import type { AppError } from "../core/app/errors";
import { Lab, SECRET } from "./fixtures/ansible/harness";

const IDS = ["vps-setup", "docker-host", "compose-app", "backup-offsite", "system-update", "team-access", "server-check"];
const PUBLIC_KEY = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIKUdWXEKdD2Vef17zcpHMDHa3ELCKsInDI7Qsg1BcLAh ana@laptop";
const PRIVATE_KEY = "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAA\n-----END OPENSSH PRIVATE KEY-----";
const TOKEN = `ghp_${"a1B2".repeat(9)}`;
const FOLDER = join(import.meta.dir, "../ansible/templates");
const REQUIREMENTS = "# What this project needs\ncollections:\n  - name: ansible.posix  # keys and mounts\n    version: 2.1.0\n  - nada.falta\n";

type Map_ = Record<string, any>;
const file = (id: string, name = "playbook.yml") => readFileSync(join(FOLDER, id, name), "utf8");
const plays = (id: string) => parse(file(id), { merge: true }) as Map_[];

interface Task { task: Map_; name: string; module: string; args: any; path: string[] }
const KEYWORDS = new Set(["name", "when", "register", "loop", "loop_control", "vars", "notify", "no_log", "become", "changed_when", "failed_when", "check_mode", "block", "rescue", "always", "ignore_errors", "ignore_unreachable", "tags", "until", "retries", "delay", "environment"]);
/** Every task of a play in the order it runs, with the names of the blocks above it. */
function tasks(play: Map_, sections = ["tasks", "handlers"]): Task[] {
  const visit = (list: Map_[], path: string[]): Task[] => list.flatMap((task) => {
    if (task.block) return ["block", "rescue", "always"].flatMap((part) => visit(task[part] ?? [], [...path, `${part} ${task.name}`]));
    const module = Object.keys(task).find((k) => !KEYWORDS.has(k))!;
    return [{ task, name: task.name, module, args: task[module], path }];
  });
  return sections.flatMap((s) => visit(play[s] ?? [], []));
}
const everyTask = (id: string) => plays(id).flatMap((p) => tasks(p));
const at = (list: Task[], name: string) => {
  const index = list.findIndex((t) => t.name === name);
  if (index < 0) throw new Error(`no task "${name}"`);
  return index;
};

let lab: Lab;
let project: AnsibleProject;
let installed: Record<string, string>;
beforeEach(async () => {
  lab = new Lab();
  await lab.registered();
  project = requireProject("infra");
  lab.write("infra/requirements.yml", REQUIREMENTS);
  installed = { "ansible.posix": "2.1.0", "community.general": "11.2.1", "community.docker": "4.7.0" };
  lab.exec = (call) => (call.argv[0]!.endsWith("ansible-galaxy") ? (call.argv[1] === "collection" ? { stdout: JSON.stringify({ "/usr/lib/python3/dist-packages/ansible_collections": Object.fromEntries(Object.entries(installed).map(([n, version]) => [n, { version }])) }) } : { stdout: "" }) : undefined);
  lab.calls.length = 0;
});
afterEach(() => lab.close());

const deps = () => lab.deps({ env: { HOME: lab.home, PATH: "/usr/bin" } });
const plan = (request: Partial<TemplateRequest> & { template: string }) => planTemplate(project, { hosts: "web", ...request }, deps());
const apply = (request: Partial<TemplateRequest> & { template: string }, expected?: string) => applyTemplate(project, { hosts: "web", ...request }, { expected }, deps());
const failure = async (work: Promise<unknown>): Promise<AppError> => {
  try { await work; } catch (e) { return e as AppError; }
  throw new Error("it should have failed");
};
const vps = (variables: Record<string, unknown> = {}) => ({ template: "vps-setup", variables: { admin_public_key: PUBLIC_KEY, ...variables } });

describe("ansible templates: list and show", () => {
  // SPECSFY: AC-014
  test("AC-014 lists the seven with what they do, the collections, the systems and the effect on the access", () => {
    const list = listTemplates();
    expect(list.map((t) => t.id)).toEqual(IDS);
    for (const t of list) {
      for (const text of [t.title, t.summary, ...t.warnings]) {
        expect(text.en.trim().length).toBeGreaterThan(5);
        expect(text["pt-BR"].trim().length).toBeGreaterThan(5);
        expect(text.en).not.toBe(text["pt-BR"]);
      }
      expect(t.systems).toEqual(["debian", "ubuntu"]);
      for (const c of t.collections) expect(c.version).toMatch(/^>=\d+\.\d+\.\d+,<\d+\.0\.0$/);
    }
    expect(list.filter((t) => t.changesAccess).map((t) => t.id)).toEqual(["vps-setup", "team-access"]);
    expect(Object.fromEntries(list.map((t) => [t.id, t.collections.map((c) => c.name)]))).toEqual({
      "vps-setup": ["ansible.posix", "community.general"], "docker-host": [], "compose-app": ["community.docker"], "backup-offsite": [], "system-update": [], "team-access": ["ansible.posix"], "server-check": [],
    });
    const docker = list.find((t) => t.id === "docker-host")!.warnings.map((w) => w.en).join(" ");
    expect(docker).toMatch(/root/);
    expect(docker).toMatch(/UFW/);
  });

  // SPECSFY: AC-014
  test("AC-014 shows the variables, the secrets, the tasks in order and the warnings of the VPS", () => {
    const detail = showTemplate("vps-setup");
    expect(detail.variables.map((v) => [v.name, v.type, v.default, v.required])).toEqual([
      ["admin_user", "text", "deploy", false], ["admin_public_key", "public-key", "", true], ["extra_tcp_ports", "integers", [80, 443], false], ["timezone", "text", "America/Sao_Paulo", false], ["swap_size_mb", "integer", 2048, false], ["auto_reboot", "boolean", false, false],
    ]);
    expect(detail.secrets.map((s) => [s.name, s.optional])).toEqual([["vault_admin_password_hash", true], ["vault_admin_password", true], ["vault_root_password", true]]);
    expect(detail.tasks.map((t) => t.name)).toEqual(everyTask("vps-setup").map((t) => t.name));
    expect(new Set(detail.tasks.map((t) => t.play))).toEqual(new Set(["Prepare the server", "Prove the new way in and close the old one"]));
    expect(detail.tasks.find((t) => t.name === "Take the SSH settings back")!.when).toBe("on-failure");
    expect(detail.tasks.find((t) => t.name === "Restart fail2ban")!.when).toBe("on-change");
    expect(detail.warnings.length).toBeGreaterThan(2);
  });

  // SPECSFY: AC-014
  test("AC-014 every variable and secret of a playbook is described, and the other way round", () => {
    for (const id of IDS) {
      const detail = showTemplate(id);
      const inFile = [...file(id).matchAll(/\bvault_\w+/g)].map((m) => m[0]);
      expect([...new Set(inFile)].sort()).toEqual(detail.secrets.map((s) => s.name).sort());
      const own = Object.keys(plays(id)[0]!.vars).filter((name) => !name.endsWith("_exists"));
      expect(detail.variables.map((v) => v.name)).toEqual(own);
      for (const v of detail.variables) expect(v.description["pt-BR"]).not.toBe(v.description.en);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 the content is ready to simulate: names, full module names, defaults and the system checked first", () => {
    for (const id of IDS) {
      const all = everyTask(id);
      expect(all.length).toBeGreaterThan(3);
      for (const t of all) {
        expect(`${id}: ${t.name}`).toMatch(/: [A-Z]\S* /);
        expect(`${t.name}: ${t.module}`).toMatch(/: [a-z_]+\.[a-z_]+\.[a-z_0-9]+$/);
      }
      // Limit of the basic profile of ansible-lint.
      expect(file(id).split("\n").filter((line) => line.length > 160)).toEqual([]);
      expect(all[0]!.module).toBe("ansible.builtin.assert");
      expect(all[0]!.args.that).toBe("ansible_facts.distribution in ['Debian', 'Ubuntu']");
      const used = [...new Set(all.map((t) => t.module.split(".").slice(0, 2).join(".")).filter((c) => c !== "ansible.builtin"))].sort();
      expect(used).toEqual(listTemplates().find((t) => t.id === id)!.collections.map((c) => c.name));
      for (const play of plays(id)) {
        expect(play.hosts).toBe("servers");
        for (const [name, value] of Object.entries(play.vars)) expect([name, value]).not.toEqual([name, null]);
      }
    }
  });

  // SPECSFY: AC-014
  test("AC-014 a template that does not exist is refused with the ones that do", () => {
    expect(() => showTemplate("nginx")).toThrow(/vps-setup, docker-host/);
  });

  // SPECSFY: AC-014
  test.skipIf(!Bun.which("ansible-playbook"))("AC-014 the installed Ansible accepts the syntax of what apply writes", async () => {
    for (const id of IDS.filter((i) => i !== "vps-setup" && i !== "backup-offsite")) await apply({ template: id });
    await apply(vps());
    await apply({ template: "backup-offsite", variables: { backup_repository: "/srv/copy" } });
    const codes = await Promise.all(IDS.map(async (id) => {
      const child = Bun.spawn(["ansible-playbook", "--syntax-check", `playbooks/${id}.yml`], { cwd: project.path, env: { ...process.env, ANSIBLE_LOCAL_TEMP: lab.path("tmp"), ANSIBLE_INVENTORY: "localhost," }, stdout: "ignore", stderr: "pipe" });
      const stderr = await new Response(child.stderr).text();
      return [id, await child.exited, /ERROR/.test(stderr) ? stderr : ""];
    }));
    expect(codes).toEqual(IDS.map((id) => [id, 0, ""]));
  }, 60_000);
});

describe("ansible templates: apply", () => {
  // SPECSFY: AC-015
  test("AC-015 the plan shows the files with their content and the group, and writes nothing", async () => {
    const before = lab.snapshot("infra");
    const made = await plan({ template: "server-check", variables: { disk_warn_percent: "70", certificate_paths: "/etc/a.pem,/etc/b.pem" } });
    expect(made).toMatchObject({ project: "infra", environment: "producao", template: "server-check", target: { name: "web", kind: "group", hosts: ["web-01", "web-02"] }, file: "playbooks/server-check.yml", collections: [], secrets: [] });
    expect(made.files.map((f) => [f.path, f.action])).toEqual([["playbooks/server-check.yml", "create"]]);
    const [play] = parse(made.files[0]!.content) as Map_[];
    expect(play!.hosts).toBe("web");
    expect(play!.vars).toEqual({ disk_warn_percent: 70, certificate_paths: ["/etc/a.pem", "/etc/b.pem"] });
    expect(made.files[0]!.content).toContain("# Use of a disk, in percent, from which it is a warning.");
    expect(made.digest).toMatch(/^[0-9a-f]{16}$/);
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-015
  test("AC-015 the group has to exist, all is only by asking for it, and one alone is chosen", async () => {
    const error = await failure(planTemplate(project, { template: "server-check" }, deps()));
    expect(error.message).toContain("db, prod, web");
    expect((await failure(plan({ template: "server-check", hosts: "nada" }))).details).toMatchObject({ reason: "target" });
    expect((await failure(plan({ template: "server-check", hosts: "web:!db" }))).details).toMatchObject({ reason: "target" });
    expect((await plan({ template: "server-check", hosts: "all" })).target).toMatchObject({ name: "all", kind: "group", hosts: ["db-01", "web-01", "web-02"] });
    expect((await plan({ template: "server-check", hosts: "web-01" })).target).toEqual({ name: "web-01", kind: "host", hosts: ["web-01"] });
    lab.write("infra/inventory/producao/hosts.yml", "all:\n  children:\n    web:\n      hosts:\n        web-01:\n");
    expect((await planTemplate(project, { template: "server-check" }, deps())).target.name).toBe("web");
  });

  // SPECSFY: AC-015
  test("AC-015 with the confirmed digest it creates the playbook with every file of it, and the project lists it", async () => {
    const request = { template: "backup-offsite", file: "night/copy.yml", variables: { backup_repository: "s3:https://s3.staycloud.example/copy", backup_paths: ["/etc", "/srv"] } };
    const made = await plan(request);
    expect(made.files.map((f) => f.path)).toEqual(["playbooks/night/copy.yml", "playbooks/night/templates/copy/env.j2", "playbooks/night/templates/copy/restic.sh.j2", "playbooks/night/templates/copy/backup.service.j2", "playbooks/night/templates/copy/backup.timer.j2"]);
    await apply(request, made.digest);
    for (const f of made.files) expect(lab.read(`infra/${f.path}`)).toBe(f.content);
    const sources = tasks((parse(lab.read("infra/playbooks/night/copy.yml")) as Map_[])[0]!).filter((t) => t.module === "ansible.builtin.template").map((t) => t.args.src);
    expect(sources).toEqual(["copy/env.j2", "copy/restic.sh.j2", "copy/backup.service.j2", "copy/backup.timer.j2"]);
    expect(listPlaybooks(project).playbooks.map((p) => p.file)).toContain("playbooks/night/copy.yml");
    expect(lab.read("infra/requirements.yml")).toBe(REQUIREMENTS);
  });

  // SPECSFY: AC-015
  test("AC-015 a plan that is no longer the one that was read is refused, and nothing is written", async () => {
    const { digest } = await plan(vps());
    lab.write("infra/requirements.yml", `${REQUIREMENTS}# more\n`);
    const before = lab.snapshot("infra");
    expect((await failure(apply(vps(), digest))).details).toMatchObject({ reason: "changed" });
    expect((await failure(apply(vps({ timezone: "UTC" }), digest))).details).toMatchObject({ reason: "changed" });
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-015
  test("AC-015 the collections that are missing enter the plan and the requirements, keeping the rest of the file", async () => {
    delete installed["community.general"];
    const made = await plan(vps());
    expect(made.collections).toEqual([
      { name: "ansible.posix", version: ">=2.1.0,<3.0.0", requested: true, requestedVersion: "2.1.0", added: false, installed: "2.1.0", missing: false },
      { name: "community.general", version: ">=11.2.1,<14.0.0", requested: false, requestedVersion: null, added: true, installed: null, missing: true },
    ]);
    expect(made.install).toBe("setupvibe linux ansible galaxy install --project infra");
    const change = made.files.find((f) => f.path === "requirements.yml")!;
    expect(change.action).toBe("update");
    expect(change.diff).toContain('+  - name: community.general');
    await apply(vps(), made.digest);
    expect(lab.read("infra/requirements.yml")).toBe(`${REQUIREMENTS}  - name: community.general\n    version: ">=11.2.1,<14.0.0"\n`);
    expect(readRequirements(project.path).problems).toEqual([]);
  });

  // SPECSFY: AC-015
  test("AC-015 adds to the requirements in every form they are written", async () => {
    const added = 'name: community.docker\n';
    for (const [before, name, after] of [
      [null, "requirements.yml", '---\ncollections:\n  - name: community.docker\n    version: ">=4.7.0,<6.0.0"\n'],
      ["roles:\n  - acme.web\n", "requirements.yml", 'roles:\n  - acme.web\ncollections:\n  - name: community.docker\n    version: ">=4.7.0,<6.0.0"\n'],
      ["collections: []  # none yet\nroles: []\n", "requirements.yml", null],
      ["collections:\nroles: []\n", "requirements.yml", null],
      ["collections: [ansible.posix]\n", "requirements.yml", null],
      ["collections:\n- name: ansible.posix\n\n# end\nroles: []\n", "requirements.yml", 'collections:\n- name: ansible.posix\n- name: community.docker\n  version: ">=4.7.0,<6.0.0"\n\n# end\nroles: []\n'],
      ["- acme.web\n", "collections/requirements.yml", null],
    ] as Array<[string | null, string, string | null]>) {
      const root = `req-${Math.random().toString(36).slice(2)}`;
      lab.write(`${root}/ansible.cfg`, "[defaults]\n");
      lab.write(`${root}/inventory/lab/hosts.yml`, "all:\n  children:\n    web:\n      hosts:\n        web-01:\n");
      if (before !== null) lab.write(`${root}/requirements.yml`, before);
      const other = { ...project, name: root, path: lab.path(root) };
      const made = await planTemplate(other, { template: "compose-app", hosts: "web" }, deps());
      await applyTemplate(other, { template: "compose-app", hosts: "web" }, { expected: made.digest }, deps());
      const text = lab.read(`${root}/${name}`);
      if (after !== null) expect(text).toBe(after);
      const read = readRequirements(other.path);
      expect([before, read.problems, read.items.some((i) => i.name === "community.docker" && i.version === ">=4.7.0,<6.0.0")]).toEqual([before, [], true]);
      if (before?.includes("ansible.posix")) expect(read.items.some((i) => i.name === "ansible.posix")).toBe(true);
      if (before?.includes("# none yet")) expect(text).toContain("# none yet");
      expect(text.includes(added) || text.includes("community.docker")).toBe(true);
      if (name !== "requirements.yml") expect(lab.read(`${root}/requirements.yml`)).toBe(before!);
    }
  });

  // SPECSFY: AC-015
  test("AC-015 warns about a collection in a version that was not tested, and does not change what the person asked", async () => {
    lab.write("infra/requirements.yml", "collections:\n  - name: community.docker\n    version: 3.0.0\n");
    installed["community.docker"] = "3.0.0";
    const made = await plan({ template: "compose-app" });
    expect(made.files.map((f) => f.path)).not.toContain("requirements.yml");
    expect(made.collections[0]).toMatchObject({ requested: true, requestedVersion: "3.0.0", added: false, installed: "3.0.0", missing: true });
    expect(made.warnings.map((w) => w.en).join(" ")).toContain("community.docker 3.0.0");
  });

  // SPECSFY: AC-015
  test("AC-015 without Ansible the plan still comes out, and says it does not know what is installed", async () => {
    lab.missing = true;
    expect((await plan({ template: "compose-app" })).collections[0]).toMatchObject({ installed: null, missing: null });
  });

  // SPECSFY: AC-015
  test("AC-015 the plan says which secrets are missing, in which environment and how to create them", async () => {
    const made = await plan({ template: "backup-offsite", variables: { backup_repository: "/srv/copy" } });
    expect(made.secrets.map((s) => [s.name, s.optional, s.state])).toEqual([["vault_restic_password", false, "missing"], ["vault_backup_access_key", true, "missing"], ["vault_backup_secret_key", true, "missing"]]);
    expect(made.secrets[0]!.command).toBe("setupvibe linux ansible secret generate vault_restic_password --project infra --env producao --group web");
    lab.write("infra/inventory/producao/group_vars/db/vars.yml", "vault_restic_password: x\n");
    expect((await plan({ template: "backup-offsite", variables: { backup_repository: "/srv/copy" } })).secrets[0]!.state).toBe("missing");
    lab.write("infra/inventory/producao/group_vars/prod/vars.yml", `vault_restic_password: "{{ lookup('env', 'X') }}"\n`);
    expect((await plan({ template: "backup-offsite", variables: { backup_repository: "/srv/copy" } })).secrets[0]).toMatchObject({ state: "present", command: null });
  });

  // SPECSFY: AC-015
  test("AC-015 a failure in the middle takes back everything that was written", async () => {
    const request = { template: "backup-offsite", variables: { backup_repository: "/srv/copy" } };
    mkdirSync(lab.path("infra/playbooks/templates"));
    chmodSync(lab.path("infra/playbooks/templates"), 0o555);
    const before = lab.snapshot("infra");
    try {
      const { digest } = await plan(request);
      await failure(apply(request, digest));
      expect(lab.snapshot("infra")).toEqual(before);
      expect(readdirSync(lab.path("infra/playbooks")).sort()).toEqual(["site.yml", "templates"]);
    } finally { chmodSync(lab.path("infra/playbooks/templates"), 0o755); }
  });

  // SPECSFY: AC-015
  test("AC-015 the compose file is an example, or the one the person points to in the project", async () => {
    const example = await plan({ template: "compose-app", file: "loja" });
    expect(example.files.map((f) => f.path)).toEqual(["playbooks/loja.yml", "playbooks/files/loja/compose.yml", "requirements.yml"]);
    expect((parse(example.files[0]!.content) as Map_[])[0]!.vars.compose_source).toBe("loja/compose.yml");
    lab.write("infra/apps/loja.yml", "services: {}\n");
    const own = await plan({ template: "compose-app", file: "x/loja", variables: { compose_source: "apps/loja.yml" } });
    expect(own.files.map((f) => f.path)).toEqual(["playbooks/x/loja.yml", "requirements.yml"]);
    expect((parse(own.files[0]!.content) as Map_[])[0]!.vars.compose_source).toBe("{{ playbook_dir }}/../../apps/loja.yml");
  });
});

describe("ansible templates: refusals", () => {
  // SPECSFY: AC-016
  test("AC-016 a file that exists is never overwritten, not even one of the extra files", async () => {
    const before = lab.read("infra/playbooks/site.yml");
    expect((await failure(plan({ template: "server-check", file: "site" }))).details).toMatchObject({ reason: "exists", existing: ["playbooks/site.yml"] });
    expect(lab.read("infra/playbooks/site.yml")).toBe(before);
    lab.write("infra/playbooks/templates/backup-offsite/env.j2", "mine\n");
    expect((await failure(plan({ template: "backup-offsite", variables: { backup_repository: "/srv/copy" } }))).details).toMatchObject({ existing: ["playbooks/templates/backup-offsite/env.j2"] });
    // Created by someone between the plan and the confirmation.
    const { digest } = await plan({ template: "server-check" });
    lab.write("infra/playbooks/server-check.yml", "mine\n");
    await failure(apply({ template: "server-check" }, digest));
    expect(lab.read("infra/playbooks/server-check.yml")).toBe("mine\n");
  });

  // SPECSFY: AC-016
  test("AC-016 the file stays in the playbooks of the project", async () => {
    for (const name of ["../out.yml", "/etc/x.yml", "playbooks/../../x.yml", "a/roles/x.yml", "templates/x.yml", "a/b/c/d/x.yml", "x.txt", "-x.yml", ".x.yml", ""]) {
      expect([name, (await failure(plan({ template: "server-check", file: name }))).details]).toMatchObject([name, { field: "file" }]);
    }
    symlinkSync(lab.home, lab.path("infra/playbooks/link"));
    expect((await failure(plan({ template: "server-check", file: "link/x.yml" }))).details).toMatchObject({ reason: "outside" });
    expect((await plan({ template: "server-check", file: "playbooks/check" })).file).toBe("playbooks/check.yml");
  });

  // SPECSFY: AC-016
  test("AC-016 a secret or a private key in a variable is refused without repeating it", async () => {
    for (const [variables, value] of [
      [{ admin_public_key: PRIVATE_KEY }, "b3BlbnNzaC1rZXktdjEAAAAA"],
      [{ admin_public_key: PRIVATE_KEY.replaceAll("OPENSSH", "ENCRYPTED") }, "b3BlbnNzaC1rZXktdjEAAAAA"],
      [{ admin_public_key: `${PUBLIC_KEY} ${TOKEN}` }, TOKEN],
      [{ timezone: SECRET }, SECRET],
      [{ vault_admin_password: "open-value-9" }, "open-value-9"],
      [{ [TOKEN]: "x" }, TOKEN],
      [{ extra_tcp_ports: [80, TOKEN] }, TOKEN],
    ] as Array<[Record<string, unknown>, string]>) {
      const error = await failure(plan(vps(variables)));
      expect(error.details).toMatchObject({ reason: "secret" });
      expect(JSON.stringify(error.toJSON())).not.toContain(value);
    }
    const url = await failure(plan({ template: "backup-offsite", variables: { backup_repository: "rest:https://ana:s3cr3tpass@host/x" } }));
    expect(url.details).toMatchObject({ reason: "secret" });
    expect(JSON.stringify(url.toJSON())).not.toContain("s3cr3tpass");
    const nested = await failure(plan({ template: "team-access", variables: { team_users: [{ name: "ana", keys: [PRIVATE_KEY] }] } }));
    expect(nested.details).toMatchObject({ reason: "secret" });
  });

  // SPECSFY: AC-016
  test("AC-016 an unknown variable, a wrong type, a missing one and an invalid key are refused", async () => {
    const cases: Array<[Partial<TemplateRequest> & { template: string }, string]> = [
      [vps({ nada: 1 }), "nada"], [vps({ swap_size_mb: "much" }), "swap_size_mb"], [vps({ swap_size_mb: -1 }), "swap_size_mb"], [vps({ auto_reboot: "maybe" }), "auto_reboot"], [vps({ extra_tcp_ports: "80,http" }), "extra_tcp_ports"], [vps({ extra_tcp_ports: [70000] }), "extra_tcp_ports"],
      [vps({ admin_user: "root" }), "admin_user"], [vps({ admin_user: "Ana Lima" }), "admin_user"], [vps({ timezone: "{{ lookup('file', '/x') }}" }), "timezone"], [vps({ timezone: "UTC\nx: 1" }), "timezone"],
      [vps({ admin_public_key: "" }), "admin_public_key"], [{ template: "vps-setup" }, "admin_public_key"], [{ template: "backup-offsite" }, "backup_repository"],
      [vps({ admin_public_key: "ssh-ed25519 AAAA ana" }), "admin_public_key"], [vps({ admin_public_key: PUBLIC_KEY.replace("ssh-ed25519", "ssh-rsa") }), "admin_public_key"], [vps({ admin_public_key: `${PUBLIC_KEY}\n${PUBLIC_KEY}` }), "admin_public_key"], [vps({ admin_public_key: `command="x" ${PUBLIC_KEY}` }), "admin_public_key"],
      [{ template: "team-access", variables: { team_users: [{ name: "ana" }] } }, "team_users"], [{ template: "team-access", variables: { team_users: [{ name: "ana", keys: ["x"] }] } }, "team_users"], [{ template: "team-access", variables: { team_users: [{ name: "ana", keys: [PUBLIC_KEY], shell: "x" }] } }, "team_users"], [{ template: "team-access", variables: { team_users: [{ name: "ana", keys: [PUBLIC_KEY] }], removed_users: ["ana"] } }, "removed_users"], [{ template: "team-access", variables: { removed_users: "root" } }, "removed_users"],
      [{ template: "backup-offsite", variables: { backup_repository: "/x", backup_time: "25:00" } }, "backup_time"], [{ template: "backup-offsite", variables: { backup_repository: "/x", backup_paths: ["etc"] } }, "backup_paths"], [{ template: "docker-host", variables: { docker_log_max_size: "big" } }, "docker_log_max_size"], [{ template: "compose-app", variables: { compose_source: "apps/none.yml" } }, "compose_source"],
    ];
    for (const [request, field] of cases) expect([field, (await failure(plan(request))).details]).toMatchObject([field, { field }]);
    expect(existsSync(lab.path("infra/playbooks/vps-setup.yml"))).toBe(false);
  });

  // SPECSFY: AC-016
  test("AC-016 a value is written as data and comes back the same", async () => {
    const people = [{ name: "ana", groups: ["sudo"], keys: [PUBLIC_KEY] }, { name: "bia", groups: [], keys: [PUBLIC_KEY.replace("ana@laptop", 'bia "home": #1')] }];
    const made = await plan({ template: "team-access", variables: { team_users: JSON.stringify(people), removed_users: "caio, davi" } });
    const [play] = parse(made.files[0]!.content) as Map_[];
    expect(play!.vars).toEqual({ team_users: people, removed_users: ["caio", "davi"] });
    expect(play!.tasks).toEqual(plays("team-access")[0]!.tasks);
  });

  // SPECSFY: AC-016
  test("AC-016 every task that uses a vault_ value has no_log, also through a template", () => {
    for (const id of IDS) {
      for (const { task, name, module, args } of everyTask(id)) {
        const source = module === "ansible.builtin.template" ? file(id, args.src.split("/").at(-1)) : "";
        // The text of a message may name a secret, and only an expression has its value.
        const uses = [JSON.stringify(task), source].some((text) => [...text.matchAll(/\{\{.*?\}\}|\{%.*?%\}/g)].some(([e]) => /\bvault_/.test(e.replace(/'[^']*'/g, "")))) || /\bvault_/.test(JSON.stringify([task.when ?? "", task.loop ?? ""]));
        expect([id, name, uses && task.no_log !== true]).toEqual([id, name, false]);
      }
      // A variable of the play may carry a secret only to the connection, which Ansible never logs.
      for (const play of plays(id)) {
        for (const [name, value] of Object.entries(play.vars)) if (/\bvault_/.test(String(value))) expect(`${name}: ${value}`).toMatch(/^(\w+_exists: \{\{ vault_\w+ is defined \}\}|ansible_(become_password|become_pass|sudo_pass): .*)$/);
      }
    }
    expect(everyTask("backup-offsite").filter((t) => t.task.no_log).map((t) => t.name)).toEqual(["Write the password of the backup", "Write the credentials of the storage"]);
  });

  // SPECSFY: AC-016
  test("AC-016 a removed person never is the account of the connection or root, and keeps the folder", () => {
    const [play] = plays("team-access");
    const all = tasks(play!);
    const guard = at(all, "Refuse to remove the account of the connection or root");
    expect(all[guard]!.args.that).toEqual(["connection_user.stdout not in removed_users", "'root' not in removed_users"]);
    expect(guard).toBeLessThan(at(all, "Create the accounts"));
    expect(all[at(all, "Lock the accounts of who left")]!.args).toEqual({ name: "{{ item }}", password_lock: true, expires: 86400 });
    expect(all[at(all, "Set the keys of each person")]!.args).toMatchObject({ key: "{{ item['keys'] | join('\n') }}", exclusive: "{{ item.name != connection_user.stdout }}" });
    expect(all.filter((t) => t.args.state === "absent" || t.args.remove).map((t) => t.args.path)).toEqual(["{{ ansible_facts.getent_passwd[item.0][4] }}/.ssh/{{ item.1 }}"]);
  });
});

describe("ansible templates: new VPS", () => {
  const [first, second] = plays("vps-setup") as [Map_, Map_];
  const prepare = tasks(first);
  const close = tasks(second);

  // SPECSFY: AC-017
  test("AC-017 the password and root only close after entering as the new user, only by key, and becoming root", () => {
    expect(JSON.stringify(first)).not.toMatch(/sshd_config|PasswordAuthentication|PermitRootLogin/);
    expect(second.vars).toMatchObject({ ansible_connection: "ssh", ansible_user: "{{ admin_user }}", ansible_ssh_user: "{{ admin_user }}", ansible_password: "", ansible_ssh_pass: "", ansible_ssh_password: "" });
    for (const option of ["PreferredAuthentications=publickey", "PasswordAuthentication=no", "KbdInteractiveAuthentication=no", "ControlPath=none"]) expect(second.vars.ansible_ssh_extra_args).toContain(`-o ${option}`);
    const order = ["Connect as the administrator with the key", "Become root as the administrator", "Require root before closing anything", "Write the SSH settings", "Check the whole SSH configuration", "Read the values sshd will use", "Require the final values", "Reload SSH"].map((name) => at(close, name));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(close[order[1]!]!.task.become).toBe(true);
    expect(close[order[2]!]!.args.that).toBe("proven_user.stdout == '0'");
  });

  // SPECSFY: AC-017
  test("AC-017 nothing hides the failure of the proof, so a wrong key stops before closing", () => {
    for (const { task, name } of [...prepare, ...close]) {
      expect([name, task.ignore_errors, task.ignore_unreachable]).toEqual([name, undefined, undefined]);
      // Only reading the connection may fail, and the next task refuses an empty answer.
      if (task.failed_when !== undefined) expect(name).toBe("Read the SSH connection in use");
    }
    for (const play of [first, second]) expect([play.ignore_errors, play.ignore_unreachable, play.strategy]).toEqual([undefined, undefined, undefined]);
    // The rescue is only around the settings of SSH: the proof is outside of it.
    const proof = close[at(close, "Connect as the administrator with the key")]!;
    const outer = second.tasks.find((t: Map_) => t.block?.some((b: Map_) => b.name === proof.name));
    expect(outer.rescue).toBeUndefined();
    expect(outer.always).toBeUndefined();
  });

  // SPECSFY: AC-017
  test("AC-017 the port of the connection is read from the server and opened before the firewall turns on", () => {
    expect(prepare[at(prepare, "Read the SSH connection in use")]!.task).toMatchObject({ become: false, "ansible.builtin.command": { argv: ["printenv", "SSH_CONNECTION"] } });
    expect(prepare[at(prepare, "Keep the port and the address of the connection")]!.args.ssh_port).toBe("{{ ssh_connection.stdout.split()[3] | int }}");
    const open = at(prepare, "Open the SSH port in use");
    expect(prepare[open]!.args).toMatchObject({ rule: "allow", port: "{{ ssh_port }}", proto: "tcp" });
    const enabled = prepare.findIndex((t) => t.module === "community.general.ufw" && t.args.state === "enabled");
    expect(open).toBeLessThan(enabled);
    expect(at(prepare, "Require an SSH connection")).toBeLessThan(open);
    expect(prepare.filter((t) => t.module === "community.general.ufw" && (t.args.policy || t.args.default)).every((t) => prepare.indexOf(t) >= enabled)).toBe(true);
    expect(JSON.stringify([first, second])).not.toMatch(/"Port /);
  });

  // SPECSFY: AC-017
  test("AC-017 a broken sudo file or half of the sudo password never gets in", () => {
    expect(prepare[at(prepare, "Allow the administrator to become root")]!.args.validate).toBe("/usr/sbin/visudo -cf %s");
    const both = prepare[at(prepare, "Require both forms of the sudo password, or none")]!;
    expect(both.args.that).toBe("admin_password_hash_exists == admin_password_exists");
    expect(prepare.indexOf(both)).toBeLessThan(prepare.findIndex((t) => !["ansible.builtin.assert"].includes(t.module)));
  });

  // SPECSFY: AC-018
  test("AC-018 the settings go in a file read first, checked by sshd as a whole and by the final value", () => {
    const write = close[at(close, "Write the SSH settings")]!.args;
    expect(write.dest).toBe("/etc/ssh/sshd_config.d/00-setupvibe.conf");
    expect(write.content).toContain("PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n");
    expect(close[at(close, "Check the whole SSH configuration")]!.args.argv).toEqual(["/usr/sbin/sshd", "-t"]);
    const values = close[at(close, "Read the values sshd will use")]!;
    expect(values.args.argv.slice(0, 2)).toEqual(["/usr/sbin/sshd", "-T"]);
    expect(values.task.loop).toEqual(["root", "{{ admin_user }}"]);
    expect(close[at(close, "Require the final values")]!.args.that).toEqual(["'pubkeyauthentication yes' in item.stdout_lines", "'passwordauthentication no' in item.stdout_lines", "'kbdinteractiveauthentication no' in item.stdout_lines", "'permitrootlogin no' in item.stdout_lines"]);
  });

  // SPECSFY: AC-018
  test("AC-018 an invalid configuration is taken back, and nothing is reloaded", () => {
    const block = "block Close the password and the login of root";
    const rescue = close.filter((t) => t.path.at(-1) === block.replace("block", "rescue"));
    expect(rescue.map((t) => t.module)).toEqual(["ansible.builtin.file", "ansible.builtin.fail"]);
    expect(rescue[0]!.args).toEqual({ path: "/etc/ssh/sshd_config.d/00-setupvibe.conf", state: "absent" });
    const inside = close.filter((t) => t.path.at(-1) === block);
    expect(inside.at(-1)!.args).toEqual({ name: "ssh", state: "reloaded" });
    expect([...prepare, ...close].filter((t) => /\.(service|systemd_service|systemd)$/.test(t.module) && t.args.name === "ssh")).toHaveLength(1);
  });

  // SPECSFY: AC-018
  test("AC-018 the address of who connects stays out of fail2ban", () => {
    const jail = prepare[at(prepare, "Set up fail2ban without blocking who is connected")]!;
    expect(jail.args.content).toContain("ignoreip = 127.0.0.1/8 ::1 {{ client_address }}");
    expect(jail.args.content).toContain("port = {{ ssh_port }}");
    expect(prepare[at(prepare, "Keep the port and the address of the connection")]!.args.client_address).toContain("ssh_connection.stdout.split()[0]");
  });

  // SPECSFY: AC-019
  test("AC-019 a simulation does not connect as a user that is not there, and says it proves nothing", () => {
    expect(second.gather_facts).toBe(false);
    for (const task of second.tasks) expect(task.when).toBeDefined();
    expect(second.tasks.filter((t: Map_) => t.when === "ansible_check_mode").map((t: Map_) => t["ansible.builtin.debug"].msg)[0]).toContain("does not prove the new way in");
    expect(second.tasks.filter((t: Map_) => t.block).map((t: Map_) => t.when)).toEqual(["not ansible_check_mode"]);
    // What needs a package that a simulation does not install looks at what is there.
    for (const t of prepare.filter((p) => /ufw|timezone|authorized_key|apt$/.test(p.module))) expect([t.name, String(t.task.when)]).toMatchObject([t.name, expect.stringContaining("not ansible_check_mode or ")]);
    expect(showTemplate("vps-setup").warnings.some((w) => /simulation/i.test(w.en) && /simulação/i.test(w["pt-BR"]))).toBe(true);
  });

  // SPECSFY: AC-019
  test("AC-019 another system stops at the first task with the cause, in every template", () => {
    for (const id of IDS) {
      const [task] = tasks(plays(id)[0]!);
      expect(task!.args.fail_msg).toContain("this machine has {{ ansible_facts.distribution }}");
      expect(task!.task.when).toBeUndefined();
    }
  });

  // SPECSFY: AC-019
  test("AC-019 a command says when it changes something, so a second run changes nothing", () => {
    for (const id of IDS) {
      for (const { task, module, args, name } of everyTask(id)) {
        if (module !== "ansible.builtin.command") continue;
        // One that changes has a condition or a file that shows it was done.
        if (task.changed_when !== false) expect([id, name, Boolean(args.creates || task.when)]).toEqual([id, name, true]);
        expect([id, name, Array.isArray(args.argv)]).toEqual([id, name, true]);
      }
      expect(JSON.stringify(plays(id))).not.toMatch(/"ansible\.builtin\.(shell|raw)"/);
    }
  });
});

test("the files of the templates are the ones in the binary", () => {
  for (const id of IDS) expect(statSync(join(FOLDER, id)).isDirectory()).toBe(true);
  expect(readdirSync(FOLDER).sort()).toEqual([...IDS].sort());
});
