import { describe, expect, test } from "bun:test";
import { lstatSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAccountStep, installKeyStep, lookupAccount, publicKey, validateLogin, validateRemoteName, verifyAccountSudo } from "../init/remote-account.ts";
import { pairRemote, tailscalePackages } from "../init/remote-network.ts";
import { remotePackages, checkSshServer } from "../init/remote-packages.ts";
import { applyRemote, remoteSshPathStep } from "../init/remote-environment.ts";
import { realRunner, type Cmd, type CmdResult, type Runner } from "../exec/runner.ts";
import inventory from "../../desktop/inventory.json";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Inventory, Repository } from "../inventory.ts";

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
  test("creation sends credentials on stdin only", () => {
    const secret = "test value $with spaces";
    const [cmd] = createAccountStep("devqa", secret).commands;
    expect(cmd!.input).toBe(secret + "\n");
    expect(cmd!.argv.join(" ")).not.toContain(secret);
    expect(cmd!.argv.at(-1)).toBe("password");
    expect(createAccountStep("devqa").commands[0]!.argv.at(-1)).toBe("key");
  });
  test("existing sudo policy is checked without mutation", async () => {
    const { runner, calls } = fake(c => c.argv[0] === "passwd" ? ok("devqa L 2026-11-30 0 99999 7 -1") : c.argv[0] === "sudo" ? ok() : fail());
    await expect(verifyAccountSudo(runner, account.name)).rejects.toMatchObject({ code: ExitCode.SUDO_PASSWORD });
    expect(calls.map(c => c.argv[0])).toEqual(["sudo", "runuser", "passwd"]);
    await expect(verifyAccountSudo(fake(c => c.argv[0] === "sudo" ? fail() : ok()).runner, account.name)).rejects.toMatchObject({ code: ExitCode.SUDO_PASSWORD });
    await verifyAccountSudo(fake(c => c.argv[0] === "runuser" ? fail() : c.argv[0] === "passwd" ? ok("devqa P 2026-11-30") : ok()).runner, account.name);
  });
  test("rejects malformed and multiline input without printing it", () => {
    for (const value of ["ssh-ed25519 AAAA", key + "\n" + key, key + "\r comment", "-----BEGIN PRIVATE KEY-----"]) {
      expect(() => publicKey(value)).toThrow(AppError);
    }
    expect(publicKey(key)).toBe(key);
  });
  test("a instalação da chave usa o HOME do convidado e entrega a chave por stdin", () => {
    for (const root of [true, false]) {
      const command = installKeyStep(account, key, root).commands[0]!;
      const prefix = root ? ["runuser", "-u", account.name, "--"] : [];
      expect(command.argv.slice(0, -1)).toEqual([...prefix, "env", "-i", "PATH=/usr/bin:/bin", "HOME=" + account.home, "sh", "-c"]);
      expect(command.input).toBe(key + "\n");
      expect(command.argv.join(" ")).not.toContain(key);
    }
  });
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
  test("automation reports the next action without a temporary URL", async () => {
    const { runner, calls } = fake(() => state("NeedsLogin", "https://login.tailscale.com/a/private"));
    const result = await pairRemote(runner, false);
    expect(result.state).toBe("login-pending");
    expect(JSON.stringify(result)).not.toContain("private");
    expect(calls.length).toBe(1);
  });
  test("interactive auth URLs stay on the terminal", async () => {
    const display: string[] = [];
    const result = await pairRemote(fake(() => state("NeedsLogin", "https://login.tailscale.com/a/private")).runner, true, undefined, line => display.push(line));
    expect(display.join(" ")).toContain("https://login.tailscale.com/a/private");
    expect(JSON.stringify(result)).not.toContain("private");
  });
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
