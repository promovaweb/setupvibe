/** Checks the native macOS and Windows adapters in temporary folders, without installing packages on the host (spec 0023, batch 5). */
import "../../main.ts";
import { afterEach, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { edition, withEdition } from "../core/app/edition.ts";
import { root } from "../core/cli/commands.ts";
import type { Context, Command } from "../core/cli/registry.ts";
import { parse } from "../core/cli/parser.ts";
import { realRunner, type Cmd, type CmdResult } from "../exec/runner.ts";
import type { Inventory } from "../inventory.ts";
import { nativeHostCommands, runNativeHost, windowsNativeCatalog } from "../../platforms/native/index.ts";
import { windowsList } from "../../platforms/native/windows-commands.ts";
import { windowsSkillCommand } from "../../platforms/native/windows-skills.ts";
import type { DetectedSystem } from "../system/detect.ts";
import { reconcile, type Host } from "../../platforms/native/host.ts";
import { macosUnits } from "../../platforms/native/macos.ts";
import { windowsUnits, selectedWindowsUnits } from "../../platforms/native/windows.ts";
import { nativeSshCommand } from "../../platforms/native/ssh.ts";

const detected: DetectedSystem = { id: "windows", system: "windows", windowsProduct: "WinNT", name: "Windows", arch: "x64", version: "22621", wsl: false, headless: true, publicIp: false, variant: "remote-headless" };
const folders: string[] = [];
function folder() {
  const dir = mkdtempSync(join(tmpdir(), "sv hosts-"));
  folders.push(dir);
  return dir;
}
afterEach(() => { for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true }); });
const ok = (stdout = ""): CmdResult => ({ code: 0, stdout, stderr: "" });
const fail = (stderr = ""): CmdResult => ({ code: 1, stdout: "", stderr });
function inventory(): Inventory {
  const source = edition("windows").inventory as Inventory;
  return source.items.some(i => i.id === "openssh-client") ? source : windowsNativeCatalog(source);
}

function windows(programs: string[]) {
  const files = new Set(["powershell.exe", ...programs]);
  const calls: Cmd[] = [];
  const host: Host = {
    edition: "windows", detected, env: {}, home: folder(), inventory: inventory(), arch: "x64", interactive: false, elevation: false,
    refresh() {}, which: name => files.has(name) ? name : null,
    runner: { dryRun: false, exec: async cmd => {
      calls.push(cmd);
      const [exe, action] = cmd.argv;
      if (exe === "choco.exe" && action === "list") return ok();
      if (action === "install") {
        const row = cmd.argv.join(" ");
        if (/git/i.test(row)) files.add("git");
        if (/node/i.test(row)) for (const name of ["node", "npm.cmd", "npx.cmd"]) files.add(name);
        if (/tailscale/i.test(row)) files.add("tailscale");
        return ok();
      }
      if (exe === "node" && cmd.argv.includes("--global")) files.add("tsc.cmd");
      if (exe === "powershell.exe" && cmd.argv.at(-1)?.includes("Add-WindowsCapability")) {
        files.add("ssh");
        files.add("ssh-keygen");
      }
      if (exe === "tailscale" && action === "status") return ok('{"BackendState":"Running"}');
      if (cmd.env?.SETUPVIBE_TSC) return ok("Version " + host.inventory.items.find(i => i.id === "typescript")!.version);
      return ok("1.0");
    } },
  };
  return { host, calls, files };
}

const mutates = (cmd: Cmd) => cmd.argv.includes("install") || cmd.argv.some(arg => arg.includes("Add-WindowsCapability"));

// SPECSFY: SPEC-0023 AC-013 US-005 FR-005
test("the Windows catalog publishes only the native kit and the selection pulls the dependencies", () => {
  const data = inventory();
  expect(data.items.filter(i => i.default).map(i => i.id)).toEqual(["powershell", "openssh-client", "git", "node", "typescript", "tailscale"]);
  expect(data.items.filter(i => i.category === "promovaweb" && i.install.windows?.method === "config")).toHaveLength(6);
  expect(JSON.stringify(data.items)).not.toMatch(/"method":"mise"|sshd|wsl/i);
  const { host } = windows([]);
  expect(selectedWindowsUnits(windowsUnits(host), ["typescript"]).map(u => u.id)).toEqual(["node", "typescript"]);
});

