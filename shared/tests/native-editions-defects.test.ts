/**
 * Spec 0027: defects the native editions (macOS, Windows, WSL) inherited from
 * the time they were built from the Desktop edition. One block per item of
 * Behavior; every block started as a failing reproduction of the defect.
 */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { EDITIONS, withEdition, type EditionId } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { root } from "../core/cli/commands.ts";
import type { Command } from "../core/cli/registry.ts";
import { parse } from "../core/cli/parser.ts";
import { convertValue, definitionOf } from "../core/config/settings.ts";
import { availableScreens } from "../core/tui/screens/index.ts";
import { GLOBAL_KEY_HINTS } from "../core/tui/keys.ts";
import { editionFacts, keyAtoms } from "../docs/coverage.ts";
import type { Inventory } from "../inventory.ts";
import { edition } from "../core/app/edition.ts";
import { serverCommand } from "../commands/mcp-install.ts";
import { selfUninstallSteps, windowsInstallDir } from "../ops/maintenance.ts";
import { elevationArgs, ELEVATION_NOTICE } from "../commands/elevation.ts";
import { registerSetupVibeTools, type CliRun } from "../mcp/tools.ts";

type Handler = (args: Record<string, unknown>) => Promise<{ structuredContent: Record<string, unknown>; isError?: boolean }>;

/** The main MCP registry with a fake server and a recorded CLI. */
function registry(defaultEdition?: EditionId) {
  const handlers: Record<string, Handler> = {};
  const schemas: Record<string, Record<string, z.ZodType>> = {};
  const descriptions: Record<string, string> = {};
  const calls: string[][] = [];
  const server = {
    registerTool: (name: string, def: { description?: string; inputSchema?: Record<string, z.ZodType> }, handler: Handler) => {
      handlers[name] = handler;
      descriptions[name] = def.description ?? "";
      schemas[name] = def.inputSchema ?? {};
    },
    registerResource: () => undefined,
  };
  const catalog = { tools: [] as Array<{ name: string; description: string }>, resources: [] as unknown[] };
  registerSetupVibeTools({ server, catalog, defaultEdition } as never, async (args): Promise<CliRun> => {
    calls.push(args);
    return { exitCode: 0, envelope: { ok: true, data: { steps: [] } } };
  });
  const fields = (tool: string) => Object.keys(schemas[tool] ?? {}).sort();
  return { handlers, schemas, descriptions, calls, fields, names: Object.keys(handlers) };
}

/** Every command of an edition with its path, hidden ones included. */
function walk(id: EditionId): Array<{ path: string[]; command: Command }> {
  const out: Array<{ path: string[]; command: Command }> = [];
  const visit = (commands: readonly Command[], prefix: string[]) => {
    for (const command of commands) {
      const path = [...prefix, command.name];
      out.push({ path, command });
      visit(command.subcommands ?? [], path);
    }
  };
  withEdition(id, () => visit(root.subcommands ?? [], []));
  return out;
}
const commandAt = (id: EditionId, path: string[]) => walk(id).find((c) => c.path.join(" ") === path.join(" "))?.command;
/** Getters of a command (options, examples) read the active edition, so they are read inside it. */
const optionNames = (id: EditionId, path: string[]) => withEdition(id, () => (commandAt(id, path)?.options ?? []).map((o) => o.name));

