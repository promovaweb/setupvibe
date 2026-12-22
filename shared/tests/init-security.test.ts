import omarchyJson from "../../omarchy/inventory.json";
/** init, install methods, user create and the security module (spec sections 3, 6, 12, 17 and 18). */
import "../../linux/src/edition.ts";
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import developmentJson from "../../linux/inventory.json";
import serverJson from "../../server/inventory.json";
import type { Inventory, Item } from "../inventory";
import { describeCmd, dryRunner, failureOutput, finalArgv, runSteps, type Step } from "../exec/runner";
import { itemSteps, miseAsset, miseEnv, misePlatform, miseSteps, nativeInstallCmd, phpRebuildSteps, verifyOutputMatches } from "../install/methods";
import { applyMemoryLimit, parseGdProbe, PHP_GD_PROBE, PHP_INI_MARK, phpIniPath, phpIniStep, phpInstallDir, withMemoryLimit } from "../install/php";
import { initPlan, missingPrerequisites } from "../init/plan";
import { checkClock, checkDisk, checkLocale, checkMemory, checkRoot, exitCodeOf } from "../init/requirements";
import { nopasswdStep, sudoersPath, temporarySudoRule, userCreatePlan, userSudoPlan, validateUserOptions } from "../users/create";
import { SSHD_DROPIN, securityPlan, SWARM_PORTS } from "../security/plan";
import { ExitCode } from "../core/app/exit-codes";
import { autoPlan } from "../auto/plan";
import { resolveAnswers } from "../auto/answers";

const development = developmentJson as Inventory;
const omarchy = omarchyJson as Inventory;
const server = serverJson as Inventory;
const item = (inv: Inventory, id: string) => inv.items.find((i) => i.id === id) as Item;
const commands = (steps: Step[]) => steps.flatMap((s) => s.commands.map(describeCmd));
const HOME = "/home/test";
const debianDistro = { distro: "debian", codename: "trixie" };

describe("runner", () => {
  // SPECSFY: SPEC-0003 AC-013 NFR-001
  // SPECSFY: SPEC-0015 AC-007 US-003 FR-003
  test("a failure keeps the real error line ahead of a generic footer", () => {
    const mise = [
      "checking for libcurl >= 7.61.0... no",
      "configure: error: Package requirements (libcurl >= 7.61.0) were not met:",
      "\x1b[31mmise\x1b[0m \x1b[31mERROR\x1b[0m Failed to install tools",
      "\x1b[31mmise\x1b[0m \x1b[31mERROR\x1b[0m Version: 2026.11.6 linux-x64",
      "\x1b[31mmise\x1b[0m \x1b[31mERROR\x1b[0m Run with --verbose or MISE_VERBOSE=1 for more information",
    ].join("\n");
    const text = failureOutput(mise);
    expect(text.startsWith("configure: error: Package requirements (libcurl >= 7.61.0) were not met:")).toBe(true);
    expect(text).toContain("Run with --verbose");
    expect(text).not.toContain("\x1b[");
    expect(failureOutput("one\ntwo\nthree")).toBe("one two three");
  });

  // SPECSFY: SPEC-0003 AC-013 NFR-001
  test("adds sudo -n with a non-interactive environment when not root", () => {
    const argv = finalArgv({ argv: ["apt-get", "update"], sudo: true }, false);
    if (process.platform === "win32") expect(argv).toEqual(["apt-get", "update"]);
    else {
      expect(argv.slice(0, 3)).toEqual(["sudo", "-n", "env"]);
      expect(argv).toContain("DEBIAN_FRONTEND=noninteractive");
    }
    expect(finalArgv({ argv: ["apt-get", "update"], sudo: true }, true)).toEqual(["apt-get", "update"]);
    expect(finalArgv({ argv: ["ls"] }, false)).toEqual(["ls"]);
  });

  // SPECSFY: SPEC-0003 AC-013 NFR-001
  test("a failed step does not stop the next ones; optional commands do not fail", async () => {
    const runner = dryRunner({ "false-cmd": { code: 1, stderr: "boom" } });
    const results = await runSteps(
      [
        { id: "a", description: "a", commands: [{ argv: ["false-cmd"] }] },
        { id: "b", description: "b", commands: [{ argv: ["false-cmd"], optional: true }, { argv: ["true"] }] },
      ],
      runner,
    );
    expect(results.map((r) => r.status)).toEqual(["fail", "ok"]);
    expect(results[0]!.message).toContain("boom");
  });
});

