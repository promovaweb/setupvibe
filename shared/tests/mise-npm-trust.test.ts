import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import developmentInventory from "../../linux/inventory.json" with { type: "json" };
import omarchyInventory from "../../omarchy/inventory.json" with { type: "json" };
import { miseOptionsProblems, type InstallEntry, type Inventory, type Item } from "../inventory.ts";
import { itemSteps, miseToolSpec } from "../install/methods.ts";
import { withEcosystemInventory, toolCatalog } from "../ecosystem/catalog.ts";
import { removePlan } from "../ops/inventory-ops.ts";
import { dryRunner, failureOutput, runSteps } from "../exec/runner.ts";
import { bumpTool } from "../../scripts/inventory-bump.ts";

const HOME = "/home/test";

function makeNpmItem(overrides: Partial<Item> = {}, entryOverrides: Partial<InstallEntry> = {}): Item {
  return {
    id: "specsfy",
    name: "specsfy",
    category: "promovaweb",
    description: { en: "Official specsfy CLI", "pt-BR": "Official specsfy CLI" },
    details: { en: "Specsfy CLI", "pt-BR": "Specsfy CLI" },
    homepage: "https://registry.npmjs.org/@promovaweb/specsfy/0.41.4",
    version: "0.41.4",
    versionPolicy: "exact",
    default: false,
    requires: ["node"],
    install: {
      unix: {
        method: "mise",
        tool: "npm:@promovaweb/specsfy",
        ...entryOverrides,
      },
    },
    verify: { command: "specsfy --version", expect: "0.41.4" },
    ...overrides,
  };
}

