/** Check with ansible-lint and automatic correction (spec 0113, AC-008 to AC-013). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { applyLintFix, lintProject, planLintFix } from "../ansible/lint";
import { requireProject, type AnsibleProject } from "../ansible/projects";
import type { AnsibleCall } from "../ansible/run";
import { withEdition } from "../core/app/edition";
import type { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { fixture, Lab, SECRET, type Answer } from "./fixtures/ansible/harness";

const CLEAN = fixture("lint-clean.json");
const FINDINGS = fixture("lint-findings.json");
const PLAYBOOK = "- name: Firewall\n  hosts: all\n  tasks:\n    - name: liberar\n      community.general.ufw:\n        rule: allow\n    - command: uptime\n      become: yes\n";
const FIXED = `---\n${PLAYBOOK.replace("yes", "true")}`;
const OPEN = "open-value-3333";
const PRIVATE = "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAA\n-----END OPENSSH PRIVATE KEY-----\n";

let lab: Lab;
let project: AnsibleProject;
let temporary: string;
const saved = process.env.TMPDIR;
/** What the lint answers; it may write in the folder it runs in, as `--fix` does. */
let lint: (call: AnsibleCall) => Answer | undefined;

beforeEach(async () => {
  lab = new Lab();
  await lab.registered();
  project = requireProject("infra");
  temporary = mkdtempSync(join(tmpdir(), "sv-lint-"));
  process.env.TMPDIR = temporary;
  lab.write("infra/playbooks/a.yml", PLAYBOOK);
  lab.write("env/bin/ansible-lint", "#!/bin/sh\n", 0o755);
  mkdirSync(lab.path("links"));
  symlinkSync(lab.path("env/bin/ansible-lint"), lab.path("links/ansible-lint"));
  lint = () => ({ stdout: CLEAN });
  lab.exec = (call) => {
    if (isLint(call)) return lint(call);
    if (call.argv.includes("collection")) return { stdout: JSON.stringify({ [lab.path("site-packages/ansible_collections")]: { "community.general": { version: "12.0.0" } }, "/opt/other/ansible_collections": { "ansible.posix": { version: "2.1.0" } } }) };
    return undefined;
  };
  lab.calls.length = 0;
});
afterEach(() => {
  if (saved === undefined) delete process.env.TMPDIR;
  else process.env.TMPDIR = saved;
  rmSync(temporary, { recursive: true, force: true });
  lab.close();
});

const isLint = (call: AnsibleCall) => call.argv[0]!.endsWith("/ansible-lint");
const deps = () => lab.deps({ env: { HOME: lab.home, PATH: "/usr/bin", VIRTUAL_ENV: lab.path("infra/.venv") }, which: (p) => (p === "ansible-lint" ? lab.path("links/ansible-lint") : `/usr/bin/${p}`) });
const runs = () => lab.calls.filter(isLint);
const option = (call: AnsibleCall, name: string) => call.argv[call.argv.indexOf(name) + 1]!;
const isFix = (call: AnsibleCall) => call.argv.some((a) => a.startsWith("--fix"));
/** Corrects every playbook of the folder, as the real lint did in the trial. */
const correct = (call: AnsibleCall): Answer => {
  if (isFix(call)) {
    const folder = join(call.cwd, "playbooks");
    for (const name of readdirSync(folder)) {
      const text = readFileSync(join(folder, name), "utf8");
      if (/: yes$/m.test(text)) writeFileSync(join(folder, name), `---\n${text.replace(/: yes$/gm, ": true")}`);
    }
  }
  return { stdout: CLEAN };
};
const failure = async (work: Promise<unknown>): Promise<AppError> => {
  try {
    await work;
  } catch (e) {
    return e as AppError;
  }
  throw new Error("it should have failed");
};