describe("install methods", () => {
  // SPECSFY: SPEC-0005 AC-010 US-004 FR-004
  test("native packages per system", () => {
    expect(describeCmd(nativeInstallCmd("ubuntu", ["zsh"])[0]!)).toContain("sudo apt-get install -y");
    expect(describeCmd(nativeInstallCmd("omarchy", ["zsh"])[0]!)).toBe("omarchy pkg add zsh");
    expect(describeCmd(nativeInstallCmd("macos", ["tmux"])[0]!)).toBe("brew install tmux");
  });

  // SPECSFY: SPEC-0005 AC-010 US-004 FR-004
  // SPECSFY: SPEC-0015 AC-001 US-001 FR-001 NFR-001
  test("mise items pin the inventory version", () => {
    const ctx = { arch: "x64", inventory: development, home: HOME };
    expect(itemSteps(item(development, "node"), "ubuntu", ctx).flatMap((s) => s.commands.map((c) => c.argv))).toEqual([
      [join(HOME, ".local", "bin", "mise"), "use", "--global", "--yes", "node@24.22.3"],
    ]);
    expect(commands(itemSteps(item(development, "codex"), "macos", ctx))[0]).toEndWith("npm:@openai/codex@0.167.1");
    expect(commands(itemSteps(item(development, "spec-kit"), "debian", ctx))[0]).toEndWith("pipx:git+https://github.com/github/spec-kit.git@v1.4.0");
    expect(commands(itemSteps(item(development, "bandwhich"), "debian", ctx))[0]).toEndWith("github:imsnif/bandwhich@0.23.1");
  });

  // SPECSFY: SPEC-0005 AC-010 US-004 FR-004
  // SPECSFY: SPEC-0015 AC-003 US-001 FR-001
  test("preinstalled and unsupported items have no steps", () => {
    const ctx = { arch: "x64", inventory: development, home: HOME };
    expect(itemSteps(item(omarchy, "herdr"), "omarchy", { ...ctx, inventory: omarchy })).toEqual([]);
    expect(itemSteps(item(development, "php"), "windows", ctx)).toEqual([]);
  });

  // SPECSFY: SPEC-0005 AC-011 US-004 FR-004 NFR-001
  test("native items with a repository add it first, pinned to the key", () => {
    const steps = itemSteps(item(development, "docker"), "debian", { arch: "x64", inventory: development, distro: debianDistro, home: HOME });
    expect(steps[0]!.id).toBe("repository:docker");
    expect(steps[0]!.description).toContain("9DC858229FC7DD38854AE2D88D81803C0EBFCD88");
    expect(steps[0]!.commands.map(describeCmd)[0]).toContain("https://download.docker.com/linux/debian/gpg");
    expect(commands([steps[1]!]).join("\n")).toContain("apt-get remove -y docker.io");
  });

  // SPECSFY: SPEC-0005 AC-012 US-004 FR-004
  test("Mint uses its Ubuntu base for the Docker repository", () => {
    const steps = itemSteps(item(development, "docker"), "mint", { arch: "x64", inventory: development, distro: { distro: "ubuntu", codename: "noble", ubuntuCodename: "noble" }, home: HOME });
    expect(steps[0]!.id).toBe("repository:docker");
    expect(steps[0]!.commands.map(describeCmd)[0]).toContain("https://download.docker.com/linux/ubuntu/gpg");
  });

  // SPECSFY: SPEC-0015 AC-001 US-001 FR-001 NFR-001
  test("PHP comes from mise, with its build libraries as a separate item", () => {
    const php = item(development, "php");
    expect(php.requires).toEqual(["build-deps", "php-build-deps"]);
    const steps = itemSteps(php, "debian", { arch: "x64", inventory: development, distro: debianDistro, home: HOME });
    expect(steps.map((s) => s.id)).toEqual(["php", "php:ini", "php:extensions"]);
    expect(steps[0]!.commands[0]!.argv.slice(-1)).toEqual([`php@${php.version}`]);
    // An older lockfile listing other platforms must not break the build; GD gets JPEG, WebP, FreeType and PostgreSQL.
    expect(steps[0]!.commands[0]!.env).toEqual({ MISE_LOCKFILE: "false", PHP_EXTRA_CONFIGURE_OPTIONS: "--with-jpeg --with-webp --with-freetype --with-pgsql" });
    expect(misePlatform("debian", "x64")).toBe("linux-x64");
    expect(misePlatform("omarchy", "x64")).toBe("linux-x64");
    expect(misePlatform("macos", "arm64")).toBe("macos-arm64");
    expect(misePlatform("windows", "x64")).toBe("windows-x64");
    expect(Object.keys(development.repositories)).not.toContain("sury");
    expect(Object.keys(development.repositories)).not.toContain("ondrej");
  });

  // SPECSFY: SPEC-0005 AC-011 US-004 FR-004 NFR-001
  test("Git items check out the pinned commit, including tmux plugins", () => {
    const steps = itemSteps(item(development, "tpm"), "ubuntu", { arch: "x64", inventory: development, home: HOME });
    expect(steps.length).toBe(1 + Object.keys(item(development, "tpm").plugins!).length);
    expect(commands(steps).join("\n")).toContain(`checkout --quiet --detach ${item(development, "tpm").version}`);
    expect(commands(steps).join("\n")).toContain(join(HOME, ".tmux", "plugins", "tmux-resurrect"));
  });

  // SPECSFY: SPEC-0005 AC-011 US-004 FR-004 NFR-001
  test("archives and installers are verified downloads, previewed in dry runs", () => {
    const fonts = itemSteps(item(development, "nerd-fonts"), "ubuntu", { arch: "x64", inventory: development, home: HOME });
    expect(fonts).toHaveLength(2);
    expect(fonts[0]!.actionDescription).toContain("FiraCode.zip");
    const claude = itemSteps(item(development, "claude-code"), "debian", { arch: "x64", inventory: development, home: HOME });
    expect(claude[0]!.actionDescription).toContain("https://claude.ai/install.sh");
  });

  // SPECSFY: SPEC-0005 AC-012 US-004 FR-004
  // SPECSFY: SPEC-0011 AC-003 US-001 FR-001
  test("WinGet items skip what is already installed", () => {
    const steps = itemSteps(item(development, "windows-essentials"), "windows", { arch: "x64", inventory: development, home: HOME });
    expect(steps.map((s) => s.skipIf && describeCmd(s.skipIf))).toEqual([
      "winget list --exact --id 7zip.7zip",
      "winget list --exact --id Microsoft.PowerShell",
      "winget list --exact --id Microsoft.WindowsTerminal",
    ]);
  });

  // SPECSFY: SPEC-0005 AC-008 US-003 FR-003
  test("verify expectations: substring, regex and minimum", () => {
    expect(verifyOutputMatches(item(development, "node"), "v24.22.3\n")).toBe(true);
    expect(verifyOutputMatches(item(development, "node"), "v24.22.2\n")).toBe(false);
    expect(verifyOutputMatches(item(development, "php"), `PHP ${item(development, "php").version} (cli)`)).toBe(true);
    expect(verifyOutputMatches(item(development, "php"), "PHP 8.5.13 (cli)")).toBe(false);
    const regex = { ...item(development, "node"), verify: { command: "php --version", expect: "^PHP 8\\.6\\." } };
    expect(verifyOutputMatches(regex, "PHP 8.6.2 (cli)")).toBe(true);
    expect(verifyOutputMatches(regex, "PHP 8.5.13 (cli)")).toBe(false);
    expect(verifyOutputMatches(item(development, "claude-code"), "2.1.400 (Claude Code)")).toBe(true);
    expect(verifyOutputMatches(item(development, "claude-code"), "2.0.9 (Claude Code)")).toBe(false);
  });

  // SPECSFY: SPEC-0003 AC-003 US-001 FR-001
  // SPECSFY: SPEC-0024 AC-001 US-001 FR-001 NFR-001
  test("mise asset names match the release", () => {
    expect(miseAsset("2026.11.6", "debian", "x64")).toBe("mise-v2026.11.6-linux-x64");
    expect(miseAsset("2026.11.6", "macos", "arm64")).toBe("mise-v2026.11.6-macos-arm64");
  });
});

