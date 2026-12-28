/** Key of each environment: save, generate, rotate, export and import (spec 0109, AC-015 to AC-017). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ExitCode } from "../core/app/exit-codes";
import { listCredentials, setCredential } from "../core/config/credentials";
import { environmentKey, keyCredentialName, vaultDecrypt } from "../ansible/run";
import { inlineSecrets } from "../ansible/source-yaml";
import { INLINE, KEY, Lab, SECRET, vaultEncrypt } from "./fixtures/ansible/harness";

let lab: Lab;
beforeEach(() => { lab = new Lab(); });
afterEach(() => lab.close());

const VAULT = "infra/inventory/producao/group_vars/all/vault.yml";
const WEB = "infra/inventory/producao/group_vars/web/vars.yml";
const PASS = "a long phrase 42";
const target = { project: "infra", env: "producao" };
const stored = () => environmentKey("infra", "producao");
const key = (verb: string, options: Record<string, string | boolean> = {}, stdin?: string, args: string[] = []) => lab.run(`key ${verb}`, args, { ...target, ...options }, { stdin });
const inline = () => vaultDecrypt(inlineSecrets(lab.read(WEB), WEB)[0]!.encrypted, stored()!);
function hidden(outputs: Array<{ all: string }>, ...values: string[]) {
  const text = outputs.map((o) => o.all).join("\n") + lab.received() + lab.logs() + Object.values(lab.snapshot(".setupvibe")).join("\n");
  for (const value of values) expect(text).not.toContain(value);
}
/** A second environment, with nothing encrypted. */
const staging = () => lab.write("infra/inventory/teste/hosts.yml", "all:\n  hosts:\n    web-01:\n");

describe("saving, generating and removing", () => {
  // SPECSFY: AC-015
  test("AC-015 generate saves a random key and asks for a copy, and never replaces one or guesses for files that exist", async () => {
    await lab.registered(null);
    staging();
    const r = await key("generate", { env: "teste", yes: true });
    expect(r.code).toBe(0);
    const value = environmentKey("infra", "teste")!;
    expect(value.length).toBeGreaterThanOrEqual(40);
    expect(r.text).toContain("ansible key export");
    const again = await key("generate", { env: "teste", yes: true });
    expect(again.code).toBe(ExitCode.USAGE);
    expect(again.text).toContain("ansible key rotate");
    const files = await key("generate", { yes: true });
    expect(files.code).toBe(ExitCode.USAGE);
    expect(files.text).toContain("ansible key set");
    expect(stored()).toBeUndefined();
    hidden([r, again, files], value);
  });

  // SPECSFY: AC-015
  test("AC-015 set only takes a key that opens the encrypted files of the environment", async () => {
    await lab.registered(null);
    const wrong = await key("set", { "key-stdin": true, yes: true }, "wrong-key-5555\n");
    expect(wrong.code).toBe(ExitCode.CREDENTIALS);
    expect(wrong.text).toContain("vault.yml");
    expect(stored()).toBeUndefined();
    expect((await key("set", { yes: true })).text).toContain("--key-stdin");
    const right = await key("set", { "key-stdin": true, yes: true }, `${KEY}\n`);
    expect(right.code).toBe(0);
    expect(stored()).toBe(KEY);
    hidden([wrong, right], KEY, "wrong-key-5555");
  });

  // SPECSFY: AC-015
  test("AC-015 list tells for each environment whether there is a key, if it opens the files and if it was exported", async () => {
    await lab.registered();
    staging();
    const list = async () => (await lab.run("key list", [], { project: "infra" }));
    const r = await list();
    expect(r.data.keys).toEqual([
      { environment: "producao", state: "ok", stored: true, encryptedFiles: 2, locked: [], exportedAt: null, rotationPending: false },
      { environment: "teste", state: "not-needed", stored: false, encryptedFiles: 0, locked: [], exportedAt: null, rotationPending: false },
    ]);
    setCredential(keyCredentialName("infra", "producao"), "wrong-key-5555");
    const wrong = await list();
    expect(wrong.data.keys[0]).toMatchObject({ state: "wrong", locked: ["inventory/producao/group_vars/all/vault.yml", "inventory/producao/group_vars/web/vars.yml"] });
    hidden([r, wrong], KEY, "wrong-key-5555");
  });

  // SPECSFY: AC-015
  test("AC-015 remove asks for the name of the environment typed", async () => {
    await lab.registered();
    for (const options of [{ yes: true }, { yes: true, "confirm-name": "teste" }] as Array<Record<string, string | boolean>>) {
      const r = await key("remove", options);
      expect(r.code).toBe(ExitCode.USAGE);
      expect(r.text).toContain("--confirm-name producao");
      expect(stored()).toBe(KEY);
    }
    expect((await key("remove", { "confirm-name": "producao" })).code).toBe(0);
    expect(stored()).toBeUndefined();
    expect((await key("remove", { "confirm-name": "producao" })).code).toBe(ExitCode.NOT_FOUND);
  });
});

