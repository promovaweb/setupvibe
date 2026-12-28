/** Install methods per edition: plans, signatures, downloads and Windows PATH checks with simulated runners and transports (spec 0023, batch 5). */
import { describe, expect, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import developmentJson from "../../linux/inventory.json";
import omarchyJson from "../../omarchy/inventory.json";
import serverJson from "../../server/inventory.json";
import type { Cmd, CmdResult, Runner } from "../exec/runner";
import {
  aptRepositorySteps, expandArg, expandHome, fetchWithRetries, itemSteps, miseSteps, nativeInstallCmd,
  usesPacman, verifyCmd, verifyOutputMatches,
} from "../install/methods";
import type { Inventory, Item, System } from "../inventory";
import { homedir } from "../system/home";
import { removePlan } from "../ops/inventory-ops";

const development = developmentJson as Inventory;
const omarchy = omarchyJson as Inventory;
const server = serverJson as Inventory;

function item(id: string, inventory = development): Item {
  const found = inventory.items.find(i => i.id === id);
  if (!found) throw Error(`Item missing from the catalog: ${id}`);
  return found;
}

function withEnv(key: string, value?: string) {
  const previous = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  return { [Symbol.dispose]() {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  } };
}

function profile() {
  const home = mkdtempSync(join(tmpdir(), "setupvibe-methods-"));
  const cache = withEnv("SETUPVIBE_CACHE_DIR", join(home, "cache"));
  return { home, [Symbol.dispose]() {
    cache[Symbol.dispose]();
    rmSync(home, { recursive: true, force: true });
  } };
}

const success: CmdResult = { code: 0, stdout: "", stderr: "" };
function recorder(respond: (cmd: Cmd) => CmdResult = () => success) {
  const commands: Cmd[] = [];
  const runner: Runner = { dryRun: false, async exec(cmd) {
    commands.push(cmd);
    return respond(cmd);
  } };
  return { commands, runner };
}

function transport(respond: (url: string) => Response) {
  const lookup = async (url: Parameters<typeof fetch>[0]) => respond(String(url));
  return spyOn(globalThis, "fetch").mockImplementation(Object.assign(lookup, { preconnect() {} }));
}

function steps(target: Item, system: System, home: string, inventory = development) {
  return itemSteps(target, system, { home, inventory: inventory, arch: "x64" });
}

describe("plans per edition", () => {
  test.each([
    { host: "linux", system: "windows", id: "go", binary: "mise.exe", args: ["unuse", "--global", "--yes", "go"] },
    { host: "win32", system: "debian", id: "go", binary: "mise", args: ["unuse", "--global", "--yes", "go"] },
    { host: "win32", system: "debian", id: "rails", binary: "mise", args: ["exec", "--", "gem", "uninstall", "rails", "--all", "--executables", "--ignore-dependencies"] },
  ] as const)("removing $id for $system uses the mise of the target even on $host", ({ host, system, id, binary, args }) => {
    using dir = profile();
    const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
    try {
      Object.defineProperty(process, "platform", { ...platform, value: host });
      const plan = removePlan([item(id)], system, { home: dir.home });
      expect(plan.refused).toEqual([]);
      expect(plan.steps[0]!.commands).toEqual([{ argv: [join(dir.home, ".local", "bin", binary), ...args] }]);
    } finally {
      Object.defineProperty(process, "platform", platform);
    }
  });

  // SPECSFY: SPEC-0011 AC-013 US-004 FR-004
  test("Homebrew tells cask from formula when installing and removing", () => {
    using dir = profile();
    const items = [item("docker"), item("media-tools")];
    const suffixes = [["--cask", "docker-desktop"], ["ffmpeg"]];
    const install = items.flatMap(i => steps(i, "macos", dir.home)[0]!.commands);
    expect(install.map(c => c.argv)).toEqual(suffixes.map(s => ["brew", "install", ...s]));
    expect(install.every(c => c.env?.NONINTERACTIVE === "1")).toBe(true);
    const plan = removePlan(items, "macos", { home: dir.home, includeNative: true });
    expect(plan.refused).toEqual([]);
    expect(plan.steps.map(s => s.commands[0]!.argv)).toEqual(suffixes.map(s => ["brew", "uninstall", ...s]));
  });

  test("WinGet removes each package of a group and keeps the unavailable item", () => {
    using dir = profile();
    const plan = removePlan([item("network-tools", server), item("docker")], "windows", { home: dir.home, includeNative: true });
    expect(plan.refused).toEqual([{ id: "docker", reason: "not available on windows" }]);
    expect(plan.steps[0]!.commands.map(c => c.argv)).toEqual(
      ["Insecure.Nmap", "Ookla.Speedtest.CLI", "aristocratos.btop4win"].map(id =>
        ["winget", "uninstall", "--exact", "--id", id, "--silent", "--disable-interactivity"]),
    );
    expect(() => nativeInstallCmd("windows", ["git"])).toThrow("No native package manager for windows");
  });

  // SPECSFY: SPEC-0015 AC-002 US-001 FR-001 NFR-001
  test("Omarchy installs and removes the same PHP in the isolated mise folder", () => {
    using dir = profile();
    const php = item("php", omarchy);
    const spec = `php@${php.version}`;
    const env = { MISE_DATA_DIR: join(dir.home, ".setupvibe", "omarchy", "mise"), MISE_LOCKFILE: "false" };
    // The install also carries the GD configure options of the inventory entry (v2.0.0-dev.42); the removal does not need them.
    const gd = php.install.omarchy!.env!;
    expect(gd.PHP_EXTRA_CONFIGURE_OPTIONS).toContain("--with-jpeg");
    expect(steps(php, "omarchy", dir.home, omarchy)[0]!.commands).toEqual([{ argv: ["mise", "install", "--yes", spec], env: { ...env, ...gd }, retries: 3 }]);
    expect(removePlan([php], "omarchy", { home: dir.home }).steps[0]!.commands).toEqual([{ argv: ["mise", "uninstall", spec], env }]);
    expect(usesPacman("omarchy")).toBe(true);
    expect(usesPacman("wsl")).toBe(false);
  });

  test("Laravel and Rails use their managers with the catalog version", () => {
    using dir = profile();
    const laravel = item("laravel-installer");
    const rails = item("rails");
    const laravelSteps = steps(laravel, "debian", dir.home);
    expect(laravelSteps.map((s) => s.id)).toEqual(["laravel-installer:composer-cleanup", "laravel-installer"]);
    expect(laravelSteps[1]!.commands[0]!.argv).toEqual([
      join(dir.home, ".local", "bin", "mise"), "use", "--global", "--yes", `github:laravel/cli-releases@${laravel.version}`,
    ]);
    expect(steps(rails, "macos", dir.home)[0]!.commands[0]!.argv).toEqual([
      join(dir.home, ".local", "bin", "mise"), "exec", "--", "gem", "install", "rails", "-v", rails.version, "--no-document",
    ]);
  });

  test("APT keeps conflicts, required packages and extras in separate commands", () => {
    using dir = profile();
    const docker = item("docker");
    const entry = docker.install["debian-family"]!;
    const withOptional: Item = { ...docker, install: { "debian-family": { ...entry, optional: ["docker-ce-rootless-extras"] } } };
    const plan = itemSteps(withOptional, "zorin", {
      home: dir.home, arch: "arm64", inventory: development, distro: { distro: "ubuntu", codename: "noble" },
    });
    const [conflicts, required, optional] = plan[1]!.commands;
    expect(conflicts).toEqual({ argv: ["apt-get", "remove", "-y", ...entry.conflicts!], sudo: true, optional: true });
    expect(required!.argv.slice(-entry.packages!.length)).toEqual(entry.packages!);
    expect(required!.optional).toBeUndefined();
    expect(optional).toEqual({ ...required, argv: [...required!.argv.slice(0, -entry.packages!.length), "docker-ce-rootless-extras"], optional: true });
  });

  test("the plan reports a system without an entry, an unknown repository and a missing distribution", () => {
    using dir = profile();
    const docker = item("docker");
    expect(() => steps(item("php", omarchy), "wsl", dir.home, omarchy)).toThrow("php has no install entry for wsl");
    expect(() => steps(docker, "debian", dir.home, { ...development, repositories: {} })).toThrow("docker uses the unknown repository docker");
    expect(() => steps(docker, "debian", dir.home)).toThrow("docker needs distribution information");
  });

  test("the minimum version accepts equality and zero segments and refuses output without a version", () => {
    const claude = item("claude-code");
    const minimum = claude.verify.expect!.slice(2);
    expect(verifyOutputMatches(claude, `Claude Code ${minimum}`)).toBe(true);
    expect(verifyOutputMatches(claude, `Claude Code ${minimum}.0`)).toBe(true);
    expect(verifyOutputMatches(claude, minimum.split(".").slice(0, 2).join("."))).toBe(false);
    expect(verifyOutputMatches(claude, "command unavailable")).toBe(false);
  });
});

describe("APT repository signature", () => {
  const repo = development.repositories.docker!;
  const step = aptRepositorySteps("docker", repo, { distro: "debian", codename: "trixie" }, "/nonexistent-apt-root");
  const fpr = (value: string) => `fpr:::::::::${value}:`;
  const key = "/etc/apt/keyrings/setupvibe-docker.gpg";
  const list = "/etc/apt/sources.list.d/setupvibe-docker.list";

  test("writes the signed source only after checking the primary key", async () => {
    const { runner, commands } = recorder(() => ({ ...success, stdout: ["pub:", fpr(repo.fingerprints[0]!), "sub:", fpr("ABCD")].join("\n") }));
    await step.action!(runner);
    expect(commands).toEqual([
      { argv: ["gpg", "--show-keys", "--with-colons", "/tmp/setupvibe-docker.key"] },
      { argv: ["gpg", "--dearmor", "--yes", "-o", key, "/tmp/setupvibe-docker.key"], sudo: true },
      { argv: ["chmod", "0644", key], sudo: true },
      { argv: ["tee", list], input: `deb [signed-by=${key}] https://download.docker.com/linux/debian trixie stable\n`, sudo: true },
      { argv: ["apt-get", "update"], sudo: true },
    ]);
  });

  test.each([
    ["missing", "pub:", "missing"],
    ["allowed subkey with another primary key", [fpr("ABCD"), fpr(repo.fingerprints[0]!)].join("\n"), "ABCD"],
  ])("refuses a %s fingerprint before the first write", async (_case, stdout, detail) => {
    const { runner, commands } = recorder(() => ({ ...success, stdout }));
    await expect(step.action!(runner)).rejects.toThrow(`Key fingerprint ${detail} for docker does not match`);
    expect(commands).toHaveLength(1);
  });

  test("a failure writing the list stops the index update", async () => {
    const { runner, commands } = recorder(c => c.argv[0] === "tee"
      ? { code: 1, stdout: "", stderr: "no space left\n" }
      : { ...success, stdout: fpr(repo.fingerprints[0]!) });
    await expect(step.action!(runner)).rejects.toThrow(`tee ${list} failed: no space left`);
    expect(commands.at(-1)!.argv[0]).toBe("tee");
  });
});

describe("downloads with a local transport and a simulated runner", () => {
  const content = "inert fixture content\n";
  const sha256 = createHash("sha256").update(content).digest("hex");
  const sha384 = createHash("sha384").update(content).digest("hex");

  test("the macOS font uses the verified cache and refuses a corrupt cache before unzip", async () => {
    using dir = profile();
    const fonts = item("nerd-fonts");
    const entry = fonts.install.macos!;
    const file = entry.files![0]!;
    const target: Item = { ...fonts, install: { macos: { ...entry, files: [{ ...file, sha256 }] } } };
    const url = file.url.replace("{version}", fonts.version);
    using network = transport(address => {
      expect(address).toBe(url);
      return new Response(content);
    });
    const step = steps(target, "macos", dir.home)[0]!;
    const zip = join(dir.home, ".setupvibe", "tmp", "FiraCode.zip");
    const cache = join(dir.home, "cache", "downloads", sha256);
    const { runner, commands } = recorder();
    await step.action!(runner);
    expect(readFileSync(cache, "utf8")).toBe(content);
    expect(commands).toEqual([{ argv: ["unzip", "-o", "-q", zip, "-d", join(dir.home, "Library", "Fonts")] }]);
    rmSync(zip);
    const failure = recorder(() => ({ code: 1, stdout: "", stderr: "invalid archive\n" }));
    await expect(step.action!(failure.runner)).rejects.toThrow("unzip failed for FiraCode.zip: invalid archive");
    expect(readFileSync(zip, "utf8")).toBe(content);
    expect(failure.commands).toEqual(commands);
    rmSync(zip);
    writeFileSync(cache, "different bytes");
    await expect(step.action!(runner)).rejects.toThrow(`Checksum mismatch for ${cache}`);
    expect(existsSync(zip)).toBe(false);
    expect(commands).toHaveLength(1);
    expect(network).toHaveBeenCalledTimes(1);
  });

  // SPECSFY: SPEC-0024 AC-002 US-001 FR-001 NFR-001
  test("mise without an embedded hash needs the binary name and digest in the release list", async () => {
    using dir = profile();
    const mise = { ...item("mise"), version: "2099.1.0" };
    const name = `mise-v${mise.version}-macos-arm64`;
    const base = `https://github.com/jdx/mise/releases/download/v${mise.version}`;
    const list = base + "/SHASUMS256.txt";
    const destination = join(dir.home, ".local", "bin", "mise");
    let sums = `${sha256}  other-file`;
    using network = transport(url => {
      if (url === list) return new Response(sums);
      expect(url).toBe(`${base}/${name}`);
      return new Response(content);
    });
    const step = miseSteps(mise, "macos", "arm64", dir.home)[0]!;
    const { runner, commands } = recorder();
    await expect(step.action!(runner)).rejects.toThrow(`${name} is not in ${list}`);
    expect(existsSync(destination)).toBe(false);
    sums = `${sha256}  ./${name}\n`;
    await step.action!(runner);
    expect(readFileSync(destination, "utf8")).toBe(content);
    expect(commands).toEqual([]);
    expect(network.mock.calls.map(c => c[0])).toEqual([`${base}/${name}`, list, `${base}/${name}`, list]);
  });

  // SPECSFY: SPEC-0015 AC-008 US-003 FR-003
  test("Composer checks SHA-384, expands the arguments and reports the last PHP error line", async () => {
    using dir = profile();
    const composer = item("composer");
    const installer = join(dir.home, ".setupvibe", "tmp", "composer-installer");
    const php = join(dir.home, ".local", "share", "mise", "shims", "php");
    let signature = "0".repeat(96);
    using network = transport(url => {
      if (url === "https://composer.github.io/installer.sig") return new Response(signature);
      expect(url).toBe("https://getcomposer.org/installer");
      return new Response(content);
    });
    using lookup = spyOn(Bun, "which").mockReturnValue(php);
    const step = steps(composer, "debian", dir.home)[0]!;
    const { runner, commands } = recorder(() => ({ code: 2, stdout: "", stderr: "context\nPHP failure\n" }));
    await expect(step.action!(runner)).rejects.toThrow("Checksum mismatch");
    expect(existsSync(installer)).toBe(false);
    expect(commands).toHaveLength(0);
    signature = sha384 + "  installer\n";
    await expect(step.action!(runner)).rejects.toThrow("Installer for composer exited with 2: PHP failure");
    expect(commands[0]!.argv).toEqual([php, installer, `--version=${composer.version}`, `--install-dir=${dir.home}/.local/bin`, "--filename=composer"]);
    const prefix = [join(dir.home, ".local", "bin"), join(dir.home, ".local", "share", "mise", "shims")].join(":");
    expect(commands[0]!.env!.PATH).toStartWith(prefix);
    expect(lookup).toHaveBeenCalledWith("php", { PATH: commands[0]!.env!.PATH });
    expect(existsSync(join(dir.home, "cache", "downloads", sha384))).toBe(false);
  });

  // A new Mac has no php outside mise: the full inventory in CI stopped here with "env: php: No such file".
  test.each(["macos", "debian"] as const)("a global Composer package on %s finds the php of mise installed in the same run", (system) => {
    using dir = profile();
    using path = withEnv("PATH", "/usr/bin");
    const command = steps(item("carbon"), system, dir.home)[0]!.commands[0]!;
    expect(command.argv).toEqual(["composer", "global", "require", "--no-interaction", `nesbot/carbon:${item("carbon").version}`]);
    expect(command.env!.PATH).toBe([join(dir.home, ".local", "bin"), join(dir.home, ".local", "share", "mise", "shims"), "/usr/bin"].join(":"));
  });

  // SPECSFY: SPEC-0015 AC-009 US-003 FR-003
  test("a Unix installer without a digest uses bash when the interpreter lookup fails", async () => {
    using dir = profile();
    using noCache = withEnv("SETUPVIBE_CACHE_DIR");
    using noPath = withEnv("PATH");
    using network = transport(url => {
      expect(url).toBe("https://claude.ai/install.sh");
      return new Response(content);
    });
    using lookup = spyOn(Bun, "which").mockReturnValue(null);
    const { runner, commands } = recorder();
    await steps(item("claude-code"), "macos", dir.home)[0]!.action!(runner);
    const script = join(dir.home, ".setupvibe", "tmp", "claude-code-installer");
    expect(readFileSync(script, "utf8")).toBe(content);
    expect(commands[0]!.argv).toEqual(["bash", script]);
    expect(commands[0]!.env!.PATH).toBe([join(dir.home, ".local", "bin"), join(dir.home, ".local", "share", "mise", "shims")].join(":"));
  });

  test.each([
    { shell: "pwsh", result: success },
    { shell: "powershell", result: { code: 17, stderr: "", stdout: "ignore\none\ntwo\nthree\n" } },
    { shell: "pwsh", result: { code: 9, stderr: "installer error", stdout: "other text" } },
  ])("the Windows installer uses $shell and handles exit code $result.code", async ({ shell, result }) => {
    using dir = profile();
    using lookup = spyOn(Bun, "which").mockReturnValue(shell === "pwsh" ? join(dir.home, "pwsh.exe") : null);
    using network = transport(url => {
      expect(url).toBe("https://claude.ai/install.ps1");
      return new Response(content);
    });
    const step = steps(item("claude-code"), "windows", dir.home)[0]!;
    const { runner, commands } = recorder(() => result);
    const run = step.action!(runner);
    if (result.code === 0) await run;
    else await expect(run).rejects.toThrow(`Installer for claude-code exited with ${result.code}: ${result.stderr || "one two three"}`);
    const script = join(dir.home, ".setupvibe", "tmp", "claude-code-installer.ps1");
    expect(readFileSync(script, "utf8")).toBe(content);
    expect(commands).toEqual([{ argv: [shell, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script], unsetEnv: ["PSModulePath"] }]);
  });

  // SPECSFY: SPEC-0024 AC-003 US-001 FR-001 NFR-001
  test("the download retries a transport error and HTTP 503 before returning the content", async () => {
    const url = "https://example.invalid/package";
    let attempts = 0;
    using sleep = spyOn(Bun, "sleep").mockResolvedValue(undefined);
    using network = transport(() => {
      attempts++;
      if (attempts === 1) throw new TypeError("connection reset");
      return attempts === 2 ? new Response(null, { status: 503 }) : new Response(content);
    });
    const response = await fetchWithRetries(url, 200, 3);
    expect(await response.text()).toBe(content);
    expect(sleep.mock.calls).toEqual([[2000], [4000]]);
    expect(network.mock.calls.map(c => c[0])).toEqual([url, url, url]);
  });

  // SPECSFY: SPEC-0024 AC-003 US-001 FR-001 NFR-001
  test("HTTP 404 ends at once and HTTP 502 keeps the status after the last attempt", async () => {
    const url = "https://example.invalid/installer";
    let status = 404;
    using sleep = spyOn(Bun, "sleep").mockResolvedValue(undefined);
    using network = transport(() => new Response(null, { status }));
    await expect(fetchWithRetries(url, 200, 2)).rejects.toThrow(`Download failed for ${url}: HTTP 404`);
    expect(sleep).not.toHaveBeenCalled();
    status = 502;
    await expect(fetchWithRetries(url, 200, 2)).rejects.toThrow(`Download failed for ${url}: HTTP 502`);
    expect(network).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[2000]]);
  });
});

