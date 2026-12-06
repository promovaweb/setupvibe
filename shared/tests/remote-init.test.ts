import "../../main.ts";
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import * as fs from "node:fs";
import { lstatSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAccountStep, installKeyStep, lookupAccount, publicKey, validateLogin, validateRemoteName, verifyAccountSudo } from "../init/remote-account.ts";
import { pairRemote, tailscalePackages } from "../init/remote-network.ts";
import { remotePackages, checkSshServer } from "../init/remote-packages.ts";
import { applyRemote, remoteSshPathStep } from "../init/remote-environment.ts";
import { realRunner, type Cmd, type CmdResult, type Runner } from "../exec/runner.ts";
import inventory from "../../linux/inventory.json";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Inventory, Repository } from "../inventory.ts";
import { remoteInitCommand } from "../commands/remote-init.ts";
import * as auto from "../commands/auto.ts";
import * as privileges from "../commands/execute.ts";
import { withEdition } from "../core/app/edition.ts";
import * as input from "../core/cli/input.ts";
import type { Context, Options } from "../core/cli/registry.ts";
import * as execution from "../exec/runner.ts";
import * as remoteAccount from "../init/remote-account.ts";
import * as environment from "../init/remote-environment.ts";
import * as detection from "../system/detect.ts";
import * as session from "../system/user.ts";
import * as passwords from "../users/password.ts";

const account = { name: "devqa", uid: 1001, gid: 1001, home: "/home/devqa", shell: "/bin/bash", gecos: "" };
const login = "UID_MIN 1000\nUID_MAX 60000";
const shells = "/bin/bash\n/usr/sbin/nologin\n/usr/bin/git-shell\n/bin/zsh\n";
const key = "ssh-ed25519 " + Buffer.concat([Buffer.from([0,0,0,11]), Buffer.from("ssh-ed25519"), Buffer.from([0,0,0,32]), Buffer.alloc(32, 17)]).toString("base64");
const ok = (stdout = ""): CmdResult => ({ code: 0, stdout, stderr: "" });
const fail = (code = 1): CmdResult => ({ code, stdout: "", stderr: "" });
function fake(respond: (cmd: Cmd) => CmdResult) {
  const calls: Cmd[] = [];
  const runner: Runner = { dryRun: false, async exec(cmd) { calls.push(cmd); return respond(cmd); } };
  return { runner, calls };
}

describe("Remote account boundary", () => {
  // SPECSFY: SPEC-0017 AC-001 US-001 FR-001 NFR-001
  test("rejects reserved names, unsafe houses, restricted shells and UID aliases", () => {
    for (const name of ["root", "www-data", "_apt", "systemd-timesync", "nobody", "dev;cmd", "-bad"]) expect(() => validateRemoteName(name)).toThrow();
    for (const fields of [{ uid: 0 }, { uid: 65534 }, { uid: 201 }, { gid: 0 }, { home: "/root" }, { home: "/home/a/../../etc" }, { shell: "/usr/sbin/nologin" }, { shell: "/usr/bin/git-shell" }]) {
      expect(() => validateLogin({ ...account, ...fields }, login, shells)).toThrow();
    }
    expect(() => validateLogin(account, login, shells)).not.toThrow();
  });
  test("only a missing NSS key permits creation", async () => {
    expect(await lookupAccount(fake(() => fail(2)).runner, "devqa")).toBeUndefined();
    await expect(lookupAccount(fake(() => fail(3)).runner, "devqa")).rejects.toThrow();
    await expect(lookupAccount(fake(() => ok("other:x:1002:1002::/home/other:/bin/sh")).runner, "devqa")).rejects.toThrow();
  });
  // SPECSFY: SPEC-0017 AC-002 US-001 FR-001 NFR-001
  test("creation sends credentials on stdin only", () => {
    const secret = "test value $with spaces";
    const [cmd] = createAccountStep("devqa", secret).commands;
    expect(cmd!.input).toBe(secret + "\n");
    expect(cmd!.argv.join(" ")).not.toContain(secret);
    expect(cmd!.argv.at(-1)).toBe("password");
    expect(createAccountStep("devqa").commands[0]!.argv.at(-1)).toBe("key");
  });
  // SPECSFY: SPEC-0017 AC-003 US-001 FR-001
  test("existing sudo policy is checked without mutation", async () => {
    const { runner, calls } = fake(c => c.argv[0] === "passwd" ? ok("devqa L 2026-11-30 0 99999 7 -1") : c.argv[0] === "sudo" ? ok() : fail());
    await expect(verifyAccountSudo(runner, account.name)).rejects.toMatchObject({ code: ExitCode.SUDO_PASSWORD });
    expect(calls.map(c => c.argv[0])).toEqual(["sudo", "runuser", "passwd"]);
    await expect(verifyAccountSudo(fake(c => c.argv[0] === "sudo" ? fail() : ok()).runner, account.name)).rejects.toMatchObject({ code: ExitCode.SUDO_PASSWORD });
    await verifyAccountSudo(fake(c => c.argv[0] === "runuser" ? fail() : c.argv[0] === "passwd" ? ok("devqa P 2026-11-30") : ok()).runner, account.name);
  });
  // SPECSFY: SPEC-0017 AC-001 US-001 FR-001 NFR-001
  test("rejects malformed and multiline input without printing it", () => {
    for (const value of ["ssh-ed25519 AAAA", key + "\n" + key, key + "\r comment", "-----BEGIN PRIVATE KEY-----"]) {
      expect(() => publicKey(value)).toThrow(AppError);
    }
    expect(publicKey(key)).toBe(key);
  });
  // SPECSFY: SPEC-0017 AC-002 US-001 FR-001 NFR-001
  test("a instalação da chave usa o HOME do convidado e entrega a chave por stdin", () => {
    for (const root of [true, false]) {
      const command = installKeyStep(account, key, root).commands[0]!;
      const prefix = root ? ["runuser", "-u", account.name, "--"] : [];
      expect(command.argv.slice(0, -1)).toEqual([...prefix, "env", "-i", "PATH=/usr/bin:/bin", "HOME=" + account.home, "sh", "-c"]);
      expect(command.input).toBe(key + "\n");
      expect(command.argv.join(" ")).not.toContain(key);
    }
  });
  // SPECSFY: SPEC-0017 AC-003 US-001 FR-001
  test.skipIf(process.platform !== "linux")("authorized_keys stays valid and preserves options, comments and file modes on rerun", async () => {
    const home = mkdtempSync(join(tmpdir(), "remote-key-"));
    try {
      const folder = join(home, ".ssh");
      mkdirSync(folder);
      const path = join(folder, "authorized_keys");
      writeFileSync(path, "# prior entry without a final newline");
      writeFileSync(join(home, "dev.pub"), key + " dev\n");
      expect(publicKey(join(home, "dev.pub"))).toBe(key + " dev");
      const runner = realRunner({ verbose: false });
      const cmd = installKeyStep({ ...account, home }, key + " dev", false).commands[0]!;
      expect((await runner.exec(cmd)).code).toBe(0);
      expect((await runner.exec(cmd)).code).toBe(0);
      expect(readFileSync(path, "utf8")).toBe("# prior entry without a final newline\n" + key + " dev\n");
      expect(statSync(path).mode & 0o777).toBe(0o600);
      expect(statSync(folder).mode & 0o777).toBe(0o700);
      writeFileSync(path, "restrict " + key + " old-comment\n");
      expect((await runner.exec(cmd)).code).toBe(0);
      expect(readFileSync(path, "utf8")).toBe("restrict " + key + " old-comment\n");
    } finally { rmSync(home, { recursive: true, force: true }); }
  });
});