describe("init", () => {
  // SPECSFY: SPEC-0003 AC-001 US-001 FR-001
  test("Debian: package index, build dependencies, mise", () => {
    const steps = initPlan({ inventory: development, system: "debian", arch: "x64", home: HOME });
    expect(steps.map((s) => s.id)).toEqual(["package-index", "build-deps", "mise"]);
  });

  // SPECSFY: SPEC-0003 AC-001 US-001 FR-001
  test("Omarchy keeps its mise and installs build dependencies with omarchy pkg", () => {
    const steps = initPlan({ inventory: omarchy, system: "omarchy", arch: "x64", home: HOME });
    expect(steps.map((s) => s.id)).toEqual(["build-deps"]);
    expect(commands(steps)[0]).toStartWith("omarchy pkg add base-devel");
  });

  // SPECSFY: SPEC-0003 AC-001 US-001 FR-001
  // SPECSFY: SPEC-0011 AC-013 US-004 FR-004
  test("macOS installs the Command Line Tools without the dialog", () => {
    const steps = initPlan({ inventory: development, system: "macos", arch: "arm64", home: HOME });
    expect(steps[0]!.description).toContain("without the GUI dialog");
    expect(commands(steps).join("\n")).toContain("softwareupdate");
  });

  // SPECSFY: SPEC-0003 AC-001 US-001 FR-001
  // SPECSFY: SPEC-0011 AC-002 US-001 FR-001
  test("Windows installs Git and mise with WinGet", () => {
    const steps = initPlan({ inventory: development, system: "windows", arch: "x64", home: HOME });
    expect(commands(steps).every((c) => c.startsWith("winget install"))).toBe(true);
  });

  // SPECSFY: SPEC-0003 AC-001 US-001 FR-001
  test("the server init is the same set of prerequisites", () => {
    expect(initPlan({ inventory: server, system: "ubuntu", arch: "arm64", home: HOME }).map((s) => s.id)).toEqual(["package-index", "build-deps", "mise"]);
  });

  // SPECSFY: SPEC-0003 AC-002 US-001 FR-001 NFR-001
  test("new prerequisites are reported after an old init", () => {
    expect(missingPrerequisites(development, undefined)).toEqual(["build-deps", "mise"]);
    expect(missingPrerequisites(development, { done: true, at: "", version: "2.0.0-dev.1", system: "debian", prerequisites: ["build-deps"] })).toEqual(["mise"]);
  });
});

describe("requirements", () => {
  // SPECSFY: SPEC-0003 AC-002 US-001 FR-001 NFR-001
  test("disk, memory, locale, clock, root and edition", () => {
    expect(checkDisk(12, "linux").status).toBe("ok");
    expect(checkDisk(8, "linux")).toMatchObject({ status: "fail", code: ExitCode.DISK_SPACE });
    expect(checkDisk(6, "server").status).toBe("ok");
    expect(checkMemory(1).status).toBe("warn");
    expect(checkLocale({ LANG: "C.UTF-8" }).status).toBe("ok");
    expect(checkLocale({ LANG: "C" }).status).toBe("warn");
    const now = new Date("2026-11-12T10:00:00Z");
    expect(checkClock(new Date("2026-11-12T10:01:00Z"), now).status).toBe("ok");
    expect(checkClock(new Date("2026-11-12T11:00:00Z"), now).status).toBe("fail");
    expect(checkRoot(true, false)).toMatchObject({ status: "fail", code: ExitCode.ROOT });
    expect(checkRoot(true, true).status).toBe("ok");
    expect(exitCodeOf([checkRoot(false, false), checkDisk(1, "server")])).toBe(ExitCode.DISK_SPACE);
  });
});