describe("MCP: generic tools follow the commands and options of the edition", () => {
  // SPECSFY: SPEC-0027 AC-001 US-001 FR-001 NFR-001
  test("WSL registers no generic tool whose command it lacks, and list and check carry only what the commands accept", () => {
    const wsl = registry("wsl");
    for (const name of ["install", "remove", "update", "migrate"]) expect(wsl.names).not.toContain(name);
    expect(wsl.fields("list")).toEqual(["edition"]);
    expect(wsl.fields("check")).toEqual(["edition"]);
    expect(wsl.fields("init")).toEqual(["dry_run", "edition"]);
  });

  // SPECSFY: SPEC-0027 AC-002 US-001 FR-001
  test("init exposes user, ssh_key and nopasswd only where the init command accepts them", () => {
    expect(registry("remote").fields("init")).toEqual(["dry_run", "edition", "nopasswd", "ssh_key", "user"]);
    for (const id of ["macos", "windows", "wsl", "omarchy", "linux", "server"] as const) {
      expect(registry(id).fields("init")).not.toContain("user");
      expect(registry(id).fields("init")).not.toContain("ssh_key");
      expect(registry(id).fields("init")).not.toContain("nopasswd");
    }
    expect(registry("macos").fields("init")).toEqual(["confirm", "dry_run", "edition"]);
    expect(registry("windows").fields("init")).toEqual(["confirm", "dry_run", "edition"]);
  });

  // SPECSFY: SPEC-0027 AC-002 US-001 FR-001
  test("install on Windows only maps what the Windows install declares", () => {
    expect(registry("windows").fields("install")).toEqual(["confirm", "dry_run", "edition", "items"]);
    // Linux keeps the options of its install.
    expect(registry("linux").fields("install")).toEqual(["confirm_security", "dry_run", "edition", "external", "force", "items"]);
  });

  // SPECSFY: SPEC-0027 AC-002 US-001 FR-001
  test("the description of init is in English", () => {
    const { descriptions, schemas } = registry("remote");
    expect(descriptions.init).not.toMatch(/edição|Prepara|conta/);
    expect(schemas.init!.nopasswd!.description).not.toMatch(/criar|conta|senha/);
  });

  // SPECSFY: SPEC-0027 AC-003 US-001 FR-001
  test("without an edition at startup, a call that names an edition without the command or the option is refused before the CLI", async () => {
    const all = registry();
    expect(all.names).toEqual(expect.arrayContaining(["install", "remove", "update", "migrate", "init", "list", "check"]));
    const wsl = await all.handlers.install!({ edition: "wsl", items: ["node"], dry_run: true });
    expect(wsl.structuredContent).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    const user = await all.handlers.init!({ edition: "macos", user: "ana", dry_run: true });
    expect(user.structuredContent).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    const category = await all.handlers.list!({ edition: "wsl", category: "ai" });
    expect(category.structuredContent).toMatchObject({ ok: false, exitCode: ExitCode.USAGE });
    expect(all.calls).toHaveLength(0);
    await all.handlers.init!({ edition: "remote", user: "ana", dry_run: true });
    expect(all.calls.at(-1)).toEqual(["remote", "init", "--user", "ana", "--dry-run"]);
  });
});

describe("Windows: elevation through MCP and the TUI", () => {
  // SPECSFY: SPEC-0027 AC-004 US-002 FR-002
  test("install and init without confirm return the plan with the elevation notice; with confirm they pass --allow-elevation", async () => {
    for (const tool of ["install", "init"] as const) {
      const { handlers, calls } = registry("windows");
      const items = tool === "install" ? { items: ["git"] } : {};
      const plan = await handlers[tool]!({ ...items, dry_run: false, confirm: false });
      expect(calls.at(-1)).toContain("--dry-run");
      expect(calls.at(-1)).not.toContain("--allow-elevation");
      expect(plan.structuredContent).toMatchObject({ ok: true, elevation: ELEVATION_NOTICE });
      await handlers[tool]!({ ...items, dry_run: false, confirm: true });
      expect(calls.at(-1)).toContain("--allow-elevation");
      expect(calls.at(-1)).not.toContain("--dry-run");
      // A dry run never asks for elevation.
      await handlers[tool]!({ ...items, dry_run: true });
      expect(calls.at(-1)).toContain("--dry-run");
      expect(calls.at(-1)).not.toContain("--allow-elevation");
    }
  });

  // SPECSFY: SPEC-0027 AC-004 US-002 FR-002
  test("the TUI adds --allow-elevation to a confirmed action only where the command declares it", () => {
    expect(withEdition("windows", () => elevationArgs(["install"], true))).toEqual(["--allow-elevation"]);
    expect(withEdition("windows", () => elevationArgs(["install"], false))).toEqual([]);
    expect(withEdition("windows", () => elevationArgs(["doctor"], true))).toEqual(["--allow-elevation"]);
    expect(withEdition("linux", () => elevationArgs(["install"], true))).toEqual([]);
    expect(withEdition("linux", () => elevationArgs(["doctor"], true))).toEqual([]);
  });
});

