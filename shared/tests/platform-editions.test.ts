/** Exercises the seven editions: capabilities, host limits, suggestions, WSL state and the command tree. */
import { output } from "../core/cli/output.ts";
import "../../main.ts";
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EDITION_CAPABILITIES, EDITIONS, edition, selectEdition, withEdition, type EditionId } from "../core/app/edition.ts";
import { editionRefusal, platformEdition, suggestedEdition } from "../commands/edition.ts";
import { detectSystem, type DetectedSystem } from "../system/detect.ts";
import { ALL_SYSTEMS, flagsFor, resolveInstall, type Inventory } from "../inventory.ts";
import { root } from "../core/cli/commands.ts";
import { editionInput, mcpEdition } from "../mcp/tools.ts";
import { statePath } from "../state/store.ts";
import { jsonSchemaFor } from "../state/schemas.ts";
import { MIN_DISK_GB } from "../init/requirements.ts";
import { WSL_LINUX_COMMANDS } from "../core/run.ts";

const debian: DetectedSystem = {
  system: "debian", id: "debian", name: "Debian", version: "13", arch: "x64",
  headless: true, publicIp: false, variant: "remote-headless", wsl: false,
};
const windows: DetectedSystem = { ...debian, system: "windows", id: "windows", name: "Windows", version: "22621", windowsProduct: "WinNT" };
const mac: DetectedSystem = { ...debian, system: "macos", id: "darwin", name: "macOS", version: "12" };
const commands = (id: EditionId) => withEdition(id, () => root.subcommands!.map((c) => c.name));
const main = join(import.meta.dir, "../../main.ts");

/** The host as a fresh process detects it, free of spies left by other test files of the run. */
function hostSystem(): DetectedSystem {
  const source = `import { detectSystem } from ${JSON.stringify(join(import.meta.dir, "../system/detect.ts"))};
import { ALL_SYSTEMS } from ${JSON.stringify(join(import.meta.dir, "../inventory.ts"))};
console.log(JSON.stringify(detectSystem(ALL_SYSTEMS)));`;
  const probe = Bun.spawnSync([process.execPath, "-e", source], { stdin: "ignore" });
  return JSON.parse(probe.stdout.toString()) as DetectedSystem;
}

// SPECSFY: SPEC-0023 AC-004 US-002 FR-002
// SPECSFY: SPEC-0026 AC-002 US-001 FR-001
test("the seven editions are registered in order, with the core capabilities", () => {
  expect([...EDITIONS]).toEqual(["remote", "macos", "windows", "wsl", "omarchy", "linux", "server"]);
  for (const id of EDITIONS) {
    expect(edition(id).capabilities).toEqual(EDITION_CAPABILITIES[id]);
    expect(MIN_DISK_GB[id]).toBeGreaterThan(0);
  }
  expect(edition("windows").capabilities).toEqual(["inventory", "migrate", "wsl"]);
  expect(edition("wsl").capabilities).toEqual(["wsl", "ansible"]);
});

// SPECSFY: SPEC-0023 AC-006 US-002 FR-002
test("Windows and WSL require a Windows x64 client even when the guest is Debian", () => {
  for (const id of ["windows", "wsl"] as const) {
    expect(editionRefusal(id, windows, "win32")).toBeUndefined();
    expect(editionRefusal(id, { ...windows, windowsProduct: "ServerNT" }, "win32")).toContain("client");
    expect(editionRefusal(id, { ...windows, windowsProduct: undefined }, "win32")).toContain("client");
    expect(editionRefusal(id, { ...debian, system: "wsl", wsl: true }, "linux")).toContain("Windows x64");
    expect(editionRefusal(id, { ...windows, version: "19045" }, "win32")).toBeTruthy();
    expect(editionRefusal(id, { ...windows, arch: "arm64" }, "win32")).toBeTruthy();
  }
  expect(editionRefusal("macos", mac, "darwin")).toBeUndefined();
  expect(editionRefusal("macos", { ...mac, version: "11.7" }, "darwin")).toContain("minimum");
  expect(editionRefusal("macos", debian, "linux")).toContain("Debian");
});

