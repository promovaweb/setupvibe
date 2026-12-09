/** doctor, config export/import, upgrade, report, self uninstall, ssh copy-id, skill and the current user (spec sections 8, 16 and 17). */
import "../../linux/src/edition.ts";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import developmentJson from "../../linux/inventory.json";
import type { Inventory } from "../inventory";
import { describeCmd } from "../exec/runner";
import {
  COPY_ID_REMOTE,
  copyIdArgv,
  defaultPublicKey,
  exportAnswers,
  legacyFindings,
  MANAGED_DATA,
  phpGdFinding,
  reportMarkdown,
  selfUninstallSteps,
  setupvibeFindings,
  SSH_TARGET,
  upgradeAsset,
} from "../ops/maintenance";
import { currentUserName } from "../system/user";
import { ExitCode } from "../core/app/exit-codes";
import { parseExposed, phpGdState, upgradeCommand, verifySignature } from "../commands/maintenance";
import { withEdition } from "../core/app/edition";
import { manifest } from "../core/app/manifest";
import type { Command, Context } from "../core/cli/registry";
import { RELEASES_BASE, SEMVER_URL, VERSION_MANIFEST_URL } from "../repo";
import { digest } from "../state/checksum";

const development = developmentJson as Inventory;

describe("doctor findings", () => {
  // SPECSFY: SPEC-0010 AC-001 US-001 FR-001
  test("pending init fails; items, outdated and shell warn with their fix", () => {
    const f = setupvibeFindings({ inventory: development, supported: undefined, init: undefined, selection: [{ id: "go", version: "1.0.0", status: "fail" }], home: "/h", path: "/usr/bin", exists: () => false, rcHasBlock: false });
    const byId = Object.fromEntries(f.map((x) => [x.id, x]));
    expect(byId.init!.level).toBe("fail");
    expect(byId.items!.fix).toBe("setupvibe install go --force");
    expect(byId.outdated!.fix).toBe("setupvibe update");
    expect(byId["local-bin"]!.safe).toBe(true);
    expect(byId.shell).toBeUndefined();
  });

  // SPECSFY: SPEC-0010 AC-002 US-001 FR-001
  // SPECSFY: SPEC-0019 AC-009 US-003 FR-003
  test("after init, a missing shell block is a safe fix", () => {
    const init = { done: true, at: "", version: "2", system: "debian" as const, prerequisites: ["build-deps", "mise"] };
    const f = setupvibeFindings({ inventory: development, supported: undefined, init, selection: [], home: "/h", path: "/h/.local/bin", exists: () => true, rcHasBlock: false });
    expect(f.find((x) => x.id === "shell")).toMatchObject({ level: "warn", fix: "setupvibe shell apply", safe: true });
  });

  // SPECSFY: SPEC-0010 AC-002 US-001 FR-001
  test("variant, both editions, exposed containers and other managers are reported", () => {
    const f = setupvibeFindings({
      inventory: development, supported: undefined, init: undefined, selection: [], home: "/h", path: "", exists: () => true, rcHasBlock: true,
      variant: "remote-exposed", otherEdition: "/usr/local/bin/setupvibe-server", exposedContainers: ["web 0.0.0.0:80->80/tcp"], elsewhere: [{ id: "node", path: "/usr/bin/node" }],
    });
    expect(f.find((x) => x.id === "system")!.text).toContain("remote-exposed");
    expect(f.find((x) => x.id === "edition")!.level).toBe("warn");
    expect(f.find((x) => x.id === "docker-exposed")!.text).toContain("web");
    expect(f.find((x) => x.id === "other-node")!.text).toContain("/usr/bin/node");
  });

  // SPECSFY: SPEC-0010 AC-002 US-001 FR-001
  test("docker ps lines bound to every interface are exposed", () => {
    expect(parseExposed("web 0.0.0.0:80->80/tcp, :::80->80/tcp\ndb 127.0.0.1:5432->5432/tcp\nworker \napi [::]:8080->8080/tcp")).toEqual(["web 0.0.0.0:80->80/tcp, :::80->80/tcp", "api [::]:8080->8080/tcp"]);
  });

  // SPECSFY: SPEC-0012 AC-002 US-001 FR-001
  test("SetupVibe 1 leftovers are reported (spec section 16)", () => {
    const present = new Set(["/h/.local/go", "/h/.npm-global"]);
    expect(legacyFindings((p) => present.has(p), "/h").map((x) => x.id)).toEqual(["legacy-go", "legacy-npm-global"]);
  });
});