describe("user create", () => {
  // SPECSFY: SPEC-0003 AC-004 US-002 FR-002
  test("validates names, keys and systems", () => {
    expect(() => validateUserOptions({ name: "Deploy", system: "debian" })).toThrow("Invalid user name");
    expect(() => validateUserOptions({ name: "root", system: "debian" })).toThrow("cannot be root");
    expect(() => validateUserOptions({ name: "deploy", system: "debian", sshKey: "not a key" })).toThrow("SSH public key");
    expect(() => validateUserOptions({ name: "deploy", system: "macos" })).toThrow("not available on macos");
  });

  // SPECSFY: SPEC-0003 AC-005 US-002 FR-002
  // SPECSFY: SPEC-0018 AC-004 US-002 FR-002
  test("creates an ordinary account by default and installs SSH keys as the account", () => {
    const key = "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBy4x test@laptop";
    const steps = userCreatePlan({ name: "deploy", system: "ubuntu", sshKey: key });
    expect(steps.map(s => s.id)).toEqual(["user", "ssh-key"]);
    expect(steps[0]!.commands[0]!.argv).toEqual(["ssh-keygen", "-lf", "-"]);
    expect(steps[0]!.commands[0]!.argv).not.toContain("--groups");
    expect(steps[1]!.commands[0]!.argv.slice(0, 4)).toEqual(["runuser", "-u", "deploy", "--"]);
    expect(steps[1]!.commands[0]!.input).toBe(key + "\n");
  });

  // SPECSFY: SPEC-0003 AC-005 US-002 FR-002
  // SPECSFY: SPEC-0018 AC-007 US-003 FR-003
  test("uses the distro group for ordinary and passwordless sudo", () => {
    for (const system of ["ubuntu", "debian", "mint", "zorin", "wsl", "omarchy"] as const) {
      const group = system === "omarchy" ? "wheel" : "sudo";
      for (const nopasswd of [false, true]) {
        const create = userCreatePlan({ name: "ana", system, sudo: true, nopasswd });
        expect(create.find(s => s.id === "group")!.commands[0]!.argv).toContain(group);
        const grant = userSudoPlan("ana", system, nopasswd);
        expect(grant[0]!.commands[0]!.argv).toEqual(["usermod", "--append", "--groups", group, "ana"]);
        expect(grant[1]!.id).toBe(nopasswd ? "sudo-nopasswd" : "sudo-nopasswd-remove");
      }
    }
  });

  // SPECSFY: SPEC-0003 AC-006 US-002 FR-002 NFR-001
  // SPECSFY: SPEC-0018 AC-006 US-002 FR-002 NFR-001
  test("stops before changing permissions when account creation or group assignment fails", async () => {
    for (const plan of [userCreatePlan({ name: "ana", system: "ubuntu", nopasswd: true }), userSudoPlan("ana", "ubuntu", true)]) {
      const runner = dryRunner({ [describeCmd(plan[0]!.commands[0]!)]: { code: 1 } });
      expect((await runSteps(plan, runner)).map(r => r.status)).toEqual(["fail"]);
      expect(runner.calls).toHaveLength(1);
    }
  });

  // SPECSFY: SPEC-0003 AC-005 US-002 FR-002
  // SPECSFY: SPEC-0018 AC-008 US-003 FR-003
  test("adopting the working account preserves its password and group memberships", () => {
    const plan = userCreatePlan({ name: "deploy", system: "debian", nopasswd: true, adoptExisting: true });
    expect(plan[0]!.commands[0]!.argv).toEqual(["id", "-u", "deploy"]);
    expect(plan.map(s => s.id)).toEqual(["user", "sudo-nopasswd"]);
    const rule = temporarySudoRule("deploy");
    expect(rule.path).not.toBe(sudoersPath("deploy"));
    expect(rule.path).not.toBe(temporarySudoRule("deploy").path);
    expect(rule.step.commands[0]?.argv.at(-1)).toBe(rule.path);
  });

  // SPECSFY: SPEC-0018 AC-006 US-002 FR-002 NFR-001
  test.skipIf(process.platform !== "linux")("a recusa do PAM desfaz apenas a criação desta execução", () => {
    const folder = mkdtempSync(join(tmpdir(), "sv-account-rollback-"));
    const trace = join(folder, "trace");
    const mock = (name: string, body: string) => writeFileSync(join(folder, name), "#!/bin/sh\n" + body, { mode: 0o700 });
    try {
      mock("useradd", 'if [ "$1" = -D ]; then echo "HOME=$QA_DIR"; exit 0; fi\necho create >> "$QA_TRACE"; exit "$QA_CREATE"');
      mock("chpasswd", 'IFS= read -r line; [ "$line" = "ana:example" ] || exit 2; echo password >> "$QA_TRACE"; exit 1');
      mock("userdel", 'echo "rollback $*" >> "$QA_TRACE"');
      const cmd = userCreatePlan({ name: "ana", system: "debian", password: "example", nopasswd: true })[0]!.commands[0]!;
      const argv = [...cmd.argv.slice(0, -1), join(folder, "sudo-rule")];
      for (const create of ["0", "1"]) {
        writeFileSync(trace, "");
        const result = Bun.spawnSync(argv, { stdin: Buffer.from(cmd.input!), env: {
          PATH: folder + ":/usr/bin:/bin", QA_DIR: folder, QA_TRACE: trace, QA_CREATE: create,
        } });
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr.toString()).not.toContain("example");
        expect(readFileSync(trace, "utf8").trim().split("\n")).toEqual(create === "0"
          ? ["create", "password", "rollback --remove -- ana"] : ["create"]);
      }
    } finally { rmSync(folder, { recursive: true, force: true }); }
  });

  // SPECSFY: SPEC-0003 AC-006 US-002 FR-002 NFR-001
  // SPECSFY: SPEC-0018 AC-009 US-003 FR-003
  test("validates the temporary sudo rule before installing it", () => {
    const command = nopasswdStep("deploy").commands[0]!;
    expect(command.argv[2]).toMatch(/visudo -cf[^]*mv -f/);
    expect(command.argv.at(-1)).toBe(sudoersPath("deploy"));
    expect(command.input).toContain("deploy ALL=(ALL) NOPASSWD:ALL");
    expect(() => sudoersPath("../invalid")).toThrow();
  });
});