describe("Windows: self uninstall", () => {
  const dir = "C:\\Users\\ana\\AppData\\Local\\Programs\\SetupVibe";
  // SPECSFY: SPEC-0011 AC-012 US-004 FR-004
  // SPECSFY: SPEC-0027 AC-005 US-002 FR-002
  test("the install folder of install.ps1 is found from LOCALAPPDATA", () => {
    expect(windowsInstallDir({ LOCALAPPDATA: "C:\\Users\\ana\\AppData\\Local" }, () => true)).toBe(dir);
    expect(windowsInstallDir({ LOCALAPPDATA: "C:\\Users\\ana\\AppData\\Local" }, () => false)).toBeUndefined();
    expect(windowsInstallDir({}, () => true)).toBeUndefined();
  });

  // SPECSFY: SPEC-0027 AC-005 US-002 FR-002
  test("the plan removes the folder and its PATH entry, and drops the state without rm", () => {
    const steps = selfUninstallSteps({ dataDir: "C:\\Users\\ana\\.setupvibe", binaries: [], keepData: false, user: "ana", sudoersExists: false, windowsInstallDir: dir });
    const folder = steps.find((s) => s.id === "windows-install-dir");
    expect(folder).toBeDefined();
    expect(folder!.commands[0]!.argv[0]).toBe("powershell.exe");
    const script = folder!.commands[0]!.argv.at(-1)!;
    expect(script).toContain("SetEnvironmentVariable('Path'");
    expect(script).toContain("-EncodedCommand");
    const encoded = /-EncodedCommand','([A-Za-z0-9+/=]+)'/.exec(script)![1]!;
    expect(Buffer.from(encoded, "base64").toString("utf16le")).toContain(`Remove-Item -LiteralPath '${dir}' -Recurse -Force`);
    const data = steps.find((s) => s.id === "data")!;
    expect(data.commands).toEqual([]);
    expect(data.action).toBeDefined();
  });
});

describe("Windows: list and the root help", () => {
  // SPECSFY: SPEC-0027 AC-006 US-002 FR-002 NFR-001
  test("list no longer registers --check, which it ignored", () => {
    expect(optionNames("windows", ["list"])).not.toContain("--check");
    for (const id of ["remote", "macos", "omarchy", "linux", "server"] as const) expect(optionNames(id, ["list"])).toContain("--check");
  });

  // SPECSFY: SPEC-0027 AC-006 US-002 FR-002 NFR-001
  test("every example of the root help runs a command, category and item of the edition", () => {
    for (const id of EDITIONS) {
      withEdition(id, () => {
        const inventory = edition(id).inventory as Inventory;
        for (const example of root.examples ?? []) {
          const argv = example.split(/\s+/).slice(1);
          if (!argv.length) continue;
          const parsed = parse(root, argv);
          if (parsed.path[0] === "list" && typeof parsed.options.category === "string") {
            expect({ id, example, ok: inventory.categories.some((c) => c.id === parsed.options.category) }).toEqual({ id, example, ok: true });
          }
          if (parsed.path[0] === "install") {
            for (const item of parsed.args) expect({ id, example, item, ok: inventory.items.some((i) => i.id === item) }).toEqual({ id, example, item, ok: true });
          }
        }
      });
    }
  });
});

describe("WSL: TUI screens and tui.initialTab", () => {
  // SPECSFY: SPEC-0027 AC-007 US-003 FR-003 NFR-001
  test("the screens inherited from the Linux stack leave the WSL TUI; its own screens stay", () => {
    expect(withEdition("wsl", () => availableScreens().map((s) => s.id))).toEqual(["logs", "tailscale", "machine", "about", "wsl", "ansible"]);
    expect(withEdition("windows", () => availableScreens().map((s) => s.id))).toEqual(["inventory", "user", "doctor", "logs", "tailscale", "machine", "about", "wsl"]);
  });

  // SPECSFY: SPEC-0027 AC-008 US-003 FR-003
  test("--tab and tui.initialTab of the WSL edition accept only its tabs", () => {
    const tabs = withEdition("wsl", () => commandAt("wsl", ["tui"])!.options![0]!.argument!.values!);
    expect([...tabs]).toEqual(["overview", "logs", "tailscale", "machine", "about", "wsl", "ansible"]);
    expect(withEdition("wsl", () => definitionOf("tui.initialTab")!.values)).not.toContain("qemu");
    expect(() => withEdition("wsl", () => convertValue("tui.initialTab", "qemu"))).toThrow();
    expect(() => withEdition("wsl", () => convertValue("tui.initialTab", "inventory"))).toThrow();
    expect(withEdition("wsl", () => convertValue("tui.initialTab", "wsl"))).toBe("wsl");
    // The other editions keep the whole list.
    expect(withEdition("linux", () => definitionOf("tui.initialTab")!.values)).toEqual(expect.arrayContaining(["inventory", "wsl", "qemu"]));
  });
});