// SPECSFY: SPEC-0011 AC-011 US-004 FR-004
// SPECSFY: SPEC-0026 AC-002 US-001 FR-001
test("the suggested edition: native on Windows and macOS, Omarchy, Linux with a graphical session, Remote or Server headless", () => {
  expect(platformEdition("win32")).toBe("windows");
  expect(platformEdition("darwin")).toBe("macos");
  expect(suggestedEdition(windows, "win32")).toBe("windows");
  // A refused host still gets the closest edition, whose refusal explains the limit.
  expect(suggestedEdition({ ...windows, windowsProduct: "ServerNT" }, "win32")).toBe("windows");
  expect(suggestedEdition(mac, "darwin")).toBe("macos");
  expect(suggestedEdition({ ...debian, id: "arch", system: "omarchy", headless: false }, "linux")).toBe("omarchy");
  for (const system of ["debian", "ubuntu", "mint", "zorin"] as const) {
    expect(suggestedEdition({ ...debian, system, id: system === "mint" ? "linuxmint" : system, headless: false, variant: "local" }, "linux")).toBe("linux");
  }
  expect(suggestedEdition(debian, "linux")).toBe("remote");
  expect(suggestedEdition({ ...debian, system: "ubuntu", id: "ubuntu" }, "linux")).toBe("remote");
  expect(suggestedEdition({ ...debian, system: "mint", id: "linuxmint" }, "linux")).toBe("server");
});

// SPECSFY: SPEC-0026 AC-003 US-001 FR-001
test("the Linux edition runs on Linux and points macOS, Windows, Omarchy and WSL to their editions", () => {
  const graphical: DetectedSystem = { ...debian, headless: false, variant: "local" };
  expect(editionRefusal("linux", graphical, "linux")).toBeUndefined();
  expect(editionRefusal("linux", mac, "darwin")).toContain("setupvibe macos");
  expect(editionRefusal("linux", windows, "win32")).toContain("setupvibe windows");
  expect(editionRefusal("linux", { ...debian, id: "arch", system: "omarchy", unsupportedReason: "omarchy is not supported by this edition." }, "linux")).toContain("setupvibe omarchy");
  expect(editionRefusal("linux", { ...debian, system: "wsl", wsl: true }, "linux")).toContain("setupvibe remote");
  expect(editionRefusal("linux", { ...debian, unsupportedReason: "debian 11 is older than the minimum 12." }, "linux")).toContain("older");
  expect((edition("linux").inventory as Inventory).systems).toEqual(["ubuntu", "debian", "mint", "zorin", "arch", "bluefin"]);
});

test("filtered inventories only reference available items", () => {
  for (const id of ["macos", "windows", "remote", "wsl"] as const) {
    const inventory = edition(id).inventory as Inventory;
    const ids = inventory.items.map((item) => item.id);
    expect(inventory.edition).toBe(id);
    for (const item of inventory.items) {
      expect(inventory.systems.some((system) => resolveInstall(item, system))).toBe(true);
      expect(item.securityModule).toBeFalsy();
      for (const dep of item.requires ?? []) expect(ids).toContain(dep);
    }
    for (const profile of Object.values(inventory.profiles)) {
      for (const member of profile.items) expect(ids).toContain(member);
    }
  }
  const ids = (id: EditionId) => (edition(id).inventory as Inventory).items.map((item) => item.id);
  // Batch 5 replaced the provisional base items with the native kit.
  expect(ids("windows")).toEqual(expect.arrayContaining(["powershell", "openssh-client", "git", "node", "typescript", "tailscale"]));
  expect(ids("windows")).not.toContain("windows-essentials");
  expect(ids("windows")).not.toContain("wsl");
  expect(ids("macos")).toEqual(expect.arrayContaining(["php", "node"]));
  expect(ids("wsl")).toEqual(["wsl"]);
  const remote = edition("remote").inventory as Inventory;
  for (const item of remote.items) for (const system of remote.systems) {
    if (item.install[system]) expect(flagsFor(item, system)).not.toContain("gui");
  }
  // The Promovaweb catalog adds items to Remote, so the filter is proven by
  // what Remote leaves out: graphical items and the security module.
  const linux = edition("linux").inventory as Inventory;
  const guiOnly = linux.items.filter((item) => remote.systems.some((system) => resolveInstall(item, system))
    && remote.systems.every((system) => !resolveInstall(item, system) || flagsFor(item, system).includes("gui")));
  expect(guiOnly.length).toBeGreaterThan(0);
  for (const item of guiOnly) expect(ids("remote")).not.toContain(item.id);
  for (const item of linux.items.filter((item) => item.securityModule)) expect(ids("remote")).not.toContain(item.id);
  const extra = ids("remote").filter((id) => !ids("linux").includes(id));
  for (const id of extra) expect(remote.items.find((item) => item.id === id)!.category).toBe("promovaweb");
});