describe("Remote PATH over SSH", () => {
  // SPECSFY: SPEC-0017 AC-006 US-002 FR-002
  test.skipIf(process.platform === "win32")("keeps personal dotfiles, permissions, the original backup and a single managed block", async () => {
    const home = mkdtempSync(join(tmpdir(), "remote-dotfiles-"));
    try {
      const dotfile = join(home, ".zshenv");
      const personal = join(home, "personal.zsh");
      writeFileSync(personal, "export PERSONAL=kept", { mode: 0o600 });
      symlinkSync(personal, dotfile);
      const apply = () => applyRemote([remoteSshPathStep(home)], realRunner());
      await apply();
      const first = readFileSync(dotfile, "utf8");
      expect(first.startsWith("export PERSONAL=kept\n")).toBe(true);
      writeFileSync(personal, first + "# personal addition\n");
      await apply();
      expect(readFileSync(dotfile, "utf8")).toBe(first + "# personal addition\n");
      expect(lstatSync(dotfile).isSymbolicLink()).toBe(true);
      expect(statSync(personal).mode & 0o777).toBe(0o600);
      expect(readFileSync(join(home, ".setupvibe/backups/.zshenv.first"), "utf8")).toBe("export PERSONAL=kept");
    } finally { rmSync(home, { recursive: true, force: true }); }
  });

  test.skipIf(process.platform === "win32" || !Bun.which("zsh"))("zsh -c resolves Node from mise without a terminal or plugin output, including in a nested shell", async () => {
    const home = mkdtempSync(join(tmpdir(), "remote-ssh-"));
    try {
      const local = join(home, ".local/bin");
      const shims = join(home, ".local/share/mise/shims");
      mkdirSync(local, { recursive: true });
      mkdirSync(shims, { recursive: true });
      writeFileSync(join(shims, "node"), "#!/bin/sh\nprintf 'node-from-mise\\n'\n", { mode: 0o755 });
      writeFileSync(join(home, ".zshrc"), "echo interactive-plugins-loaded >&2\n");
      await applyRemote([remoteSshPathStep(home)], realRunner());
      const exec = (script: string, path = "/usr/bin:/bin") => Bun.spawnSync([Bun.which("zsh")!, "-c", script], {
        env: { HOME: home, PATH: path, ZDOTDIR: home }, stdin: "ignore", stdout: "pipe", stderr: "pipe",
      });
      const quiet = exec(":");
      expect([quiet.exitCode, quiet.stdout.toString(), quiet.stderr.toString()]).toEqual([0, "", ""]);
      const node = exec("command -v node && node --version");
      expect([node.exitCode, node.stdout.toString(), node.stderr.toString()]).toEqual([0, join(shims, "node") + "\nnode-from-mise\n", ""]);
      const nested = exec("zsh -c 'print -r -- \"$PATH\"'", "/usr/bin:" + shims + ":/bin:" + local + ":/custom:/custom");
      expect(nested.stdout.toString().trim()).toBe([local, shims, "/usr/bin", "/bin", "/custom", "/custom"].join(":"));
      expect(nested.stderr.toString()).toBe("");
    } finally { rmSync(home, { recursive: true, force: true }); }
  });
});