describe("rotating", () => {
  const rotate = () => key("rotate", { "confirm-name": "producao" });

  // SPECSFY: AC-016
  test("AC-016 every encrypted file and inline value goes to the new key, and the old one opens nothing", async () => {
    await lab.registered();
    const binary = Buffer.from([0, 255, 254, 10, 128]);
    lab.write("infra/files/cert.p12", vaultEncrypt(binary, KEY, ""));
    expect((await key("rotate")).text).toContain("--confirm-name producao");
    const r = await rotate();
    expect(r.code).toBe(0);
    const fresh = stored()!;
    expect(fresh).not.toBe(KEY);
    expect(vaultDecrypt(lab.read(VAULT), fresh)).toBe(`vault_db_password: ${SECRET}\n`);
    expect(vaultDecrypt(lab.read(VAULT), KEY)).toBeNull();
    expect(inline()).toBe(INLINE);
    expect(lab.read(WEB)).toStartWith("api_token: !vault |\n          $ANSIBLE_VAULT;1.2;AES256;producao\n");
    expect(vaultDecrypt(lab.read("infra/files/cert.p12"), KEY)).toBeNull();
    expect(r.data.files).toHaveLength(3);
    expect(listCredentials()).toEqual([keyCredentialName("infra", "producao")]);
    hidden([r], KEY, fresh, SECRET, INLINE);
  });

  // SPECSFY: AC-016
  test("AC-016 the files with the old key stay in a copy, told in the output, and the copy of the key is forgotten", async () => {
    await lab.registered();
    await key("export", { out: lab.path("k.svkey"), "passphrase-stdin": true }, PASS);
    const r = await rotate();
    expect(r.text).toContain(r.data.backup);
    const copy = join(r.data.backup, VAULT.slice("infra/".length));
    expect(vaultDecrypt(readFileSync(copy, "utf8"), KEY)).toContain(SECRET);
    expect(statSync(copy).mode & 0o777).toBe(0o600);
    expect((await lab.run("key list", [], { project: "infra" })).data.keys[0].exportedAt).toBeNull();
    expect(r.text).toContain("ansible key export");
  });

  // SPECSFY: AC-016
  test("AC-016 a file that fails, before or after the writing, leaves the files and the key as they were", async () => {
    await lab.registered();
    const before = lab.snapshot("infra");
    let seen = 0;
    lab.exec = (call) => (call.argv[0]!.endsWith("ansible-vault") && ++seen === 2 ? { code: 1, stderr: "[ERROR]: no\n" } : undefined);
    expect((await rotate()).code).toBe(ExitCode.CONFIG);
    expect(seen).toBe(2);
    lab.exec = (call) => (call.argv[0]!.endsWith("ansible-inventory") ? { code: 1, stderr: "[ERROR]: broken\n" } : undefined);
    const r = await rotate();
    expect(r.code).toBe(ExitCode.CONFIG);
    expect(lab.snapshot("infra")).toEqual(before);
    expect(stored()).toBe(KEY);
    expect(listCredentials()).toHaveLength(1);
  });

  // SPECSFY: AC-016
  test("AC-016 a rotation cut in the middle is finished by the next one", async () => {
    await lab.registered();
    const { nextKeyName } = await import("../ansible/run");
    setCredential(nextKeyName("infra", "producao"), "half-way-key-1");
    lab.write(VAULT, vaultEncrypt(`vault_db_password: ${SECRET}\n`, "half-way-key-1"));
    expect((await lab.run("key list", [], { project: "infra" })).data.keys[0].rotationPending).toBe(true);
    expect((await rotate()).code).toBe(0);
    expect(vaultDecrypt(lab.read(VAULT), stored()!)).toContain(SECRET);
    expect(inline()).toBe(INLINE);
    expect(listCredentials()).toHaveLength(1);
  });

  // SPECSFY: AC-016
  test("AC-016 refuses when a file does not open, or when another environment opens the same shared file", async () => {
    await lab.registered();
    staging();
    lab.write("infra/group_vars/all/vault.yml", vaultEncrypt("shared: 1\n", KEY));
    setCredential(keyCredentialName("infra", "teste"), KEY);
    const before = lab.snapshot("infra");
    const shared = await rotate();
    expect(shared.code).toBe(ExitCode.USAGE);
    expect(shared.text).toContain("teste");
    lab.write(`${VAULT}.yml`, vaultEncrypt("x: 1\n", "someone-else"));
    const locked = await rotate();
    expect(locked.code).toBe(ExitCode.CREDENTIALS);
    expect(locked.text).toContain("vault.yml.yml");
    expect(lab.snapshot("infra")).toMatchObject(before);
    expect(stored()).toBe(KEY);
  });
});