// SPECSFY: SPEC-0023 AC-008 US-003 FR-003
test("the Promovaweb catalog enters Remote, macOS, Omarchy and the Windows kit only", () => {
  const promovaweb = (id: EditionId) => {
    const inventory = edition(id).inventory as Inventory;
    return {
      category: inventory.categories.some((category) => category.id === "promovaweb"),
      items: inventory.items.filter((item) => item.category === "promovaweb").map((item) => item.id),
    };
  };
  for (const id of ["remote", "macos", "omarchy"] as const) {
    const catalog = promovaweb(id);
    expect(catalog.category).toBe(true);
    expect(catalog.items).toEqual(expect.arrayContaining(["clickupfy", "specsfy", "stacksfy"]));
  }
  for (const id of ["linux", "server", "wsl"] as const) expect(promovaweb(id)).toEqual({ category: false, items: [] });
  // On Windows only the CLIs with a Windows asset are installable, by the npm of the session.
  const windows = (edition("windows").inventory as Inventory).items.filter((item) => item.category === "promovaweb");
  expect(windows.filter((item) => item.install.windows?.method === "config").map((item) => item.id)).toEqual(expect.arrayContaining(["clickupfy", "specsfy"]));
  expect(windows.find((item) => item.id === "stacksfy")?.install.windows?.method).toBe("unsupported");
});

// SPECSFY: SPEC-0023 AC-004 US-002 FR-002
test("the command tree follows the capabilities of each edition", () => {
  const tree = Object.fromEntries(EDITIONS.map((id) => [id, commands(id)]));
  const common = ["edition", "tui", "system", "upgrade", "report", "about", "config", "credentials", "mcp", "docs", "completion"];
  for (const id of EDITIONS) expect(tree[id]).toEqual(expect.arrayContaining(common));
  for (const [capability, command] of [["shell", "shell"], ["user", "user"], ["migrate", "migrate"], ["security", "security"], ["swarm", "swarm"], ["tailscale-serve", "tailscale"]] as const) {
    for (const id of EDITIONS) expect(tree[id]!.includes(command)).toBe(EDITION_CAPABILITIES[id].includes(capability));
  }
  expect(tree.wsl).toEqual(["edition", "tui", "system", "upgrade", "report", "about", "config", "credentials", "mcp", "doctor", "init", "distro", "list", "check", "ansible", "docs", "completion"]);
  for (const id of WSL_LINUX_COMMANDS) expect(tree.wsl).not.toContain(id);
  expect(withEdition("wsl", () => root.subcommands!.find((c) => c.name === "config")!.subcommands!.map((c) => c.name)))
    .not.toEqual(expect.arrayContaining(["import"]));
  expect(tree.windows).toEqual(expect.arrayContaining(["init", "install", "list", "doctor", "migrate"]));
  expect(tree.macos).toEqual(expect.arrayContaining(["init", "install", "shell", "migrate"]));
  expect(tree.macos).not.toContain("user");
  expect(tree.linux).toEqual(expect.arrayContaining(["user", "security", "shell", "migrate"]));
  expect(tree.omarchy).not.toContain("migrate");
  for (const id of EDITIONS) {
    expect(tree[id]!.includes("qemu")).toBe(id === "omarchy");
    expect(tree[id]!.includes("pack")).toBe(id === "omarchy");
  }
  const skill = (id: EditionId) => withEdition(id, () => root.subcommands!.find((c) => c.name === "skill")?.subcommands?.map((c) => c.name) ?? []);
  for (const id of ["remote", "macos", "windows", "omarchy"] as const) expect(skill(id)).toEqual(["list", "install", "update", "remove", "vercel"]);
  for (const id of ["linux", "server"] as const) expect(skill(id)).toEqual([]);
  expect(tree.wsl).not.toContain("skill");
});