describe("ansible lint run", () => {
  // SPECSFY: AC-008
  test("AC-008 brings each finding by file, with line, column, rule, severity, text, page and whether it can be corrected", async () => {
    lint = () => ({ code: 2, stdout: FINDINGS, stderr: "Failed: 3 failure(s)\n" });
    const result = await lintProject(project, {}, deps());
    expect(result.ok).toBe(false);
    expect(result.files).toMatchObject([
      { file: "playbooks/a.yml", findings: [
        { line: 8, column: null, rule: "name[missing]", severity: "error", text: "Task/Handler: command uptime", url: "https://docs.ansible.com/projects/lint/rules/name/", fixable: false, missingCollection: null },
        { line: 9, rule: "yaml[truthy]", fixable: true },
      ] },
      { file: "playbooks/b.yml", findings: [{ line: 4, column: 7, rule: "syntax-check[unknown-module]", severity: "error" }] },
    ]);
    expect(result.totals).toEqual({ error: 3, warning: 0, note: 0, total: 3, fixable: 1 });
  });

  // SPECSFY: AC-008
  test("AC-008 no finding is right, and an answer that cannot be read is an error", async () => {
    lint = () => ({ stdout: CLEAN, stderr: "Passed: 0 failure(s)\n" });
    expect(await lintProject(project, {}, deps())).toMatchObject({ ok: true, files: [], totals: { total: 0 }, warnings: [] });
    lint = () => ({ code: 2, stdout: "" , stderr: "Something broke\n" });
    expect((await failure(lintProject(project, {}, deps()))).message).toContain("Something broke");
  });

  // SPECSFY: AC-008
  test("AC-008 only the error of the output of the syntax check is shown, with the path of the project", async () => {
    lint = (call) => ({ code: 2, stdout: fixture("lint-internal-error.json").replaceAll("/u/a/p", call.cwd) });
    const [finding] = (await lintProject(project, {}, deps())).files[0]!.findings;
    expect(finding).toMatchObject({ severity: "warning", text: "Invalid vars_files file 'vault.yml': Attempting to decrypt but no vault secrets found." });
  });
});

