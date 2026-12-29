/**
 * Ansible playbooks: list, show, syntax and refused requests (spec 0110, AC-001 to AC-003).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { symlinkSync } from "node:fs";
import { holdsSecretInArgs } from "../ansible/guard";
import { createRun } from "../ansible/history";
import { executePlaybook, inspectPlaybookYaml, planPlaybook, summarizeHosts } from "../ansible/playbooks";
import { requireProject, resolveEnvironment } from "../ansible/projects";
import { ExitCode } from "../core/app/exit-codes";
import { fixture, Lab, SECRET } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

describe("ansible playbook list and show", () => {
  // SPECSFY: AC-001
  test("AC-001 lists playbooks with file, plays and target without calling Ansible, and reports invalid YAML", async () => {
    await lab.registered();
    lab.write(
      "infra/playbooks/site.yml",
      [
        "- name: Configure web servers",
        "  hosts: web",
        "  tasks:",
        "    - name: Install nginx",
        "      ansible.builtin.debug: { msg: ok }",
        "- name: Configure database",
        "  hosts: db",
        "  tasks: []",
      ].join("\n") + "\n",
    );
    lab.write("infra/deploy.yml", "- import_playbook: playbooks/site.yml\n");
    lab.write("infra/playbooks/broken.yml", "- hosts: web\n  tasks:\n    - name: bad\n      debug:\n        msg: [unclosed\n");
    lab.write("infra/roles/nginx/tasks/main.yml", "- name: Role task\n  ansible.builtin.debug: { msg: hi }\n");

    const listed = await lab.run("playbook list", [], { project: "infra" });
    expect(listed.code).toBe(0);
    expect(lab.calls).toEqual([]);
    expect(listed.data.project).toBe("infra");

    const byFile = new Map<string, any>(listed.data.playbooks.map((p: any) => [p.file, p]));
    expect(byFile.has("roles/nginx/tasks/main.yml")).toBe(false);
    expect(byFile.get("playbooks/site.yml")).toMatchObject({
      file: "playbooks/site.yml",
      error: null,
      plays: [
        { name: "Configure web servers", hosts: "web" },
        { name: "Configure database", hosts: "db" },
      ],
    });
    expect(byFile.get("deploy.yml")).toMatchObject({
      file: "deploy.yml",
      error: null,
      plays: [{ importPlaybook: "playbooks/site.yml" }],
    });
    expect(byFile.get("playbooks/broken.yml")?.error).toBeTruthy();
  });

  // SPECSFY: AC-001
  test("AC-001 shows tasks in order, tags and reached hosts using --list-tasks, --list-tags and --list-hosts", async () => {
    await lab.registered();
    lab.exec = (call) => {
      if (call.argv.includes("--list-tasks")) return { stdout: fixture("list-tasks.txt") };
      if (call.argv.includes("--list-tags")) return { stdout: fixture("list-tags.txt") };
      if (call.argv.includes("--list-hosts")) return { stdout: fixture("list-hosts.txt") };
      return undefined;
    };

    const shown = await lab.run("playbook show", ["playbooks/site.yml"], { project: "infra", env: "producao" });
    expect(shown.code).toBe(0);
    expect(shown.data).toMatchObject({
      project: "infra",
      environment: "producao",
      file: "playbooks/site.yml",
      hosts: ["web-01", "web-02", "db-01"],
      tags: ["config", "db", "packages", "web"],
    });
    expect(shown.data.tasks.map((t: { name: string }) => t.name)).toEqual([
      "Install nginx",
      "Deploy config",
      "Check database",
    ]);
    expect(lab.calls.some((c) => c.argv.includes("--list-tasks"))).toBe(true);
    expect(lab.calls.some((c) => c.argv.includes("--list-tags"))).toBe(true);
    expect(lab.calls.some((c) => c.argv.includes("--list-hosts"))).toBe(true);
  });
});

describe("ansible playbook syntax", () => {
  // SPECSFY: AC-002
  test("AC-002 reports valid syntax without connecting to any host", async () => {
    await lab.registered();
    lab.exec = (call) => {
      if (call.argv.includes("--syntax-check")) return { code: 0, stdout: fixture("syntax-ok.txt") };
      return undefined;
    };

    const res = await lab.run("playbook syntax", ["playbooks/site.yml"], { project: "infra" });
    expect(res.code).toBe(0);
    expect(res.data).toMatchObject({ valid: true, file: "playbooks/site.yml" });
    expect(lab.calls.some((c) => c.argv.includes("--syntax-check"))).toBe(true);
  });

  // SPECSFY: AC-002
  test("AC-002 reports file, line and cause with non-zero exit code when syntax fails", async () => {
    await lab.registered();
    lab.write("infra/playbooks/broken.yml", "- hosts: web\n  tasks: [\n");
    lab.exec = (call) => {
      if (call.argv.includes("--syntax-check")) return { code: 4, stderr: fixture("syntax-error.txt") };
      return undefined;
    };

    const res = await lab.run("playbook syntax", ["playbooks/broken.yml"], { project: "infra" });
    expect(res.code).not.toBe(0);
    expect(res.data).toMatchObject({
      valid: false,
      file: "playbooks/broken.yml",
      line: 7,
    });
    expect(res.data.cause).toContain("YAML parsing failed");
    expect(res.text).toContain("playbooks/broken.yml");
    expect(res.text).toContain("7");
  });
});

describe("ansible playbook refused requests", () => {
  // SPECSFY: AC-003
  test("AC-003 refuses a file outside the project folder, including via symlink, without running Ansible", async () => {
    await lab.registered();
    const outside = lab.write("outside.yml", "- hosts: all\n  tasks: []\n");
    symlinkSync(outside, lab.path("infra/playbooks/link.yml"));

    for (const bad of ["../outside.yml", outside, "playbooks/link.yml", "-dangerous.yml"]) {
      const res = await lab.run("playbook syntax", [bad], { project: "infra" });
      expect(res.code, bad).toBe(ExitCode.USAGE);
    }
    expect(lab.calls).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 requires --environment when project has more than one and lists existing ones", async () => {
    await lab.registered();
    lab.write("infra/inventory/staging/hosts.yml", "all:\n  hosts:\n    stg-01:\n");

    const res = await lab.run("playbook show", ["playbooks/site.yml"], { project: "infra" });
    expect(res.code).toBe(ExitCode.USAGE);
    expect(res.text).toContain("producao");
    expect(res.text).toContain("staging");
    expect(lab.calls).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses invalid limit, tag, start-at and var syntax before calling Ansible", async () => {
    await lab.registered();
    const cases: Array<[string, Record<string, string | boolean>]> = [
      ["bad limit", { limit: "@hosts.txt" }],
      ["dash limit", { limit: "--evil" }],
      ["dash tag", { tag: "-evil" }],
      ["dash skip-tag", { "skip-tag": "-evil" }],
      ["dash start-at", { "start-at": "--step" }],
      ["var without equals", { var: "noequals" }],
      ["var bad name", { var: "123bad=ok" }],
      ["timeout zero", { timeout: "0" }],
      ["timeout too large", { timeout: "99999" }],
    ];
    for (const [label, opts] of cases) {
      const res = await lab.run("playbook run", ["playbooks/site.yml"], { project: "infra", "dry-run": true, ...opts });
      expect(res.code, label).toBe(ExitCode.USAGE);
    }
    expect(lab.calls).toEqual([]);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses extra var with secret name or secret value without repeating the value", async () => {
    await lab.registered();
    const secretNameRes = await lab.run("playbook run", ["playbooks/site.yml"], {
      project: "infra",
      "dry-run": true,
      var: "db_password=my-secret-pass-99",
    });
    expect(secretNameRes.code).toBe(ExitCode.USAGE);
    expect(secretNameRes.text).toContain("ansible secret");
    expect(secretNameRes.all).not.toContain("my-secret-pass-99");

    const secretValRes = await lab.run("playbook run", ["playbooks/site.yml"], {
      project: "infra",
      "dry-run": true,
      var: `app_note=prefix-${SECRET}-suffix`,
    });
    expect(secretValRes.code).toBe(ExitCode.USAGE);
    expect(secretValRes.text).toContain("ansible secret");
    expect(secretValRes.all).not.toContain(SECRET);

    const tokenVal = "ghp_1234567890abcdef1234567890abcdef1234";
    const tokenRes = await lab.run("playbook run", ["playbooks/site.yml"], {
      project: "infra",
      "dry-run": true,
      var: `note=${tokenVal}`,
    });
    expect(tokenRes.code).toBe(ExitCode.USAGE);
    expect(tokenRes.text).toContain("ansible secret");
    expect(tokenRes.all).not.toContain(tokenVal);
    expect(lab.calls).toEqual([]);
  });
});

describe("ansible playbook limits found in review", () => {
  // SPECSFY: AC-014
  test("AC-014 a secret in --args is refused in every way of writing it, and a reference is not", async () => {
    await lab.registered();
    for (const args of ["login --password=abc123", "login --password abc123", '{"db_password": "abc123"}', "curl https://example.com/?api_token=abc123", "password: abc123", '{"app": {"password": "abc123"}}', "name=app password='a b'"]) {
      expect([args, holdsSecretInArgs(args, {}, lab.deps())]).toEqual([args, true]);
    }
    for (const args of ["uptime", "name=nginx state=restarted", "df -h --output=source", "name=app password={{ vault_app_password }}", "login --password {{ vault_app_password }}"]) {
      expect([args, holdsSecretInArgs(args, {}, lab.deps())]).toEqual([args, false]);
    }
  });

  // SPECSFY: AC-003
  test("AC-003 only a pause without a duration waits for the keyboard", () => {
    const reason = (task: string) => inspectPlaybookYaml(`- hosts: web\n  tasks:\n    - ${task}\n`).interactiveReason;
    expect(reason("pause: { seconds: 5 }")).toBeNull();
    expect(reason("ansible.builtin.pause: { minutes: 1 }")).toBeNull();
    expect(reason("pause: seconds=5")).toBeNull();
    expect(reason("pause:")).toContain("pause");
    expect(reason("pause: { prompt: Continue }")).toContain("pause");
  });

  // SPECSFY: AC-004
  test("AC-004 a playbook that changed after the plan was read does not run", async () => {
    await lab.registered();
    lab.exec = (call) => (call.argv.includes("--list-hosts") ? { stdout: fixture("list-hosts.txt") } : { stdout: "" });
    const project = requireProject("infra", lab.deps());
    const plan = await planPlaybook(project, resolveEnvironment(project, "producao"), "playbooks/site.yml", "run", {}, lab.deps());
    lab.write("infra/playbooks/site.yml", "- hosts: db\n  tasks:\n    - ansible.builtin.ping:\n");
    const before = lab.calls.length;
    await expect(executePlaybook(plan, {}, lab.deps())).rejects.toThrow("changed after the plan was read");
    expect(lab.calls.length).toBe(before);
  });

  // SPECSFY: AC-006
  test("AC-006 a machine recovered by rescue ends without the failure of the block", () => {
    const hosts = summarizeHosts([
      { type: "host_result", host: "web-01", task: "Try", status: "failed", ignored: false, message: "boom" },
      { type: "recap", hosts: { "web-01": { ok: 2, changed: 0, failed: 0, unreachable: 0, skipped: 0, rescued: 1, ignored: 0 } } },
    ] as unknown as Parameters<typeof summarizeHosts>[0]);
    expect(hosts["web-01"]).toMatchObject({ status: "ok", failedTask: null, message: null, rescued: 1 });
  });

  // SPECSFY: AC-012
  test("AC-012 a project with an execution in progress is not removed", async () => {
    await lab.registered();
    const deps = { ...lab.deps(), processAlive: () => true };
    createRun({ project: "infra", environment: "producao", kind: "run", target: "playbooks/site.yml", playbookHash: null, options: {}, actor: "cli", pid: process.pid, processStartedAt: null, parentRunId: null }, deps);
    const removed = await lab.run("project remove", ["infra"], { yes: true }, { deps: { processAlive: () => true } });
    expect(removed.code).toBe(ExitCode.USAGE);
    expect(removed.all).toContain("in progress");
    expect(requireProject("infra", lab.deps()).name).toBe("infra");
  });
});
