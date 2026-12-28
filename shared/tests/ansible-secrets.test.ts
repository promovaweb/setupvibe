/** Ansible secrets: create, change, list, remove, search and protect (spec 0109, AC-011 to AC-014). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, statSync } from "node:fs";
import { ExitCode } from "../core/app/exit-codes";
import { setCredential } from "../core/config/credentials";
import { keyCredentialName, vaultDecrypt } from "../ansible/run";
import { readYamlVariables } from "../ansible/source-yaml";
import { fixture, INLINE, KEY, Lab, SECRET, vaultEncrypt } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

const NEW = "n3w-value-7777";
const ENV = "infra/inventory/producao";
const ALL = `${ENV}/group_vars/all`;
const target = { project: "infra", env: "producao" };
const opened = (file: string, key = KEY) => Object.fromEntries(readYamlVariables(vaultDecrypt(lab.read(file), key)!, file).map((v) => [v.name, v.value]));
const set = (name: string, value: string, options: Record<string, string | boolean> = {}) => lab.run("secret set", [name], { ...target, "value-stdin": true, yes: true, ...options }, { stdin: value });
/** Nothing that was printed, logged, received by the executor or written holds a value. */
function hidden(outputs: Array<{ all: string }>, ...values: string[]) {
  const text = outputs.map((o) => o.all).join("\n") + lab.received() + lab.logs() + Object.values(lab.snapshot(".setupvibe")).join("\n");
  for (const value of values) expect(text).not.toContain(value);
}
const onDisk = () => Object.values(lab.snapshot("infra")).join("\n");