// SPECSFY: SPEC-0023 AC-013 US-005 FR-005
test.each(["winget.exe", "choco.exe"])("convergence, elevation and a second run with %s", async manager => {
  const { host, calls } = windows([manager]);
  const units = windowsUnits(host);
  const preview = await reconcile(units, false);
  expect(preview.some(i => !i.ok)).toBe(true);
  expect(calls.some(mutates)).toBe(false);
  const first = await reconcile(units, true);
  expect(first.find(i => i.id === "git")?.code).toBe(13);
  expect(calls.some(mutates)).toBe(false);
  host.elevation = true;
  const result = await reconcile(units, true);
  expect(result.filter(i => !i.ok)).toEqual([]);
  expect(calls.some(c => c.argv[0] === manager && c.argv.includes("install"))).toBe(true);
  expect(calls.some(c => /wsl|sshd|firewall|setenvironmentvariable|set-executionpolicy/i.test(c.argv.join(" ")))).toBe(false);
  calls.length = 0;
  const again = await reconcile(units, true);
  expect(again.every(i => i.ok && !i.changed)).toBe(true);
  expect(calls.some(mutates)).toBe(false);
});

// SPECSFY: SPEC-0023 AC-015 US-005 FR-005
test("a broken copy and an installer without effect never report success", async () => {
  const { host, calls } = windows(["git", "node", "winget.exe"]);
  host.elevation = true;
  host.runner.exec = async cmd => {
    calls.push(cmd);
    return cmd.argv[0] === "git" ? fail("broken Git") : ok("1.0");
  };
  const result = await reconcile(selectedWindowsUnits(windowsUnits(host), ["git", "node", "typescript", "tailscale"]), true);
  expect(result.filter(i => i.ok)).toEqual([]);
  expect(result.find(i => i.id === "node")?.detail).toContain("npm");
  expect(calls.filter(mutates).map(c => c.argv)).toHaveLength(1);
  expect(calls.filter(mutates)[0]?.argv).toContain("Tailscale.Tailscale");
});

test("login state and a pending restart show in the diagnosis", async () => {
  const { host } = windows(["tailscale"]);
  host.elevation = true;
  host.runner.exec = async cmd => cmd.argv.at(-1)?.includes("Add-WindowsCapability") ? { ...ok(), code: 20 } :
    cmd.argv.includes("status") ? ok('{"BackendState":"NeedsLogin"}') : ok("1.0");
  const findings = await reconcile(windowsUnits(host), true);
  expect(findings.find(f => f.id === "openssh-client")?.code).toBe(20);
  expect(findings.find(f => f.id === "tailscale-session")).toMatchObject({ ok: false, detail: "NeedsLogin" });
});

async function invoke(commands: Command[], argv: string[]) {
  const parsed = parse({ name: "setupvibe", description: "", subcommands: commands }, argv);
  const ctx: Context = { ...parsed, json: true, interactive: false, stdout() {}, stderr() {} };
  return parsed.command.run!(ctx);
}

const context = (args: string[], options: Context["options"] = {}): Context =>
  ({ args, options, json: true, interactive: false, path: [], stdout() {}, stderr() {} });

test("Windows auto limits the implicit selection, honors the answers file and refuses incompatible products", async () => {
  const { host, calls } = windows(["winget.exe"]);
  const preview = (options: Context["options"]) => runNativeHost(host, context([], { ...options, "dry-run": true }), "auto");
  const base = await preview({ profile: "essencial" });
  const ids = (result: typeof base) => (result.data as { findings: { id: string }[] }).findings.map(f => f.id);
  expect(ids(base)).toEqual(["powershell", "openssh-client", "git", "node", "typescript", "tailscale", "tailscale-session"]);
  const file = join(host.home, "answers.json");
  writeFileSync(file, JSON.stringify({ profile: "none", only: ["clickupfy"] }));
  expect(ids(await preview({ config: file }))).toEqual(["node", "clickupfy"]);
  const plan = join(host.home, "plan.json");
  await runNativeHost(host, context([], { config: file, plan }), "auto");
  expect(JSON.parse(readFileSync(plan, "utf8"))).toMatchObject({ dryRun: true, items: ["node", "clickupfy"] });
  expect(ids(await preview({ profile: "none", only: "git,tailscale", exclude: "tailscale" }))).toEqual(["git"]);
  await expect(preview({ only: "astrofy" })).rejects.toMatchObject({ code: 11 });
  await expect(preview({ only: "wsl" })).rejects.toMatchObject({ code: 6 });
  await expect(preview({ only: "clickupfy", exclude: "node" })).rejects.toMatchObject({ code: 2 });
  expect(calls.some(mutates)).toBe(false);
});