describe("security module", () => {
  const base = { user: "deploy", userHasKey: true } as const;

  // SPECSFY: SPEC-0003 AC-007 US-003 FR-003 NFR-001
  test("server opens the Swarm ports; linux does not", () => {
    const serverPlan = commands(securityPlan({ ...base, system: "ubuntu", edition: "server", swarm: true }).steps).join("\n");
    for (const p of SWARM_PORTS) expect(serverPlan).toContain(`ufw allow ${p}`);
    const linuxPlan = commands(securityPlan({ ...base, system: "ubuntu", edition: "linux", swarm: true }).steps).join("\n");
    expect(linuxPlan).not.toContain("2377/tcp");
  });

  // SPECSFY: SPEC-0003 AC-008 US-003 FR-003
  test("SSH hardening only with an authorized key, validated with sshd -t", () => {
    const withKey = securityPlan({ ...base, system: "debian", edition: "server" });
    const ssh = withKey.steps.find((s) => s.id === "ssh-hardening")!;
    expect(ssh.commands[0]!.argv).toEqual(["tee", SSHD_DROPIN]);
    expect(ssh.commands[0]!.input).toContain("PasswordAuthentication no");
    expect(ssh.commands[1]!.argv).toEqual(["sshd", "-t"]);
    const noKey = securityPlan({ ...base, userHasKey: false, system: "debian", edition: "server" });
    expect(noKey.steps.some((s) => s.id === "ssh-hardening")).toBe(false);
    expect(noKey.skipped[0]!.part).toBe("ssh-hardening");
  });

  // SPECSFY: SPEC-0003 AC-008 US-003 FR-003
  test("never turns password authentication on", () => {
    for (const userHasKey of [true, false]) {
      const plan = securityPlan({ ...base, userHasKey, system: "ubuntu", edition: "linux" });
      for (const s of plan.steps) for (const c of s.commands) expect(c.input ?? "").not.toContain("PasswordAuthentication yes");
    }
  });

  // SPECSFY: SPEC-0003 AC-009 US-003 FR-003
  test("Omarchy preserves its security settings, like macOS and Windows", () => {
    const omarchyPlan = securityPlan({ ...base, system: "omarchy", edition: "linux" });
    expect(omarchyPlan.steps).toEqual([]);
    expect(securityPlan({ ...base, system: "macos", edition: "linux" }).steps).toEqual([]);
  });

  // SPECSFY: SPEC-0003 AC-007 US-003 FR-003 NFR-001
  test("time zone is set when given", () => {
    const plan = securityPlan({ ...base, system: "ubuntu", edition: "server", timezone: "America/Sao_Paulo" });
    expect(commands(plan.steps)).toContain("sudo timedatectl set-timezone America/Sao_Paulo");
  });
});

describe("commands", () => {
  const root = join(import.meta.dir, "../..");
  const run = (args: string[]) => {
    const p = Bun.spawnSync([process.execPath, "--preload", join(import.meta.dir, "fixtures", "free-disk.ts"), "linux/src/main.ts", ...args], { cwd: root, env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: join(root, "node_modules", ".tmp-setupvibe-home") }, stdin: "ignore" });
    return { code: p.exitCode, stdout: p.stdout.toString(), stderr: p.stderr.toString() };
  };

  // SPECSFY: SPEC-0003 AC-002 US-001 FR-001 NFR-001
  test("init --dry-run lists the plan and changes nothing", () => {
    const r = run(["init", "--dry-run", "--skip-network-check", "--json"]);
    expect(r.code).toBe(0);
    const data = JSON.parse(r.stdout).data;
    expect(data.dryRun).toBe(true);
    expect(data.steps.map((s: { id: string }) => s.id)).toContain("build-deps");
  });

  // SPECSFY: SPEC-0003 AC-004 US-002 FR-002
  test("user create rejects an invalid name with USAGE", () => {
    expect(run(["user", "create", "Bad Name", "--dry-run"]).code).toBe(process.platform === "linux" ? ExitCode.USAGE : ExitCode.UNSUPPORTED_SYSTEM);
  });

  // SPECSFY: SPEC-0003 AC-007 US-003 FR-003 NFR-001
  test("security apply --dry-run previews the module", () => {
    const r = run(["security", "apply", "--dry-run", "--json"]);
    expect(r.code).toBe(0);
    const data = JSON.parse(r.stdout).data;
    if (process.platform === "darwin" || process.platform === "win32") {
      expect(data.steps).toEqual([]);
      expect(data.skipped).toContainEqual({ part: "all", reason: (process.platform === "darwin" ? "macos" : "windows") + " keeps its own firewall and updates." });
    } else expect(data.steps.map((s: { id: string }) => s.id)).toContain("ufw");
  });
});

describe("network retries", () => {
  // SPECSFY: SPEC-0004 AC-012 US-004 FR-004
  test("retries a failing command with a growing wait, then succeeds", async () => {
    const { execWithRetries, retryDelayMs } = await import("../exec/runner");
    let calls = 0;
    const runner = { dryRun: false, exec: async () => ({ code: ++calls < 3 ? 128 : 0, stdout: "", stderr: "Could not resolve host" }) };
    const waits: number[] = [];
    const r = await execWithRetries({ argv: ["git", "clone"], retries: 3 }, runner, async (ms) => void waits.push(ms));
    expect(r.code).toBe(0);
    expect(calls).toBe(3);
    expect(waits).toEqual([retryDelayMs(1), retryDelayMs(2)]);
    expect(waits).toEqual([2000, 4000]);
  });

  // SPECSFY: SPEC-0004 AC-012 US-004 FR-004
  test("commands without retries run once; dry runs never retry", async () => {
    const { execWithRetries } = await import("../exec/runner");
    let calls = 0;
    const failing = { dryRun: false, exec: async () => ({ code: ++calls && 1, stdout: "", stderr: "" }) };
    await execWithRetries({ argv: ["x"] }, failing, async () => {});
    expect(calls).toBe(1);
    calls = 0;
    await execWithRetries({ argv: ["x"], retries: 3 }, { ...failing, dryRun: true }, async () => {});
    expect(calls).toBe(1);
  });

  // SPECSFY: SPEC-0004 AC-012 US-004 FR-004
  test("network install commands carry retries", () => {
    const ctx = { arch: "x64", inventory: development, home: HOME };
    expect(itemSteps(item(development, "node"), "ubuntu", ctx)[0]!.commands[0]!.retries).toBe(3);
    expect(itemSteps(item(development, "tpm"), "macos", ctx)[1]!.commands[0]!.retries).toBe(3);
    expect(nativeInstallCmd("debian", ["zsh"])[0]!.retries).toBe(3);
  });
});