describe("config export", () => {
  // SPECSFY: SPEC-0010 AC-008 US-003 FR-003 NFR-002
  test("produces an answers file without secrets", () => {
    const a = exportAnswers({ edition: "linux", user: "deploy", gitName: "Ana", gitEmail: "ana@example.com", selection: [{ id: "node", version: "1" }, { id: "go", version: "1" }] });
    expect(a).toEqual({ schemaVersion: 1, edition: "linux", user: "deploy", git: { name: "Ana", email: "ana@example.com" }, profile: "none", only: ["go", "node"] });
  });
});

describe("upgrade assets", () => {
  // SPECSFY: SPEC-0010 AC-004 US-002 FR-002 NFR-001
  test("match the release names", () => {
    expect(upgradeAsset("setupvibe", "linux", "x64")).toBe("setupvibe-linux-x64");
    expect(upgradeAsset("setupvibe", "darwin", "arm64")).toBe("setupvibe-darwin-arm64");
    expect(upgradeAsset("setupvibe", "win32", "x64")).toBe("setupvibe-windows-x64.exe");
    expect(upgradeAsset("setupvibe-server", "darwin", "arm64")).toBeUndefined();
    expect(upgradeAsset("setupvibe", "linux", "ia32")).toBeUndefined();
  });
});

describe("report", () => {
  // SPECSFY: SPEC-0010 AC-007 US-003 FR-003 NFR-002
  test("Markdown with doctor, items and the last run, secrets masked", () => {
    process.env.GH_TOKEN = "ghp_secret_value";
    const md = reportMarkdown({
      bin: "setupvibe",
      version: "2.0.0",
      system: { name: "Debian 13", system: "debian", arch: "x64", variant: "local" },
      init: undefined,
      selection: [{ id: "node", version: "24.22.3", status: "ok" }],
      external: [{ tool: "terraform", version: "1.13.4" }],
      findings: [{ id: "init", level: "fail", text: "prerequisites pending", fix: "setupvibe init" }],
      lastRun: { finishedAt: "t", results: [{ id: "tpm", status: "fail", message: "token ghp_secret_value refused" }] },
      logTail: [],
    });
    delete process.env.GH_TOKEN;
    expect(md).toContain("# SetupVibe report");
    expect(md).toContain("- node 24.22.3 · ok");
    expect(md).toContain("terraform@1.13.4");
    expect(md).toContain("✗ tpm: token *** refused");
    expect(md).not.toContain("ghp_secret_value");
  });
});

describe("self uninstall", () => {
  // SPECSFY: SPEC-0010 AC-009 US-003 FR-003
  test("removes only SetupVibe state, never backups or Portainer data", () => {
    const steps = selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: ["/h/.local/bin/setupvibe", "/usr/local/bin/setupvibe"], keepData: false, user: "u", sudoersExists: true });
    const cmds = steps.map((s) => describeCmd(s.commands[0]!));
    expect(cmds[0]).toBe("sudo rm -f /etc/sudoers.d/90-setupvibe-u");
    expect(cmds[1]).toBe("rm -f /h/.local/bin/setupvibe");
    expect(cmds[2]).toBe("sudo rm -f /usr/local/bin/setupvibe");
    const data = steps.at(-1)!.commands[0]!.argv;
    expect(data.slice(2)).toEqual(MANAGED_DATA.map((p) => `/h/.setupvibe/${p}`));
    expect(data).not.toContain("/h/.setupvibe");
    for (const kept of ["backups", "portainer", "bin", "portainer_data"]) expect(MANAGED_DATA).not.toContain(kept);
  });

  // SPECSFY: SPEC-0010 AC-009 US-003 FR-003
  test("--keep-data removes only the shell files", () => {
    const steps = selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: [], keepData: true, user: "u", sudoersExists: false });
    expect(steps.map((s) => describeCmd(s.commands[0]!))).toEqual(["rm -rf /h/.setupvibe/shell"]);
  });
});