// SPECSFY: SPEC-0011 AC-001 US-001 FR-001 NFR-001
test("the Windows check adds the user and machine PATH and expands only known variables", () => {
  using dir = profile();
  using local = withEnv("LOCALAPPDATA");
  using rootVar = withEnv("SETUPVIBE_TEST_ROOT", "C:\\Programs");
  using absent = withEnv("SETUPVIBE_TEST_ABSENT");
  const query = (output: string) => ({ stdout: Buffer.from(output) } as ReturnType<typeof Bun.spawnSync>);
  using registry = spyOn(Bun, "spawnSync")
    .mockImplementation(() => { throw Error("registry query outside the plan"); })
    .mockReturnValueOnce(query("Path  REG_EXPAND_SZ  %SETUPVIBE_TEST_ROOT%\\cli"))
    .mockReturnValueOnce(query("Path  REG_SZ  %SETUPVIBE_TEST_ABSENT%\\bin"))
    .mockReturnValueOnce(query("value not set"))
    .mockReturnValueOnce(query("Path  REG_SZ  C:\\Tools"));
  const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
  try {
    Object.defineProperty(process, "platform", { ...platform, value: "win32" });
    const verify = () => verifyCmd(item("node"), dir.home, true);
    const cmd = verify();
    expect(cmd.env!.Path).toBe(cmd.env!.PATH!);
    expect(cmd.env!.PATH).toStartWith([join(dir.home, ".local", "bin"), join(dir.home, "AppData", "Local", "mise", "shims"), ""].join(";"));
    expect(cmd.env!.PATH).toEndWith(";C:\\Programs\\cli;%SETUPVIBE_TEST_ABSENT%\\bin");
    expect(verify().env!.PATH).toEndWith(";C:\\Tools");
    expect(registry.mock.calls.slice(0, 2).map(c => c[0])).toEqual([
      ["reg", "query", "HKCU\\Environment", "/v", "Path"],
      ["reg", "query", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment", "/v", "Path"],
    ]);
  } finally {
    Object.defineProperty(process, "platform", platform);
  }
});

test("the plan uses the session profile for default targets and keeps absolute paths", () => {
  const home = homedir();
  expect(expandArg("--install-dir=~/.local/bin")).toBe(`--install-dir=${home}/.local/bin`);
  expect(expandHome("~/Library/Fonts")).toBe(join(home, "Library", "Fonts"));
  expect(expandHome(tmpdir())).toBe(tmpdir());
  const mise = item("mise");
  const plan = miseSteps(mise, "windows", "x64");
  expect(plan[0]!.description).toContain(join(home, ".local", "bin", "mise.exe"));
  const go: Item = { ...item("go"), install: { all: { method: "mise" } } };
  expect(itemSteps(go, "windows", { arch: "x64", inventory: development })[0]!.commands[0]!.argv).toEqual([
    join(home, ".local", "bin", "mise.exe"), "use", "--global", "--yes", `go@${go.version}`,
  ]);
});

// SPECSFY: SPEC-0015 AC-009 US-003 FR-003
test("the Unix check keeps both managed folders even without an inherited PATH", () => {
  using dir = profile();
  using noPath = withEnv("PATH");
  using noVariant = withEnv("Path");
  const prefix = [join(dir.home, ".local", "bin"), join(dir.home, ".local", "share", "mise", "shims")];
  expect(verifyCmd(item("go"), dir.home, false).env!.PATH).toBe(prefix.join(":"));
  using altPath = withEnv("Path", "/bin");
  expect(verifyCmd(item("go"), dir.home, false).env!.PATH).toBe([...prefix, "/bin"].join(":"));
});

test("verifyCmd disables MISE_LOCKFILE so mise where finds pipx and npm tools after mise-lock", () => {
  using dir = profile();
  for (const id of ["cronboard", "agentlytics"]) {
    expect(verifyCmd(item(id), dir.home, false).env!.MISE_LOCKFILE).toBe("false");
    expect(verifyCmd(item(id), dir.home, true).env!.MISE_LOCKFILE).toBe("false");
  }
});

test("a file without its own target goes to the shared folder", () => {
  using dir = profile();
  const fonts = item("nerd-fonts");
  const { files } = fonts.install.unix!;
  const noDestination: Item = { ...fonts, install: { unix: { method: "archive", files } } };
  const fileSteps = steps(noDestination, "debian", dir.home);
  expect(fileSteps.map(e => e.id)).toEqual(["nerd-fonts", "nerd-fonts:JetBrainsMono.zip"]);
  expect(fileSteps[0]!.actionDescription).toEndWith(join(dir.home, ".local", "share", "setupvibe"));
});

test("a gem without an explicit name uses the Bundler ID", () => {
  using dir = profile();
  const bundler: Item = { ...item("bundler"), install: { unix: { method: "gem" } } };
  expect(steps(bundler, "debian", dir.home)[0]!.commands[0]!.argv.slice(-6)).toEqual([
    "gem", "install", bundler.id, "-v", bundler.version, "--no-document",
  ]);
});

test("a digest manifest without an explicit algorithm uses SHA-256", async () => {
  using dir = profile();
  const composer = item("composer");
  const entry = { ...composer.install.unix!, checksum: "https://example.invalid/composer.sha256" };
  delete entry.checksumAlgorithm;
  const target: Item = { ...composer, install: { unix: entry } };
  const data = "installer fixture with a SHA-256 digest";
  const hash = createHash("sha256").update(data).digest("hex");
  using network = transport(url => {
    if (url === entry.checksum) return new Response(hash);
    expect(url).toBe(entry.url!);
    return new Response(data);
  });
  using lookup = spyOn(Bun, "which").mockReturnValue(null);
  const step = steps(target, "ubuntu", dir.home)[0]!;
  expect(step.actionDescription).toContain(`${entry.checksum} (sha256)`);
  const { runner, commands } = recorder();
  await step.action!(runner);
  expect(commands[0]!.argv[0]).toBe("php");
  expect(readFileSync(join(dir.home, "cache", "downloads", hash), "utf8")).toBe(data);
});

test("the download names the URL when the transport rejects without an Error object", async () => {
  const url = "https://example.invalid/missing-package";
  using network = transport(() => { throw "transport closed"; });
  await expect(fetchWithRetries(url, 200, 1)).rejects.toThrow(`Download failed for ${url}`);
  expect(network).toHaveBeenCalledTimes(1);
});