describe("mise release checksums", () => {
  // SPECSFY: SPEC-0003 AC-003 US-001 FR-001
  // SPECSFY: SPEC-0024 AC-001 US-001 FR-001 NFR-001
  test("a versão do inventário tem SHA-256 local nos seis alvos", () => {
    const mise = item(development, "mise");
    for (const system of ["debian", "macos", "windows"] as const) {
      for (const arch of ["x64", "arm64"]) {
        const step = miseSteps(mise, system, arch, HOME)[0];
        expect(step?.actionDescription).toMatch(/verify it with [0-9a-f]{64} and write /);
      }
    }
  });

  // SPECSFY: SPEC-0003 AC-003 US-001 FR-001
  // SPECSFY: SPEC-0024 AC-002 US-001 FR-001 NFR-001
  test("uma versão sem hash local usa a lista da própria release", () => {
    const mise = { ...item(development, "mise"), version: "2000.1.0" };
    const step = miseSteps(mise, "debian", "x64", HOME)[0];
    expect(step?.actionDescription).toContain("/v2000.1.0/SHASUMS256.txt");
  });
});

describe("windows paths", () => {
  // SPECSFY: SPEC-0011 AC-001 US-001 FR-001 NFR-001
  test("mise comes from the release .exe and lives in ~/.local/bin/mise.exe", async () => {
    const { miseCmd, miseSteps, miseAsset } = await import("../install/methods");
    expect(miseAsset("2026.11.6", "windows", "x64")).toBe("mise-v2026.11.6-windows-x64.exe");
    expect(miseCmd("C:\\Users\\u", "windows")).toEndWith("mise.exe");
    const steps = miseSteps(item(development, "mise"), "windows", "x64", "/home/u");
    expect(steps[0]!.skipIf).toBeUndefined();
    expect(steps[0]!.actionDescription).toContain("mise-v2026.11.6-windows-x64.exe");
  });

  // SPECSFY: SPEC-0011 AC-001 US-001 FR-001 NFR-001
  test("checks run through cmd with a ; separated PATH on Windows", async () => {
    const { verifyCmd } = await import("../install/methods");
    const cmd = verifyCmd(item(development, "node"), "C:/Users/u", true);
    expect(cmd.argv.slice(0, 4)).toEqual(["cmd", "/d", "/s", "/c"]);
    expect(cmd.env!.PATH!.split(";").length).toBeGreaterThan(2);
    expect(verifyCmd(item(development, "node"), "/home/u", false).argv[0]).toBe("sh");
  });

  // SPECSFY: SPEC-0011 AC-001 US-001 FR-001 NFR-001
  test("no Windows, a conferência com aspas internas segue literal para o cmd", async () => {
    const { verifyCmd } = await import("../install/methods");
    const playwright = item(development, "playwright-chromium");
    const cmd = verifyCmd(playwright, "C:/Users/u", true);
    expect(cmd.verbatim).toBe(true);
    expect(cmd.argv[4]).toBe(`"${playwright.verify.command}"`);
    expect(verifyCmd(playwright, "/home/u", false).verbatim).toBeUndefined();
  });

  // SPECSFY: SPEC-0011 AC-002 US-001 FR-001
  test("the wsl item installs the WSL base", () => {
    const sel = { items: [item(development, "wsl")], skipped: [] };
    const plan = autoPlan({ inventory: development, edition: "linux", system: "windows", arch: "x64", variant: "local", user: "u", userHasKey: false, initDone: true, memoryGb: 8, answers: resolveAnswers({}, {}), selection: sel, createdNopasswd: false, home: "C:/Users/u" });
    expect(plan.steps.find((s) => s.id === "wsl")!.commands.map((c) => describeCmd(c))[0]).toBe("wsl.exe --install --no-distribution --web-download");
  });
});

describe("windows fixes from the first real run", () => {
  test("unsetEnv removes a variable regardless of case", async () => {
    const { commandEnv } = await import("../exec/runner");
    const env = commandEnv({ argv: ["x"], unsetEnv: ["PSModulePath"] }, { PSMODULEPATH: "C:/pwsh", Path: "C:/bin" });
    expect(env.PSMODULEPATH).toBeUndefined();
    expect(env.Path).toBe("C:/bin");
  });

  // SPECSFY: SPEC-0011 AC-003 US-001 FR-001
  test("Windows installers run a downloaded .ps1 with -File", () => {
    const steps = itemSteps(item(development, "claude-code"), "windows", { arch: "x64", inventory: development, home: "C:/Users/u" });
    expect(steps[0]!.commands).toEqual([]);
    expect(steps[0]!.actionDescription).toContain("-File");
    expect(steps[0]!.actionDescription).toContain("https://claude.ai/install.ps1");
  });

  // SPECSFY: SPEC-0011 AC-003 US-001 FR-001
  test("single-package WinGet items skip when their check passes", () => {
    const steps = itemSteps(item(development, "build-deps"), "windows", { arch: "x64", inventory: development, home: "C:/Users/u" });
    expect(steps[0]!.skipIf!.argv.slice(0, 4)).toEqual(["cmd", "/d", "/s", "/c"]);
    expect(steps[0]!.skipIf!.argv.at(-1)).toBe("\"git --version\"");
  });
});

