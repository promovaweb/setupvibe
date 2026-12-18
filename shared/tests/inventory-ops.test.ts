import omarchyJson from "../../omarchy/inventory.json";
/** list, install, remove and update operations (spec sections 5, 6 and 8). */
import "../../linux/src/edition.ts";
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import developmentJson from "../../linux/inventory.json";
import type { Inventory, Item } from "../inventory";
import { describeCmd } from "../exec/runner";
import { selectItems } from "../auto/selection";
import { itemStatus } from "../commands/inventory";
import {
  dependentsOf,
  dropFromSelection,
  externalInstallStep,
  mergeSelection,
  MISE_TOOL,
  outdatedItems,
  removePlan,
  splitToolSpec,
} from "../ops/inventory-ops";
import { ExitCode } from "../core/app/exit-codes";

const development = developmentJson as Inventory;
const item = (id: string) => development.items.find((i) => i.id === id) as Item;
const HOME = "/home/test";

describe("selection.json helpers", () => {
  // SPECSFY: SPEC-0005 AC-009 US-003 FR-003
  test("merge replaces items with the same id and keeps the list sorted", () => {
    const merged = mergeSelection([{ id: "node", version: "1" }, { id: "bat", version: "1" }], [{ id: "node", version: "2" }, { id: "go", version: "3" }]);
    expect(merged).toEqual([{ id: "bat", version: "1" }, { id: "go", version: "3" }, { id: "node", version: "2" }]);
    expect(dropFromSelection(merged, ["go"]).map((s) => s.id)).toEqual(["bat", "node"]);
  });

  // SPECSFY: SPEC-0005 AC-007 US-003 FR-003
  test("outdated items are those whose inventory version changed", () => {
    const out = outdatedItems([{ id: "node", version: "24.0.0" }, { id: "go", version: item("go").version }], development);
    expect(out.map((o) => [o.item.id, o.from, o.to])).toEqual([["node", "24.0.0", item("node").version]]);
  });

  // SPECSFY: SPEC-0005 AC-005 US-002 FR-002 NFR-001
  test("dependents block removal", () => {
    expect(dependentsOf("php", ["php", "composer", "laravel-installer"], development)).toEqual(["composer"]);
    expect(dependentsOf("go", ["go", "node"], development)).toEqual([]);
  });
});

describe("explicit selection", () => {
  // SPECSFY: SPEC-0005 AC-001 US-001 FR-001
  test("install <items> pulls requirements in order", () => {
    const s = selectItems({ inventory: development, system: "ubuntu", headless: false, ids: ["laravel-installer"] });
    expect(s.items.map((i) => i.id)).toEqual(["php-build-deps", "php", "composer", "laravel-installer"]);
  });
});

describe("remove plan", () => {
  // SPECSFY: SPEC-0005 AC-004 US-002 FR-002
  test("mise, Git, Composer and gem items are removed in the user's space", () => {
    const composerPkg: Item = {
      ...item("laravel-installer"),
      id: "composer-pkg",
      install: { unix: { method: "composer", package: "vendor/tool" } },
    };
    const plan = removePlan([item("go"), item("tpm"), item("laravel-installer"), composerPkg, item("rails")], "ubuntu", { home: HOME });
    const cmds = plan.steps.map((s) => describeCmd(s.commands[0]!));
    expect(cmds[0]).toBe(`${HOME}/.local/bin/mise unuse --global --yes go`);
    expect(cmds[1]).toContain(`rm -rf ${HOME}/.tmux/plugins/tpm`);
    expect(plan.steps[1]!.commands[0]!.argv.length).toBe(3 + Object.keys(item("tpm").plugins!).length);
    expect(cmds[2]).toBe(`${HOME}/.local/bin/mise unuse --global --yes github:laravel/cli-releases`);
    expect(cmds[3]).toBe("composer global remove --no-interaction vendor/tool");
    expect(cmds[4]).toContain("gem uninstall rails");
    expect(plan.refused).toEqual([]);
  });

  // SPECSFY: SPEC-0005 AC-004 US-002 FR-002
  test("scoped npm tools lose only the version", () => {
    const plan = removePlan([item("codex")], "debian", { home: HOME });
    expect(describeCmd(plan.steps[0]!.commands[0]!)).toEndWith("unuse --global --yes npm:@openai/codex");
  });

  // SPECSFY: SPEC-0005 AC-005 US-002 FR-002 NFR-001
  test("system packages need --include-native", () => {
    expect(removePlan([item("docker")], "debian").refused[0]!.reason).toContain("--include-native");
    const native = removePlan([item("docker")], "debian", { includeNative: true });
    expect(describeCmd(native.steps[0]!.commands[0]!)).toStartWith("sudo apt-get remove -y docker-ce");
    const sshpass = (omarchyJson as Inventory).items.find((i) => i.id === "sshpass")!;
    expect(removePlan([sshpass], "omarchy", { includeNative: true }).refused[0]!.reason).toContain("Omarchy owns");
  });

  // SPECSFY: SPEC-0005 AC-005 US-002 FR-002 NFR-001
  test("init items, preinstalled items and vendor installers are refused", () => {
    const plan = removePlan((omarchyJson as Inventory).items.filter((i) => ["mise", "herdr", "claude-code"].includes(i.id)), "omarchy");
    expect(plan.steps).toEqual([]);
    expect(plan.refused.map((r) => r.id)).toEqual(["mise", "claude-code", "herdr"]);
  });
});