test("install records the optional CLI after npm and the version check; list is read-only", async () => {
  const { host, calls } = windows(["node", "npm.cmd", "npx.cmd"]);
  const tool = host.inventory.items.find(i => i.id === "clickupfy")!;
  const bin = join(host.home, "bin");
  const shim = join(bin, "clickupfy.cmd");
  const previousWhich = host.which;
  host.which = name => name === "clickupfy.cmd" && existsSync(shim) ? shim : previousWhich(name);
  const previousExec = host.runner.exec;
  host.runner.exec = async cmd => {
    if (cmd.argv.includes("@promovaweb/clickupfy@" + tool.version)) {
      const dir = join(bin, "node_modules", "@promovaweb", "clickupfy");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "@promovaweb/clickupfy", version: tool.version }));
      writeFileSync(shim, "");
    }
    if (cmd.env?.SETUPVIBE_TOOL) {
      const dir = join(host.home, ".clickupfy", "bin", "v" + tool.version);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "clickupfy-windows-x64.exe"), "");
      calls.push(cmd);
      return ok("clickupfy " + tool.version);
    }
    if (cmd.argv[0]?.endsWith("clickupfy-windows-x64.exe")) { calls.push(cmd); return ok("clickupfy " + tool.version); }
    return previousExec(cmd);
  };
  const before = process.env.SETUPVIBE_HOME;
  process.env.SETUPVIBE_HOME = join(host.home, "state");
  try {
    const invokeInstall = (...args: string[]) => runNativeHost(host, context(args), "install");
    await expect(invokeInstall("git", "astrofy")).rejects.toMatchObject({ code: 11 });
    expect(calls).toHaveLength(0);
    expect((await invokeInstall("clickupfy")).code).toBe(0);
    expect((await invokeInstall("clickupfy")).code).toBe(0);
    expect(calls.filter(c => c.argv.includes("install"))).toHaveLength(1);
    const state = JSON.parse(readFileSync(join(process.env.SETUPVIBE_HOME, "selection.json"), "utf8"));
    expect(state.items.find((i: { id: string }) => i.id === "clickupfy")).toMatchObject({ adopted: false, status: "ok" });
    calls.length = 0;
    const list = await windowsList(host, context([], { category: "promovaweb" }));
    const rows = (list.data as { items: { id: string; status: string }[] }).items;
    expect(rows.find(i => i.id === "clickupfy")?.status).toBe("installed");
    expect(rows.find(i => i.id === "astrofy")?.status).toBe("unsupported");
    expect(calls.every(c => c.argv[0]?.endsWith("clickupfy-windows-x64.exe"))).toBe(true);
    const commands = nativeHostCommands("windows", () => host);
    expect((await invoke(commands, ["check", "clickupfy"])).code).toBe(0);
    rmSync(join(host.home, ".clickupfy", "bin", "v" + tool.version, "clickupfy-windows-x64.exe"));
    const incomplete = await windowsList(host, context([], { category: "promovaweb" }));
    expect((incomplete.data as { items: object[] }).items).toContainEqual(expect.objectContaining({ id: "clickupfy", status: "failed" }));
    expect((await invoke(commands, ["check", "clickupfy"])).code).toBe(10);
    expect((await invoke(commands, ["check"])).code).toBe(10);
    expect(calls.some(mutates)).toBe(false);
  } finally {
    if (before === undefined) delete process.env.SETUPVIBE_HOME;
    else process.env.SETUPVIBE_HOME = before;
  }
});

test("skill uses the native npx with a pin and keeps the literal passthrough arguments", async () => {
  const { host } = windows([]);
  const dir = join(host.home, "node_modules", "npm", "bin");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "npx-cli.js"), "process.stdout.write(JSON.stringify(process.argv.slice(2)))");
  const js = Bun.which("node") ?? process.execPath;
  host.which = name => name === "node" ? js : name === "npx.cmd" ? join(host.home, name) : null;
  const commands = [windowsSkillCommand(() => host)];
  const plan = await invoke(commands, ["skill", "install", "herdrfy", "--scope", "user", "--dry-run"]);
  const [skill] = (plan.data as { results: { argv: string[] }[] }).results;
  expect(skill?.argv.slice(0, 2)).toEqual([js, join(dir, "npx-cli.js")]);
  const result = await invoke(commands, ["skill", "vercel", "--", "list", "two words", "&echo"]);
  const args = JSON.parse((result.data as { output: string }).output);
  expect(args).toEqual(["--yes", expect.stringMatching(/^--package=skills@\d+\.\d+\.\d+$/), "--", "skills", "list", "two words", "&echo"]);
});