describe("creating and changing", () => {
  // SPECSFY: AC-011
  test("AC-011 a value from stdin goes encrypted to vault.yml, vars.yml cites it and the comments stay", async () => {
    await lab.registered();
    const r = await set("api_password", `${NEW}\n`);
    expect(r.code).toBe(0);
    expect(opened(`${ALL}/vault.yml`)).toEqual({ vault_db_password: SECRET, vault_api_password: NEW });
    expect(lab.read(`${ALL}/vars.yml`)).toContain('api_password: "{{ vault_api_password }}"\n');
    expect(lab.read(`${ALL}/vars.yml`)).toStartWith("# Shared by every machine\nhttp_port: 80\n");
    expect(onDisk()).not.toContain(NEW);
    hidden([r], NEW, KEY);
    const call = lab.calls.find((c) => c.argv[0]!.endsWith("ansible-vault"))!;
    expect(call.argv.slice(1, 3)).toEqual(["encrypt", "--vault-id"]);
    expect(call.argv.slice(-3)).toEqual(["--output", "-", "-"]);
  });

  // SPECSFY: AC-011
  test("AC-011 generate writes a random value of the length asked and only says that it was saved", async () => {
    await lab.registered();
    const r = await lab.run("secret generate", ["redis_password"], { ...target, length: "40", yes: true });
    expect(r.code).toBe(0);
    const value = opened(`${ALL}/vault.yml`).vault_redis_password as string;
    expect(value).toMatch(/^[A-Za-z0-9]{40}$/);
    hidden([r], value);
    const again = await lab.run("secret generate", ["redis_password"], { ...target, replace: true, yes: true });
    expect(again.code).toBe(0);
    expect(opened(`${ALL}/vault.yml`).vault_redis_password).not.toBe(value);
    expect((await lab.run("secret generate", ["other"], { ...target, length: "3", yes: true })).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: AC-011
  test("AC-011 changing one keeps the others, the format of the file and the open files", async () => {
    await lab.registered();
    lab.write(`${ALL}/vault.yml`, vaultEncrypt(`# kept\nvault_db_password: ${SECRET}\nother: 'q''s'\n`, KEY, ""));
    const vars = lab.read(`${ALL}/vars.yml`);
    expect((await set("db_password", NEW)).code).toBe(0);
    expect(lab.read(`${ALL}/vault.yml`)).toStartWith("$ANSIBLE_VAULT;1.1;AES256\n");
    expect(vaultDecrypt(lab.read(`${ALL}/vault.yml`), KEY)).toBe(`# kept\nvault_db_password: "${NEW}"\nother: 'q''s'\n`);
    expect(lab.read(`${ALL}/vars.yml`)).toBe(vars);
  });

  // SPECSFY: AC-011
  test("AC-011 an inline value is changed where it is, and the rest of the file stays byte by byte", async () => {
    await lab.registered();
    const file = `${ENV}/group_vars/web/vars.yml`;
    const tail = "\n# after\nother: 1\n";
    lab.write(file, `# before\n${fixture("inline.yml.txt")}${tail}`);
    expect((await set("api_token", NEW, { group: "web" })).code).toBe(0);
    const text = lab.read(file);
    expect(text).toStartWith("# before\napi_token: !vault |\n");
    expect(text).toEndWith(tail);
    expect(vaultDecrypt(readYamlVariables(text, file)[0]!.encrypted!, KEY)).toBe(NEW);
    expect(existsSync(lab.path(`${ENV}/group_vars/web/vault.yml`))).toBe(false);
  });

  // SPECSFY: AC-011
  test("AC-011 --group and --host write in the vault of the group and of the machine, and a lone file becomes a folder with that in the plan", async () => {
    await lab.registered();
    expect((await set("web_password", NEW, { group: "web" })).code).toBe(0);
    expect(opened(`${ENV}/group_vars/web/vault.yml`)).toEqual({ vault_web_password: NEW });
    const plan = await lab.run("secret set", ["host_password"], { ...target, host: "web-01", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.notes.join()).toContain("host_vars/web-01.yml");
    expect(existsSync(lab.path(`${ENV}/host_vars/web-01.yml`))).toBe(true);
    const r = await set("host_password", NEW, { host: "web-01", expect: plan.data.digest });
    expect(r.code).toBe(0);
    expect(existsSync(lab.path(`${ENV}/host_vars/web-01.yml`))).toBe(false);
    expect(lab.read(`${ENV}/host_vars/web-01/vars.yml`)).toBe('motd: hi\nhost_password: "{{ vault_host_password }}"\n');
    expect(opened(`${ENV}/host_vars/web-01/vault.yml`)).toEqual({ vault_host_password: NEW });
  });

  // SPECSFY: AC-011
  test("AC-011 several lines keep the last break, and numbers, yes and {{ }} stay a text that Ansible does not evaluate", async () => {
    await lab.registered();
    const pem = "-----BEGIN X-----\nabc def\n-----END X-----\n";
    for (const [name, value, kept] of [["pem_secret", pem, pem], ["n_secret", "012345\n", "012345"], ["y_secret", "yes", "yes"], ["t_secret", "a{{b}}$&'\"\\", "a{{b}}$&'\"\\"]] as const) {
      expect((await set(name, value)).code).toBe(0);
      expect(opened(`${ALL}/vault.yml`)[`vault_${name}`]).toBe(kept);
    }
    expect((await set("t_secret", "c{{d}}")).code).toBe(0);
    expect(vaultDecrypt(lab.read(`${ALL}/vault.yml`), KEY)).toContain('vault_t_secret: !unsafe "c{{d}}"\n');
  });

  // SPECSFY: AC-011
  test("AC-011 a result that Ansible does not read puts every file back", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    lab.exec = (call) => (call.argv[0]!.endsWith("ansible-inventory") ? { code: 1, stderr: "[ERROR]: broken\n" } : undefined);
    const r = await set("web_password", NEW, { group: "web" });
    expect(r.code).toBe(ExitCode.CONFIG);
    expect(lab.snapshot("infra")).toEqual(before);
    hidden([r], NEW);
  });
});

describe("reading and removing", () => {
  const list = async (options = {}) => (await lab.run("secret list", [], { ...target, ...options })).data.secrets as Array<Record<string, any>>;

  // SPECSFY: AC-012
  test("AC-012 list brings the scope, the file, the uses and the environments without it, and no value", async () => {
    await lab.registered();
    lab.write("infra/inventory/teste/hosts.yml", "all:\n  hosts:\n    web-01:\n");
    lab.write("infra/roles/nginx/templates/app.conf.j2", "# db_password is here\npass={{ db_password }}\n");
    lab.write("infra/playbooks/db.yml", "- hosts: all\n  tasks:\n    - debug: {msg: x}\n      when: vault_db_password is defined\n    - user:\n        db_password: other\n");
    const r = await lab.run("secret list", [], target);
    expect(r.data).toMatchObject({ project: "infra", environment: "producao", key: "ok" });
    expect(r.data.secrets).toEqual([
      { name: "api_token", variable: "api_token", scope: { kind: "group", name: "web" }, file: "inventory/producao/group_vars/web/vars.yml", kind: "inline", opened: true, usedIn: [], missingIn: ["teste"], unknownIn: [] },
      { name: "db_password", variable: "vault_db_password", scope: { kind: "group", name: "all" }, file: "inventory/producao/group_vars/all/vault.yml", kind: "file", opened: true,
        usedIn: [{ file: "playbooks/db.yml", line: 4 }, { file: "roles/nginx/templates/app.conf.j2", line: 2 }], missingIn: ["teste"], unknownIn: [] },
    ]);
    hidden([r], SECRET, INLINE, KEY);
    expect((await list({ group: "web" })).map((s) => s.name)).toEqual(["api_token"]);
  });

  // SPECSFY: AC-012
  test("AC-012 list answers without the key, with the names the open files cite", async () => {
    await lab.registered(null);
    const r = await lab.run("secret list", [], target);
    expect(r.data.key).toBe("missing");
    expect(r.data.secrets.find((s: any) => s.name === "db_password")).toMatchObject({ variable: "vault_db_password", kind: "reference", opened: false, file: "inventory/producao/group_vars/all/vault.yml" });
    expect(r.text).toContain("ansible key set");
  });

  // SPECSFY: AC-012
  test("AC-012 show gives the value only to a terminal and with --reveal", async () => {
    await lab.registered();
    const shown: string[] = [];
    const show = (options: object, tty: boolean, json = false) => lab.run("secret show", ["db_password"], { ...target, ...options }, { json, deps: { stdoutIsTty: () => tty, emitSecret: (v) => { shown.push(v); } } });
    const refused = [await show({}, true), await show({ reveal: true }, false), await show({ reveal: true }, true, true)];
    for (const r of refused) expect(r.code).toBe(ExitCode.USAGE);
    expect(shown).toEqual([]);
    const r = await show({ reveal: true }, true);
    expect(r.code).toBe(0);
    expect(shown).toEqual([SECRET]);
    hidden([...refused, r], SECRET);
  });

  // SPECSFY: AC-012
  test("AC-012 a secret in use is only removed with --allow-in-use, with its reference, and the others stay", async () => {
    await lab.registered();
    expect((await set("api_password", NEW)).code).toBe(0);
    lab.write("infra/playbooks/site.yml", '- hosts: all\n  tasks:\n    - debug:\n        msg: "{{ db_password }}"\n');
    const before = lab.snapshot("infra");
    const refused = await lab.run("secret remove", ["db_password"], { ...target, yes: true });
    expect(refused.code).toBe(ExitCode.USAGE);
    expect(refused.text).toContain("playbooks/site.yml:4");
    expect(refused.text).toContain("--allow-in-use");
    expect(lab.snapshot("infra")).toEqual(before);
    expect((await lab.run("secret remove", ["db_password"], { ...target, yes: true, "allow-in-use": true })).code).toBe(0);
    expect(opened(`${ALL}/vault.yml`)).toEqual({ vault_api_password: NEW });
    expect(lab.read(`${ALL}/vars.yml`)).not.toContain("db_password");
    expect((await lab.run("secret remove", ["api_password"], { ...target, yes: true })).code).toBe(0);
    expect(existsSync(lab.path(`${ALL}/vault.yml`))).toBe(false);
    expect((await lab.run("secret remove", ["api_token"], { ...target, group: "web", yes: true })).code).toBe(0);
    expect(lab.read(`${ENV}/group_vars/web/vars.yml`)).not.toContain("api_token");
  });

  // SPECSFY: AC-012
  test("AC-012 --as become and --as ssh write the names Ansible expects, in the scope", async () => {
    await lab.registered();
    const as = (kind: string, options = {}) => lab.run("secret set", [], { ...target, as: kind, "value-stdin": true, yes: true, ...options }, { stdin: NEW });
    expect((await as("become")).code).toBe(0);
    expect(lab.read(`${ALL}/vars.yml`)).toContain('ansible_become_password: "{{ vault_ansible_become_password }}"');
    expect((await as("ssh", { host: "web-01" })).code).toBe(0);
    expect(lab.read(`${ENV}/host_vars/web-01/vars.yml`)).toContain('ansible_password: "{{ vault_ansible_password }}"');
    expect(opened(`${ENV}/host_vars/web-01/vault.yml`)).toEqual({ vault_ansible_password: NEW });
    lab.write(`${ENV}/group_vars/db.yml`, "ansible_become_pass: old\n");
    expect((await as("become", { group: "db" })).code).toBe(0);
    expect(lab.read(`${ENV}/group_vars/db/vars.yml`)).toBe('ansible_become_pass: "{{ vault_ansible_become_pass }}"\n');
  });
});

describe("searching and protecting", () => {
  const PEM = "-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXk\n-----END OPENSSH PRIVATE KEY-----\n";

  // SPECSFY: AC-013
  test("AC-013 scan brings each open value with the file, the line, the name and the reason, masked", async () => {
    await lab.registered();
    lab.write("infra/roles/nginx/files/id_rsa", PEM);
    lab.write("infra/roles/nginx/defaults/main.yml", "smtp:\n  password: hunter2-x\nnote: ghp_abcdefghijklmnopqrstuvwxyz0123456789\n");
    lab.write(`${ENV}/extra.ini`, "[web]\nweb-01 ansible_password=ini-pass-1\n");
    const r = await lab.run("secret scan", ["infra"]);
    expect(r.code).toBe(0);
    const rows = r.data.findings.map((f: any) => [f.file.replace("inventory/producao/", ""), f.line, f.name, f.reason]);
    expect(rows).toEqual([
      ["extra.ini", 2, "ansible_password", "name"],
      ["group_vars/all/vars.yml", 4, "copy_open", "copy"],
      ["group_vars/all/vars.yml", 5, "url", "url"],
      ["roles/nginx/defaults/main.yml", 2, "password", "name"],
      ["roles/nginx/defaults/main.yml", 3, "note", "token"],
      ["roles/nginx/files/id_rsa", 1, null, "private-key"],
    ]);
    for (const f of r.data.findings) expect(f.value).toBe("(secret)");
    hidden([r], SECRET, "hunter2-x", "ini-pass-1", "ghp_abcdef", "b3Blbn");
  });

  // SPECSFY: AC-013
  test("AC-013 references, encrypted, empty and settings about a password are no finding", async () => {
    await lab.registered();
    lab.write(`${ALL}/vars.yml`, `db_password: "{{ vault_db_password }}"\nempty_password: ""\nnull_password:\ntoken: <your token>\npassword_length: 20\nurl: "https://u:{{ x }}@h"\nrequire_password: true\nfrom_env: "{{ lookup('env', 'API_TOKEN') }}"\n# api_token: commented\n`);
    lab.write("infra/roles/nginx/tasks/main.yml", '- user:\n    name: a\n    password: "{{ db_password }}"\n    update_password: on_create\n');
    expect((await lab.run("secret scan", ["infra"])).data.findings).toEqual([]);
  });

  // SPECSFY: AC-013
  test("AC-013 protect moves the value to the vault and leaves the reference", async () => {
    await lab.registered();
    lab.write(`${ALL}/vars.yml`, "# top\nsmtp_password: open-pass-9   # mail\nhttp_port: 80\n");
    const r = await lab.run("secret protect", ["smtp_password"], { ...target, file: "group_vars/all/vars.yml", yes: true });
    expect(r.code).toBe(0);
    expect(lab.read(`${ALL}/vars.yml`)).toBe('# top\nsmtp_password: "{{ vault_smtp_password }}"   # mail\nhttp_port: 80\n');
    expect(opened(`${ALL}/vault.yml`)).toEqual({ vault_db_password: SECRET, vault_smtp_password: "open-pass-9" });
    hidden([r], "open-pass-9");
    lab.write("infra/roles/nginx/defaults/main.yml", "smtp:\n  password: deep-pass-1\nimap:\n  password: deep-pass-2\n");
    const deep = (options = {}) => lab.run("secret protect", ["password"], { ...target, file: "roles/nginx/defaults/main.yml", yes: true, ...options });
    expect((await deep()).text).toContain("--line");
    expect((await deep({ line: "4", to: "imap_password" })).code).toBe(0);
    expect(lab.read("infra/roles/nginx/defaults/main.yml")).toBe('smtp:\n  password: deep-pass-1\nimap:\n  password: "{{ vault_imap_password }}"\n');
    expect(opened(`${ALL}/vault.yml`).vault_imap_password).toBe("deep-pass-2");
  });

  // SPECSFY: AC-013
  test("AC-013 tells when the open value is in the history of Git, without passing it to git", async () => {
    await lab.registered();
    lab.write(`${ALL}/vars.yml`, "smtp_password: open-pass-9\nnew_password: open-pass-8\n");
    lab.exec = (call) => (!call.argv[0]!.endsWith("git") ? undefined : call.argv.includes("rev-parse") ? { stdout: "true\n" } : { stdout: "+smtp_password: open-pass-9\n" });
    const scan = await lab.run("secret scan", ["infra"]);
    expect(scan.data.findings.map((f: any) => [f.name, f.inGit])).toEqual([["smtp_password", true], ["new_password", false]]);
    const r = await lab.run("secret protect", ["smtp_password"], { ...target, file: "group_vars/all/vars.yml", yes: true });
    expect(r.data.inGit).toBe(true);
    expect(r.text).toMatch(/history of Git.*change/i);
    hidden([scan, r], "open-pass-9", "open-pass-8");
  });
});

describe("refusals", () => {
  // SPECSFY: AC-014
  test("AC-014 each invalid request is refused with its reason, and no file changes", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    const run = (path: string, args: string[], options = {}, stdin = NEW) => lab.run(`secret ${path}`, args, { ...target, yes: true, ...options }, { stdin });
    const refused = [
      [await run("set", ["nome ruim"], { "value-stdin": true }), ExitCode.USAGE, "name"],
      [await run("set", ["db_password"]), ExitCode.USAGE, "--value-stdin"],
      [await run("set", ["db_password", NEW]), ExitCode.USAGE, "argument"],
      [await run("set", ["db_password"], { "value-stdin": true }, "\n"), ExitCode.USAGE, "empty"],
      [await run("generate", ["db_password"]), ExitCode.USAGE, "--replace"],
      [await run("remove", ["nada"]), ExitCode.NOT_FOUND, "nada"],
      [await run("remove", ["api_token"]), ExitCode.NOT_FOUND, "--group web"],
      [await run("set", ["x_password"], { "value-stdin": true, group: "nada" }), ExitCode.NOT_FOUND, "nada"],
      [await run("set", ["x_password"], { "value-stdin": true, expect: "0000" }), ExitCode.CONFIG, "changed"],
      [await run("protect", ["http_port"], { file: "../../etc/passwd" }), ExitCode.USAGE, "outside"],
      [await run("protect", ["nada"], { file: "group_vars/all/vars.yml" }), ExitCode.NOT_FOUND, "nada"],
      [await run("protect", ["db_password"], { file: "group_vars/all/vars.yml" }), ExitCode.USAGE, "already"],
    ] as const;
    for (const [r, code, text] of refused) { expect(r.text).toContain(text); expect(r.code).toBe(code); }
    expect(lab.snapshot("infra")).toEqual(before);
    hidden(refused.map(([r]) => r), NEW);
  });

  // SPECSFY: AC-014
  test("AC-014 without the key it tells how to save or generate one", async () => {
    await lab.registered(null);
    const before = lab.snapshot("infra");
    const r = await set("db_password", NEW);
    expect(r.code).toBe(ExitCode.CREDENTIALS);
    expect(r.text).toContain("ansible key set");
    expect(r.text).toContain("ansible key generate");
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-014
  test("AC-014 a key that does not open the file is told apart, without showing it", async () => {
    await lab.registered("wrong-key-5555");
    const before = lab.snapshot("infra");
    const r = await set("db_password", NEW);
    expect(r.code).toBe(ExitCode.CREDENTIALS);
    expect(r.text).toContain("does not open");
    expect(r.text).toContain("vault.yml");
    expect(lab.snapshot("infra")).toEqual(before);
    hidden([r], "wrong-key-5555", NEW);
  });

  // SPECSFY: AC-014
  test("AC-014 a file that changes while the value is typed or encrypted is not overwritten", async () => {
    await lab.registered();
    for (const file of [`${ALL}/vars.yml`, `${ALL}/vault.yml`]) {
      const meanwhile = file.endsWith("vault.yml") ? vaultEncrypt("vault_db_password: other\n", KEY) : `${lab.read(file)}by_hand: 1\n`;
      const r = await lab.run("secret set", ["new_token"], { ...target, "value-stdin": true, yes: true }, { deps: { readStdin: async () => { lab.write(file, meanwhile); return NEW; } } });
      expect(r.code).toBe(ExitCode.CONFIG);
      expect(r.text).toContain("changed since the plan");
      expect(lab.read(file)).toBe(meanwhile);
      expect(lab.read(`${ALL}/vars.yml`)).not.toContain("new_token");
      hidden([r], NEW);
    }
  });

  // SPECSFY: AC-014
  test("AC-014 an encryption that fails or answers something else writes nothing", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    for (const answer of [{ code: 1, stderr: `[ERROR]: bad ${NEW}\n` }, { stdout: "nothing\n" }, { stdout: vaultEncrypt("other: 1\n", KEY) }]) {
      lab.exec = (call) => (call.argv[0]!.endsWith("ansible-vault") ? answer : undefined);
      const r = await set("db_password", NEW);
      expect(r.code).toBe(ExitCode.CONFIG);
      hidden([r], NEW);
    }
    expect(lab.snapshot("infra")).toEqual(before);
    expect(statSync(lab.path(`${ALL}/vault.yml`)).mode & 0o777).toBe(0o644);
    setCredential(keyCredentialName("infra", "producao"), KEY);
  });
});