describe("Remote package repair", () => {
  const plan = (runner: Runner) => remotePackages(inventory as Inventory, "debian", { distro: "debian", codename: "trixie" }, runner);
  const status = (c: Cmd, of: (name: string) => string) => c.argv.slice(c.argv.indexOf("--") + 1).map(name => name + "\t" + of(name)).join("\n");
  // SPECSFY: SPEC-0017 AC-004 US-002 FR-002
  test("the complete base, including held packages, causes no APT operations", async () => {
    const { runner, calls } = fake(c => ok(status(c, name => name === "zsh" ? "hold ok installed" : "install ok installed")));
    const result = await plan(runner);
    expect(result.steps).toEqual([]);
    expect(result.network).toEqual([]);
    expect(result.missing).toEqual([]);
    expect(result.installed).toContain("openssh-server");
    expect(result.installed).toContain("tailscale");
    expect(calls.map(c => c.argv[0])).toEqual(["dpkg-query"]);
  });
  // SPECSFY: SPEC-0017 AC-005 US-002 FR-002
  test("remaining conffiles and unpacked packages trigger only their own repair", async () => {
    const { runner } = fake(c => ({ ...fail(1), stdout: status(c, name => name === "openssh-server" ? "deinstall ok config-files" : name === "git" ? "install ok unpacked" : "install ok installed") }));
    const result = await plan(runner);
    expect(result.missing.sort()).toEqual(["git", "openssh-server"]);
    expect(result.network).toEqual([]);
    expect(result.steps.map(s => s.id)).toEqual(["package-index", "remote-packages"]);
    const install = result.steps[1]!.commands[0]!;
    expect(install.argv).toContain("openssh-server");
    expect(install.argv).not.toContain("zsh");
    expect(install.argv).toContain("Dpkg::Options::=--force-confold");
    expect(install.env?.UCF_FORCE_CONFFOLD).toBe("1");
  });
  // SPECSFY: SPEC-0017 AC-005 US-002 FR-002
  test("one absent tailscale package triggers repository and package checks", async () => {
    const result = await plan(fake(c => ({ ...fail(1), stdout: status(c, () => "install ok installed").split("\n").filter(l => !l.startsWith("tailscale\t")).join("\n") })).runner);
    expect(result.missing).toEqual(["tailscale"]);
    expect(result.steps.map(s => s.id)).toEqual(["package-index"]);
    expect(result.network.map(s => s.id)).toEqual(["tailscale-repository", "tailscale"]);
    await expect(plan(fake(() => fail(2)).runner)).rejects.toThrow("dpkg");
  });
  test("a listening socket and an existing stopped SSH server retain their activation policy", async () => {
    const { runner, calls } = fake(c => c.argv.includes("ssh.socket") ? ok() : fail());
    expect((await checkSshServer(true, true, runner)).state).toBe("active");
    expect((await checkSshServer(false, false, runner)).state).toBe("activation-pending");
    expect(calls.some(c => c.sudo)).toBe(false);
  });
});