describe("ansible lint beside Ansible", () => {
  // SPECSFY: AC-009
  test("AC-009 always runs offline and leaves nothing in the project, whatever its settings ask", async () => {
    lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\nlog_path = ./ansible.log\nfact_caching = jsonfile\n");
    lab.write("infra/.ansible-lint", "profile: safety\nwrite_list: [all]\nrulesdir: [rules]\n");
    const before = lab.snapshot("infra");
    let config = "";
    lint = (call) => { config = readFileSync(option(call, "-c"), "utf8"); return { stdout: CLEAN }; };
    await lintProject(project, {}, deps());
    const [call] = runs();
    expect(call!.argv.slice(1, 5)).toEqual(["--offline", "--nocolor", "-f", "sarif"]);
    expect(option(call!, "--project-dir")).toBe(call!.cwd);
    // `write_list` corrects files even without --fix, and wins over the argument.
    expect(JSON.parse(config)).toEqual({ profile: "safety", rulesdir: [lab.path("infra/rules")] });
    expect(call!.env).toMatchObject({ ANSIBLE_LOG_PATH: "/dev/null", ANSIBLE_CACHE_PLUGIN: "memory", PYTHONDONTWRITEBYTECODE: "1" });
    // The list of collections writes the log of ansible.cfg too: the trial with the real one found it in the project.
    expect(lab.calls.every((c) => c.env.ANSIBLE_LOG_PATH === "/dev/null")).toBe(true);
    expect(call!.env.ANSIBLE_HOME).toStartWith(temporary);
    expect(call!.env.VIRTUAL_ENV).toBeUndefined();
    expect(lab.snapshot("infra")).toEqual(before);
    expect(readdirSync(temporary)).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 its own programs come first and the collections of Ansible reach it, only in its process", async () => {
    await lintProject(project, {}, deps());
    const [call] = runs();
    expect(call!.argv[0]).toBe(lab.path("env/bin/ansible-lint"));
    expect(call!.env.PATH).toBe(`${lab.path("env/bin")}:/usr/bin`);
    expect(call!.env.ANSIBLE_COLLECTIONS_PATH!.split(":").sort()).toEqual(["/opt/other", lab.path("site-packages")].sort());
    expect(lab.calls.filter((c) => !isLint(c)).every((c) => c.env.PATH === "/usr/bin" && c.env.ANSIBLE_COLLECTIONS_PATH === undefined)).toBe(true);
    // The key of the environment goes by the client program, never by its value.
    expect(call!.env.ANSIBLE_VAULT_IDENTITY_LIST).toMatch(/^producao@\/.*-client$/);
    expect(lab.received()).not.toContain("lab-key-0000");
  });

  // SPECSFY: AC-009
  test("AC-009 finds the environment of the lint behind a shim of mise", async () => {
    const bin = ".local/share/mise/installs/pipx-ansible-lint";
    for (const version of ["9.0.0", "26.11.1"]) lab.write(`${bin}/${version}/bin/ansible-lint`, "#!/bin/sh\n", 0o755);
    lab.write("mise", "");
    symlinkSync(lab.path("mise"), lab.path("shim-lint"));
    await lintProject(project, {}, { ...deps(), which: (p) => (p === "ansible-lint" ? lab.path("shim-lint") : `/usr/bin/${p}`) });
    expect(runs()[0]!.argv[0]).toBe(lab.path(`${bin}/26.11.1/bin/ansible-lint`));
  });

  // SPECSFY: AC-009
  test("AC-009 a module of a missing collection names it, and one of an installed collection does not", async () => {
    lint = () => ({ code: 2, stdout: FINDINGS });
    let result = await lintProject(project, {}, deps());
    expect(result.missingCollections).toEqual(["nada.falta"]);
    expect(result.files[1]!.findings[0]!.missingCollection).toBe("nada.falta");
    lint = () => ({ code: 2, stdout: FINDINGS.replaceAll("nada.falta.coisa", "community.general.uwf") });
    result = await lintProject(project, {}, deps());
    expect(result.missingCollections).toEqual([]);
  });

  // SPECSFY: AC-009
  test("AC-009 without the list of collections it still checks, and says so", async () => {
    const answers = lab.exec;
    lab.exec = (call) => (call.argv.includes("collection") ? { code: 1, stderr: "[ERROR]: broken\n" } : answers(call));
    const result = await lintProject(project, {}, deps());
    expect(result.ok).toBe(true);
    expect(result.warnings.join()).toContain("broken");
  });
});