describe("apps outside the inventory", () => {
  // SPECSFY: SPEC-0005 AC-002 US-001 FR-001
  test("tool specs", () => {
    expect(splitToolSpec("terraform@1.13.4")).toEqual({ tool: "terraform", version: "1.13.4" });
    expect(splitToolSpec("terraform")).toEqual({ tool: "terraform" });
    expect(splitToolSpec("npm:@scope/pkg@1.0.0")).toEqual({ tool: "npm:@scope/pkg", version: "1.0.0" });
    expect(splitToolSpec("npm:@scope/pkg")).toEqual({ tool: "npm:@scope/pkg" });
    expect(MISE_TOOL.test("aqua:hashicorp/terraform@1.13.4")).toBe(true);
    expect(MISE_TOOL.test("rm -rf /")).toBe(false);
  });

  // SPECSFY: SPEC-0005 AC-002 US-001 FR-001
  test("external installs pin the version", () => {
    expect(describeCmd(externalInstallStep("terraform", "1.13.4", HOME).commands[0]!)).toBe(`${HOME}/.local/bin/mise use --global --yes terraform@1.13.4`);
  });
});

describe("status", () => {
  // SPECSFY: SPEC-0002 AC-005 US-002 FR-002
  test("per system, selection and headless", () => {
    expect(itemStatus((omarchyJson as Inventory).items.find((i) => i.id === "herdr")!, "omarchy", false, [])).toBe("system");
    expect(itemStatus(item("php"), "windows", false, [])).toBe("unavailable");
    expect(itemStatus(item("mise"), "debian", false, [])).toBe("init");
    expect(itemStatus(item("nerd-fonts"), "debian", true, [])).toBe("gui");
    expect(itemStatus(item("go"), "debian", false, [{ id: "go", version: item("go").version }])).toBe("installed");
    expect(itemStatus(item("go"), "debian", false, [{ id: "go", version: "1.0.0" }])).toBe("outdated");
    expect(itemStatus(item("go"), "debian", false, [{ id: "go", version: item("go").version, status: "fail" }])).toBe("failed");
  });
});

describe("commands", () => {
  const root = join(import.meta.dir, "../..");
  const run = (args: string[]) => {
    const p = Bun.spawnSync(["bun", "run", "linux/src/main.ts", ...args], { cwd: root, env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: join(root, "node_modules", ".tmp-setupvibe-ops") }, stdin: "ignore" });
    return { code: p.exitCode, stdout: p.stdout.toString() };
  };

  // SPECSFY: SPEC-0002 AC-004 US-002 FR-002
  test("list --json returns every item with a status", () => {
    const r = run(["list", "--json"]);
    expect(r.code).toBe(0);
    const items = JSON.parse(r.stdout).data.items as { id: string; status: string }[];
    expect(items.length).toBe(development.items.length);
    expect(items.every((i) => i.status)).toBe(true);
  });

  // SPECSFY: SPEC-0005 AC-003 US-001 FR-001 NFR-001
  test("install refuses to run before init", () => {
    expect(run(["install", "go", "--dry-run"]).code).toBe(ExitCode.CONFIG);
  });

  // SPECSFY: SPEC-0005 AC-006 US-002 FR-002
  test("remove asks for --yes when there is no terminal", () => {
    expect(run(["remove", "go"]).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: SPEC-0005 AC-006 US-002 FR-002
  test("remove refuses unknown items", () => {
    expect(run(["remove", "nope", "--yes"]).code).toBe(ExitCode.USAGE);
  });
});