describe("Remote enrollment", () => {
  const state = (s: string, url?: string) => ok(JSON.stringify({ BackendState: s, AuthURL: url }));
  // SPECSFY: SPEC-0017 AC-007 US-003 FR-003 NFR-001
  test("already connected never consumes the enrollment key", async () => {
    const { runner, calls } = fake(c => c.argv[0] === "systemctl" ? ok() : state("Running"));
    expect(await pairRemote(runner, true, "private")).toEqual({ state: "connected" });
    expect(calls[0]!.argv).toEqual(["systemctl", "enable", "--now", "tailscaled"]);
    expect(JSON.stringify(calls)).not.toContain("private");
  });
  test("service under another supervisor may already be running", async () => {
    expect((await pairRemote(fake(() => state("Running")).runner, false)).state).toBe("connected");
    expect((await pairRemote(fake(() => fail()).runner, false)).state).toBe("daemon-pending");
    await expect(pairRemote(fake(() => fail()).runner, true)).rejects.toThrow("start tailscaled");
  });
  // SPECSFY: SPEC-0017 AC-008 US-003 FR-003
  test("automation reports the next action without a temporary URL", async () => {
    const { runner, calls } = fake(() => state("NeedsLogin", "https://login.tailscale.com/a/private"));
    const result = await pairRemote(runner, false);
    expect(result.state).toBe("login-pending");
    expect(JSON.stringify(result)).not.toContain("private");
    expect(calls.length).toBe(1);
  });
  // SPECSFY: SPEC-0017 AC-008 US-003 FR-003
  test("interactive auth URLs stay on the terminal", async () => {
    const display: string[] = [];
    const result = await pairRemote(fake(() => state("NeedsLogin", "https://login.tailscale.com/a/private")).runner, true, undefined, line => display.push(line));
    expect(display.join(" ")).toContain("https://login.tailscale.com/a/private");
    expect(JSON.stringify(result)).not.toContain("private");
  });
  // SPECSFY: SPEC-0017 AC-007 US-003 FR-003 NFR-001
  test("key enrollment uses stdin, bounds its wait and rechecks device approval", async () => {
    let joined = false;
    const { runner, calls } = fake(c => {
      if (c.argv.includes("up")) { joined = true; return ok(); }
      return state(joined ? "NeedsMachineAuth" : "NeedsLogin");
    });
    const result = await pairRemote(runner, false, "secret");
    expect(result.state).toBe("approval-pending");
    expect(calls[1]?.input).toBe("secret");
    expect(calls[1]?.argv).toContain("--auth-key=file:/dev/stdin");
    expect(calls[1]?.argv).toContain("--timeout=8s");
    expect(JSON.stringify(calls.map(c => c.argv))).not.toContain("secret");
  });
  // SPECSFY: SPEC-0017 AC-007 US-003 FR-003 NFR-001
  test("rejected keys surface a failure without replaying output from tailscale", async () => {
    const { runner } = fake(c => c.argv.includes("up") ? { ...fail(), stderr: "secret" } : state("NeedsLogin"));
    await expect(pairRemote(runner, false, "secret")).rejects.toMatchObject({ code: ExitCode.NETWORK_OR_API, message: expect.not.stringContaining("secret") });
  });
  test.each([["debian", "trixie"], ["ubuntu", "noble"]] as const)("repository plans on %s use the inventory fingerprint", (system, codename) => {
    const repo = inventory.repositories.tailscale as Repository;
    const steps = tailscalePackages(system, { distro: system, codename }, repo);
    expect(steps[0]?.commands[0]?.argv).toContain(repo.fingerprints[0]!);
    expect(steps[0]?.commands[0]?.argv).toContain("https://pkgs.tailscale.com/stable/" + system + "/" + codename + ".noarmor.gpg");
    expect(steps[1]?.commands[0]?.argv).toContain("tailscale");
  });
});