describe("SPEC-0069: mise npm trust options and aube diagnostics", () => {
  // SPECSFY: SPEC-0069 AC-001 US-001 FR-001 NFR-001
  test("miseToolSpec builds canonical spec with miseOptions for install, omarchy and remove", () => {
    const entry: InstallEntry = {
      method: "mise",
      tool: "npm:@promovaweb/specsfy",
      miseOptions: {
        allow_low_downloads: true,
        trust_policy_excludes: "@promovaweb/specsfy@{version}",
      },
    };
    const item = makeNpmItem({}, entry);
    const expectedFull =
      "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4";
    const expectedNoVersion =
      "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]";

    expect(miseToolSpec(entry, item)).toBe(expectedFull);
    expect(miseToolSpec(entry, item, { includeVersion: false })).toBe(expectedNoVersion);

    const inventory = developmentInventory as Inventory;
    const debianSteps = itemSteps(item, "debian", { arch: "x64", inventory, home: HOME });
    expect(debianSteps[0]!.commands[0]!.argv).toEqual([
      join(HOME, ".local", "bin", "mise"),
      "use",
      "--global",
      "--yes",
      expectedFull,
    ]);

    const omarchySteps = itemSteps(item, "omarchy", { arch: "x64", inventory: omarchyInventory as Inventory, home: HOME });
    expect(omarchySteps[0]!.commands[0]!.argv).toEqual(["mise", "install", "--yes", expectedFull]);

    const unixRemove = removePlan([item], "debian", { home: HOME });
    expect(unixRemove.steps[0]!.commands[0]!.argv).toEqual([
      join(HOME, ".local", "bin", "mise"),
      "unuse",
      "--global",
      "--yes",
      expectedNoVersion,
    ]);

    const omarchyRemove = removePlan([item], "omarchy", { home: HOME });
    expect(omarchyRemove.steps[0]!.commands[0]!.argv).toEqual(["mise", "uninstall", expectedFull]);
  });

  // SPECSFY: SPEC-0069 AC-002 US-001 FR-001 NFR-001
  test("miseToolSpec supports resolved/latest versions for spec 0061 and preserves plain items", () => {
    const entry: InstallEntry = {
      method: "mise",
      tool: "npm:@promovaweb/specsfy@0.41.4",
      miseOptions: {
        allow_low_downloads: true,
        trust_policy_excludes: "@promovaweb/specsfy@{version}",
      },
    };
    const item = makeNpmItem({}, entry);

    expect(miseToolSpec(entry, item, { version: "0.42.0" })).toBe(
      "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.42.0]@0.42.0",
    );
    expect(miseToolSpec(entry, item, { version: "latest" })).toBe(
      "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy]@latest",
    );

    const plainEntry: InstallEntry = { method: "mise", tool: "npm:@openai/codex" };
    expect(miseToolSpec(plainEntry, { id: "codex", version: "0.167.1" })).toBe("npm:@openai/codex@0.167.1");
    expect(miseToolSpec(plainEntry, { id: "codex", version: "0.167.1" }, { includeVersion: false })).toBe("npm:@openai/codex");
  });

  // SPECSFY: SPEC-0069 AC-003 US-001 FR-001 NFR-001
  test("miseOptionsProblems validates option names and value types", () => {
    expect(
      miseOptionsProblems({
        method: "mise",
        tool: "npm:@promovaweb/specsfy",
        miseOptions: { allow_low_downloads: true, trust_policy_excludes: "@promovaweb/specsfy@{version}" },
      }),
    ).toEqual([]);

    const problems = miseOptionsProblems({
      method: "mise",
      tool: "npm:@promovaweb/specsfy",
      miseOptions: { InvalidKey: true, allow_low_downloads: 123 as unknown as boolean },
    } as unknown as InstallEntry);
    expect(problems.length).toBe(2);
    expect(problems.some((p) => p.includes("InvalidKey"))).toBe(true);
    expect(problems.some((p) => p.includes("allow_low_downloads"))).toBe(true);
  });

  // SPECSFY: SPEC-0069 AC-004 US-001 FR-002 NFR-001
  test("all @promovaweb/* items in ecosystem editions declare miseOptions and omarchy quotes verify spec", () => {
    const cases: Array<[string, Inventory]> = [
      ["remote", { ...(developmentInventory as Inventory), edition: "remote", systems: ["debian"] }],
      ["macos", { ...(developmentInventory as Inventory), edition: "macos", systems: ["macos"] }],
      ["omarchy", omarchyInventory as Inventory],
    ];
    for (const [edition, baseInv] of cases) {
      const enriched = withEcosystemInventory(baseInv);
      const promovaItems = enriched.items.filter((i) => i.category === "promovaweb");
      expect(promovaItems.length).toBe(toolCatalog.length);
      for (const item of promovaItems) {
        const entry = item.install.unix as InstallEntry & { miseOptions?: Record<string, string | boolean> };
        expect(entry?.method).toBe("mise");
        expect(entry?.miseOptions).toEqual({
          allow_low_downloads: true,
          trust_policy_excludes: `@promovaweb/${item.id}@{version}`,
        });
        if (edition === "omarchy") {
          const expectedSpec = `npm:@promovaweb/${item.id}[allow_low_downloads=true,trust_policy_excludes=@promovaweb/${item.id}@${item.version}]@${item.version}`;
          expect(item.verify.command).toContain(`'${expectedSpec}'`);
        }
      }
    }
  });

  // SPECSFY: SPEC-0069 AC-005 US-001 FR-002 NFR-001
  test("install, omarchy verify and removePlan use identical options spec for @promovaweb/specsfy", () => {
    const remoteInv = withEcosystemInventory({ ...(developmentInventory as Inventory), edition: "remote", systems: ["debian"] });
    const specsfyRemote = remoteInv.items.find((i) => i.id === "specsfy")!;
    const expectedFull =
      `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@${specsfyRemote.version}]@${specsfyRemote.version}`;
    const expectedNoVersion =
      `npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@${specsfyRemote.version}]`;

    const installArgv = itemSteps(specsfyRemote, "debian", { arch: "x64", inventory: remoteInv, home: HOME })[0]!.commands[0]!.argv;
    expect(installArgv[installArgv.length - 1]).toBe(expectedFull);

    const removeArgv = removePlan([specsfyRemote], "debian", { home: HOME }).steps[0]!.commands[0]!.argv;
    expect(removeArgv[removeArgv.length - 1]).toBe(expectedNoVersion);

    const omarchyInv = withEcosystemInventory(omarchyInventory as Inventory);
    const specsfyOmarchy = omarchyInv.items.find((i) => i.id === "specsfy")!;
    expect(itemSteps(specsfyOmarchy, "omarchy", { arch: "x64", inventory: omarchyInv, home: HOME })[0]!.commands[0]!.argv).toContain(expectedFull);
    expect(removePlan([specsfyOmarchy], "omarchy", { home: HOME }).steps[0]!.commands[0]!.argv).toContain(expectedFull);
    expect(specsfyOmarchy.verify.command).toContain(`'${expectedFull}'`);
  });

  // SPECSFY: SPEC-0069 AC-006 US-001 FR-002 NFR-001
  test("bumpTool returns bare npm:@promovaweb/<id> without options or version", () => {
    const remoteInv = withEcosystemInventory({ ...(developmentInventory as Inventory), edition: "remote", systems: ["debian"] });
    const specsfy = remoteInv.items.find((i) => i.id === "specsfy")!;
    expect(bumpTool(specsfy)).toBe("npm:@promovaweb/specsfy");

    const inlineOptions = makeNpmItem({}, {
      tool: "npm:@promovaweb/specsfy[allow_low_downloads=true,trust_policy_excludes=@promovaweb/specsfy@0.41.4]@0.41.4",
    });
    expect(bumpTool(inlineOptions)).toBe("npm:@promovaweb/specsfy");
  });

  // SPECSFY: SPEC-0069 AC-007 US-002 FR-003 NFR-001
  test("failureOutput surfaces aube low-downloads cause and help line ahead of generic footer", () => {
    const issueLowDownloads = [
      "mise by @jdx – installing 1 tool",
      "mise ✗ npm:@promovaweb/specsfy@0.41.4  2.1s · failed: aube install failed: refusing to add @promovaweb/specsfy: only 845 weekly downloads (threshold: 1000)",
      "aube install failed: refusing to add @promovaweb/specsfy: only 845 weekly downloads (threshold: 1000)",
      "help: after verifying the package, set `allow_low_downloads = true` on `npm:@promovaweb/specsfy` to approve it",
      "Investigation guide and known exceptions: https://aube.jdx.dev/security#trust-policy",
      "\x1b[31mmise\x1b[0m \x1b[31mERROR\x1b[0m Version: 2026.11.6 linux-x64 (2026-11-10)",
      "\x1b[31mmise\x1b[0m \x1b[31mERROR\x1b[0m Run with --verbose or MISE_VERBOSE=1 for more information",
    ].join("\n");

    const out = failureOutput(issueLowDownloads);
    expect(out).toContain("refusing to add @promovaweb/specsfy: only 845 weekly downloads (threshold: 1000)");
    expect(out).toContain("help: after verifying the package, set `allow_low_downloads = true`");
    expect(out.indexOf("refusing to add")).toBeLessThan(out.indexOf("Investigation guide"));
    expect(out).not.toContain("\x1b[");
  });

  // SPECSFY: SPEC-0069 AC-008 US-002 FR-003 NFR-001
  test("failureOutput surfaces aube trust downgrade cause and trust_policy_excludes guidance", () => {
    const issueTrustDowngrade = [
      "mise by @jdx – installing 1 tool",
      "mise ✗ npm:@promovaweb/inboundfy@1.0.0  4.0s · failed: aube install failed: failed to resolve dependencies",
      "mise ERROR Failed to install npm:@promovaweb/inboundfy@1.0.0: aube install failed: failed to resolve dependencies",
      "  caused by: trust downgrade for @promovaweb/inboundfy@1.0.0 (trustPolicy=no-downgrade): earlier published version 0.6.0 had trusted publisher but this version has no trust evidence",
      "",
      "This is a supply-chain trust failure, not an ordinary version-resolution error.",
      "",
      "Only after review, add the narrowest affected `<package>@<version>` to `trust_policy_excludes` for this tool, e.g.:",
      '  "npm:@promovaweb/inboundfy" = { version = "latest", trust_policy_excludes = ["<package>@<version>"] }',
      "",
      "Investigation guide and known exceptions: https://aube.jdx.dev/security#trust-policy",
      "mise ERROR Version: 2026.11.6 linux-x64 (2026-11-10)",
      "mise ERROR Run with --verbose or MISE_VERBOSE=1 for more information",
    ].join("\n");

    const out = failureOutput(issueTrustDowngrade);
    expect(out).toContain("trust downgrade for @promovaweb/inboundfy@1.0.0 (trustPolicy=no-downgrade)");
    expect(out).toContain("trust_policy_excludes");
    expect(out.indexOf("trust downgrade for")).toBeLessThan(out.indexOf("Investigation guide"));
  });

  // SPECSFY: SPEC-0069 AC-009 US-002 FR-003 NFR-001
  test("runSteps inspects combined stderr and stdout so split mise output keeps the real cause", async () => {
    const runner = dryRunner({
      "mise use --global --yes npm:@promovaweb/specsfy@0.41.4": {
        code: 1,
        stdout: [
          "aube install failed: refusing to add @promovaweb/specsfy: only 845 weekly downloads (threshold: 1000)",
          "help: after verifying the package, set `allow_low_downloads = true` on `npm:@promovaweb/specsfy` to approve it",
        ].join("\n"),
        stderr: [
          "Investigation guide and known exceptions: https://aube.jdx.dev/security#trust-policy",
          "mise ERROR Version: 2026.11.6 linux-x64 (2026-11-10)",
          "mise ERROR Run with --verbose or MISE_VERBOSE=1 for more information",
        ].join("\n"),
      },
    });
    const results = await runSteps(
      [{ id: "specsfy", description: "Install specsfy", commands: [{ argv: ["mise", "use", "--global", "--yes", "npm:@promovaweb/specsfy@0.41.4"] }] }],
      runner,
    );
    expect(results[0]!.status).toBe("fail");
    expect(results[0]!.message).toContain("refusing to add @promovaweb/specsfy");
    expect(results[0]!.message).toContain("allow_low_downloads = true");
  });
});
