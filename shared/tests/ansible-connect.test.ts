/** Ansible connection test, facts, doctor and the process itself (spec 0109, AC-008 to AC-010). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { readFileSync, statSync } from "node:fs";
import { ExitCode } from "../core/app/exit-codes";
import { setCredential } from "../core/config/credentials";
import { ansibleEnv, keyCredentialName, Masker, vaultDecrypt } from "../ansible/run";
import { fixture, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

/** The recorded ping with one entry per machine of the project, whose messages the test chooses. */
function ping(results: Record<string, Record<string, unknown>>): string {
  const json = JSON.parse(fixture("ping.json"));
  const hosts = json.plays[0].tasks[0].hosts;
  const base = { ok: hosts["ok-01"], down: hosts["down-01"], nopy: hosts["nopy-01"] } as Record<string, object>;
  json.plays[0].tasks[0].hosts = Object.fromEntries(Object.entries(results).map(([name, { kind, ...rest }]) => [name, { ...base[kind as string], ...rest }]));
  return JSON.stringify(json);
}
const answer = (stdout: string, code = 0, stderr = "") => { lab.exec = (call) => (call.argv[0]!.endsWith("/ansible") ? { stdout, code, stderr } : call.argv.includes("--list") ? { stdout: fixture("inventory.json") } : undefined); };
const ansibleCall = () => lab.calls.findLast((c) => c.argv[0]!.endsWith("/ansible"))!;
const CHANGED = "Failed to connect to the host via ssh: @@@@@@@\r\n@    WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!     @\r\nHost key verification failed.";

describe("ansible ping", () => {
  // SPECSFY: AC-008
  test("AC-008 brings each machine reached, refused or down, with the time and the reason", async () => {
    await lab.registered();
    answer(ping({
      "web-01": { kind: "ok" },
      "web-02": { kind: "down", msg: "Failed to connect to the host via ssh: deploy@10.0.0.12: Permission denied (publickey,password)." },
      "db-01": { kind: "down", msg: "Failed to connect to the host via ssh: ssh: connect to host 10.0.0.21 port 22: Connection refused" },
    }), 4);
    const r = await lab.run("ping", [], { project: "infra", env: "producao" });
    expect(r.data.hosts).toMatchObject([
      { host: "db-01", status: "down", reason: "unreachable" },
      { host: "web-01", status: "reached", reason: null },
      { host: "web-02", status: "refused", reason: "access" },
    ]);
    for (const h of r.data.hosts) expect(h.durationMs).toBe(338);
    expect(r.data.hosts[0].message).toContain("Connection refused");
  });

  // SPECSFY: AC-008
  test("AC-008 --limit goes to Ansible, and a pattern that reads a file or matches nothing is refused", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "ok" }, "web-02": { kind: "ok" } }));
    expect((await lab.run("ping", [], { limit: "web" })).code).toBe(0);
    expect(ansibleCall().argv).toContain("--limit=web");
    expect((await lab.run("ping", [], { limit: "@/etc/passwd" })).code).toBe(ExitCode.USAGE);
    answer("", 1, "[ERROR]: Specified inventory, host pattern and/or --limit leaves us with no hosts to target.\n");
    expect((await lab.run("ping", [], { limit: "zzz" })).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-008
  test("AC-008 one machine down does not hide the others, and the command ends with an error", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "ok" }, "db-01": { kind: "down", msg: "ssh: connect to host 10.0.0.21 port 22: Connection timed out" } }), 4);
    const r = await lab.run("ping");
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.data).toMatchObject({ reached: 1, failed: 1 });
    expect(r.text).toContain("web-01");
    expect(r.text).toContain("db-01");
  });

  // SPECSFY: AC-008
  test("AC-008 tells the changed identity, the unknown one and the missing Python apart", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "down", msg: CHANGED }, "web-02": { kind: "down", msg: "Failed to connect to the host via ssh: Host key verification failed." }, "db-01": { kind: "nopy" } }), 4);
    expect((await lab.run("ping")).data.hosts).toMatchObject([
      { host: "db-01", status: "failed", reason: "no-python" },
      { host: "web-01", status: "refused", reason: "identity-changed" },
      { host: "web-02", status: "refused", reason: "identity-unknown" },
    ]);
  });
});