test("the Windows registry replaces the base development verbs and update/remove refuse before calling providers", async () => {
  const { host, calls } = windows([]);
  const native = nativeHostCommands("windows", () => host);
  const registered = withEdition("windows", () => root.subcommands!);
  for (const cmd of native) expect(registered.filter(c => c.name === cmd.name).map(c => c.description)).toEqual([cmd.description]);
  expect((edition("windows").inventory as Inventory).items.some(i => i.id === "mise")).toBe(false);
  for (const argv of [["update"], ["update", "--dry-run"], ["remove", "git", "--include-native", "--yes"], ["remove", "clickupfy", "--dry-run"]]) {
    await expect(invoke(native, argv)).rejects.toMatchObject({ code: 11, details: { reason: "unsupported-operation", operation: argv[0] } });
  }
  expect(calls).toHaveLength(0);
});

test.skipIf(process.platform !== "darwin" && process.platform !== "win32")("the native host CLI previews without installing", () => {
  const id = process.platform === "darwin" ? "macos" : "windows";
  const home = folder();
  const child = Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), id, "init", "--dry-run", "--non-interactive", "--json"], {
    stdin: "ignore", env: { ...process.env, SETUPVIBE_HOME: join(home, "state") },
  });
  const json = JSON.parse(child.stdout.toString());
  if (id === "windows" && json.error?.code === 11) {
    expect(json.error.message).toContain("Windows client");
  } else {
    expect(child.exitCode).toBe(0);
    expect(json.data).toMatchObject({ edition: id, dryRun: true });
    expect(json.data.findings.length).toBeGreaterThan(0);
  }
});

// SPECSFY: SPEC-0023 AC-015 US-005 FR-005
test("the adapter refuses the incompatible edition before creating state", async () => {
  const id = process.platform === "darwin" ? "windows" : "macos";
  for (const action of ["doctor", "init", "ssh key list"]) {
    await expect(invoke(nativeHostCommands(id), action.split(" "))).rejects.toMatchObject({ code: 11 });
  }
});

// SPECSFY: SPEC-0023 AC-014 US-005 FR-005
test("the macOS policy prepares Starship and the profile with simulated executables on any runner", async () => {
  const home = folder();
  const inventory = edition("macos").inventory as Inventory;
  const installed = new Set(["git", "zsh", "xcode-select", "tailscale", join(home, ".local", "bin", "mise")]);
  const calls: Cmd[] = [];
  const host: Host = { edition: "macos", detected: { ...detected, system: "macos", arch: "arm64" }, env: {}, arch: "arm64",
    home, inventory, interactive: false, elevation: false, refresh() {},
    which: name => installed.has(name) ? name : null, runner: { dryRun: false, exec: async cmd => {
      calls.push(cmd);
      if (cmd.argv.includes("use")) installed.add("starship");
      if (cmd.argv.includes("status")) return ok('{"BackendState":"Running"}');
      const id = basename(cmd.argv[0]!);
      return ok(inventory.items.find(i => i.id === id)?.version || "1.0");
    } },
  };
  const units = macosUnits(host);
  expect((await reconcile(units, true)).filter(f => !f.ok)).toEqual([]);
  expect((await reconcile(units, true)).every(f => f.ok && !f.changed)).toBe(true);
  expect(calls.filter(c => c.argv.includes("use"))).toHaveLength(1);
  expect(calls.some(c => c.sudo || c.argv.some(arg => /[.]exe$/.test(arg)))).toBe(false);
  expect(readFileSync(join(home, ".zshrc"), "utf8")).toContain("starship init zsh");
});

