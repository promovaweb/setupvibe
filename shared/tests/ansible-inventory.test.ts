/** Ansible inventory: reading with the mask and editing that keeps the file (spec 0109, AC-004 to AC-007). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { chmodSync, statSync, symlinkSync } from "node:fs";
import { ExitCode } from "../core/app/exit-codes";
import { applyFileChanges, planFileChanges } from "../ansible/files";
import { fixture, HOSTS, INLINE, KEY, Lab, SECRET, VARS } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

const HOSTS_FILE = "infra/inventory/producao/hosts.yml";
const VARS_FILE = "infra/inventory/producao/group_vars/all/vars.yml";
const recorded = () => { lab.exec = (call) => (call.argv[0]!.endsWith("ansible-inventory") ? { stdout: fixture("inventory.json") } : undefined); };
const noKey = () => { lab.exec = () => ({ code: 4, stderr: "[ERROR]: Attempting to decrypt but no vault secrets found.\n" }); };
const variable = (data: any, name: string) => data.host.variables.find((v: { name: string }) => v.name === name);

const INI = `; machines of the office
lone-01 ansible_host=10.0.0.9

[web]
web-01 ansible_host=10.0.0.11 ansible_user=deploy   # first
web-[02:03]

[web:vars]
in_group=1

[prod:children]
web
`;
async function ini(): Promise<void> {
  lab.write("ini/ansible.cfg", "[defaults]\ninventory = hosts\n");
  lab.write("ini/hosts", INI);
  await lab.run("project add", [lab.path("ini")]);
}

describe("reading the inventory", () => {
  // SPECSFY: AC-004
  test("AC-004 brings the groups as a tree and each machine with groups, address, user and port", async () => {
    await lab.registered();
    recorded();
    const r = await lab.run("inventory show", ["infra"], { env: "producao" });
    expect(r.code).toBe(0);
    expect(r.data).toMatchObject({ project: "infra", environment: "producao", key: "ok" });
    expect(r.data.groups).toMatchObject([{ name: "prod", children: [{ name: "db", hosts: ["db-01"] }, { name: "web", hosts: ["web-01", "web-02"] }] }]);
    expect(r.data.hosts).toMatchObject([
      { name: "db-01", groups: ["db", "prod"], address: "10.0.0.21", user: null, port: null, readOnly: false },
      { name: "web-01", groups: ["prod", "web"], address: "10.0.0.11", user: "deploy", port: 2222 },
      { name: "web-02", groups: ["prod", "web"], address: "web-02" },
    ]);
  });

  // SPECSFY: AC-004
  test("AC-004 host show brings the effective variables, each with its file", async () => {
    await lab.registered();
    recorded();
    lab.write("infra/inventory/producao/host_vars/web-01.yml", "motd: hi\nhttp_port: 80\n");
    const r = await lab.run("host show", ["web-01"], { project: "infra", env: "producao" });
    expect(variable(r.data, "in_group")).toMatchObject({ value: 1, file: "inventory/producao/hosts.yml" });
    expect(variable(r.data, "http_port")).toMatchObject({ value: 80, file: "inventory/producao/host_vars/web-01.yml" });
    expect(variable(r.data, "db_password")).toMatchObject({ value: "{{ vault_db_password }}", file: "inventory/producao/group_vars/all/vars.yml" });
    expect((await lab.run("host show", ["nada"])).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-004
  test("AC-004 a script or plugin inventory is shown as read only and is not edited", async () => {
    lab.write("dyn/ansible.cfg", "[defaults]\ninventory = inv.sh\n");
    lab.write("dyn/inv.sh", "#!/bin/sh\necho '{}'\n", 0o755);
    await lab.run("project add", [lab.path("dyn")]);
    lab.exec = () => ({ stdout: JSON.stringify({ _meta: { hostvars: { "cloud-01": { ansible_host: "10.1.0.1" } } }, all: { children: ["ungrouped", "nuvem"] }, nuvem: { hosts: ["cloud-01"] } }) });
    const r = await lab.run("inventory show");
    expect(r.data.hosts).toMatchObject([{ name: "cloud-01", groups: ["nuvem"], address: "10.1.0.1", readOnly: true }]);
    const add = await lab.run("host add", ["web-09"], { address: "10.0.0.9", yes: true });
    expect(add.code).toBe(ExitCode.USAGE);
    expect(add.text).toContain("read only");
  });

  // SPECSFY: AC-004
  test("AC-004 asks for the project or the environment only when there is more than one", async () => {
    await lab.registered();
    recorded();
    expect((await lab.run("inventory show")).code).toBe(0);
    lab.write("infra/inventory/teste/hosts.yml", "all:\n  hosts:\n    t-01:\n");
    const ask = await lab.run("inventory show");
    expect(ask.code).toBe(ExitCode.USAGE);
    expect(ask.text).toContain("producao, teste");
    expect((await lab.run("inventory show", [], { env: "nada" })).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-005
  test("AC-005 a variable of an encrypted file shows its name and the word secret, never the value", async () => {
    await lab.registered();
    recorded();
    const shown = await lab.run("host show", ["db-01"]);
    expect(variable(shown.data, "vault_db_password")).toMatchObject({ value: "(secret)", secret: true, file: "inventory/producao/group_vars/all/vault.yml" });
    const all = shown.all + (await lab.run("inventory show")).all;
    expect(all).toContain("vault_db_password");
    expect(all + lab.received() + lab.logs()).not.toContain(SECRET);
    expect(lab.received()).not.toContain(KEY);
  });

  // SPECSFY: AC-005
  test("AC-005 the same value in another variable or inside a text is masked too", async () => {
    await lab.registered();
    recorded();
    const r = await lab.run("host show", ["db-01"]);
    expect(variable(r.data, "copy_open")).toMatchObject({ value: "(secret)", secret: true });
    expect(variable(r.data, "url").value).toBe("postgres://u:(secret)@h/x");
  });

  // SPECSFY: AC-005
  test("AC-005 a value encrypted inline is a secret, and so is its copy", async () => {
    await lab.registered();
    lab.write("infra/inventory/producao/host_vars/web-01.yml", `motd: "token ${INLINE}"\n`);
    lab.exec = () => {
      const json = JSON.parse(fixture("inventory.json"));
      json._meta.hostvars["web-01"].motd = `token ${INLINE}`;
      return { stdout: JSON.stringify(json) };
    };
    const r = await lab.run("host show", ["web-01"]);
    expect(variable(r.data, "api_token")).toMatchObject({ value: "(secret)", secret: true, file: "inventory/producao/group_vars/web/vars.yml" });
    expect(variable(r.data, "motd").value).toBe("token (secret)");
    expect(r.all).not.toContain(INLINE);
    expect(r.all).not.toContain("ANSIBLE_VAULT");
  });

  // SPECSFY: AC-005
  test("AC-005 without the key it shows the machines and the names of the secrets, and says the key is missing", async () => {
    await lab.registered(null);
    noKey();
    const r = await lab.run("inventory show");
    expect(r.code).toBe(0);
    expect(r.data.key).toBe("missing");
    expect(r.data.hosts.map((h: { name: string }) => h.name)).toEqual(["db-01", "web-01", "web-02"]);
    expect(r.data.secrets.map((s: { name: string }) => s.name)).toEqual(["api_token", "vault_db_password"]);
    expect(r.text).toContain("key of producao is missing");
    expect((await lab.run("host show", ["web-01"])).data.host).toMatchObject({ address: "10.0.0.11", port: 2222 });
  });

  // SPECSFY: AC-005
  test("AC-005 when ansible.cfg opens the vault by itself, what the files do not explain is a secret", async () => {
    await lab.registered(null);
    recorded();
    const r = await lab.run("host show", ["db-01"]);
    expect(variable(r.data, "vault_db_password")).toMatchObject({ value: "(secret)", secret: true });
    expect(r.all).not.toContain(SECRET);
    expect((await lab.run("inventory show")).data.key).toBe("external");
  });

  // SPECSFY: AC-005
  test("AC-005 a wrong key says so, and an open password is masked by its name", async () => {
    await lab.registered("other-key-9999");
    lab.write(VARS_FILE, `${VARS}ansible_become_password: abc\n`);
    lab.exec = () => ({ code: 4, stderr: "[ERROR]: Decryption failed (no vault secrets were found that could decrypt).\n" });
    expect((await lab.run("inventory show")).data.key).toBe("wrong");
    const r = await lab.run("host show", ["db-01"]);
    expect(variable(r.data, "ansible_become_password")).toMatchObject({ value: "(secret)", secret: true });
    expect(r.all + lab.received()).not.toContain("other-key-9999");
  });
});

describe("editing the inventory", () => {
  // SPECSFY: AC-006
  test("AC-006 host add writes only the new lines: comments, order and quotes stay byte by byte", async () => {
    await lab.registered();
    chmodSync(lab.path(HOSTS_FILE), 0o640);
    const r = await lab.run("host add", ["web-03"], { address: "10.0.0.13", user: "deploy", port: "22", group: "web", project: "infra", env: "producao", yes: true });
    expect(r.code, r.text).toBe(0);
    const added = "        web-03:\n          ansible_host: 10.0.0.13\n          ansible_user: deploy\n          ansible_port: 22\n";
    expect(lab.read(HOSTS_FILE)).toBe(HOSTS.replace("        web-02:\n", `        web-02:\n${added}`));
    expect(statSync(lab.path(HOSTS_FILE)).mode & 0o777).toBe(0o640);
  });

  // SPECSFY: AC-006
  test("AC-006 host set, host remove and the flow style keep the rest of the file", async () => {
    await lab.registered();
    expect((await lab.run("host set", ["web-01"], { address: "10.0.0.99", yes: true })).code).toBe(0);
    let expected = HOSTS.replace("10.0.0.11  # first", "10.0.0.99  # first");
    expect(lab.read(HOSTS_FILE)).toBe(expected);
    expect((await lab.run("host set", ["db-01"], { user: "root", yes: true })).code).toBe(0);
    expected = expected.replace("{ansible_host: 10.0.0.21}", "{ansible_host: 10.0.0.21, ansible_user: root}");
    expect(lab.read(HOSTS_FILE)).toBe(expected);
    expect((await lab.run("host remove", ["web-02"], { yes: true })).code).toBe(0);
    expect(lab.read(HOSTS_FILE)).toBe(expected.replace("        web-02:\n", ""));
  });

  // SPECSFY: AC-006
  test("AC-006 var set writes in group_vars of the group, keeps the style and var remove takes the line", async () => {
    await lab.registered();
    expect((await lab.run("var set", ["http_port", "8080"], { yes: true })).code).toBe(0);
    expect(lab.read(VARS_FILE)).toBe(VARS.replace("http_port: 80", "http_port: 8080"));
    expect((await lab.run("var set", ["http_port", "8081"], { group: "db", yes: true })).code).toBe(0);
    expect(lab.read("infra/inventory/producao/group_vars/db/vars.yml")).toBe("http_port: 8081\n");
    expect((await lab.run("var set", ["mode", "0644"], { host: "web-01", yes: true })).code).toBe(0);
    expect(lab.read("infra/inventory/producao/host_vars/web-01.yml")).toBe('motd: hi\nmode: "0644"\n');
    expect((await lab.run("var remove", ["http_port"], { yes: true })).code).toBe(0);
    expect(lab.read(VARS_FILE)).toBe(VARS.replace("http_port: 80\n", ""));
  });

  // SPECSFY: AC-006
  test("AC-006 group add and group remove", async () => {
    await lab.registered();
    expect((await lab.run("group add", ["cache"], { parent: "prod", yes: true })).code).toBe(0);
    expect(lab.read(HOSTS_FILE)).toBe(`${HOSTS}        cache:\n`);
    expect((await lab.run("group remove", ["cache"], { yes: true })).code).toBe(0);
    expect(lab.read(HOSTS_FILE)).toBe(HOSTS);
  });

  // SPECSFY: AC-006
  test("AC-006 --dry-run shows the difference line by line with the secrets masked, and changes nothing", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    const r = await lab.run("var set", ["http_port", "8080"], { "dry-run": true });
    expect(r.data).toMatchObject({ dryRun: true, files: [{ path: "inventory/producao/group_vars/all/vars.yml", action: "update" }] });
    expect(r.text).toContain("-http_port: 80\n+http_port: 8080\n");
    expect(r.all).not.toContain(SECRET);
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-006
  test("AC-006 an INI inventory is read and edited as INI", async () => {
    await ini();
    expect((await lab.run("host add", ["web-04"], { address: "10.0.0.14", group: "web", yes: true })).code).toBe(0);
    let expected = INI.replace("web-[02:03]\n", "web-[02:03]\nweb-04 ansible_host=10.0.0.14\n");
    expect(lab.read("ini/hosts")).toBe(expected);
    expect((await lab.run("host set", ["web-01"], { address: "10.0.0.12", port: "2200", yes: true })).code).toBe(0);
    expected = expected.replace("ansible_host=10.0.0.11 ansible_user=deploy   # first", "ansible_host=10.0.0.12 ansible_user=deploy ansible_port=2200   # first");
    expect(lab.read("ini/hosts")).toBe(expected);
    expect((await lab.run("var set", ["in_group", "2"], { group: "web", yes: true })).code).toBe(0);
    expect((await lab.run("group add", ["db"], { parent: "prod", yes: true })).code).toBe(0);
    expected = `${expected.replace("in_group=1", "in_group=2")}db\n\n[db]\n`;
    expect(lab.read("ini/hosts")).toBe(expected);
    expect((await lab.run("host remove", ["lone-01"], { yes: true })).code).toBe(0);
    expect(lab.read("ini/hosts")).toBe(expected.replace("lone-01 ansible_host=10.0.0.9\n", ""));
  });

  // SPECSFY: AC-007
  test("AC-007 refuses each invalid request with its reason and leaves the files the same", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    const cases: Array<[string, string[], Record<string, string>, number, RegExp]> = [
      ["host add", ["web-01"], { address: "10.0.0.1" }, ExitCode.USAGE, /already exists/],
      ["host add", ["web 01"], {}, ExitCode.USAGE, /Invalid machine name/],
      ["host add", ["web-07"], { group: "nada" }, ExitCode.NOT_FOUND, /group add/],
      ["host add", ["web-07"], { address: "a b" }, ExitCode.USAGE, /address/],
      ["host add", ["web-07"], { user: "-oProxyCommand=x" }, ExitCode.USAGE, /user/],
      ["host add", ["web-07"], { port: "70000" }, ExitCode.USAGE, /port/],
      ["host remove", ["nada"], {}, ExitCode.NOT_FOUND, /No machine/],
      ["host set", ["web-01"], {}, ExitCode.USAGE, /Give/],
      ["group remove", ["web"], {}, ExitCode.USAGE, /web-01, web-02/],
      ["group remove", ["prod"], {}, ExitCode.USAGE, /web/],
      ["group add", ["web"], {}, ExitCode.USAGE, /already exists/],
      ["group add", ["a-b"], {}, ExitCode.USAGE, /Invalid group name/],
      ["var remove", ["nada"], {}, ExitCode.NOT_FOUND, /nada/],
      ["var set", ["vault_db_password", "x"], {}, ExitCode.USAGE, /ansible secret set/],
      ["var set", ["api_token", "x"], { group: "web" }, ExitCode.USAGE, /ansible secret set/],
    ];
    for (const [path, args, options, code, reason] of cases) {
      const r = await lab.run(path, args, { ...options, yes: true });
      expect(r.code, `${path} ${args}: ${r.text}`).toBe(code);
      expect(r.text).toMatch(reason);
    }
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-007
  test("AC-007 a name that looks like a secret is refused without repeating the value", async () => {
    await lab.registered();
    const r = await lab.run("var set", ["db_password", "abc-typed-3333"], { yes: true });
    expect(r.code).toBe(ExitCode.USAGE);
    expect(r.text).toContain("ansible secret set");
    expect(r.all + lab.logs() + lab.received()).not.toContain("abc-typed-3333");
    expect((await lab.run("var set", ["password_length", "20"], { "dry-run": true })).code).toBe(0);
  });

  // SPECSFY: AC-007
  test("AC-007 refuses when the file changed after the plan, and nothing is lost", async () => {
    await lab.registered();
    const root = lab.path("infra");
    const plan = planFileChanges(root, [{ path: "inventory/producao/hosts.yml", after: "all:\n" }, { path: "novo.yml", after: "a: 1\n" }]);
    lab.write(HOSTS_FILE, `${HOSTS}# edited outside\n`);
    await expect(applyFileChanges(plan)).rejects.toMatchObject({ code: ExitCode.CONFIG, details: { reason: "changed" } });
    expect(lab.read(HOSTS_FILE)).toBe(`${HOSTS}# edited outside\n`);
    expect(lab.snapshot("infra")["/novo.yml"]).toBeUndefined();

    const shown = await lab.run("host remove", ["web-02"], { "dry-run": true });
    lab.write(HOSTS_FILE, `${HOSTS}# edited again\n`);
    const refused = await lab.run("host remove", ["web-02"], { expect: shown.data.digest, yes: true });
    expect(refused.code).toBe(ExitCode.CONFIG);
    expect(lab.read(HOSTS_FILE)).toBe(`${HOSTS}# edited again\n`);
  });

  // SPECSFY: AC-007
  test("AC-007 when Ansible refuses the result, the previous files return and its error appears masked", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    lab.exec = (call) => (lab.read(HOSTS_FILE) === HOSTS && !lab.snapshot("infra")["/inventory/producao/group_vars/db/vars.yml"] ? undefined : { code: 1, stderr: `[ERROR]: broken near ${SECRET}\n` });
    const r = await lab.run("host add", ["web-03"], { group: "web", yes: true });
    expect(r.code).toBe(ExitCode.CONFIG);
    expect(r.text).toContain("broken near (secret)");
    expect(lab.snapshot("infra")).toEqual(before);
    expect((await lab.run("var set", ["x", "1"], { group: "db", yes: true })).code).toBe(ExitCode.CONFIG);
    expect(lab.snapshot("infra")).toEqual(before);
    // Ansible answers 0 with no machines when it cannot parse the file.
    lab.exec = (call) => (lab.read(HOSTS_FILE) === HOSTS ? undefined : { stdout: '{"_meta":{"hostvars":{}},"all":{"children":["ungrouped"]}}', stderr: "[WARNING]: Unable to parse hosts.yml\n" });
    expect((await lab.run("host add", ["web-03"], { group: "web", yes: true })).code).toBe(ExitCode.CONFIG);
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-007
  test("AC-007 never leaves the project, not even by a link", async () => {
    await lab.registered();
    lab.write("fora/vars.yml", "a: 1\n");
    symlinkSync(lab.path("fora"), lab.path("infra/inventory/producao/group_vars/db"));
    const r = await lab.run("var set", ["a", "2"], { group: "db", yes: true });
    expect(r.code).toBe(ExitCode.USAGE);
    expect(r.text).toContain("outside the project");
    expect(lab.read("fora/vars.yml")).toBe("a: 1\n");
    expect(() => planFileChanges(lab.path("infra"), [{ path: "../fora/vars.yml", after: "" }])).toThrow("outside the project");
  });
});

describe("a value that starts with a hyphen", () => {
  const VALUE = "-o ConnectTimeout=5";
  const words = (...rest: string[]) => lab.cli(["linux", "ansible", "var", "set", "--project", "infra", "--env", "producao", "--group", "web", "--yes", ...rest]);
  const written = () => lab.read("infra/inventory/producao/group_vars/web/vars.yml");

  // SPECSFY: AC-006
  test("AC-006 var set takes it after --, and in --value=", async () => {
    await lab.registered();
    expect((await words("ansible_ssh_common_args", "--", VALUE)).exitCode).toBe(0);
    expect(written()).toContain(VALUE);
    expect((await words("ansible_ssh_extra_args", "--value=-o Compression=yes")).exitCode).toBe(0);
    expect(written()).toContain("-o Compression=yes");
  });

  // SPECSFY: AC-006
  test("AC-006 var set reads it from the standard input, without the line break", async () => {
    await lab.registered();
    const r = await lab.run("var set", ["ansible_ssh_common_args"], { group: "web", "value-stdin": true, yes: true }, { stdin: `${VALUE}\n` });
    expect(r.code).toBe(0);
    expect(written()).toMatch(/ansible_ssh_common_args: "?-o ConnectTimeout=5"?\n/);
  });

  // SPECSFY: AC-006
  test("AC-006 no value, two of them and an empty input are refused without repeating one", async () => {
    await lab.registered();
    for (const [args, options, stdin] of [[["motd"], {}, ""], [["motd", "typed-4444"], { "value-stdin": true }, "piped-5555"], [["motd", "typed-4444"], { value: "typed-6666" }, ""], [["motd"], { "value-stdin": true }, ""]] as Array<[string[], Record<string, string | boolean>, string]>) {
      const r = await lab.run("var set", args, { yes: true, ...options }, { stdin });
      expect(r.code).toBe(ExitCode.USAGE);
      expect(r.all).not.toMatch(/typed-|piped-/);
    }
  });
});