describe("facts and doctor", () => {
  // SPECSFY: AC-009
  test("AC-009 facts brings system, processor, memory, disks, addresses and Python, and nothing else", async () => {
    await lab.registered();
    answer(fixture("facts.json"));
    const r = await lab.run("facts", ["web-01"], { project: "infra", env: "producao" });
    expect(r.code).toBe(0);
    expect(r.data.facts).toMatchObject({
      host: "web-01", system: "Debian", version: "13.5", architecture: "x86_64", processor: "12th Gen Intel(R) Core(TM) i5-12400", cores: 12,
      memoryBytes: 19531 * 1024 * 1024, disks: [{ mount: "/", device: "/dev/sda1", type: "ext4", sizeBytes: 312234934272 }], addresses: ["10.0.0.11", "fe80::1"], python: "3.13.5",
    });
    expect(r.all).not.toContain(SECRET);
    expect((await lab.run("facts", ["nada"])).code).toBe(ExitCode.NOT_FOUND);
  });

  // SPECSFY: AC-009
  test("AC-009 a machine whose identity changed is refused and explained, and never accepted", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "down", msg: CHANGED } }), 4);
    const r = await lab.run("facts", ["web-01"]);
    expect(r.code).toBe(ExitCode.NETWORK_OR_API);
    expect(r.text).toContain("identity");
    expect(r.text).toContain("ssh-keygen -R");
    expect(ansibleCall().env.ANSIBLE_HOST_KEY_CHECKING).toBe("True");
    expect(lab.received()).not.toContain("StrictHostKeyChecking=no");
  });

  // SPECSFY: AC-009
  test("AC-009 doctor checks the version, the configuration, the environments, the keys and the collections, each with its fix", async () => {
    await lab.registered(null);
    lab.exec = (call) => call.argv[0]!.endsWith("ansible-galaxy") ? { stdout: '{"/c": {"ansible.posix": {"version": "2.1.0"}}}' }
      : call.argv.includes("--version") ? { stdout: "ansible [core 2.19.4]\n" } : { code: 4, stderr: "[ERROR]: Attempting to decrypt but no vault secrets found.\n" };
    const r = await lab.run("doctor", ["infra"]);
    const check = (id: string) => r.data.checks.find((c: { id: string }) => c.id === id);
    expect(check("ansible")).toMatchObject({ status: "ok" });
    expect(check("config")).toMatchObject({ status: "ok" });
    expect(check("environment:producao")).toMatchObject({ status: "ok" });
    expect(check("key:producao")).toMatchObject({ status: "fail" });
    expect(check("key:producao").solution).toContain("ansible key set");
    expect(check("collection:nada.falta").solution).toContain("ansible-galaxy collection install");
    expect(check("collection:ansible.posix")).toMatchObject({ status: "ok" });
    expect(r.code).toBe(ExitCode.CONFIG);
  });

  // SPECSFY: AC-009
  test("AC-009 doctor answers without Ansible, with an old one, and reminds a key with no copy", async () => {
    await lab.registered();
    const missing = await lab.run("doctor", ["infra"], {}, { missing: true });
    expect(missing.data.checks[0]).toMatchObject({ id: "ansible", status: "fail" });
    expect(missing.data.checks[0].solution).toContain("setupvibe linux install ansible");
    lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\nhost_key_checking = False\n");
    lab.exec = (call) => call.argv.includes("--version") ? { stdout: "ansible [core 2.12.0]\n" } : undefined;
    const old = await lab.run("doctor", ["infra"]);
    expect(old.data.checks[0]).toMatchObject({ status: "warn" });
    expect(old.data.checks[0].message).toContain("2.19");
    expect(old.data.checks.find((c: { id: string }) => c.id === "config")).toMatchObject({ status: "warn" });
    expect(old.data.checks.find((c: { id: string }) => c.id === "key:producao")).toMatchObject({ status: "warn" });
  });
});