describe("security remove", () => {
  const { securityRemovePlan, probeSecurity, FAIL2BAN_JAIL, AUTO_UPGRADES } = require("../security/record") as typeof import("../security/record");
  const { SSHD_DROPIN, securityPlan } = require("../security/plan") as typeof import("../security/plan");
  const { describeCmd, dryRunner } = require("../exec/runner") as typeof import("../exec/runner");

  // SPECSFY: SPEC-0003 AC-010 US-004 FR-004
  test("the module records the previous state first", () => {
    const plan = securityPlan({ system: "debian", edition: "server", user: "dev", userHasKey: true });
    expect(plan.steps[0]!.id).toBe("security-record");
  });

  // SPECSFY: SPEC-0003 AC-011 US-004 FR-004
  test("on a clean machine everything SetupVibe made is undone", () => {
    const steps = securityRemovePlan({ schemaVersion: 1, at: "", ufwActive: false, fail2banActive: false, existed: [] }, "/h/.setupvibe/state/security.json");
    const cmds = steps.flatMap((s) => s.commands.map(describeCmd));
    expect(cmds).toContain(`sudo rm -f ${SSHD_DROPIN}`);
    expect(cmds).toContain("sudo sshd -t");
    expect(cmds).toContain(`sudo rm -f ${FAIL2BAN_JAIL}`);
    expect(cmds).toContain("sudo systemctl disable --now fail2ban");
    expect(cmds).toContain(`sudo rm -f ${AUTO_UPGRADES}`);
    expect(cmds).toContain("sudo ufw --force disable");
    expect(cmds.at(-1)).toBe("rm -f /h/.setupvibe/state/security.json");
  });

  // SPECSFY: SPEC-0003 AC-011 US-004 FR-004
  test("what existed before stays", () => {
    const steps = securityRemovePlan({ schemaVersion: 1, at: "", ufwActive: true, fail2banActive: true, existed: [SSHD_DROPIN, FAIL2BAN_JAIL, AUTO_UPGRADES] });
    const cmds = steps.flatMap((s) => s.commands.map(describeCmd));
    expect(cmds.some((c) => c.includes("rm -f /etc"))).toBe(false);
    expect(cmds.some((c) => c.includes("ufw"))).toBe(false);
    expect(cmds.some((c) => c.includes("disable --now fail2ban"))).toBe(false);
  });

  // SPECSFY: SPEC-0003 AC-010 US-004 FR-004
  test("the probe reads UFW, fail2ban and the files", async () => {
    const runner = dryRunner({ "sudo ufw status": { stdout: "Status: active\n" }, "systemctl is-active fail2ban": { code: 3, stdout: "inactive\n" } });
    const r = await probeSecurity(runner, (p) => p === AUTO_UPGRADES);
    expect(r).toMatchObject({ ufwActive: true, fail2banActive: false, existed: [AUTO_UPGRADES] });
  });
});

describe("sudo check before a plan", () => {
  const { ensureSudo } = require("../commands/execute") as typeof import("../commands/execute");
  const { planNeedsSudo } = require("../exec/runner") as typeof import("../exec/runner");
  const root = typeof process.getuid === "function" && process.getuid() === 0;

  test("plans with sudo commands or sudo actions need the check", () => {
    expect(planNeedsSudo([{ id: "a", description: "", commands: [{ argv: ["true"] }] }])).toBe(false);
    expect(planNeedsSudo([{ id: "a", description: "", commands: [{ argv: ["apt-get"], sudo: true }] }])).toBe(true);
    expect(planNeedsSudo([{ id: "a", description: "", commands: [], actionSudo: true }])).toBe(true);
  });

  test.skipIf(!root && process.platform !== "win32")("Windows and root skip the sudo probe", () => {
    expect(ensureSudo(false, () => { throw Error("unexpected sudo probe"); })).toBeUndefined();
  });

  test.skipIf(root || process.platform === "win32")("passwordless sudo passes; a terminal asks once; no terminal stops", () => {
    const calls: string[] = [];
    expect(ensureSudo(false, (a) => (calls.push(a[1]!), 0))).toBeUndefined();
    expect(ensureSudo(true, (a) => (calls.push(a[1]!), a[1] === "-v" ? 0 : 1))).toBeUndefined();
    expect(calls.at(-1)).toBe("-v");
    expect(ensureSudo(false, () => 1)).toContain("no terminal");
    expect(ensureSudo(true, () => 1)).toContain("did not accept");
  });
});