describe("exporting and importing", () => {
  const out = () => lab.path("copy.svkey");
  const send = (options = {}, stdin = PASS) => key("export", { out: out(), "passphrase-stdin": true, ...options }, stdin);

  // SPECSFY: AC-017
  test("AC-017 the file is encrypted by the phrase, only the owner reads it, and nothing is overwritten", async () => {
    await lab.registered();
    const r = await send();
    expect(r.code).toBe(0);
    expect(statSync(out()).mode & 0o777).toBe(0o600);
    const text = readFileSync(out(), "utf8");
    expect(text).not.toContain(KEY);
    expect(text).toContain("scrypt");
    expect((await lab.run("key list", [], { project: "infra" })).data.keys[0].exportedAt).toBeString();
    expect((await send()).code).toBe(ExitCode.USAGE);
    expect(readFileSync(out(), "utf8")).toBe(text);
    expect((await send({ out: lab.path("b.svkey") }, "short")).code).toBe(ExitCode.USAGE);
    hidden([r], KEY, PASS);
  });

  // SPECSFY: AC-017
  test("AC-017 the right phrase makes the environment open on another machine", async () => {
    await lab.registered();
    await send();
    await key("remove", { "confirm-name": "producao" });
    const r = await key("import", { "passphrase-stdin": true, yes: true }, `${PASS}\n`, [out()]);
    expect(r.code).toBe(0);
    expect(stored()).toBe(KEY);
    hidden([r], KEY, PASS);
  });

  // SPECSFY: AC-017
  test("AC-017 a wrong phrase, a changed file and a key that opens nothing are refused, and nothing changes", async () => {
    await lab.registered();
    await send();
    await key("remove", { "confirm-name": "producao" });
    const load = (stdin: string) => key("import", { "passphrase-stdin": true, yes: true }, stdin, [out()]);
    const wrong = await load("another phrase 1");
    expect(wrong.code).toBe(ExitCode.CREDENTIALS);
    expect(wrong.text).toContain("phrase");
    const file = JSON.parse(readFileSync(out(), "utf8"));
    writeFileSync(out(), JSON.stringify({ ...file, kdf: { ...file.kdf, n: 2 ** 30 } }));
    expect((await load(PASS)).code).toBe(ExitCode.USAGE);
    writeFileSync(out(), JSON.stringify(file));
    lab.write(VAULT, vaultEncrypt("x: 1\n", "someone-else"));
    expect((await load(PASS)).code).toBe(ExitCode.CREDENTIALS);
    expect(stored()).toBeUndefined();
    hidden([wrong], KEY, PASS, "another phrase 1");
  });

  // SPECSFY: AC-017
  test("AC-017 a place inside a Git repository is refused without --allow-in-repo", async () => {
    await lab.registered();
    mkdirSync(lab.path("infra/.git"));
    const inside = { out: lab.path("infra/files/k.svkey") };
    mkdirSync(lab.path("infra/files"));
    const r = await send(inside);
    expect(r.code).toBe(ExitCode.USAGE);
    expect(r.text).toContain("--allow-in-repo");
    expect(readdirSync(lab.path("infra/files"))).toEqual([]);
    expect((await send({ ...inside, "allow-in-repo": true })).code).toBe(0);
    expect(existsSync(inside.out)).toBe(true);
  });
});

describe("a key without a copy", () => {
  const key = (verb: string, options: Record<string, string | boolean> = {}) => lab.run(`key ${verb}`, [], { project: "infra", env: "producao", ...options });
  const EXPORT = "ansible key export --project infra --env producao --out <file>";

  // SPECSFY: AC-016
  test("AC-016 the plan and the refusal of rotate say that the copy needs the old key, with the command that exports it", async () => {
    await lab.registered();
    const plan = await key("rotate", { "dry-run": true });
    expect(plan.text).toContain("only opens with the old key, which was never exported");
    expect(plan.text).toContain(EXPORT);
    expect(plan.data.notes).toHaveLength(1);
    expect((await key("rotate")).text).toContain(EXPORT);
  });

  // SPECSFY: AC-016
  test("AC-016 the plan and the refusal of remove say the same of the encrypted files", async () => {
    await lab.registered();
    const plan = await key("remove", { "dry-run": true });
    expect(plan.text).toContain("only open with this key, which was never exported");
    expect(plan.text).toContain(EXPORT);
    expect((await key("remove")).text).toContain(EXPORT);
  });

  // SPECSFY: AC-016
  test("AC-016 with an exported key nothing is said", async () => {
    await lab.registered();
    expect((await lab.run("key export", [], { project: "infra", env: "producao", out: lab.path("k.svkey"), "passphrase-stdin": true }, { stdin: "a long phrase of the test" })).code).toBe(0);
    for (const verb of ["rotate", "remove"]) {
      expect((await key(verb, { "dry-run": true })).data.notes, verb).toEqual([]);
      expect((await key(verb)).text, verb).not.toContain("never exported");
    }
  });
});
