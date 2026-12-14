/** SPEC-0066: optional .NET SDK item (LTS line) in the linux, remote, server, omarchy, macos and windows editions. */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { edition, type EditionId } from "../core/app/edition.ts";
import { profileItems, resolveInstall, type Inventory, type Item } from "../inventory.ts";
import { itemSteps, verifyCmd, verifyOutputMatches } from "../install/methods.ts";

const inventoryOf = (id: EditionId) => edition(id).inventory as Inventory;
const dotnetOf = (id: EditionId) => inventoryOf(id).items.find((i) => i.id === "dotnet") as Item | undefined;
const argvs = (steps: { commands: { argv: string[]; env?: Record<string, string> }[] }[]) => steps.flatMap((s) => s.commands);
const home = "/home/ana";
const ctx = (id: EditionId) => ({ arch: "x64", inventory: inventoryOf(id), home, distro: { distro: "debian", codename: "trixie" } });

describe("SPEC-0066 item", () => {
  // SPECSFY: SPEC-0066 AC-001 US-001 FR-001
  test("dotnet is optional, in languages, and outside every profile", () => {
    for (const id of ["linux", "remote", "server", "omarchy", "macos", "windows"] as const) {
      const item = dotnetOf(id);
      expect(item, id).toBeDefined();
      expect(item!.default, id).toBe(false);
      expect(item!.category, id).toBe("languages");
      const inventory = inventoryOf(id);
      for (const profile of Object.keys(inventory.profiles ?? {})) expect(profileItems(inventory, profile), `${id}/${profile}`).not.toContain("dotnet");
    }
  });

  // SPECSFY: SPEC-0066 AC-001 US-001 FR-001 NFR-001
  test("the pinned version is the newest SDK of the LTS line 10.0", () => {
    for (const id of ["linux", "server", "omarchy"] as const) {
      expect(dotnetOf(id)!.version, id).toMatch(/^10\.0\.\d+$/);
      expect(dotnetOf(id)!.version, id).toBe(dotnetOf("linux")!.version);
    }
  });

  // SPECSFY: SPEC-0066 AC-001 US-001 FR-001 FR-002
  test("remote installs it with mise on Debian, Ubuntu and WSL distributions; the wsl edition, a Windows host tool, has no languages", () => {
    const item = dotnetOf("remote")!;
    for (const system of ["debian", "ubuntu", "wsl"] as const) expect(resolveInstall(item, system)?.method, system).toBe("mise");
    expect(dotnetOf("wsl")).toBeUndefined();
  });
});

describe("SPEC-0066 install", () => {
  // SPECSFY: SPEC-0066 AC-002 US-001 FR-002
  test("Linux, macOS, WSL and the Arch family install the pinned SDK with mise", () => {
    const item = dotnetOf("linux")!;
    for (const system of ["debian", "ubuntu", "mint", "zorin", "arch", "macos", "wsl"] as const) {
      const entry = resolveInstall(item, system);
      expect(entry?.method, system).toBe("mise");
      // The only native step is the ICU library (dotnet:system); the SDK itself comes from mise.
      const sdk = argvs(itemSteps(item, system, ctx("linux")).filter((step) => step.id === "dotnet"));
      expect(sdk.some((c) => c.argv.includes("use") && c.argv.includes(`dotnet@${item.version}`)), system).toBe(true);
      expect(sdk.some((c) => c.argv[0] === "apt-get" || c.argv[0] === "pacman"), system).toBe(false);
    }
  });

  // SPECSFY: SPEC-0066 AC-002 US-001 FR-002 NFR-001
  test("Omarchy installs it in SetupVibe's mise directory without touching the global mise", () => {
    const item = dotnetOf("omarchy")!;
    const cmds = argvs(itemSteps(item, "omarchy", ctx("omarchy")));
    expect(cmds[0]!.argv).toEqual(["mise", "install", "--yes", `dotnet@${item.version}`]);
    expect(cmds[0]!.env?.MISE_DATA_DIR).toBe(`${home}/.setupvibe/omarchy/mise`);
  });

  // SPECSFY: SPEC-0066 AC-002 US-001 FR-002
  test("Windows installs the LTS line from WinGet", () => {
    const item = dotnetOf("windows")!;
    expect(resolveInstall(item, "windows")).toMatchObject({ method: "winget", id: "Microsoft.DotNet.SDK.10" });
    expect(item.verify.expect).toBe("10.0.");
  });
});

describe("SPEC-0066 verification", () => {
  // SPECSFY: SPEC-0066 AC-003 US-001 FR-003
  test("check runs dotnet --version and accepts only the pinned SDK", () => {
    const item = dotnetOf("linux")!;
    expect(verifyCmd(item, home, false).argv).toEqual(["sh", "-c", "dotnet --version"]);
    expect(verifyOutputMatches(item, `${item.version}\n`)).toBe(true);
    expect(verifyOutputMatches(item, "8.0.416\n")).toBe(false);
  });

  // SPECSFY: SPEC-0066 AC-003 US-001 FR-003 NFR-001
  test("Omarchy checks the SDK in SetupVibe's dotnet-root", () => {
    const item = dotnetOf("omarchy")!;
    expect(item.verify.command).toContain(".setupvibe/omarchy/mise/dotnet-root/dotnet");
    expect(verifyOutputMatches(item, item.version)).toBe(true);
  });

  // SPECSFY: SPEC-0066 AC-003 US-001 FR-003
  test("Windows accepts any patch of the LTS line, which WinGet updates", () => {
    const item = dotnetOf("windows")!;
    expect(verifyOutputMatches(item, "10.0.406")).toBe(true);
    expect(verifyOutputMatches(item, "9.0.300")).toBe(false);
  });
});

describe("SPEC-0066 ICU", () => {
  // The SDK stops with "Couldn't find a valid ICU package" without libicu:
  // the Debian 13 container showed it with --profile none.
  // SPECSFY: SPEC-0066 AC-002 US-001 FR-002 NFR-001
  test("Debian, Ubuntu and the Arch family get the ICU library before mise installs the SDK", () => {
    const item = dotnetOf("linux")!;
    const debian = argvs(itemSteps(item, "debian", ctx("linux"))).map((c) => c.argv.join(" "));
    expect(debian[0]).toContain("apt-get install");
    expect(debian[0]).toContain("libicu-dev");
    expect(argvs(itemSteps(item, "arch", ctx("linux")))[0]!.argv).toEqual(["pacman", "-S", "--needed", "--noconfirm", "icu"]);
    expect(argvs(itemSteps(dotnetOf("server")!, "ubuntu", ctx("server")))[0]!.argv).toContain("libicu-dev");
    expect(argvs(itemSteps(item, "macos", ctx("linux"))).some((c) => c.argv[0] === "brew")).toBe(false);
  });
});