// SPECSFY: SPEC-0023 AC-014 US-005 FR-005
test.skipIf(process.platform === "win32")("macOS adopts mise and Git, prepares the profile and keeps the second run unchanged", async () => {
  const home = folder();
  const bin = join(home, "bin");
  mkdirSync(bin);
  const calls: Cmd[] = [];
  const stub = (name: string, body = "echo 1.0") => writeFileSync(join(bin, name), "#!/bin/sh\n" + body + "\n", { mode: 0o755 });
  const macInventory = edition("macos").inventory as Inventory;
  const version = (id: string) => macInventory.items.find(item => item.id === id)!.version;
  for (const name of ["git", "xcode-select", "zsh"]) stub(name);
  stub("mise", "echo " + version("mise"));
  stub("tailscale", 'if [ "$1" = status ]; then echo \'{"BackendState":"Running"}\'; else echo 1.0; fi');
  const local = join(home, ".local", "bin", "mise");
  const runner = realRunner();
  const host: Host = { edition: "macos", detected: { ...detected, system: "macos", arch: "arm64" }, env: {}, arch: "arm64", home, inventory: edition("macos").inventory as Inventory, refresh() {},
    which: name => { const f = name === local ? local : join(bin, name); return existsSync(f) ? f : null; },
    elevation: false, interactive: false, runner: { dryRun: false, exec: async cmd => {
      calls.push(cmd);
      if (cmd.argv.includes("use") && cmd.argv.some(a => a.startsWith("starship@"))) stub("starship", "echo " + version("starship"));
      return runner.exec(cmd);
    } },
  };
  writeFileSync(join(home, ".zshrc"), "# my profile\n");
  const units = macosUnits(host);
  await reconcile(units, false);
  expect(existsSync(local)).toBe(false);
  expect(existsSync(join(home, ".zshenv"))).toBe(false);
  expect((await reconcile(units, true)).filter(f => !f.ok)).toEqual([]);
  const profile = readFileSync(join(home, ".zshrc"), "utf8");
  expect(profile).toContain("# my profile");
  expect(profile).toContain("starship init zsh");
  expect(readFileSync(join(home, ".setupvibe/backups/.zshrc.first"), "utf8")).toBe("# my profile\n");
  expect((await reconcile(units, true)).every(f => f.ok && !f.changed)).toBe(true);
  expect(readFileSync(join(home, ".zshrc"), "utf8")).toBe(profile);
  expect(calls.filter(c => c.argv.includes("use"))).toHaveLength(1);
  expect(calls.some(c => c.sudo || c.argv.includes("chsh"))).toBe(false);
  const zsh = Bun.which("zsh");
  if (zsh) {
    const child = Bun.spawnSync([zsh, "-lc", 'print -r -- "$PATH"'], { env: { HOME: home, ZDOTDIR: home, PATH: "/usr/bin:/bin" } });
    expect(child.exitCode).toBe(0);
    expect(child.stdout.toString()).toContain(join(home, ".local/bin"));
  }
});

test.skipIf(!Bun.which("ssh-keygen"))("real ssh-keygen, fingerprint list and protection against name collisions", async () => {
  const { host } = windows([]);
  host.which = Bun.which;
  host.runner = realRunner();
  const commands = [nativeSshCommand(() => host)];
  const args = ["ssh", "key", "create", "--name", "vps-dev"];
  await expect(invoke(commands, args)).rejects.toMatchObject({ code: 2 });
  await expect(invoke(commands, ["ssh", "key", "create", "--name", "../escape", "--no-passphrase"])).rejects.toMatchObject({ code: 2 });
  const result = await invoke(commands, [...args, "--no-passphrase"]);
  const { publicKey, fingerprint } = result.data as { publicKey: string; fingerprint: string };
  expect(fingerprint).toContain("SHA256:");
  expect(basename(publicKey)).toBe("vps-dev.pub");
  expect(JSON.stringify(result)).not.toContain("PRIVATE KEY");
  const list = await invoke(commands, ["ssh", "key", "list"]);
  expect(list.data).toEqual({ keys: [{ path: publicKey, fingerprint }] });
  await expect(invoke(commands, [...args, "--no-passphrase"])).rejects.toMatchObject({ code: 2 });
});