// SPECSFY: SPEC-0023 AC-005 US-002 FR-002
// SPECSFY: SPEC-0026 AC-006 US-002 FR-002 NFR-001
test("MCP, schemas and commands share the edition of each concurrent request, with WSL state apart", async () => {
  const schema = JSON.stringify(jsonSchemaFor("edition.json"));
  const reads = (id: EditionId) => withEdition(mcpEdition(editionInput.parse(id), "server"), async () => {
    await Bun.sleep(1);
    return { id: edition().id, path: statePath("selection.json"), choice: statePath("edition.json"), commands: root.subcommands!.map((cmd) => cmd.name) };
  });
  const [host, native] = await Promise.all([reads("wsl"), reads("windows")]);
  expect(native.id).toBe("windows");
  expect(host.id).toBe("wsl");
  expect(host.path).toContain(join("editions", "wsl"));
  expect(host.path).not.toBe(native.path);
  expect(host.choice).toBe(native.choice);
  expect(host.commands).not.toContain("install");
  expect(native.commands).toContain("install");
  expect(native.commands).not.toContain("swarm");
  for (const id of EDITIONS) expect(schema).toContain(JSON.stringify(id));
  // desktop is not an edition anywhere: the MCP edition field and edition.json refuse it.
  expect(schema).not.toContain('"desktop"');
  expect(editionInput.safeParse("desktop").success).toBe(false);
});

