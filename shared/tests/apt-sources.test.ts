import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import development from "../../linux/inventory.json";
import type { Inventory } from "../inventory.ts";
import type { Cmd, Runner } from "../exec/runner.ts";
import { aptRepositorySteps } from "../install/methods.ts";
import { findAptConflicts, findExistingAptSource, isManagedAptSource, parseAptSources, readAptSources } from "../install/apt.ts";
import { setupvibeFindings } from "../ops/maintenance.ts";

const temps: string[] = [];
const makeTemp = () => {
  const dir = mkdtempSync(join(tmpdir(), "setupvibe-apt-"));
  temps.push(dir);
  return dir;
};

afterEach(() => {
  while (temps.length) rmSync(temps.pop()!, { recursive: true, force: true });
});

describe("SPEC-0063 APT sources conflict prevention and Doctor detection (#73)", () => {
  // SPECSFY: SPEC-0063 AC-001 US-001 FR-001 NFR-001
  test("readAptSources parses active .list and .sources (DEB822) files with normalized URLs and Signed-By", () => {
    const root = makeTemp();
    const listDir = join(root, "sources.list.d");
    mkdirSync(listDir, { recursive: true });

    writeFileSync(
      join(listDir, "docker.sources"),
      [
        "Types: deb",
        "URIs: https://download.docker.com/linux/debian/",
        "Suites: trixie",
        "Components: stable",
        "Signed-By: /etc/apt/keyrings/docker.asc",
      ].join("\n"),
    );
    writeFileSync(
      join(listDir, "tailscale.list"),
      "deb [signed-by=/usr/share/keyrings/tailscale-archive-keyring.gpg] https://pkgs.tailscale.com/stable/debian/ trixie main\n",
    );

    const entries = readAptSources(root);
    expect(entries.some((e) => e.url === "https://download.docker.com/linux/debian" && e.suite === "trixie" && e.signedBy === "/etc/apt/keyrings/docker.asc")).toBe(true);
    expect(entries.some((e) => e.url === "https://pkgs.tailscale.com/stable/debian" && e.suite === "trixie" && e.signedBy === "/usr/share/keyrings/tailscale-archive-keyring.gpg")).toBe(true);
  });

  // SPECSFY: SPEC-0063 AC-002 US-001 FR-001 NFR-001
  test("parser ignores comments, Enabled: no stanzas and backup extensions like .save", () => {
    const root = makeTemp();
    const listDir = join(root, "sources.list.d");
    mkdirSync(listDir, { recursive: true });

    writeFileSync(
      join(root, "sources.list"),
      "# comment\ndeb http://deb.debian.org/debian trixie main\n# deb https://download.docker.com/linux/debian trixie stable\n",
    );
    writeFileSync(
      join(listDir, "disabled.sources"),
      "Types: deb\nEnabled: no\nURIs: https://disabled.example.com/debian\nSuites: trixie\nComponents: main\nSigned-By: /etc/apt/keyrings/disabled.gpg\n",
    );
    writeFileSync(
      join(listDir, "old.list.save"),
      "deb https://ignored.example.com/debian trixie main\n",
    );

    const entries = readAptSources(root);
    expect(entries.some((e) => e.url === "http://deb.debian.org/debian" && e.suite === "trixie")).toBe(true);
    expect(entries.some((e) => e.url.includes("download.docker.com"))).toBe(false);
    expect(entries.some((e) => e.url.includes("disabled.example.com"))).toBe(false);
    expect(entries.some((e) => e.url.includes("ignored.example.com"))).toBe(false);
  });

  // SPECSFY: SPEC-0063 AC-003 US-001 FR-001 NFR-001
  test("findExistingAptSource matches normalized URL and suite while ignoring ignorePath", () => {
    const entries = parseAptSources([
      {
        path: "/etc/apt/sources.list.d/setupvibe-docker.list",
        content: "deb [signed-by=/etc/apt/keyrings/setupvibe-docker.gpg] https://download.docker.com/linux/debian trixie stable\n",
      },
      {
        path: "/etc/apt/sources.list.d/docker.sources",
        content: "Types: deb\nURIs: https://download.docker.com/linux/debian/\nSuites: trixie\nComponents: stable\nSigned-By: /etc/apt/keyrings/docker.asc\n",
      },
    ]);

    const found = findExistingAptSource(entries, "https://download.docker.com/linux/debian/", "trixie", "/etc/apt/sources.list.d/setupvibe-docker.list");
    expect(found?.path).toBe("/etc/apt/sources.list.d/docker.sources");
    const none = findExistingAptSource(entries, "https://download.docker.com/linux/debian", "bookworm");
    expect(none).toBeUndefined();
  });

  // SPECSFY: SPEC-0063 AC-004 US-001 FR-002 NFR-001
  test("aptRepositorySteps skips writing setupvibe-docker.list when docker.sources already configures the same URL and suite", async () => {
    const root = makeTemp();
    const listDir = join(root, "sources.list.d");
    mkdirSync(listDir, { recursive: true });
    writeFileSync(
      join(listDir, "docker.sources"),
      "Types: deb\nURIs: https://download.docker.com/linux/debian\nSuites: trixie\nComponents: stable\nSigned-By: /etc/apt/keyrings/docker.asc\n",
    );

    const dev = development as Inventory;
    const step = aptRepositorySteps("docker", dev.repositories.docker!, { distro: "debian", codename: "trixie" }, root);
    const calls: Cmd[] = [];
    const runner: Runner = {
      dryRun: false,
      exec: async (cmd) => {
        calls.push(cmd);
        return { code: 0, stdout: "", stderr: "", durationMs: 1 };
      },
    };

    await step.action!(runner);
    expect(calls.some((c) => c.argv.includes("tee"))).toBe(false);
    expect(calls.some((c) => c.argv.includes("gpg"))).toBe(false);
    expect(calls.some((c) => c.argv.includes("rm"))).toBe(false);
  });

  // SPECSFY: SPEC-0063 AC-005 US-001 FR-002 NFR-001
  test("aptRepositorySteps removes only setupvibe-docker.list and runs apt-get update when already conflicting with docker.sources", async () => {
    const root = makeTemp();
    const listDir = join(root, "sources.list.d");
    mkdirSync(listDir, { recursive: true });
    writeFileSync(
      join(listDir, "docker.sources"),
      "Types: deb\nURIs: https://download.docker.com/linux/debian\nSuites: trixie\nComponents: stable\nSigned-By: /etc/apt/keyrings/docker.asc\n",
    );
    writeFileSync(
      join(listDir, "setupvibe-docker.list"),
      "deb [signed-by=/etc/apt/keyrings/setupvibe-docker.gpg] https://download.docker.com/linux/debian trixie stable\n",
    );

    const dev = development as Inventory;
    const step = aptRepositorySteps("docker", dev.repositories.docker!, { distro: "debian", codename: "trixie" }, root);
    const calls: Cmd[] = [];
    const runner: Runner = {
      dryRun: false,
      exec: async (cmd) => {
        calls.push(cmd);
        return { code: 0, stdout: "", stderr: "", durationMs: 1 };
      },
    };

    await step.action!(runner);
    const rmCall = calls.find((c) => c.argv[0] === "rm");
    expect(rmCall?.argv).toEqual(["rm", "-f", "/etc/apt/sources.list.d/setupvibe-docker.list"]);
    expect(calls.some((c) => c.argv[0] === "apt-get" && c.argv[1] === "update")).toBe(true);
    expect(calls.some((c) => c.argv.includes("docker.sources"))).toBe(false);
  });

  // SPECSFY: SPEC-0063 AC-006 US-001 FR-002 NFR-001
  test("aptRepositorySteps writes keyring and setupvibe-docker.list when no external source exists", async () => {
    const root = makeTemp();
    mkdirSync(join(root, "sources.list.d"), { recursive: true });

    const dev = development as Inventory;
    const repo = dev.repositories.docker!;
    const step = aptRepositorySteps("docker", repo, { distro: "debian", codename: "trixie" }, root);
    const calls: Cmd[] = [];
    const runner: Runner = {
      dryRun: false,
      exec: async (cmd) => {
        calls.push(cmd);
        if (cmd.argv[0] === "gpg" && cmd.argv.includes("--show-keys")) {
          return { code: 0, stdout: `fpr:::::::::${repo.fingerprints[0]}:\n`, stderr: "", durationMs: 1 };
        }
        return { code: 0, stdout: "", stderr: "", durationMs: 1 };
      },
    };

    await step.action!(runner);
    expect(calls.some((c) => c.argv[0] === "tee" && c.argv[1] === "/etc/apt/sources.list.d/setupvibe-docker.list")).toBe(true);
    expect(calls.some((c) => c.argv[0] === "apt-get" && c.argv[1] === "update")).toBe(true);
  });

  // SPECSFY: SPEC-0063 AC-007 US-002 FR-003 NFR-001
  test("findAptConflicts detects Signed-By conflicts with setupvibe-*.list and ignores identical keys or external-only pairs", () => {
    const entries = parseAptSources([
      {
        path: "/etc/apt/sources.list.d/docker.sources",
        content: "Types: deb\nURIs: https://download.docker.com/linux/debian/\nSuites: trixie\nComponents: stable\nSigned-By: /etc/apt/keyrings/docker.asc\n",
      },
      {
        path: "/etc/apt/sources.list.d/setupvibe-docker.list",
        content: "deb [signed-by=/etc/apt/keyrings/setupvibe-docker.gpg] https://download.docker.com/linux/debian trixie stable\n",
      },
      {
        path: "/etc/apt/sources.list.d/tailscale.list",
        content: "deb [signed-by=/usr/share/keyrings/tailscale-archive-keyring.gpg] https://pkgs.tailscale.com/stable/debian trixie main\n",
      },
      {
        path: "/etc/apt/sources.list.d/setupvibe-tailscale.list",
        content: "deb [signed-by=/etc/apt/keyrings/setupvibe-tailscale.gpg] https://pkgs.tailscale.com/stable/debian trixie main\n",
      },
      {
        path: "/etc/apt/sources.list.d/same.list",
        content: "deb [signed-by=/etc/apt/keyrings/shared.gpg] https://same.example.com/debian trixie main\n",
      },
      {
        path: "/etc/apt/sources.list.d/setupvibe-same.list",
        content: "deb [signed-by=/etc/apt/keyrings/shared.gpg] https://same.example.com/debian trixie main\n",
      },
    ]);

    const conflicts = findAptConflicts(entries);
    expect(conflicts).toHaveLength(2);
    expect(conflicts.map((c) => c.managedPath).sort()).toEqual([
      "/etc/apt/sources.list.d/setupvibe-docker.list",
      "/etc/apt/sources.list.d/setupvibe-tailscale.list",
    ]);
  });

  // SPECSFY: SPEC-0063 AC-008 US-002 FR-003 NFR-001
  test("setupvibeFindings surfaces safe apt-conflicts fail finding with doctor --fix", () => {
    const conflicts = findAptConflicts(
      parseAptSources([
        {
          path: "/etc/apt/sources.list.d/docker.sources",
          content: "Types: deb\nURIs: https://download.docker.com/linux/debian/\nSuites: trixie\nComponents: stable\nSigned-By: /etc/apt/keyrings/docker.asc\n",
        },
        {
          path: "/etc/apt/sources.list.d/setupvibe-docker.list",
          content: "deb [signed-by=/etc/apt/keyrings/setupvibe-docker.gpg] https://download.docker.com/linux/debian trixie stable\n",
        },
      ]),
    );

    const findings = setupvibeFindings({
      inventory: development as Inventory,
      supported: undefined,
      init: { done: true, at: "2026-12-09", version: "2.0.0-dev.77", system: "debian", prerequisites: [] },
      selection: [],
      rcHasBlock: true,
      path: "/home/u/.local/bin:/usr/bin",
      home: "/home/u",
      exists: () => true,
      aptConflicts: conflicts,
    });
    const aptFinding = findings.find((f) => f.id === "apt-conflicts");
    expect(aptFinding).toBeDefined();
    expect(aptFinding!.level).toBe("fail");
    expect(aptFinding!.safe).toBe(true);
    expect(aptFinding!.fix).toBe("setupvibe doctor --fix");
  });

  // SPECSFY: SPEC-0063 AC-009 US-002 FR-003 NFR-001
  test("isManagedAptSource matches only setupvibe-*.list and never external user files", () => {
    expect(isManagedAptSource("/etc/apt/sources.list.d/setupvibe-docker.list")).toBe(true);
    expect(isManagedAptSource("/etc/apt/sources.list.d/setupvibe-tailscale.list")).toBe(true);
    expect(isManagedAptSource("/etc/apt/sources.list.d/docker.sources")).toBe(false);
    expect(isManagedAptSource("/etc/apt/sources.list.d/tailscale.list")).toBe(false);
    expect(isManagedAptSource("/etc/apt/sources.list")).toBe(false);
    expect(isManagedAptSource("/etc/apt/sources.list.d/setupvibe-docker.list.save")).toBe(false);
  });
});