test.skipIf(process.platform === "win32" || !Bun.which("ssh-keygen") || !Bun.which("flock"))("pairing checks the identity, sends only the public key and keeps existing restrictions", async () => {
  const { host } = windows([]);
  const real = realRunner();
  host.runner = real;
  host.which = Bun.which;
  const commands = [nativeSshCommand(() => host)];
  const result = await invoke(commands, ["ssh", "key", "create", "--name", "access", "--no-passphrase"]);
  const { publicKey, fingerprint } = result.data as { publicKey: string; fingerprint: string };
  const remote = folder();
  const sent: Cmd[] = [];
  let hostKnown = false;
  let sameIdentity = true;
  host.runner = { dryRun: false, exec: async cmd => {
    if (cmd.argv[0] === Bun.which("ssh-keygen")) return real.exec(cmd);
    sent.push(cmd);
    if (!hostKnown) return fail("Host key verification failed.");
    if (cmd.input) return real.exec({ argv: ["sh", "-c", cmd.argv.at(-1)!], input: cmd.input, env: { HOME: remote } });
    return { ...ok(), stderr: "debug1: Server accepts key: TEST ED25519 " + (sameIdentity ? fingerprint.split(" ")[1] : "SHA256:other") };
  } };
  const args = ["ssh", "copy-id", "dev@vps", "--key", publicKey];
  await expect(invoke(commands, args)).rejects.toMatchObject({ code: 10 });
  expect(existsSync(join(remote, ".ssh"))).toBe(false);
  hostKnown = true;
  const first = await invoke(commands, args);
  expect(first.data).toMatchObject({ paired: true, verified: true });
  const file = join(remote, ".ssh", "authorized_keys");
  const key = readFileSync(publicKey, "utf8").trim().split(" ").slice(0, 2).join(" ");
  expect(readFileSync(file, "utf8")).toBe(key + "\n");
  writeFileSync(file, `restrict ${key} comment`);
  await invoke(commands, args);
  expect(readFileSync(file, "utf8")).toBe(`restrict ${key} comment`);
  expect(sent.every(c => c.argv.includes("StrictHostKeyChecking=yes"))).toBe(true);
  expect(sent.filter(c => c.input).every(c => c.input === key + "\n")).toBe(true);
  sameIdentity = false;
  expect((await invoke(commands, ["ssh", "test", "dev@vps", "--key", publicKey])).code).toBe(10);
  await expect(invoke(commands, ["ssh", "test", "--", "-V"])).rejects.toMatchObject({ code: 2 });
});

test("macOS reads the closed bundle through its plist and keeps the approval pending", async () => {
  const { host, calls } = windows([]);
  host.edition = "macos";
  host.inventory = edition("macos").inventory as Inventory;
  const app = "/Applications/Tailscale.app";
  const binary = app + "/Contents/MacOS/Tailscale";
  host.which = name => name === binary ? binary : name === "tailscale" ? "/usr/local/bin/tailscale" : null;
  host.runner.exec = async cmd => {
    calls.push(cmd);
    if (cmd.argv[0] === "/usr/bin/plutil") return ok("1.104.7\n");
    if (cmd.argv[0] === "/usr/bin/lsappinfo") return ok("");
    throw new Error("unexpected query");
  };
  const units = macosUnits(host).filter(u => u.id.startsWith("tailscale"));
  for (const apply of [false, true, true]) {
    const [installation, session] = await reconcile(units, apply);
    expect(installation).toMatchObject({ ok: true, path: binary, detail: "1.104.7" });
    expect(session).toMatchObject({ ok: false, id: "tailscale-session", action: expect.stringContaining("sign in") });
    expect(calls.splice(0).map(c => c.argv)).toEqual([
      ["/usr/bin/plutil", "-extract", "CFBundleShortVersionString", "raw", "-o", "-", app + "/Contents/Info.plist"],
      ["/usr/bin/lsappinfo", "find", "bundlepath=" + app],
    ]);
  }
});

// SPECSFY: SPEC-0023 AC-015 US-005 FR-005
test("every native command declares its exit codes and ssh key create requires --name (spec 0019)", () => {
  for (const id of ["macos", "windows"] as const) {
    const walk = (commands: readonly Command[]): Command[] => commands.flatMap((c) => c.subcommands ? walk(c.subcommands) : [c]);
    const leaves = walk(nativeHostCommands(id, () => { throw new Error("no session in a contract test"); }));
    for (const command of leaves) expect(command.exitCodes?.length, `${id} ${command.name}`).toBeGreaterThan(0);
    const top = nativeHostCommands(id, () => { throw new Error("no session in a contract test"); });
    for (const command of top.filter((c) => ["init", "doctor", "install", "auto"].includes(c.name))) {
      expect(command.exitCodes).toEqual(expect.arrayContaining([3, 10, 11, 13, 20, 30]));
      expect(command.exitCodes!.includes(12)).toBe(id === "macos");
    }
    const create = leaves.find((c) => c.name === "create")!;
    expect(create.options?.find((o) => o.name === "--name")?.required).toBe(true);
    expect(() => parse({ name: "setupvibe", description: "", subcommands: nativeHostCommands(id) }, ["ssh", "key", "create"])).toThrow(expect.objectContaining({ code: 2 }));
  }
  const refused = nativeHostCommands("windows").filter((c) => c.name === "update" || c.name === "remove");
  expect(refused.map((c) => c.exitCodes)).toEqual([[11], [11]]);
});