describe("identity check turned off by the project", () => {
  // SPECSFY: AC-009
  test("AC-009 doctor, ping and facts tell the file and the line that turn the SSH identity check off, and change nothing", async () => {
    await lab.registered();
    lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\n\n[ssh_connection]\n# ssh_args = -o StrictHostKeyChecking=no\nssh_args = -o ControlMaster=auto\n  -o UserKnownHostsFile=/dev/null\n");
    lab.write("infra/inventory/producao/group_vars/db.yml", "a: 1\nansible_ssh_common_args: '-o StrictHostKeyChecking=no'\n");
    const before = lab.snapshot("infra");
    const places = [["ansible.cfg", 7], ["inventory/producao/group_vars/db.yml", 2]];
    const doctor = await lab.run("doctor", ["infra"]);
    const checks = doctor.data.checks.filter((c: { id: string }) => c.id.startsWith("ssh-identity"));
    expect(checks.map((c: { status: string }) => c.status)).toEqual(["warn", "warn"]);
    for (const [i, [file, line]] of places.entries()) expect(checks[i].message).toContain(`${file}:${line}`);
    answer(ping({ "web-01": { kind: "ok" } }));
    const r = await lab.run("ping");
    expect(r.data.warnings.map((w: { file: string; line: number }) => [w.file, w.line])).toEqual(places);
    expect(r.text).toContain("ansible.cfg:7");
    answer(fixture("facts.json"));
    const facts = await lab.run("facts", ["web-01"]);
    expect(facts.data.warnings).toHaveLength(2);
    expect(facts.text).toContain("group_vars/db.yml:2");
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-009
  test("AC-009 a project that keeps the check brings no warning", async () => {
    await lab.registered();
    lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\n[ssh_connection]\nssh_args = -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=~/.ssh/other\n");
    answer(ping({ "web-01": { kind: "ok" } }));
    expect((await lab.run("ping")).data.warnings).toEqual([]);
    expect((await lab.run("doctor", ["infra"])).data.checks.filter((c: { id: string }) => c.id.startsWith("ssh-identity"))).toEqual([]);
  });
});

describe("the Ansible process", () => {
  // SPECSFY: AC-010
  test("AC-010 the key goes by a client program and is in no argument, environment, file or output", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "ok" } }));
    const r = await lab.run("ping");
    const { argv } = ansibleCall();
    const id = argv[argv.indexOf("--vault-id") + 1]!;
    expect(id).toMatch(/^producao@.*-client$/);
    const script = id.slice("producao@".length);
    expect(statSync(script).mode & 0o777).toBe(0o700);
    expect(readFileSync(script, "utf8")).toContain("'/opt/setupvibe' 'linux' 'ansible' 'key' 'client' \"$@\"");
    expect(lab.received() + r.all + lab.logs() + Object.values(lab.snapshot(".setupvibe")).join("\n")).not.toContain(KEY);
  });

  // SPECSFY: AC-010
  test("AC-010 the client gives the key of a registered environment, and refuses a terminal and any other", async () => {
    const path = await lab.registered();
    const given: string[] = [];
    const client = (cwd: string, env: string, tty = false) => lab.run("key client", [], { "vault-id": env }, { deps: { cwd: () => cwd, stdoutIsTty: () => tty, emitKey: (k) => { given.push(k); } } });
    expect((await client(path, "producao")).all).not.toContain(KEY);
    expect(given).toEqual([KEY]);
    expect((await client(path, "producao", true)).code).toBe(ExitCode.USAGE);
    expect((await client(path, "teste")).code).toBe(ExitCode.NOT_FOUND);
    expect((await client(lab.home, "producao")).code).toBe(ExitCode.NOT_FOUND);
    expect(given).toEqual([KEY]);
  });

  // SPECSFY: AC-010
  test("AC-010 what Ansible prints passes by the mask, in the result and in the error", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "nopy", msg: `cannot use ${SECRET} nor ${INLINE}`, module_stderr: SECRET } }), 2);
    const failed = await lab.run("ping");
    expect(failed.data.hosts[0].message).toBe("cannot use (secret) nor (secret)");
    answer("", 1, `[ERROR]: something with ${SECRET}\n`);
    const broken = await lab.run("ping");
    expect(broken.code).toBe(ExitCode.NETWORK_OR_API);
    expect(broken.text).toContain("something with (secret)");
    expect(failed.all + broken.all + lab.logs()).not.toMatch(new RegExp(`${SECRET}|${INLINE}`));
  });

  // SPECSFY: AC-010
  test("AC-010 runs in the folder of the project, without ANSIBLE_* that change the inventory or the key", async () => {
    const path = await lab.registered();
    answer(ping({ "web-01": { kind: "ok" } }));
    await lab.run("ping", [], {}, { deps: { env: { PATH: "/usr/bin", ANSIBLE_CONFIG: "/x.cfg", ANSIBLE_INVENTORY: "/x", ANSIBLE_VAULT_PASSWORD_FILE: "/x", ANSIBLE_HOST_KEY_CHECKING: "False", ANSIBLE_COLLECTIONS_PATH: "/c" } } });
    const { cwd, env, argv } = ansibleCall();
    expect(cwd).toBe(path);
    expect(argv).toContain("inventory/producao");
    expect(env).toMatchObject({ PATH: "/usr/bin", ANSIBLE_COLLECTIONS_PATH: "/c", ANSIBLE_HOST_KEY_CHECKING: "True" });
    for (const name of ["ANSIBLE_CONFIG", "ANSIBLE_INVENTORY", "ANSIBLE_VAULT_PASSWORD_FILE"]) expect(env[name]).toBeUndefined();
    expect(ansibleEnv({ ansible_x: "1", HOME: "/h" })).toMatchObject({ HOME: "/h" });
  });

  // SPECSFY: AC-010
  test("AC-010 the mask covers short, multi-line, encoded and nested values without masking itself", () => {
    const masker = new Masker();
    for (const value of ["abc", "secret", 5432, "line one of it\nline two of it", 'q"uote-9'] as const) masker.addValue(value);
    expect(masker.text("abc abcd u:abc@h")).toBe("(secret) abcd u:(secret)@h");
    expect(masker.text("secret")).toBe("(secret)");
    expect(masker.text(`x ${Buffer.from('q"uote-9').toString("base64")} ${encodeURIComponent('q"uote-9')} ${JSON.stringify('q"uote-9')}`)).toBe('x (secret) (secret) "(secret)"');
    expect(masker.value({ a: [5432, "line two of it"], password: "zz", n: 1, ok: true })).toEqual({ a: ["(secret)", "(secret)"], password: "(secret)", n: 1, ok: true });
  });

  // SPECSFY: AC-010
  test("AC-010 opens a file of the real ansible-vault in memory, and a wrong key opens nothing", () => {
    expect(vaultDecrypt(fixture("vault.yml.txt"), KEY)).toBe(`vault_db_password: ${SECRET}\n`);
    expect(vaultDecrypt(fixture("vault.yml.txt"), "other")).toBeNull();
    expect(vaultDecrypt("$ANSIBLE_VAULT;1.1;AES256\nzz\n", KEY)).toBeNull();
  });

  // SPECSFY: AC-010
  test("AC-010 each environment has its own credential, whatever its name", () => {
    expect(keyCredentialName("infra", "producao")).toBe("ansible.infra.producao");
    const odd = ["Produção", "produção", "a".repeat(60), "a.b", "a_b"].map((env) => keyCredentialName("i".repeat(32), env));
    expect(new Set(odd).size).toBe(odd.length);
    for (const name of odd) expect(() => setCredential(name, "x")).not.toThrow();
  });
});

describe("the identity of a machine changed", () => {
  // SPECSFY: AC-008
  test("AC-008 the hint has the address and the port that known_hosts keeps, and the name only without an address", async () => {
    await lab.registered();
    answer(ping({ "web-01": { kind: "down", msg: CHANGED }, "web-02": { kind: "down", msg: CHANGED } }), 4);
    const r = await lab.run("ping", [], { project: "infra", env: "producao" });
    expect(r.text).toContain('ssh-keygen -R "[10.0.0.11]:2222"');
    expect(r.text).toContain("ssh-keygen -R web-02 and");
    expect(r.text).not.toContain("ssh-keygen -R web-01");
    expect(r.data.hosts[0].solution).toContain('"[10.0.0.11]:2222"');
  });
});