describe("ssh copy-id", () => {
  // SPECSFY: SPEC-0010 AC-010 US-004 FR-004 NFR-002
  test("targets, key choice and the remote script that never sees the key in argv", () => {
    for (const ok of ["deploy@203.0.113.10", "host.example.com", "root@[2001:db8::1]"]) expect(SSH_TARGET.test(ok), ok).toBe(true);
    for (const bad of ["bad@@x", "a b", "$(rm)"]) expect(SSH_TARGET.test(bad), bad).toBe(false);
    expect(defaultPublicKey("/h", (p) => p === "/h/.ssh/id_rsa.pub")).toBe("/h/.ssh/id_rsa.pub");
    const argv = copyIdArgv("deploy@host", 2222, false);
    expect(argv.slice(0, 3)).toEqual(["ssh", "-p", "2222"]);
    expect(argv.at(-1)).toBe(COPY_ID_REMOTE);
    expect(COPY_ID_REMOTE).toContain('grep -qxF "$k"');
    expect(copyIdArgv("deploy@host", 22, true).slice(0, 2)).toEqual(["sshpass", "-e"]);
  });
});

describe("current user", () => {
  test("id -un wins over a stale USER", () => {
    const real = Bun.spawnSync(["id", "-un"]).stdout.toString().trim();
    expect(currentUserName({ USER: "root-from-runuser" })).toBe(real);
  });
});