describe("macOS: auto, init and doctor", () => {
  const swarmAndAccount = ["--manager", "--join", "--advertise-addr", "--encrypted-network", "--user", "--password-stdin", "--ssh-key", "--keep-nopasswd"];
  // SPECSFY: SPEC-0027 AC-009 US-003 FR-003
  test("auto no longer registers the Swarm and account options on macOS", () => {
    const options = optionNames("macos", ["auto"]);
    for (const option of swarmAndAccount) expect(options).not.toContain(option);
    expect(options).toEqual(expect.arrayContaining(["--profile", "--only", "--exclude", "--config", "--plan", "--dry-run"]));
    for (const id of ["remote", "linux", "server", "omarchy"] as const) expect(optionNames(id, ["auto"])).toEqual(expect.arrayContaining(swarmAndAccount));
  });

  // SPECSFY: SPEC-0027 AC-009 US-003 FR-003
  test("the native init and doctor no longer register --yes, which they never read", () => {
    for (const id of ["macos", "windows"] as const) {
      for (const path of [["init"], ["doctor"]]) expect(optionNames(id, path)).not.toContain("--yes");
      expect(withEdition(id, () => commandAt(id, ["init"])!.examples!.join(" "))).not.toContain("--yes");
    }
  });
});

describe("mcp install", () => {
  // SPECSFY: SPEC-0027 AC-010 US-004 FR-004
  test("registers the server with the active edition in the arguments", () => {
    expect(serverCommand(["/usr/local/bin/setupvibe"], "setupvibe", "wsl")).toEqual(["/usr/local/bin/setupvibe", "wsl", "mcp"]);
    expect(serverCommand(["/usr/bin/bun", "/repo/main.ts"], "setupvibe", "macos")).toEqual(["setupvibe", "macos", "mcp"]);
    expect(withEdition("windows", () => serverCommand(["C:\\setupvibe.exe"]))).toEqual(["C:\\setupvibe.exe", "windows", "mcp"]);
  });
});

describe("exit codes", () => {
  /** Commands that skip the startup check of system and account. */
  const exempt = (path: string[]) => ["edition", "completion", "docs"].includes(path[0]!) || (path[0] === "mcp" && path.length === 1);
  const rootless = (id: EditionId, path: string[]) => id === "windows" || id === "wsl" || id === "server" || (id === "remote" && path[0] === "init");

  // SPECSFY: SPEC-0027 AC-011 US-004 FR-004
  test("11 and 12 are declared by every command the startup check can refuse", () => {
    for (const id of EDITIONS) {
      for (const { path, command } of walk(id)) {
        if (exempt(path)) continue;
        const codes = command.exitCodes ?? [];
        expect({ id, path: path.join(" "), has11: codes.includes(ExitCode.UNSUPPORTED_SYSTEM) }).toEqual({ id, path: path.join(" "), has11: true });
        if (!rootless(id, path)) expect({ id, path: path.join(" "), has12: codes.includes(ExitCode.ROOT) }).toEqual({ id, path: path.join(" "), has12: true });
      }
    }
  });

  // SPECSFY: SPEC-0027 AC-011 US-004 FR-004
  test("list of the catalog editions no longer declares 3 and 6", () => {
    for (const id of ["remote", "macos", "omarchy"] as const) {
      const codes = commandAt(id, ["list"])!.exitCodes ?? [];
      expect(codes).not.toContain(ExitCode.CONFIG);
      expect(codes).not.toContain(ExitCode.NOT_FOUND);
      expect(commandAt(id, ["install"])!.exitCodes).toEqual(expect.arrayContaining([ExitCode.CONFIG, ExitCode.NOT_FOUND]));
    }
  });
});

describe("auto --skip-network-check", () => {
  // SPECSFY: SPEC-0027 AC-012 US-004 FR-004
  test("is a documented option, not a hidden one", () => {
    for (const id of ["remote", "macos", "omarchy", "linux", "server"] as const) {
      const option = withEdition(id, () => commandAt(id, ["auto"])!.options!.find((o) => o.name === "--skip-network-check"));
      expect(option).toBeDefined();
      expect(option!.hidden).toBeFalsy();
    }
  });
});

describe("coverage meter", () => {
  // SPECSFY: SPEC-0027 AC-012 US-004 FR-004
  test("the global keys come from the TUI and count once", () => {
    for (const id of EDITIONS) {
      const facts = editionFacts(id);
      const modules = withEdition(id, () => availableScreens().length);
      const expected = [...new Set(GLOBAL_KEY_HINTS(modules, false).map((hint) => hint.key).flatMap(keyAtoms))];
      expect(facts.globalKeys).toEqual(expected);
      for (const screen of facts.screens) for (const key of screen.keys) expect({ id, screen: screen.id, key, global: facts.globalKeys.includes(key) }).toEqual({ id, screen: screen.id, key, global: false });
    }
  });
});
