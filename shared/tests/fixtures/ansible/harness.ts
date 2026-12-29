/**
 * Shared pieces of the Ansible tests (spec 0109): a temporary data folder and
 * project, and an executor that answers with the output recorded from
 * ansible-core 2.19.4 instead of running anything.
 *
 * The values are of the test lab only: the key `lab-key-0000` opens
 * `vault.yml.txt` (`vault_db_password: lab-secret-1111`) and the inline value
 * of `inline.yml.txt` (`lab-inline-2222`).
 */
import { createCipheriv, createHmac, pbkdf2Sync, randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createAnsibleCommand } from "../../../commands/ansible";
import { AppError } from "../../../core/app/errors";
import { exitCodeName } from "../../../core/app/exit-codes";
import { withEdition, type EditionId } from "../../../core/app/edition";
import { parse } from "../../../core/cli/parser";
import type { Command, Result } from "../../../core/cli/registry";
import { setCredential } from "../../../core/config/credentials";
import { HOME_VARIABLE, MASTER_KEY_VARIABLE } from "../../../core/config/paths";
import { keyCredentialName, type AnsibleCall, type AnsibleDeps } from "../../../ansible/run";
import type { PlaybookDeps } from "../../../ansible/playbooks";
import type { Executor } from "../../../service/api/runtime";

export const KEY = "lab-key-0000";
export const SECRET = "lab-secret-1111";
export const INLINE = "lab-inline-2222";
export const fixture = (name: string) => readFileSync(join(import.meta.dir, name), "utf8");

export const HOSTS = `# Production machines
all:
  children:
    # Front ends
    web:
      hosts:
        web-01:
          ansible_host: 10.0.0.11  # first
          ansible_user: deploy
          ansible_port: 2222
        web-02:
      vars:
        in_group: 1

    db:   # databases
      hosts:
        db-01: {ansible_host: 10.0.0.21}
    prod:
      children:
        web:
        db:
`;
export const VARS = `# Shared by every machine
http_port: 80
db_password: "{{ vault_db_password }}"
copy_open: ${SECRET}
url: "postgres://u:${SECRET}@h/x"
`;

/** What ansible-vault writes for a text (format 1.2), so the tests encrypt without running it. */
export function vaultEncrypt(open: string | Uint8Array, key: string, label = "producao"): string {
  const salt = randomBytes(32);
  const derived = pbkdf2Sync(key, salt, 10_000, 80, "sha256");
  const bytes = Buffer.from(open as Uint8Array);
  const pad = 16 - (bytes.length % 16);
  const cipher = createCipheriv("aes-256-ctr", derived.subarray(0, 32), derived.subarray(64, 80));
  const data = Buffer.concat([cipher.update(Buffer.concat([bytes, Buffer.alloc(pad, pad)])), cipher.final()]);
  const mac = createHmac("sha256", derived.subarray(32, 64)).update(data).digest("hex");
  const hex = Buffer.from([salt.toString("hex"), mac, data.toString("hex")].join("\n")).toString("hex");
  return `$ANSIBLE_VAULT;${label ? `1.2;AES256;${label}` : "1.1;AES256"}\n${hex.match(/.{1,80}/g)!.join("\n")}\n`;
}

export interface Answer { code?: number; stdout?: string; stderr?: string }
export type Exec = (call: AnsibleCall) => Answer | undefined;