describe("PHP with complete GD and memory_limit (spec 0022)", () => {
  const GD = "--with-jpeg --with-webp --with-freetype --with-pgsql";
  const ctx = { arch: "x64", inventory: development, distro: debianDistro, home: HOME };

  // SPECSFY: SPEC-0022 AC-001 US-001 FR-001 NFR-001
  test("Linux and WSL pass the GD options to mise; macOS keeps the plugin defaults", () => {
    const php = item(development, "php");
    for (const system of ["debian", "ubuntu", "mint", "zorin", "wsl"] as const) {
      expect(itemSteps(php, system, ctx)[0]!.commands[0]!.env?.PHP_EXTRA_CONFIGURE_OPTIONS, system).toBe(GD);
    }
    const mac = itemSteps(php, "macos", ctx);
    expect(mac[0]!.commands[0]!.env).toEqual({ MISE_LOCKFILE: "false", PHP_EXTRA_CONFIGURE_OPTIONS: "--with-pgsql" });
    expect(itemSteps(php, "debian", ctx)[0]!.description).toBe(`Install php@8.6.0 with mise (PHP_EXTRA_CONFIGURE_OPTIONS=${GD})`);
    expect(mac[0]!.description).toBe("Install php@8.6.0 with mise (PHP_EXTRA_CONFIGURE_OPTIONS=--with-pgsql)");
    expect(mac.map((s) => s.id)).toEqual(["php", "php:ini", "php:extensions"]);
    const arch = itemSteps(item(omarchy, "php"), "omarchy", { ...ctx, inventory: omarchy });
    expect(arch[0]!.commands[0]!.env).toEqual({ PHP_EXTRA_CONFIGURE_OPTIONS: GD, MISE_DATA_DIR: join(HOME, ".setupvibe", "omarchy", "mise"), MISE_LOCKFILE: "false" });
    expect(arch[1]!.description).toContain(join(HOME, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0", "conf.d", "php.ini"));
  });

  // SPECSFY: SPEC-0015 AC-005 US-002 FR-002
  // SPECSFY: SPEC-0022 AC-003 US-001 FR-001
  test("other mise items get no php.ini step, and an entry cannot drop MISE_LOCKFILE", () => {
    expect(itemSteps(item(development, "node"), "debian", ctx).map((s) => s.id)).toEqual(["node"]);
    expect(miseEnv({ method: "mise", env: { MISE_LOCKFILE: "true", FOO: "1" } }, "debian", HOME)).toEqual({ MISE_LOCKFILE: "false", FOO: "1" });
    expect(miseEnv({ method: "mise" }, "macos", HOME)).toEqual({ MISE_LOCKFILE: "false" });
  });

  // SPECSFY: SPEC-0022 AC-007 US-003 FR-003
  test("the php check runs the GD probe after the version", () => {
    const desk = item(development, "php").verify.command;
    expect(desk.startsWith("php --version && php -r ")).toBe(true);
    expect(desk).toContain(`'${PHP_GD_PROBE}'`);
    expect(item(omarchy, "php").verify.command).toContain(`'${PHP_GD_PROBE}'`);
    expect(item(development, "php").verify.expect).toBe(item(development, "php").version);
  });

  // SPECSFY: SPEC-0022 AC-007 US-003 FR-003
  test("the GD probe result lists the missing features", () => {
    expect(parseGdProbe(0, "GD with JPEG, WebP and FreeType")).toEqual([]);
    expect(parseGdProbe(1, "PHP 8.6.0 (cli)\nGD without JPEG, WebP\n")).toEqual(["JPEG", "WebP"]);
    expect(parseGdProbe(255, "php: error while loading shared libraries")).toBeUndefined();
  });

  // SPECSFY: SPEC-0022 AC-004 US-002 FR-002 NFR-001
  test("memory_limit: appended once, managed line rewritten, a line set by hand kept", () => {
    const fresh = "; PHP configuration added by vfox-php\n";
    const once = withMemoryLimit(fresh);
    expect(once).toBe(`${fresh}memory_limit = 2G ${PHP_INI_MARK}\n`);
    expect(withMemoryLimit(once)).toBe(once);
    expect(withMemoryLimit("")).toBe(`memory_limit = 2G ${PHP_INI_MARK}\n`);
    expect(withMemoryLimit("display_errors = On")).toBe(`display_errors = On\nmemory_limit = 2G ${PHP_INI_MARK}\n`);
    expect(withMemoryLimit(`a = 1\nmemory_limit = 1G ${PHP_INI_MARK}\nb = 2\n`)).toBe(`a = 1\nmemory_limit = 2G ${PHP_INI_MARK}\nb = 2\n`);
    const own = "memory_limit = 512M\nupload_max_filesize = 64M\n";
    expect(withMemoryLimit(own)).toBe(own);
    expect(withMemoryLimit(";memory_limit = 128M\n")).toBe(`;memory_limit = 128M\nmemory_limit = 2G ${PHP_INI_MARK}\n`);
  });

  // SPECSFY: SPEC-0022 AC-006 US-002 FR-002 NFR-001
  test("the php.ini step edits only the managed line in the installation", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-php-"));
    try {
      const step = phpIniStep(home, "omarchy", "8.6.0");
      await expect(step.action!(dryRunner())).rejects.toThrow("not installed");
      const file = phpIniPath(home, "omarchy", "8.6.0");
      expect(file).toBe(join(phpInstallDir(home, "omarchy", "8.6.0"), "conf.d", "php.ini"));
      const { mkdirSync } = await import("node:fs");
      mkdirSync(join(phpInstallDir(home, "omarchy", "8.6.0"), "conf.d"), { recursive: true });
      writeFileSync(file, "; edited by me\nopcache.enable_cli = 1\n");
      await step.action!(dryRunner());
      await step.action!(dryRunner());
      expect(readFileSync(file, "utf8")).toBe(`; edited by me\nopcache.enable_cli = 1\nmemory_limit = 2G ${PHP_INI_MARK}\n`);
      expect(applyMemoryLimit(file)).toBe(false);
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });

  // SPECSFY: SPEC-0022 AC-005 US-002 FR-002
  test("phpInstallDir follows MISE_DATA_DIR outside Omarchy", () => {
    expect(phpInstallDir(HOME, "debian", "8.6.0", {})).toBe(join(HOME, ".local", "share", "mise", "installs", "php", "8.6.0"));
    expect(phpInstallDir(HOME, "debian", "8.6.0", { MISE_DATA_DIR: "/data/mise" })).toBe(join("/data/mise", "installs", "php", "8.6.0"));
    expect(phpInstallDir(HOME, "omarchy", "8.6.0", { MISE_DATA_DIR: "/data/mise" })).toBe(join(HOME, ".setupvibe", "omarchy", "mise", "installs", "php", "8.6.0"));
  });

  // SPECSFY: SPEC-0022 AC-009 US-003 FR-003
  test("the rebuild forces mise to compile the installed version again, then writes php.ini", () => {
    const steps = phpRebuildSteps(item(development, "php"), "debian", "8.6.0", HOME);
    expect(steps.map((s) => s.id)).toEqual(["php:rebuild", "php:ini", "php:extensions"]);
    expect(steps[0]!.commands[0]!.argv).toEqual([join(HOME, ".local", "bin", "mise"), "install", "--force", "--yes", "php@8.6.0"]);
    expect(steps[0]!.commands[0]!.env).toEqual({ MISE_LOCKFILE: "false", PHP_EXTRA_CONFIGURE_OPTIONS: GD });
    const arch = phpRebuildSteps(item(omarchy, "php"), "omarchy", "8.6.0", HOME);
    expect(arch[0]!.commands[0]!.argv).toEqual(["mise", "install", "--force", "--yes", "php@8.6.0"]);
    expect(phpRebuildSteps(item(development, "php"), "windows", "8.6.0", HOME)).toEqual([]);
  });
});