describe("ansible lint: installation and configuration", () => {
  // SPECSFY: AC-010
  test("AC-010 without the program, says how each edition installs it", async () => {
    const missing = () => failure(lintProject(project, {}, { ...deps(), which: (p) => (p === "ansible-lint" ? null : `/usr/bin/${p}`) }));
    for (const id of ["linux", "server", "omarchy", "remote", "macos"] as const) {
      const e = await withEdition(id, missing);
      expect(e.code).toBe(ExitCode.NOT_FOUND);
      expect(e.message).toContain(`setupvibe ${id} install ansible-lint`);
      expect(e.details).toMatchObject({ program: "ansible-lint", install: `setupvibe ${id} install ansible-lint` });
    }
    expect((await withEdition("wsl", missing)).message).toContain("setupvibe remote install ansible-lint, inside the distribution");
    expect(runs()).toEqual([]);
  });

  // SPECSFY: AC-010
  test("AC-010 uses basic without a configuration, and respects the one of the project or of its repository", async () => {
    expect((await lintProject(project, {}, deps())).profile).toEqual({ name: "basic", source: "default", file: null });
    expect(option(runs()[0]!, "--profile")).toBe("basic");
    expect(option(runs()[0]!, "-c")).toBe("/dev/null");
    // Above the project it only counts inside the same repository.
    lab.write(".ansible-lint", "profile: shared\n");
    expect((await lintProject(project, {}, deps())).profile.source).toBe("default");
    mkdirSync(lab.path(".git"));
    expect((await lintProject(project, {}, deps())).profile).toEqual({ name: "shared", source: "repository", file: "../.ansible-lint" });
    lab.write("infra/.config/ansible-lint.yml", "skip_list: [yaml]\n");
    expect((await lintProject(project, {}, deps())).profile).toEqual({ name: null, source: "project", file: ".config/ansible-lint.yml" });
    expect(runs().at(-1)!.argv).not.toContain("--profile");
    expect(option(runs().at(-1)!, "-c")).toBe(lab.path("infra/.config/ansible-lint.yml"));
  });

  // SPECSFY: AC-010
  test("AC-010 an invalid configuration brings the file and the cause", async () => {
    lab.write("infra/.ansible-lint", "profile: nope\n");
    lint = () => ({ code: 3, stderr: fixture("lint-config-error.txt") });
    let e = await failure(lintProject(project, {}, deps()));
    expect(e.code).toBe(ExitCode.CONFIG);
    expect(e.message).toContain("is not valid: profile 'nope' is not one of");
    expect(e.message).not.toContain("\x1b");
    expect(e.details).toMatchObject({ file: ".ansible-lint", reason: "config" });
    lint = () => ({ code: 1, stderr: "Traceback (most recent call last):\n  File \"x.py\", line 1\nRule 'syntax-check' is unskippable, you cannot use it in 'skip_list' or 'warn_list'.\n" });
    e = await failure(lintProject(project, {}, deps()));
    expect([e.code, e.message.includes("unskippable"), e.message.includes("Traceback")]).toEqual([ExitCode.CONFIG, true, false]);
    // The real lint ends with a trace of its own code when the YAML is broken.
    lab.calls.length = 0;
    lab.write("infra/.ansible-lint", "profile: [\n");
    e = await failure(lintProject(project, {}, deps()));
    expect([e.code, e.details?.file, runs().length]).toEqual([ExitCode.CONFIG, ".ansible-lint", 0]);
  });

  // SPECSFY: AC-010
  test("AC-010 no file, the limit and a cancellation have their own cause", async () => {
    lint = () => ({ code: 5, stdout: CLEAN });
    expect(await failure(lintProject(project, {}, deps()))).toMatchObject({ code: ExitCode.NOT_FOUND, details: { reason: "no-files" } });
    lint = () => ({ code: 124, stderr: "timed out after 2 s" });
    expect((await failure(lintProject(project, { timeoutMs: 2000 }, deps()))).message).toContain("2 s");
    lint = () => ({ code: 130 });
    expect((await failure(lintProject(project, {}, deps()))).code).toBe(ExitCode.INTERRUPTED);
    const stop = new AbortController();
    lint = () => { stop.abort(); return { stdout: CLEAN }; };
    expect((await failure(lintProject(project, { signal: stop.signal }, deps()))).code).toBe(ExitCode.INTERRUPTED);
    expect(readdirSync(temporary)).toEqual([]);
  });
});