/** ansible-inventory --list of the hosts written in the files, enough for the check after an edit. */
function listFromFiles(call: AnsibleCall): Answer {
  const source = join(call.cwd, call.argv[call.argv.indexOf("-i") + 1]!);
  const files = statSync(source).isDirectory() ? readdirSync(source).filter((f) => f.startsWith("hosts")).map((f) => join(source, f)) : [source];
  const text = files.map((f) => readFileSync(f, "utf8").replace(/#.*$/gm, "").replaceAll("web-[02:03]", "web-02 web-03")).join("\n");
  const recorded = JSON.parse(fixture("inventory.json"));
  const names = [...new Set(text.match(/\b[a-z]+-\d\d\b/g) ?? [])];
  recorded._meta.hostvars = Object.fromEntries(names.map((n) => [n, recorded._meta.hostvars[n] ?? {}]));
  return { stdout: JSON.stringify(recorded) };
}

export class Lab {
  readonly home: string;
  private readonly own: boolean;
  readonly calls: AnsibleCall[] = [];
  private readonly saved = { home: process.env[HOME_VARIABLE], key: process.env[MASTER_KEY_VARIABLE] };
  exec: Exec = () => undefined;
  /** True to answer as a machine without Ansible. */
  missing = false;
  /** Every argv given to `cli`. */
  readonly argvs: string[][] = [];

  /** `home` is the folder of a service that already runs, which goes on owning it. */
  constructor(home?: string) {
    this.own = home === undefined;
    this.home = realpathSync(home ?? mkdtempSync(join(tmpdir(), "sv-ansible-")));
    process.env[HOME_VARIABLE] = join(this.home, ".setupvibe");
    delete process.env[MASTER_KEY_VARIABLE];
  }

  close(): void {
    if (this.own) rmSync(this.home, { recursive: true, force: true });
    for (const [name, value] of [[HOME_VARIABLE, this.saved.home], [MASTER_KEY_VARIABLE, this.saved.key]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }

  path(...parts: string[]): string { return join(this.home, ...parts); }
  write(rel: string, text: string, mode = 0o644): string {
    const path = this.path(rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, { mode });
    return path;
  }
  read(rel: string): string { return readFileSync(this.path(rel), "utf8"); }

  /** The project of the lab, as recorded, with a file encrypted whole and a value encrypted inline. */
  project(): string {
    this.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\n");
    this.write("infra/inventory/producao/hosts.yml", HOSTS);
    this.write("infra/inventory/producao/group_vars/all/vars.yml", VARS);
    this.write("infra/inventory/producao/group_vars/all/vault.yml", fixture("vault.yml.txt"));
    this.write("infra/inventory/producao/group_vars/web/vars.yml", fixture("inline.yml.txt"));
    this.write("infra/inventory/producao/host_vars/web-01.yml", "motd: hi\n");
    this.write("infra/playbooks/site.yml", "- hosts: all\n  tasks: []\n");
    this.write("infra/roles/nginx/tasks/main.yml", "[]\n");
    this.write("infra/requirements.yml", "collections:\n  - name: ansible.posix\n    version: 2.1.0\n  - nada.falta\n");
    return this.path("infra");
  }

  /** The project registered as `infra`, with the key of `producao` in the vault unless told otherwise. */
  async registered(key: string | null = KEY): Promise<string> {
    const path = this.project();
    const added = await this.run("project add", [path], { name: "infra" });
    if (added.code) throw new Error(added.text);
    if (key !== null) setCredential(keyCredentialName("infra", "producao"), key);
    return path;
  }

  /** Every file under a folder with its content, to prove nothing changed. */
  snapshot(rel: string): Record<string, string> {
    const root = this.path(rel);
    return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)).sort().map((f) => [f.slice(root.length), readFileSync(f, "latin1")]));
  }

  /** What a command receives in the place of the machine, for the routes and the tools too. */
  deps(extra: PlaybookDeps = {}): PlaybookDeps {
    return {
      which: (program) => (this.missing ? null : `/usr/bin/${program}`),
      exec: async (call) => {
        this.calls.push(call);
        const answer = this.exec(call) ?? (call.argv[0]!.endsWith("ansible-vault") ? await this.encrypt(call) : undefined) ?? (call.argv[0]!.endsWith("ansible-inventory") ? listFromFiles(call) : {});
        return { code: answer.code ?? 0, stdout: answer.stdout ?? "", stderr: answer.stderr ?? "" };
      },
      self: ["/opt/setupvibe"],
      readStdin: async () => "",
      ...extra,
    };
  }

  /** Runs a whole argv in process, from the edition on, and answers the lines of `--json`. */
  async cli(argv: string[]): Promise<{ exitCode: number; lines: string[]; envelope: { ok: boolean; data?: unknown; error?: unknown } }> {
    this.argvs.push(argv);
    const lines: string[] = [];
    const write = process.stdout.write;
    const done = (exitCode: number, envelope: { ok: boolean; data?: unknown; error?: unknown }) => {
      const plain = JSON.parse(JSON.stringify(envelope));
      return { exitCode, envelope: plain, lines: [...lines, JSON.stringify(plain)] };
    };
    return withEdition(argv[0] as EditionId, async () => {
      // The events of a run go straight to the standard output.
      process.stdout.write = ((text: string) => { lines.push(String(text).trim()); return true; }) as typeof process.stdout.write;
      try {
        const root = { name: "setupvibe", description: "", subcommands: [createAnsibleCommand(this.deps())] } as Command;
        const { command, args, options, path } = parse(root, argv.slice(1));
        const r = (await command.run!({ args, options, json: options.json === true, path, stdout: () => {}, stderr: () => {}, interactive: false })) as Result;
        if (!r.code) return done(0, { ok: true, data: r.data });
        return done(r.code, { ok: false, error: new AppError(r.code, typeof r.text === "string" ? r.text : exitCodeName(r.code)).toJSON(), data: r.data });
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        return done(e.code, { ok: false, error: e.toJSON() });
      } finally {
        process.stdout.write = write;
      }
    });
  }

  /** Executor of the operations that runs the command in this process. */
  executor: Executor = (argv, onLine) => ({
    done: this.cli(argv).then(({ exitCode, lines }) => { lines.forEach(onLine); return { exitCode, stdout: lines.join("\n") }; }),
    kill: () => {},
  });

  /** Runs one `ansible` command in process, as the CLI does. */
  async run(path: string, args: string[] = [], options: Record<string, string | boolean> = {}, extra: { deps?: PlaybookDeps; edition?: EditionId; missing?: boolean; stdin?: string; json?: boolean } = {}) {
    const printed: string[] = [];
    const deps = this.deps({ ...(extra.missing ? { which: () => null } : {}), readStdin: async () => extra.stdin ?? "", ...extra.deps });
    const id = extra.edition ?? "linux";
    return withEdition(id, async () => {
      let command: Command = createAnsibleCommand(deps);
      for (const name of path.split(" ")) command = command.subcommands!.find((c) => c.name === name)!;
      try {
        const r = (await command.run!({ args, options, json: extra.json ?? false, path: ["ansible", ...path.split(" ")], stdout: (t) => { printed.push(t); }, stderr: (t) => { printed.push(t); }, interactive: false })) as Result;
        const text = typeof r.text === "function" ? r.text() : r.text;
        return { code: r.code ?? 0, data: r.data as any, text, all: [text, JSON.stringify(r.data), ...printed].join("\n") };
      } catch (e) {
        if (!(e instanceof AppError)) throw e;
        return { code: e.code as number, data: undefined as any, text: e.message, all: [JSON.stringify(e.toJSON()), ...printed].join("\n") };
      }
    });
  }

  /** `ansible-vault encrypt`, with the key asked to the real client command as Ansible does. */
  private async encrypt(call: AnsibleCall): Promise<Answer> {
    const id = call.argv[call.argv.indexOf("--vault-id") + 1]!;
    const at = id.indexOf("@");
    const next = readFileSync(id.slice(at + 1), "utf8").includes("'--next'");
    let key: string | undefined;
    const r = await this.run("key client", [], { "vault-id": id.slice(0, at), ...(next ? { next: true } : {}) }, { deps: { cwd: () => call.cwd, stdoutIsTty: () => false, emitKey: (k) => { key = k; } } });
    if (key === undefined) return { code: 1, stderr: r.text };
    return { stdout: vaultEncrypt(call.input!, key, call.argv[call.argv.indexOf("--encrypt-vault-id") + 1]) };
  }

  /**
   * What the executor received, as text, to look for a value that should not
   * be there. The standard input of `ansible-vault encrypt` is the one way in
   * of a value, so only that is left out.
   */
  received(): string { return JSON.stringify(this.calls.map(({ input, ...call }) => (call.argv[0]!.endsWith("ansible-vault") && call.argv[1] === "encrypt" ? call : { ...call, input }))); }
  logs(): string {
    try { return Object.values(this.snapshot(".setupvibe/logs")).join("\n"); } catch { return ""; }
  }
}