describe("commands", () => {
  const root = join(import.meta.dir, "../..");
  const home = mkdtempSync(join(tmpdir(), "sv-maint-"));
  const run = (args: string[], stdin?: string) => {
    const p = Bun.spawnSync(["bun", "run", "linux/src/main.ts", ...args], { cwd: root, env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: home }, stdin: stdin === undefined ? "ignore" : new Response(stdin) });
    return { code: p.exitCode, stdout: p.stdout.toString() };
  };

  // SPECSFY: SPEC-0014 AC-003 US-001 FR-001
  test("docs replaces the old skill command for the embedded documentation", () => {
    const r = run(["docs", "exit-codes"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("UNSUPPORTED_SYSTEM");
  });

  // SPECSFY: SPEC-0010 AC-001 US-001 FR-001
  test("doctor --json reports runtime and SetupVibe findings", () => {
    const r = run(["doctor", "--json"]);
    expect(r.code).toBe(ExitCode.CONFIG);
    const data = JSON.parse(r.stdout).data;
    expect(data.runtime.length).toBeGreaterThan(0);
    expect(data.findings.map((f: { id: string }) => f.id)).toContain("init");
  });

  // SPECSFY: SPEC-0010 AC-008 US-003 FR-003 NFR-002
  test("config export writes an answers file that config import accepts", () => {
    const file = join(home, "answers.json");
    expect(run(["config", "export", file]).code).toBe(0);
    expect(JSON.parse(readFileSync(file, "utf8")).schemaVersion).toBe(1);
    expect(run(["config", "import", file, "--dry-run"]).code).toBe(ExitCode.CONFIG);
  });

  // SPECSFY: SPEC-0010 AC-007 US-003 FR-003 NFR-002
  test("report prints Markdown", () => {
    const r = run(["report"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("# SetupVibe report");
  });

  // SPECSFY: SPEC-0010 AC-009 US-003 FR-003
  test("self uninstall needs --yes without a terminal and previews with --dry-run", () => {
    expect(run(["self", "uninstall"]).code).toBe(ExitCode.USAGE);
    const r = run(["self", "uninstall", "--dry-run", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.stringify(JSON.parse(r.stdout).data.steps)).toContain(join(home, "config.json"));
  });

  // SPECSFY: SPEC-0010 AC-012 US-004 FR-004
  test("ssh copy-id rejects invalid targets", () => {
    expect(run(["ssh", "copy-id", "bad@@x"]).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: SPEC-0010 AC-011 US-004 FR-004
  // SPECSFY: SPEC-0020 AC-001 US-001 FR-001 NFR-001
  test("skill passes its arguments to the installed skills CLI", () => {
    // A fake skills in the user's ~/.local/bin keeps the test off the network
    // (the npx fallback downloaded the package and timed out on CI).
    const fakeHome = mkdtempSync(join(tmpdir(), "sv-skill-"));
    mkdirSync(join(fakeHome, ".local", "bin"), { recursive: true });
    writeFileSync(join(fakeHome, ".local", "bin", "skills"), '#!/bin/sh\necho "fake skills $*"\n');
    chmodSync(join(fakeHome, ".local", "bin", "skills"), 0o755);
    const p = Bun.spawnSync([process.execPath, "run", "linux/src/main.ts", "skill", "--json", "--", "--version"], {
      cwd: root,
      env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: home, HOME: fakeHome, PATH: "/usr/bin:/bin" },
      stdin: "ignore",
    });
    expect(p.exitCode).toBe(0);
    const data = JSON.parse(p.stdout.toString()).data;
    expect(data.command).toEqual([join(fakeHome, ".local", "bin", "skills"), "--version"]);
    expect(data.output).toContain("fake skills --version");
    rmSync(fakeHome, { recursive: true, force: true });
  });

  test("cleanup", () => rmSync(home, { recursive: true, force: true }));
});

describe("documentation languages", () => {
  // SPECSFY: SPEC-0014 AC-001 US-001 FR-001
  test("SETUPVIBE_LANG wins, then a pt* LANG means Portuguese, anything else English", async () => {
    const { docsLanguage } = await import("../core/app/edition");
    expect(docsLanguage({ SETUPVIBE_LANG: "en", LANG: "pt_BR.UTF-8" })).toBe("en");
    expect(docsLanguage({ LANG: "pt_BR.UTF-8" })).toBe("pt-BR");
    expect(docsLanguage({ LANG: "en_US.UTF-8" })).toBe("en");
    expect(docsLanguage({})).toBe("en");
  });

  // SPECSFY: SPEC-0014 AC-002 US-001 FR-001
  // SPECSFY: SPEC-0020 AC-002 US-001 FR-001 NFR-001
  test("both editions embed Portuguese and English with the same sections", async () => {
    const { edition } = await import("../core/app/edition");
    const docs = edition().docs;
    for (const lang of ["pt-BR", "en"] as const) {
      for (const key of ["overview", "cli", "tui", "mcp", "config", "exitCodes"] as const) expect(docs[lang][key].length, `${lang}.${key}`).toBeGreaterThan(200);
    }
    expect(docs.en.overview).toContain("# {{title}} documentation");
    expect(docs["pt-BR"].overview).toContain("# Documentação do {{title}}");
  });
});

describe("windows and migration details", () => {
  const { WSL_CONFIG } = require("../auto/plan") as typeof import("../auto/plan");

  test("the WSL block turns on mirrored networking and keeps the Hyper-V firewall", () => {
    expect(WSL_CONFIG).toContain("networkingMode=mirrored");
    expect(WSL_CONFIG).toContain("firewall=true");
    expect(WSL_CONFIG).toContain("sparseVhd=true");
  });

  test("self uninstall drops the .wslconfig block when given", () => {
    const steps = selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: [], keepData: true, user: "u", sudoersExists: false, wslconfig: "C:\\Users\\u\\.wslconfig" });
    expect(steps.some((s) => s.id === "wslconfig")).toBe(true);
    expect(selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: [], keepData: true, user: "u", sudoersExists: false }).some((s) => s.id === "wslconfig")).toBe(false);
  });

  // SPECSFY: SPEC-0011 AC-006 US-002 FR-002
  test("doctor reports a pending restart and the WSL firewall", () => {
    const f = setupvibeFindings({ inventory: development, supported: undefined, init: undefined, selection: [], home: "/h", path: "", exists: () => true, rcHasBlock: true, rebootPending: true, wslOnWindows: true });
    expect(f.find((x) => x.id === "reboot")!.level).toBe("warn");
    expect(f.find((x) => x.id === "wsl-firewall")!.fix).toContain("New-NetFirewallHyperVRule");
  });
});

describe("doctor: PHP with incomplete GD (spec 0022)", () => {
  // SPECSFY: SPEC-0022 AC-008 US-003 FR-003
  test("the finding names what is missing and points to doctor --fix", () => {
    const f = phpGdFinding({ version: "8.6.0", missing: ["JPEG", "WebP"] });
    expect(f).toMatchObject({ id: "php-gd", level: "warn", fix: "setupvibe doctor --fix", safe: true, params: { version: "8.6.0", list: "JPEG, WebP" } });
    expect(f.text).toBe("PHP 8.6.0 was built without JPEG, WebP in GD");
  });

  // SPECSFY: SPEC-0022 AC-008 US-003 FR-003
  test("setupvibeFindings shows php-gd and leaves php out of the reinstall list", () => {
    const base = { inventory: development, supported: undefined, init: undefined, home: "/h", path: "", exists: () => true, rcHasBlock: true };
    const selection = [{ id: "php", version: "8.6.0", status: "fail" as const }, { id: "go", version: "1.0.0", status: "fail" as const }];
    const f = setupvibeFindings({ ...base, selection, phpGd: { version: "8.6.0", missing: ["JPEG"] } });
    expect(f.find((x) => x.id === "php-gd")!.text).toContain("JPEG");
    expect(f.find((x) => x.id === "items")!.fix).toBe("setupvibe install go --force");
    const complete = setupvibeFindings({ ...base, selection });
    expect(complete.find((x) => x.id === "php-gd")).toBeUndefined();
    expect(complete.find((x) => x.id === "items")!.fix).toBe("setupvibe install php go --force");
  });

  // SPECSFY: SPEC-0022 AC-008 US-003 FR-003
  test("phpGdState runs the probe with the PHP that mise installed", () => {
    const home = mkdtempSync(join(tmpdir(), "sv-gd-"));
    const saved = process.env.MISE_DATA_DIR;
    delete process.env.MISE_DATA_DIR;
    try {
      const selection = [{ id: "php", version: "8.6.0" }];
      expect(phpGdState(development, "debian", selection, home)).toBeUndefined();
      const bin = join(home, ".local", "share", "mise", "installs", "php", "8.6.0", "bin");
      mkdirSync(bin, { recursive: true });
      writeFileSync(join(bin, "php"), "#!/bin/sh\necho 'GD without JPEG, WebP' >&2\nexit 1\n");
      chmodSync(join(bin, "php"), 0o755);
      expect(phpGdState(development, "debian", selection, home)).toEqual({ version: "8.6.0", missing: ["JPEG", "WebP"] });
      expect(phpGdState(development, "debian", [], home)).toBeUndefined();
      expect(phpGdState(development, "windows", selection, home)).toBeUndefined();
      writeFileSync(join(bin, "php"), "#!/bin/sh\necho 'GD with JPEG, WebP and FreeType'\n");
      expect(phpGdState(development, "debian", selection, home)).toBeUndefined();
    } finally {
      if (saved !== undefined) process.env.MISE_DATA_DIR = saved;
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("doctor: php-gd in the TUI", () => {
  // SPECSFY: SPEC-0022 AC-008 US-003 FR-003
  test("the finding text is translated and the fix command stays as is", async () => {
    const { tr } = await import("../tui/i18n");
    expect(tr("finding.php-gd.warn", { version: "8.6.0", list: "JPEG" }, "pt-BR")).toBe("o PHP 8.6.0 foi compilado sem JPEG no GD");
    expect(tr("finding.php-gd.warn", { version: "8.6.0", list: "JPEG" }, "en")).toBe("PHP 8.6.0 was built without JPEG in GD");
  });
});

describe("upgrade with a temporary profile", () => {
  const latest = "99.0.0";
  const published = "release binary\n";
  const asset = upgradeAsset("setupvibe", process.platform, process.arch)!;
  const base = RELEASES_BASE + "/v" + latest;
  let dir: string;
  let state: string;
  let target: string;
  let saved: Record<string, string | undefined>;
  let replies: Map<string, string>;
  let requests: string[];
  let argv: string[];
  let execPath: string;
  let cosign: string | null;
  let restoreWhich: () => void;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-upgrade-"));
    state = join(dir, ".setupvibe");
    saved = {};
    for (const [key, value] of Object.entries({ HOME: dir, USERPROFILE: dir, SETUPVIBE_HOME: state, XDG_CONFIG_HOME: join(dir, ".config") })) {
      saved[key] = process.env[key];
      process.env[key] = value;
    }
    mkdirSync(state, { mode: 0o700 });
    target = join(dir, "setupvibe");
    writeFileSync(target, "installed version");
    // selfArgv always resolves to a disposable file.
    argv = process.argv;
    execPath = process.execPath;
    process.argv = ["bun", "setupvibe"];
    process.execPath = target;
    cosign = null;
    const which = spyOn(Bun, "which").mockImplementation(name => name === "cosign" ? cosign : null);
    restoreWhich = () => which.mockRestore();
    requests = [];
    replies = new Map([
      [VERSION_MANIFEST_URL, JSON.stringify({ channels: {
        stable: { version: manifest.version, minimum: manifest.version },
        beta: { version: latest, minimum: manifest.version },
      } })],
      [base + "/" + asset, published],
      [base + "/SHA256SUMS", digest(published) + "  " + asset + "\n"],
    ]);
  });

  afterEach(() => {
    restoreWhich();
    process.argv = argv;
    process.execPath = execPath;
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    rmSync(dir, { recursive: true, force: true });
  });

  function run(command: Command, options: Context["options"] = {}) {
    return withEdition("linux", () => command.run!({
      path: [command.name], args: [], options, interactive: false, json: false,
      stdout: () => {}, stderr: () => {},
    }));
  }

  function fakeNetwork() {
    const respond = async (input: Parameters<typeof fetch>[0]) => {
      const url = String(input);
      requests.push(url);
      const body = replies.get(url);
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
    };
    return spyOn(globalThis, "fetch").mockImplementation(Object.assign(respond, { preconnect: () => {} }));
  }

  // SPECSFY: SPEC-0010 AC-005 US-002 FR-002 NFR-001
  test("an unavailable manifest keeps the cache and the executable", async () => {
    using network = fakeNetwork();
    replies.delete(VERSION_MANIFEST_URL);
    mkdirSync(join(state, "state"));
    const cache = join(state, "state", "update-check.json");
    writeFileSync(cache, "previous cache");
    const result = await run(upgradeCommand);
    expect(result.code).toBe(ExitCode.NETWORK_OR_API);
    expect(result.data).toMatchObject({ source: "offline" });
    expect(requests).toEqual([SEMVER_URL, VERSION_MANIFEST_URL]);
    expect(readFileSync(cache, "utf8")).toBe("previous cache");
    expect(readFileSync(target, "utf8")).toBe("installed version");
  });

  // SPECSFY: SPEC-0010 AC-004 US-002 FR-002 NFR-001
  test("the check uses the saved channel, accepts an explicit one and refuses to replace a source run", async () => {
    using network = fakeNetwork();
    writeFileSync(join(state, "config.json"), JSON.stringify({ schemaVersion: 1, channel: "beta" }));
    expect((await run(upgradeCommand, { check: true })).data).toMatchObject({ latest, updateAvailable: true });
    expect((await run(upgradeCommand, { channel: "stable" })).data).toMatchObject({ latest: manifest.version, updateAvailable: false });
    process.argv = ["bun", "main.ts"];
    expect((await run(upgradeCommand)).code).toBe(ExitCode.USAGE);
    expect(requests).toEqual([SEMVER_URL, VERSION_MANIFEST_URL, SEMVER_URL, VERSION_MANIFEST_URL, SEMVER_URL, VERSION_MANIFEST_URL]);
    expect(readFileSync(target, "utf8")).toBe("installed version");
  });

  // SPECSFY: SPEC-0006 AC-008 US-003 FR-003 NFR-001
  // SPECSFY: SPEC-0010 AC-005 US-002 FR-002 NFR-001
  test("a missing or wrong checksum is refused and only the right hash replaces the executable", async () => {
    using network = fakeNetwork();
    const sums = base + "/SHA256SUMS";
    replies.set(sums, digest(published) + "  other-file\n");
    const missing = await run(upgradeCommand, { channel: "beta" });
    expect(missing.code).toBe(ExitCode.NETWORK_OR_API);
    expect(missing.text).toContain(asset + " is not listed");
    expect(readFileSync(target, "utf8")).toBe("installed version");

    replies.set(sums, digest("other content") + "  " + asset);
    await expect(run(upgradeCommand, { channel: "beta" })).rejects.toThrow("Checksum mismatch for " + asset);
    expect(readFileSync(target, "utf8")).toBe("installed version");

    replies.set(sums, digest(published) + "  " + asset);
    const upgraded = await run(upgradeCommand, { channel: "beta" });
    expect(upgraded.data).toMatchObject({ upgraded: true, path: target, signature: "skipped" });
    expect(readFileSync(target, "utf8")).toBe(published);
  });

  // SPECSFY: SPEC-0010 AC-005 US-002 FR-002 NFR-001
  test("a failed replacement removes the temporary file and keeps the folder", async () => {
    using network = fakeNetwork();
    process.execPath = state;
    const result = await run(upgradeCommand, { channel: "beta" });
    expect(result.code).toBe(ExitCode.PERMISSION);
    expect(result.text).toContain(state);
    expect(statSync(state).isDirectory()).toBe(true);
    expect(existsSync(join(dir, ".setupvibe.upgrade-" + process.pid))).toBe(false);
  });

  // SPECSFY: SPEC-0006 AC-008 US-003 FR-003 NFR-001
  // SPECSFY: SPEC-0010 AC-006 US-002 FR-002 NFR-001
  test("the last unsigned tag skips the bundle and the first signed tag requires it", async () => {
    using network = fakeNetwork();
    const fake = join(dir, "cosign");
    expect(await verifySignature(base, "", "2.0.0-dev.12", fake)).toBe("skipped");
    expect(requests).toEqual([]);
    expect(await verifySignature(base, "", "2.0.0-dev.13", fake)).toBe("invalid");
    expect(requests).toEqual([base + "/SHA256SUMS.sigstore.json"]);
  });

  // SPECSFY: SPEC-0006 AC-008 US-003 FR-003 NFR-001
  // SPECSFY: SPEC-0010 AC-006 US-002 FR-002 NFR-001
  test.skipIf(process.platform === "win32")("cosign checks the sums and the bundle against the exact tag, and its verdict controls the replacement", async () => {
    using network = fakeNetwork();
    cosign = join(dir, "cosign");
    const identity = "https://github.com/promovaweb/setupvibe/.github/workflows/v2.yml@refs/tags/v" + latest;
    writeFileSync(cosign, [
      "#!/bin/sh", 'test "$1" = verify-blob || exit 1',
      'test "$4" = --certificate-identity && test "$5" = "' + identity + '" || exit 1',
      'IFS= read -r bundle < "$3" || exit 1', 'IFS= read -r sums < "$8" || exit 1',
      'test "$bundle" = "accepted bundle" && test "$sums" = "' + digest(published) + "  " + asset + '"',
    ].join("\n") + "\n", { mode: 0o755 });
    const url = base + "/SHA256SUMS.sigstore.json";
    replies.set(url, "refused bundle\n");
    const refused = await run(upgradeCommand, { channel: "beta" });
    expect(refused.code).toBe(ExitCode.NETWORK_OR_API);
    expect(refused.data).toMatchObject({ signature: "invalid" });
    expect(refused.text).toContain("tag v" + latest);
    expect(readFileSync(target, "utf8")).toBe("installed version");
    replies.set(url, "accepted bundle\n");
    const accepted = await run(upgradeCommand, { channel: "beta" });
    expect(accepted.data).toMatchObject({ upgraded: true, signature: "verified" });
    expect(readFileSync(target, "utf8")).toBe(published);
  });
});