// SPECSFY: SPEC-0023 AC-006 US-002 FR-002
test("the CLI refuses an incompatible edition before touching the saved choice and reports the host", () => {
  const home = mkdtempSync(join(tmpdir(), "sv-platform-"));
  try {
    const file = join(home, "edition.json");
    const saved = '{"schemaVersion":1,"edition":"server"}\n';
    writeFileSync(file, saved);
    const incompatible = process.platform === "darwin" ? "windows" : "macos";
    const run = (args: string[]) => Bun.spawnSync([process.execPath, main, ...args, "--json"], {
      env: { ...process.env, SETUPVIBE_HOME: home }, stdin: "ignore",
    });
    for (const args of [[incompatible, "system"], ["edition", "set", incompatible]]) {
      expect(run(args).exitCode).toBe(11);
      expect(readFileSync(file, "utf8")).toBe(saved);
    }
    // The host is read in a fresh process, like the CLI: another test file of the same `bun test`
    // run may still hold a spied detectSystem, which made this comparison flaky on CI.
    const detected = hostSystem();
    const result = JSON.parse(run([incompatible, "system"]).stdout.toString());
    expect(result.error.details).toEqual({ edition: incompatible, system: detected.id, version: detected.version, arch: detected.arch });
    expect(run([incompatible, "--help"]).exitCode).toBe(0);
    expect(run([incompatible, "--opencli"]).exitCode).toBe(0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}, 30_000);

test.skipIf(process.platform !== "linux")("edition shows only the saved edition, and changing it keeps no backup", () => {
  const home = mkdtempSync(join(tmpdir(), "sv-edition-"));
  try {
    writeFileSync(join(home, "edition.json"), '{"schemaVersion":1,"edition":"linux"}\n');
    const run = (args: string[]) => Bun.spawnSync([process.execPath, main, ...args, "--json"], {
      env: { ...process.env, SETUPVIBE_HOME: home }, stdin: "ignore",
    });
    const shown = JSON.parse(run(["edition"]).stdout.toString());
    expect(shown.data).toEqual({ edition: "linux" });
    expect(run(["edition", "set", "server"]).exitCode).toBe(0);
    expect(JSON.parse(readFileSync(join(home, "edition.json"), "utf8")).edition).toBe("server");
    expect(readdirSync(home)).not.toContain("backups");
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// SPECSFY: SPEC-0023 AC-005 US-002 FR-002
test("the WSL edition sends the Linux stack commands to setupvibe remote inside the distribution", async () => {
  const { dispatch } = await import("../core/run.ts");
  const { spyOn } = await import("bun:test");
  const home = mkdtempSync(join(tmpdir(), "sv-wsl-"));
  const previous = process.env.SETUPVIBE_HOME;
  process.env.SETUPVIBE_HOME = home;
  const stdout = spyOn(output, "stdout").mockImplementation(() => true);
  const stderr = spyOn(output, "stderr").mockImplementation(() => true);
  try {
    for (const command of WSL_LINUX_COMMANDS) {
      stdout.mockClear();
      const code = await dispatch(["wsl", command, "--json"]);
      const body = JSON.parse(stdout.mock.calls.map(([text]) => text).join(""));
      // Off Windows the host refusal (11) comes first; on a Windows client the usage refusal (2) names the Remote edition.
      if (process.platform !== "win32" || detectSystem(["windows"]).windowsProduct !== "WinNT") {
        expect(code).toBe(11);
        expect(body.error.details.edition).toBe("wsl");
      } else {
        expect(code).toBe(2);
        expect(body.error.message).toContain(`setupvibe remote ${command}`);
      }
    }
  } finally {
    stdout.mockRestore();
    stderr.mockRestore();
    selectEdition("linux");
    if (previous === undefined) delete process.env.SETUPVIBE_HOME;
    else process.env.SETUPVIBE_HOME = previous;
    rmSync(home, { recursive: true, force: true });
  }
});

test.skipIf(process.platform === "win32")("install.sh checks host and edition before the download and forwards literal arguments", () => {
  const temp = mkdtempSync(join(tmpdir(), "sv-install-edition-"));
  const bin = join(temp, "bin");
  const target = join(temp, "target");
  mkdirSync(bin);
  const script = join(import.meta.dir, "../../install.sh");
  const fake = (name: string, lines: string[]) => writeFileSync(join(bin, name), ["#!/bin/sh", ...lines].join("\n") + "\n", { mode: 0o755 });
  try {
    fake("uname", ['case "$1" in -s) echo Darwin;; -m) echo arm64;; esac']);
    fake("sw_vers", ["echo 13.2"]);
    fake("curl", [
      'while [ "$#" -gt 1 ] && [ "$1" != -o ]; do shift; done',
      `if [ "$1" != -o ]; then echo '{"channels":{"stable":{"version":"2.0.0"}}}'; exit; fi`,
      'case "$3" in',
      '  *.sigstore.json) printf "%s\\n" bundle >"$2";;',
      '  */SHA256SUMS) (cd "$(dirname "$2")" && shasum -a 256 setupvibe-darwin-arm64) >"$2";;',
      `  *) printf '%s\\n' '#!/bin/sh' 'printf "%s\\n" "$@"' >"$2";;`,
      "esac",
    ]);
    // A cosign present on the host would make the signed 2.0.0 tag demand the
    // bundle; the fixture keeps the edition assertions independent of it.
    fake("cosign", ["exit 0"]);
    const run = (...args: string[]) => Bun.spawnSync(["sh", script, ...args], {
      env: { ...process.env, SETUPVIBE_INSTALL_DIR: target, SETUPVIBE_CHANNEL: "stable", SETUPVIBE_EDITION: "", SETUPVIBE_INSTALL_DRY_RUN: "", SETUPVIBE_VERSION: "", PATH: bin + ":" + process.env.PATH },
    });
    for (const input of [["windows", "init"], ["--edition", "wsl"], ["server", "auto"], ["omarchy"], ["remote"]]) expect(run(...input).exitCode).toBe(11);
    expect(run("--edition").exitCode).toBe(2);
    expect(run("--edition", "nope").exitCode).toBe(2);
    const installed = run("--edition", "macos", "list", "two words");
    expect(installed.exitCode).toBe(0);
    expect(installed.stdout.toString().trim().split("\n")).toEqual(["macos", "list", "two words"]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