describe.skipIf(process.platform !== "linux")("bootstrap pelo comando remote init", () => {
  const debian: detection.DetectedSystem = {
    id: "debian", name: "Debian", version: "12", arch: "x64", wsl: false,
    headless: true, publicIp: false, variant: "remote-headless", distro: { distro: "debian", codename: "bookworm" },
  };
  let home: string;
  let calls: Cmd[];
  let progress: string[];
  let present: boolean;
  let shell: string;
  let missing: Set<string>;
  let respond: (cmd: Cmd) => CmdResult | undefined;
  let savedEnv: Record<string, string | undefined>;
  const names = () => calls.map(cmd => cmd.argv[0]);
  function run(options: Options = {}, mode: Partial<Pick<Context, "json" | "interactive">> = {}) {
    return withEdition("remote", async () => remoteInitCommand.run!({
      options, args: [], path: ["remote", "init"], json: true, interactive: false, ...mode,
      stdout() {}, stderr(line) { progress.push(line); },
    }));
  }

  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "sv-remote-bootstrap-"));
    present = true;
    shell = "/bin/zsh";
    missing = new Set();
    progress = [];
    respond = () => undefined;
    const vars = ["SETUPVIBE_USER", "SETUPVIBE_GIT_NAME", "SETUPVIBE_GIT_EMAIL", "SETUPVIBE_SSH_KEY", "TAILSCALE_AUTHKEY"];
    savedEnv = Object.fromEntries(vars.map(name => [name, process.env[name]]));
    for (const name of vars) delete process.env[name];

    // Só as consultas da VPS já preparada têm respostas padrão. Cada teste autoriza suas mutações.
    const guest = fake(cmd => {
      const result = respond(cmd);
      if (result !== undefined) return result;
      const [program, action] = cmd.argv;
      if (program === "getent") return present ? ok(`devqa:x:1001:1001::${home}:${shell}\n`) : fail(2);
      if (program === "dpkg-query") {
        const installed = cmd.argv.slice(cmd.argv.indexOf("--") + 1).filter(pkg => !missing.has(pkg));
        return { ...ok(installed.map(pkg => pkg + "\tinstall ok installed").join("\n")), code: missing.size ? 1 : 0 };
      }
      if (program === "sudo" && cmd.argv.includes("-l")) return ok();
      if (program === "runuser" && cmd.argv[4] === "sudo") return ok();
      if (program === "pgrep" && cmd.argv.at(-1) === "sshd") return ok();
      if (program === "systemctl" && cmd.argv.at(-1) === "tailscaled") return ok();
      if (program === "tailscale" && action === "status") return ok('{"BackendState":"Running"}');
      if (cmd.argv.includes("--work-environment")) return ok('{"ok":true,"data":{"checks":["git","zsh"]}}');
      throw new Error("Comando inesperado na VPS simulada: " + program);
    });
    calls = guest.calls;
    spyOn(execution, "realRunner").mockReturnValue(guest.runner);
    spyOn(execution, "isRoot").mockReturnValue(true);
    spyOn(detection, "detectSystem").mockReturnValue(debian);
    spyOn(session, "currentUserName").mockReturnValue(account.name);
    spyOn(remoteAccount, "inspectHome").mockImplementation(() => {});
    spyOn(auto, "selfArgv").mockReturnValue(["/usr/bin/bun", "/opt/setupvibe/main.ts"]);
    spyOn(input, "confirm").mockResolvedValue(false);
    spyOn(globalThis, "prompt").mockImplementation(() => { throw new Error("Prompt inesperado"); });
    spyOn(passwords, "accountPassword").mockImplementation(() => { throw new Error("Leitura inesperada de senha"); });
    spyOn(privileges, "ensureSudo").mockImplementation(() => { throw new Error("Consulta inesperada ao sudo"); });
  });
  afterEach(() => {
    mock.restore();
    for (const [name, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
    rmSync(home, { recursive: true, force: true });
  });

  test.each([
    { id: "fedora" }, { headless: false }, { distro: undefined },
    { version: "11" }, { unsupportedReason: "Distribuição indisponível" },
  ])("recusa um sistema incompatível antes de consultar contas (%j)", async overrides => {
    spyOn(detection, "detectSystem").mockReturnValue({ ...debian, ...overrides });
    await expect(run({ user: account.name })).rejects.toMatchObject({ code: ExitCode.UNSUPPORTED_SYSTEM });
    expect(calls).toEqual([]);
  });

  test("rejeita campos inválidos do arquivo antes de procurar o usuário", async () => {
    const config = join(home, "answers.json");
    for (const answers of [{ git: { email: 42 } }, { user: "dev\0qa" }, []]) {
      writeFileSync(config, JSON.stringify(answers));
      await expect(run({ config })).rejects.toMatchObject({ code: ExitCode.USAGE });
      expect(calls).toEqual([]);
    }
  });

  test("exige login de trabalho de root e restringe o usuário comum à própria conta NSS", async () => {
    await expect(run()).rejects.toMatchObject({ code: ExitCode.ROOT });
    spyOn(globalThis, "prompt").mockReturnValue(null);
    await expect(run({}, { interactive: true, json: false })).rejects.toMatchObject({ code: ExitCode.ROOT });
    spyOn(execution, "isRoot").mockReturnValue(false);
    await expect(run({ user: "outro" })).rejects.toMatchObject({ code: ExitCode.PERMISSION });
    expect(calls).toEqual([]);
    present = false;
    await expect(run()).rejects.toMatchObject({ code: ExitCode.PERMISSION });
    expect(calls.map(cmd => cmd.argv)).toEqual([["getent", "passwd", account.name]]);
  });

  test("a fase interna exige usuário comum e encaminha a identidade Git sem iniciar a fase APT", async () => {
    const options = { user: account.name, "work-environment": true, "git-name": "QA" };
    const prepare = spyOn(environment, "prepareEnvironment").mockResolvedValue({ data: { prepared: true }, text: "ok" });
    await expect(run(options)).rejects.toMatchObject({ code: ExitCode.USAGE });
    spyOn(execution, "isRoot").mockReturnValue(false);
    await expect(run({ ...options, "dry-run": true })).rejects.toMatchObject({ code: ExitCode.USAGE });
    expect(prepare).not.toHaveBeenCalled();
    expect((await run(options)).data).toEqual({ prepared: true });
    expect(prepare.mock.calls[0]?.slice(3)).toEqual([
      expect.objectContaining({ name: account.name, home }), "debian", { name: "QA", email: undefined },
    ]);
    expect(names()).toEqual(["getent", "getent", "getent"]);
  });

  test.each([
    [{ nopasswd: true, "password-stdin": true }, "Choose either"],
    [{ nopasswd: true }, "SSH public key"],
    [{}, "Provide --password-stdin"],
  ] as const)("rejeita opções incompatíveis de criação antes do APT (%j)", async (options, message) => {
    present = false;
    await expect(run({ user: account.name, ...options })).rejects.toMatchObject({ code: ExitCode.USAGE, message: expect.stringContaining(message) });
    expect(names()).toEqual(["getent"]);
  });

  test("prévia de conta nova distingue senha de chave e mostra só os pacotes pendentes", async () => {
    present = false;
    missing.add("git");
    missing.add("tailscale");
    const options = { user: account.name, "dry-run": true };
    const passwordPlan = await run(options);
    expect(passwordPlan.text).toContain("Create a login with password-authenticated sudo");
    expect(passwordPlan.text).not.toContain("Install the SSH public key");
    const plan = await run({ ...options, nopasswd: true, "ssh-key": key });
    expect(plan.data).toMatchObject({
      dryRun: true, home: "/home/devqa", system: "debian", user: account.name,
      packages: { alreadyInstalled: expect.arrayContaining(["zsh"]), toInstall: ["git", "tailscale"] },
    });
    for (const line of ["Create a login with passwordless sudo", "Install the SSH public key", "Install missing Remote packages: git"]) {
      expect(plan.text).toContain(line);
    }
    expect(names()).toEqual(["getent", "dpkg-query", "getent", "dpkg-query"]);
    expect(passwords.accountPassword).not.toHaveBeenCalled();
  });

  test("sem sudo ou sem credencial, a execução como usuário comum para antes dos pacotes", async () => {
    spyOn(execution, "isRoot").mockReturnValue(false);
    missing.add("curl");
    const sudo = spyOn(Bun, "which").mockReturnValue(null);
    await expect(run()).rejects.toMatchObject({ code: ExitCode.SUDO_PASSWORD, message: expect.stringContaining("--user devqa") });
    expect(privileges.ensureSudo).not.toHaveBeenCalled();
    sudo.mockReturnValue("/usr/bin/sudo");
    spyOn(privileges, "ensureSudo").mockReturnValue("sudo exige senha");
    await expect(run({ "non-interactive": true }, { json: false, interactive: true })).rejects.toMatchObject({
      code: ExitCode.SUDO_PASSWORD, message: "sudo exige senha",
    });
    expect(privileges.ensureSudo).toHaveBeenCalledWith(false);
    expect(names()).toEqual(["getent", "dpkg-query", "getent", "dpkg-query"]);
  });

  test("prévia do Ubuntu sem pacotes informa a base vazia e a adoção da conta existente", async () => {
    spyOn(detection, "detectSystem").mockReturnValue({
      ...debian, id: "ubuntu", name: "Ubuntu", version: "24.04", distro: { distro: "ubuntu", codename: "noble" },
    });
    respond = cmd => cmd.argv[0] === "dpkg-query" ? fail(1) : undefined;
    const result = await run({ user: account.name, "dry-run": true });
    expect(result.text).toContain("Packages already installed: none");
    expect(result.data).toMatchObject({
      home, system: "ubuntu", packages: { alreadyInstalled: [], toInstall: expect.arrayContaining(["zsh", "openssh-server", "tailscale"]) },
      steps: expect.arrayContaining(["Adopt the login and verify its existing sudo policy"]),
    });
    expect(names()).toEqual(["getent", "dpkg-query"]);
  });

  test("cancelar a adoção após ver UID, home e grupos impede alterações", async () => {
    spyOn(globalThis, "prompt").mockReturnValue("  devqa ");
    respond = c => c.argv[0] === "id" ? ok("devqa sudo\n") : undefined;
    await expect(run({}, { json: false, interactive: true })).rejects.toMatchObject({ code: ExitCode.INTERRUPTED });
    expect(input.confirm).toHaveBeenCalledWith(expect.stringContaining(`UID 1001, ${home}, groups devqa sudo`));
    expect(names()).toEqual(["getent", "dpkg-query", "id"]);
    expect(progress).toEqual([]);
  });

  test("a adoção confirmada só pede a identidade Git ausente e executa a fase de usuário em ambiente limpo", async () => {
    spyOn(input, "confirm").mockResolvedValue(true);
    spyOn(globalThis, "prompt").mockReturnValue("  QA  ");
    spyOn(auto, "selfArgv").mockReturnValue(["/opt/setupvibe"]);
    respond = c => {
      if (c.argv[0] === "id") return ok("devqa sudo");
      if (c.argv[4] === "git") return c.argv.at(-1) === "user.name" ? fail(1) : ok("dona@example.test");
      if (c.argv[4] === "test") return ok();
    };
    process.env.TAILSCALE_AUTHKEY = "somente-enrollment-qa";
    const result = await run({ user: account.name }, { json: false, interactive: true });
    expect(globalThis.prompt).toHaveBeenCalledTimes(1);
    expect(result.data).toMatchObject({ user: account.name, home, ssh: { state: "active" }, tailscale: { state: "connected" }, doctor: { checks: ["git", "zsh"] } });
    expect(result.text).toContain("Log in as devqa and run setupvibe remote doctor.");
    const child = calls.at(-1)!;
    expect(child.argv.slice(0, 10)).toEqual(["runuser", "-u", "devqa", "--", "env", "-i", "HOME=" + home, "USER=devqa", "LOGNAME=devqa", "LANG=C.UTF-8"]);
    expect(child.argv.slice(-7)).toEqual(["/opt/setupvibe", "remote", "init", "--work-environment", "--json", "--non-interactive", "--git-name=QA"]);
    expect(calls.every(c => c.unsetEnv?.includes("TAILSCALE_AUTHKEY"))).toBe(true);
    expect(JSON.stringify({ calls, progress, result })).not.toContain(process.env.TAILSCALE_AUTHKEY!);
    expect(progress[0]).toContain("Packages already installed:");
  });

  test("usuário comum com sudo válido mantém a própria sessão e passa apenas o Git informado", async () => {
    spyOn(execution, "isRoot").mockReturnValue(false);
    spyOn(Bun, "which").mockReturnValue("/usr/bin/sudo");
    spyOn(privileges, "ensureSudo").mockReturnValue(undefined);
    respond = c => c.argv[0] === "git" ? fail(1) : undefined;
    spyOn(globalThis, "prompt").mockReturnValue("");
    const result = await run({ "git-email": "qa@example.test" }, { interactive: true, json: false });
    expect(privileges.ensureSudo).toHaveBeenCalledWith(true);
    expect(globalThis.prompt).toHaveBeenCalledTimes(1);
    expect(result.code).toBe(ExitCode.SUCCESS);
    expect(calls.at(-1)!.argv[0]).toBe("env");
    expect(calls.at(-1)!.argv.at(-1)).toBe("--git-email=qa@example.test");
    expect(names()).not.toContain("runuser");
  });

  test("a leitura de senha falha antes do APT e preserva o código de cancelamento", async () => {
    present = false;
    missing.add("git");
    const read = spyOn(passwords, "accountPassword").mockRejectedValueOnce(new Error("Senha em duas linhas"))
      .mockRejectedValueOnce(new AppError(ExitCode.INTERRUPTED, "Cancelado"));
    for (const [code, message] of [[ExitCode.USAGE, "Senha em duas linhas"], [ExitCode.INTERRUPTED, "Cancelado"]] as const) {
      await expect(run({ user: account.name, "password-stdin": true })).rejects.toMatchObject({ code, message });
    }
    expect(read).toHaveBeenCalledTimes(2);
    expect(names()).toEqual(["getent", "dpkg-query", "getent", "dpkg-query"]);
  });

  test("a falha do APT identifica a etapa e impede criação de conta e instalação de chave", async () => {
    present = false;
    missing.add("git");
    spyOn(Bun, "sleep").mockResolvedValue(undefined);
    respond = c => {
      if (c.argv[0] === "apt-get") return c.argv.includes("update") ? ok() : { ...fail(100), stderr: "dpkg ocupado" };
    };
    await expect(run({ user: account.name, nopasswd: true, "ssh-key": key })).rejects.toMatchObject({
      code: ExitCode.PARTIAL, message: expect.stringMatching(/remote-packages.*dpkg ocupado/),
    });
    expect(names().slice(0, 2)).toEqual(["getent", "dpkg-query"]);
    expect(calls.slice(2).every(c => c.argv[0] === "apt-get" && c.sudo)).toBe(true);
    expect(calls.at(-1)?.argv).toContain("git");
  });

  test("chave rejeitada pelo OpenSSH impede criar a conta", async () => {
    present = false;
    respond = c => c.argv[0] === "ssh-keygen" ? fail() : undefined;
    await expect(run({ user: account.name, nopasswd: true, "ssh-key": key })).rejects.toMatchObject({
      code: ExitCode.USAGE, message: "OpenSSH rejected the public key.",
    });
    expect(names()).toEqual(["getent", "dpkg-query", "ssh-keygen"]);
    expect(calls.at(-1)?.input).toBe(key + "\n");
    expect(passwords.accountPassword).not.toHaveBeenCalled();
  });

  test("criação com senha exige que o NSS reconheça o novo login antes de verificar sudo", async () => {
    present = false;
    const secret = "senha-local-qa";
    spyOn(passwords, "accountPassword").mockResolvedValue(secret);
    respond = c => c.argv[0] === "sh" && c.argv.at(-1) === "password" ? ok() : undefined;
    await expect(run({ user: account.name, "password-stdin": true }, { json: false })).rejects.toMatchObject({
      code: ExitCode.CONFIG, message: expect.stringContaining("NSS"),
    });
    expect(names()).toEqual(["getent", "dpkg-query", "sh", "getent"]);
    expect(calls[2]?.input).toBe(secret + "\n");
    expect(JSON.stringify([progress, calls.map(c => c.argv)])).not.toContain(secret);
  });

  test("retoma após falha no sudo sem repetir o APT, criar outro login ou ler senha", async () => {
    present = false;
    shell = "/bin/bash";
    missing.add("git");
    let allowSudo = false;
    respond = c => {
      if (c.argv[0] === "apt-get" && c.argv.includes("update")) return ok();
      if (c.argv[0] === "apt-get" && c.argv.includes("install") && c.argv.includes("git")) {
        missing.delete("git");
        return ok();
      }
      if (c.argv[0] === "ssh-keygen") return ok();
      if (c.argv[0] === "sh" && c.argv.at(-1) === "key") { present = true; return ok(); }
      if (c.argv[0] === "sudo" && !allowSudo) return fail();
      if (c.argv[0] === "runuser" && c.input === key + "\n") return ok();
      if (c.argv[0] === "usermod") return ok();
    };
    const options = { user: account.name, nopasswd: true, "ssh-key": key };
    await expect(run(options)).rejects.toMatchObject({ code: ExitCode.SUDO_PASSWORD });
    expect(names()).toEqual(["getent", "dpkg-query", "apt-get", "apt-get", "ssh-keygen", "sh", "getent", "sudo"]);
    expect(calls[3]!.env?.UCF_FORCE_CONFFOLD).toBe("1");
    calls.length = 0;
    allowSudo = true;
    const result = await run(options);
    expect(result.code).toBe(ExitCode.SUCCESS);
    expect(result.data).toMatchObject({ user: account.name, packages: { toInstall: [], alreadyInstalled: expect.arrayContaining(["git"]) } });
    expect(names()).not.toContain("apt-get");
    expect(names()).not.toContain("sh");
    expect(names().filter(program => program === "getent")).toHaveLength(1);
    const install = calls.find(c => c.argv[0] === "runuser" && c.input === key + "\n");
    expect(install?.argv.slice(0, 8)).toEqual(["runuser", "-u", "devqa", "--", "env", "-i", "PATH=/usr/bin:/bin", "HOME=" + home]);
    expect(calls.find(c => c.argv[0] === "usermod")).toMatchObject({ sudo: true, argv: ["usermod", "--shell", "/bin/zsh", "--", "devqa"] });
    expect(passwords.accountPassword).not.toHaveBeenCalled();
    expect(progress).toEqual([]);
  });

  test.each([true, false])("uma falha de pareamento mantém o diagnóstico e a próxima ação (recusa conhecida = %j)", async known => {
    process.env.TAILSCALE_AUTHKEY = "qa-enrollment";
    respond = c => {
      if (c.argv[0] !== "tailscale") return;
      if (!known) throw new Error("Falha interna com detalhes locais");
      return c.argv[1] === "up" ? fail() : ok('{"BackendState":"NeedsLogin"}');
    };
    const result = await run({ user: account.name });
    expect(result.code).toBe(known ? ExitCode.NETWORK_OR_API : ExitCode.PARTIAL);
    expect(result.data).toMatchObject({ tailscale: { state: "failed", next: expect.stringContaining(known ? "enrollment failed" : "Could not check") }, doctor: { checks: ["git", "zsh"] } });
    expect(result.text).toContain("Tailscale: failed");
    expect(result.text).toContain("Doctor completed.");
    expect(JSON.stringify(result)).not.toContain(process.env.TAILSCALE_AUTHKEY!);
    expect(calls.at(-1)?.argv).toContain("--work-environment");
  });

  test.each([
    [ok("inicialização falhou"), ExitCode.CONFIG, "Cannot start the working-user phase"],
    [{ ...ok('{"ok":false,"error":{"message":"HOME ocupado"}}'), code: ExitCode.LOCKED }, ExitCode.LOCKED, "HOME ocupado"],
    [ok('{"ok":false}'), ExitCode.PARTIAL, "The working-user phase failed"],
  ] as const)("erro da fase de usuário conserva código e orientação (%j)", async (child, code, message) => {
    respond = c => c.argv.includes("--work-environment") ? child : undefined;
    await expect(run({ user: account.name })).rejects.toMatchObject({ code, message: expect.stringContaining(message) });
    expect(calls.at(-1)?.argv).toContain("--work-environment");
  });

  test("binário inacessível ganha cópia executável temporária, removida mesmo se o filho falhar", async () => {
    const source = join(home, "original");
    writeFileSync(source, "binário de teste", { mode: 0o600 });
    spyOn(auto, "selfArgv").mockReturnValue([source]);
    const temp = join(home, "copia");
    mkdirSync(temp);
    const allocate = spyOn(fs, "mkdtempSync").mockReturnValue(temp);
    // Verifica o vínculo do módulo nativo antes de exercitar o caminho de /run.
    expect(Object.is(mkdtempSync, allocate)).toBe(true);
    const bin = join(temp, "setupvibe");
    respond = c => {
      if (c.argv[4] === "test" && c.argv.at(-1) === source) return fail();
      if (c.argv.includes("--work-environment")) {
        expect(c.argv).toContain(bin);
        expect(c.argv).not.toContain(source);
        expect(readFileSync(bin, "utf8")).toBe("binário de teste");
        expect(statSync(bin).mode & 0o777).toBe(0o755);
        expect(statSync(temp).mode & 0o777).toBe(0o711);
        return fail(1);
      }
    };
    await expect(run({ user: account.name })).rejects.toMatchObject({ code: ExitCode.CONFIG });
    expect(allocate).toHaveBeenCalledWith("/run/setupvibe-remote-");
    expect(fs.existsSync(temp)).toBe(false);
    expect(statSync(source).mode & 0o777).toBe(0o600);
  });

  test.each([
    [ExitCode.PERMISSION, { ok: false, runtime: [], findings: [] }],
    [ExitCode.CONFIG, { ok: true, runtime: [], findings: [] }],
    [ExitCode.CONFIG, { ok: false, findings: [] }],
    [ExitCode.CONFIG, { ok: false, runtime: [] }],
  ] as const)("falha da fase de usuário chega ao chamador com o código e a mensagem do filho (%i, %j)", async (code, data) => {
    respond = c => c.argv.includes("--work-environment") ? {
      ...ok(JSON.stringify({ ok: false, data, error: { message: "falha da fase interna" } })), code,
    } : undefined;
    await expect(run({ user: account.name })).rejects.toMatchObject({ code, message: "falha da fase interna" });
  });

  // O CLI devolve ok:false e data juntos quando o doctor termina com achados.
  test("preserva os achados do doctor no resultado do bootstrap quando a base está incompleta", async () => {
    const findings = { ok: false, runtime: [], findings: [{ id: "remote-base", level: "fail", text: "Git ausente" }] };
    respond = c => c.argv.includes("--work-environment") ? {
      ...ok(JSON.stringify({ ok: false, data: findings, error: { code: ExitCode.CONFIG, name: "CONFIG", message: "CONFIG" } })),
      code: ExitCode.CONFIG,
    } : undefined;
    const result = await run({ user: account.name });
    expect(result.code).toBe(ExitCode.CONFIG);
    expect(result.data).toMatchObject({ doctor: findings, next: expect.stringContaining("remote doctor") });
    expect(result.text).toContain("Doctor reported a failure.");
  });
});