describe("ansible lint fix: plan", () => {
  // SPECSFY: AC-011
  test("AC-011 corrects a copy, shows the difference and does not touch the project", async () => {
    lint = correct;
    const before = lab.snapshot("infra");
    const plan = await planLintFix(project, {}, deps());
    expect(plan).toMatchObject({ rules: null, unchanged: false, changes: [{ path: "playbooks/a.yml", action: "update" }], profile: { name: "basic" } });
    expect(plan.changes[0]!.diff).toContain("-      become: yes\n+      become: true\n");
    expect(plan.digest).toMatch(/^[0-9a-f]{16}$/);
    expect(runs().map((c) => c.cwd).every((cwd) => cwd.startsWith(temporary))).toBe(true);
    expect(runs().map((c) => option(c, "--project-dir"))).toEqual(runs().map((c) => c.cwd));
    expect(runs().map(isFix)).toEqual([true, false]);
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-011
  test("AC-011 takes the list of rules, and refuses one with no correction or outside the profile", async () => {
    lint = correct;
    expect((await planLintFix(project, { rules: ["yaml[truthy]", "name", "yaml"] }, deps())).rules).toEqual(["name", "yaml"]);
    expect(runs()[0]!.argv).toContain("--fix=name,yaml");
    lab.calls.length = 0;
    for (const rules of [["nope"], ["all"], ["--exec"], []]) expect((await failure(planLintFix(project, { rules }, deps()))).code).toBe(ExitCode.USAGE);
    expect(lab.calls).toEqual([]);
    lint = () => ({ code: 3, stderr: "ERROR    Found invalid value(s) (fqcn) for --fix arguments, must be one of: none, yaml. Valid values are limited by the configured profile.\n" });
    const e = await failure(planLintFix(project, { rules: ["fqcn"] }, deps()));
    expect([e.code, e.message.includes("The profile basic does not check fqcn")]).toEqual([ExitCode.USAGE, true]);
  });

  // SPECSFY: AC-011
  test("AC-011 with nothing to correct it says so, and what stays comes with the plan", async () => {
    lint = () => ({ code: 2, stdout: FINDINGS });
    const plan = await planLintFix(project, {}, deps());
    expect(plan).toMatchObject({ unchanged: true, changes: [], remaining: { totals: { total: 3 } } });
    expect(runs()).toHaveLength(1);
    const outcome = await applyLintFix(project, { expected: plan.digest }, deps());
    expect(outcome.written).toEqual([]);
  });
});

describe("ansible lint fix: write", () => {
  // SPECSFY: AC-012
  test("AC-012 writes only what the plan showed", async () => {
    lint = correct;
    const before = lab.snapshot("infra");
    const { digest } = await planLintFix(project, {}, deps());
    const outcome = await applyLintFix(project, { expected: digest }, deps());
    expect(outcome.written).toEqual(["playbooks/a.yml"]);
    expect(lab.snapshot("infra")).toEqual({ ...before, "/playbooks/a.yml": FIXED });
  });

  // SPECSFY: AC-012
  test("AC-012 refuses when a file changed after the plan, or while the lint worked", async () => {
    lint = correct;
    const { digest } = await planLintFix(project, {}, deps());
    const edited = `${PLAYBOOK}    - name: Mine\n      become: yes\n`;
    lab.write("infra/playbooks/a.yml", edited);
    expect(await failure(applyLintFix(project, { expected: digest }, deps()))).toMatchObject({ details: { reason: "changed" } });
    expect(lab.read("infra/playbooks/a.yml")).toBe(edited);
    lint = (call) => { lab.write("infra/playbooks/a.yml", `${edited}# during\n`); return correct(call); };
    expect(await failure(applyLintFix(project, {}, deps()))).toMatchObject({ details: { reason: "changed" } });
    expect(lab.read("infra/playbooks/a.yml")).toBe(`${edited}# during\n`);
  });

  // SPECSFY: AC-012
  test("AC-012 a failure in the middle puts every file back", async () => {
    lab.write("infra/playbooks/b.yml", PLAYBOOK);
    lint = correct;
    const before = lab.snapshot("infra");
    // The second rename fails, after the first file is already in its place.
    const { mock } = await import("bun:test");
    const fs = await import("node:fs");
    const original = { ...fs };
    let renames = 0;
    mock.module("node:fs", () => ({ ...original, renameSync: (from: string, to: string) => {
      if (to.endsWith("/playbooks/b.yml") && renames++ === 0) throw Object.assign(new Error("no space left"), { code: "ENOSPC" });
      return original.renameSync(from, to);
    } }));
    try {
      expect((await failure(applyLintFix(project, {}, deps()))).message).toContain("no space left");
    } finally {
      mock.module("node:fs", () => original);
    }
    expect(renames).toBe(1);
    expect(lab.snapshot("infra")).toEqual(before);
  });
});

describe("ansible lint fix: secrets", () => {
  // SPECSFY: AC-013
  test("AC-013 the copy has no key, no .git and nothing encrypted, is only for the owner and is always deleted", async () => {
    lab.write("infra/.git/config", "x\n");
    lab.write("infra/files/id_ed25519", PRIVATE);
    lab.write("infra/tasks/server.pem", PRIVATE);
    lab.write("infra/.vault_pass", "lab-key-0000\n");
    lab.write("infra/group_vars/all/tls.yml", `tls_key: |\n${PRIVATE.replace(/^/gm, "  ")}\n`);
    lab.write("infra/ansible.cfg", `[defaults]\nroles_path = roles\nvault_password_file = .vault_pass\n[galaxy_server.x]\ntoken = ${OPEN}\n`);
    let seen: string[] = [];
    let content = "";
    const look = (call: AnsibleCall) => {
      const work = dirname(call.cwd);
      expect(statSync(work).mode & 0o777).toBe(0o700);
      const files = readdirSync(call.cwd, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
      expect(files.every((f) => (statSync(f).mode & 0o077) === 0)).toBe(true);
      seen = files.map((f) => f.slice(call.cwd.length + 1)).sort();
      content = files.map((f) => readFileSync(f, "utf8")).join("\n");
    };
    lint = (call) => { look(call); return correct(call); };
    const plan = await planLintFix(project, {}, deps());
    expect(seen).toContain("playbooks/a.yml");
    expect(seen.filter((f) => /\.git\/|id_ed25519|\.pem|vault_pass/.test(f))).toEqual([]);
    for (const hidden of ["ANSIBLE_VAULT", "PRIVATE KEY", "lab-key-0000", "vault_password_file", OPEN]) expect(content).not.toContain(hidden);
    expect(plan.leftOut).toEqual([
      { file: "group_vars/all/tls.yml", reason: "private-key" },
      { file: "inventory/producao/group_vars/all/vault.yml", reason: "encrypted" },
      { file: "inventory/producao/group_vars/web/vars.yml", reason: "encrypted" },
    ]);
    expect(readdirSync(temporary)).toEqual([]);
    const stop = new AbortController();
    for (const end of [(): Answer => { throw new Error("crash"); }, (): Answer => ({ code: 1, stderr: "x" }), (): Answer => { stop.abort(); return { code: 130 }; }]) {
      let work = "";
      lint = (call) => { work = call.cwd; return end(); };
      await failure(planLintFix(project, { signal: stop.signal }, deps()));
      expect([work.startsWith(temporary), existsSync(work)]).toEqual([true, false]);
    }
  });

  // SPECSFY: AC-013
  test("AC-013 a file with something encrypted is never reformatted, even if the lint changes what took its place", async () => {
    const vaults = ["inventory/producao/group_vars/all/vault.yml", "inventory/producao/group_vars/web/vars.yml"];
    const before = vaults.map((v) => lab.read(`infra/${v}`));
    lint = (call) => {
      if (isFix(call)) for (const v of vaults) writeFileSync(join(call.cwd, v), "changed: true\n");
      return correct(call);
    };
    const outcome = await applyLintFix(project, {}, deps());
    expect(outcome.written).toEqual(["playbooks/a.yml"]);
    expect(vaults.map((v) => lab.read(`infra/${v}`))).toEqual(before);
  });

  // SPECSFY: AC-013
  test("AC-013 a secret in a line of context or in a finding shows as (secret)", async () => {
    const text = `- name: Site\n  hosts: all\n  become: yes\n  vars:\n    url: postgres://u:${SECRET}@db/x\n    api_token: ${OPEN}\n    note: uses ${OPEN}\n`;
    lab.write("infra/playbooks/a.yml", text);
    lint = (call) => {
      const file = join(call.cwd, "playbooks/a.yml");
      if (isFix(call)) writeFileSync(file, text.replace("yes", "true").replace("note: uses", "note:  uses"));
      return { code: 2, stdout: FINDINGS.replaceAll("command uptime", `${OPEN} and ${SECRET}`) };
    };
    const plan = await planLintFix(project, {}, deps());
    expect(plan.changes[0]!.diff).toContain("(secret)");
    expect(plan.remaining.files[0]!.findings[0]!.text).toBe("Task/Handler: (secret) and (secret)");
    for (const secret of [SECRET, OPEN]) expect(JSON.stringify([plan, await lintProject(project, {}, deps())])).not.toContain(secret);
  });
});
