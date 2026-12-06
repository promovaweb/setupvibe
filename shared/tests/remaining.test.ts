/** Network settings, cache, Docker daemon, encrypted overlay, PM2 autostart, mise lock, inventory bump and SBOM (spec sections 6, 7, 11 and 17). */
import "../../linux/src/edition.ts";
import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import developmentJson from "../../linux/inventory.json";
import serverJson from "../../server/inventory.json";
import type { Inventory, Item } from "../inventory";
import { commandEnv, describeCmd, finalArgv } from "../exec/runner";
import { downloadCacheDir, networkEnv } from "../exec/network";
import { autoPlan, daemonSettings, swarmSteps, type AutoContext } from "../auto/plan";
import { resolveAnswers } from "../auto/answers";
import { selectItems } from "../auto/selection";
import { applyVersion, bumpTool } from "../../scripts/inventory-bump";
import { sbom } from "../../scripts/sbom";
import { fillRepoUrl } from "../../scripts/inventory-health";

const development = developmentJson as Inventory;
const server = serverJson as Inventory;
const item = (inv: Inventory, id: string) => inv.items.find((i) => i.id === id) as Item;

describe("network settings", () => {
  // SPECSFY: SPEC-0004 AC-010 US-004 FR-004
  test("proxy variables get both cases; CA and cache reach every tool", () => {
    const env = networkEnv({ HTTPS_PROXY: "http://proxy:3128", no_proxy: "localhost", SETUPVIBE_CA_FILE: "/etc/ca.pem", SETUPVIBE_CACHE_DIR: "/cache" });
    expect(env.https_proxy).toBe("http://proxy:3128");
    expect(env.NO_PROXY).toBe("localhost");
    expect(env.NODE_EXTRA_CA_CERTS).toBe("/etc/ca.pem");
    expect(env.GIT_SSL_CAINFO).toBe("/etc/ca.pem");
    expect(env.MISE_CACHE_DIR).toBe("/cache/mise");
    expect(env.npm_config_cache).toBe("/cache/npm");
    expect(downloadCacheDir({ SETUPVIBE_CACHE_DIR: "/cache" })).toBe("/cache/downloads");
    expect(networkEnv({})).toEqual({});
  });

  // SPECSFY: SPEC-0004 AC-010 US-004 FR-004
  test("commands, including sudo ones, carry the proxy", () => {
    const previous = process.env.HTTPS_PROXY;
    process.env.HTTPS_PROXY = "http://proxy:3128";
    try {
      expect(commandEnv({ argv: ["apt-get", "update"] }).https_proxy).toBe("http://proxy:3128");
      // Windows has no sudo: the argv is kept as is and the variables reach it through the environment.
      const argv = finalArgv({ argv: ["apt-get", "update"], sudo: true }, false);
      if (process.platform === "win32") expect(argv).toEqual(["apt-get", "update"]);
      else expect(argv).toContain("https_proxy=http://proxy:3128");
    } finally {
      if (previous === undefined) delete process.env.HTTPS_PROXY;
      else process.env.HTTPS_PROXY = previous;
    }
  });
});

function ctx(overrides: Partial<AutoContext> = {}): AutoContext {
  const inventory = overrides.inventory ?? development;
  const system = overrides.system ?? "debian";
  return {
    inventory,
    edition: "linux",
    system,
    arch: "x64",
    distro: { distro: "debian", codename: "trixie" },
    variant: "local",
    user: "deploy",
    userHasKey: true,
    initDone: true,
    memoryGb: 8,
    answers: resolveAnswers({}, {}),
    selection: selectItems({ inventory, system, headless: false, profile: "essencial" }),
    createdNopasswd: false,
    home: "/home/deploy",
    shell: false,
    ...overrides,
  };
}

describe("docker daemon", () => {
  // SPECSFY: SPEC-0004 AC-008 US-003 FR-003
  test("log rotation everywhere, live-restore only on the Linux edition, existing keys kept", () => {
    expect(daemonSettings("linux")).toEqual({ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" }, "live-restore": true });
    expect(daemonSettings("server")["live-restore"]).toBeUndefined();
    const merged = daemonSettings("server", { "data-root": "/srv/docker", "log-opts": { "max-size": "50m" } });
    expect(merged["data-root"]).toBe("/srv/docker");
    expect(merged["log-opts"]).toEqual({ "max-size": "50m", "max-file": "3" });
  });

  // SPECSFY: SPEC-0004 AC-008 US-003 FR-003
  test("a native Docker install adds the daemon step", () => {
    const selection = selectItems({ inventory: server, system: "ubuntu", headless: true });
    const plan = autoPlan(ctx({ inventory: server, edition: "server", system: "ubuntu", selection }));
    expect(plan.steps.find((s) => s.id === "docker-daemon")!.description).toContain("log rotation");
  });
});

describe("swarm and pm2 options", () => {
  // SPECSFY: SPEC-0004 AC-007 US-003 FR-003 NFR-001
  test("--encrypted-network encrypts the overlay network", () => {
    const steps = swarmSteps(resolveAnswers({ manager: true, "encrypted-network": true }, {}));
    expect(describeCmd(steps[1]!.commands[0]!)).toContain("--opt encrypted");
    expect(describeCmd(swarmSteps(resolveAnswers({ manager: true }, {}))[1]!.commands[0]!)).not.toContain("encrypted");
  });

  // SPECSFY: SPEC-0004 AC-009 US-003 FR-003
  test("--pm2-autostart adds the systemd startup step", () => {
    const selection = selectItems({ inventory: development, system: "debian", headless: false, ids: ["pm2"] });
    const on = autoPlan(ctx({ selection, answers: resolveAnswers({ "pm2-autostart": true }, {}) }));
    expect(on.steps.find((s) => s.id === "pm2-autostart")!.commands[1]!.argv.join(" ")).toContain("startup systemd");
    expect(autoPlan(ctx({ selection })).steps.some((s) => s.id === "pm2-autostart")).toBe(false);
  });

  // SPECSFY: SPEC-0004 AC-009 US-003 FR-003
  // SPECSFY: SPEC-0015 AC-004 US-002 FR-002
  test("mise tools are locked once after their installs", () => {
    const plan = autoPlan(ctx());
    const ids = plan.steps.map((s) => s.id);
    expect(ids).toContain("mise-lock");
    expect(ids.indexOf("node")).toBeLessThan(ids.indexOf("mise-lock"));
    const lock = plan.steps.find((s) => s.id === "mise-lock")!.commands;
    expect(lock[0]!.argv.at(-1)!.endsWith(join(".config", "mise", "mise.lock"))).toBe(true);
    expect(describeCmd(lock[1]!)).toMatch(/lock --global --platform (linux|macos|windows)-(x64|arm64)$/);
  });
});

describe("inventory bump", () => {
  // SPECSFY: SPEC-0002 AC-010 US-004 FR-004
  // SPECSFY: SPEC-0015 AC-006 US-002 FR-002 NFR-001
  test("queries exact mise items, keeping series lines", () => {
    expect(bumpTool(item(development, "node"))).toBe("node@24");
    expect(bumpTool(item(development, "go"))).toBe("go");
    expect(bumpTool(item(development, "codex"))).toBe("npm:@openai/codex");
    expect(bumpTool(item(development, "php"))).toBe("php");
    expect(bumpTool(item(development, "spec-kit"))).toBeUndefined();
  });

  // SPECSFY: SPEC-0002 AC-010 US-004 FR-004
  // SPECSFY: SPEC-0015 AC-006 US-002 FR-002 NFR-001
  test("a new version updates the check expectation", () => {
    const next = applyVersion(item(development, "go"), "1.28.0");
    expect(next.version).toBe("1.28.0");
    expect(next.verify.expect).toBe("go1.28.0");
  });
});

describe("sbom and health helpers", () => {
  // SPECSFY: SPEC-0006 AC-009 US-003 FR-003
  test("CycloneDX components for both editions", () => {
    const doc = sbom("2.0.0", [development, server], new Date("2026-11-12T00:00:00Z"));
    expect(doc.bomFormat).toBe("CycloneDX");
    expect(doc.components).toHaveLength(development.items.length + server.items.length);
    expect(doc.components.find((c) => c["bom-ref"] === "linux:node")!.version).toBe(item(development, "node").version);
  });

  // SPECSFY: SPEC-0002 AC-012 US-004 FR-004
  test("repository URLs are filled per distribution", () => {
    expect(fillRepoUrl("https://download.docker.com/linux/{distro}/gpg", "debian", "trixie")).toBe("https://download.docker.com/linux/debian/gpg");
  });
});

describe("windows restart and saved network settings", () => {
  const auto = require("../commands/auto") as typeof import("../commands/auto");
  const net = require("../exec/network") as typeof import("../exec/network");

  // SPECSFY: SPEC-0011 AC-004 US-002 FR-002 NFR-001
  test("a pending restart on Windows comes from the registry", () => {
    expect(auto.rebootRequired("win32", (k) => k.endsWith("RebootPending"))).toBe(true);
    expect(auto.rebootRequired("win32", () => false)).toBe(false);
  });

  // SPECSFY: SPEC-0011 AC-005 US-002 FR-002
  test("Windows resumes through a self-deleting logon task", () => {
    const [step] = auto.windowsRebootSteps(["C:\\Program Files\\setupvibe.exe", "auto", "--profile", "essencial"]);
    const create = step!.commands[0]!.argv;
    expect(create).toContain("ONLOGON");
    expect(create.at(-1)).toContain('"C:\\Program Files\\setupvibe.exe" auto --profile essencial');
    expect(create.at(-1)).toContain(`schtasks /Delete /TN ${auto.WINDOWS_RESUME_TASK} /F`);
    expect(step!.commands[1]!.argv[0]).toBe("shutdown");
  });

  // SPECSFY: SPEC-0004 AC-011 US-004 FR-004
  test("CA and cache fall back to config.json network", () => {
    const keep = { ca: process.env.SETUPVIBE_CA_FILE, cache: process.env.SETUPVIBE_CACHE_DIR, node: process.env.NODE_EXTRA_CA_CERTS };
    delete process.env.SETUPVIBE_CA_FILE;
    delete process.env.SETUPVIBE_CACHE_DIR;
    try {
      net.applyNetworkOptions({}, { caFile: "/etc/ca.pem", cacheDir: "/cache" });
      expect(String(process.env.SETUPVIBE_CA_FILE)).toBe("/etc/ca.pem");
      expect(String(process.env.SETUPVIBE_CACHE_DIR)).toBe("/cache");
      net.applyNetworkOptions({ "ca-file": "/opt/ca.pem" }, { caFile: "/etc/ca.pem" });
      expect(String(process.env.SETUPVIBE_CA_FILE)).toBe("/opt/ca.pem");
    } finally {
      for (const [k, v] of [["SETUPVIBE_CA_FILE", keep.ca], ["SETUPVIBE_CACHE_DIR", keep.cache], ["NODE_EXTRA_CA_CERTS", keep.node]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});

describe("inventory bump for release archives", () => {
  const bump = require("../../scripts/inventory-bump") as typeof import("../../scripts/inventory-bump");
  const inv = require("../../linux/inventory.json") as import("../inventory").Inventory;
  const fonts = inv.items.find((i) => i.id === "nerd-fonts")!;

  // SPECSFY: SPEC-0002 AC-011 US-004 FR-004
  test("the repository and URL templates come from the archive entries", () => {
    expect(bump.archiveRepo(fonts)).toBe("ryanoasis/nerd-fonts");
    expect(bump.archiveUrls(fonts).length).toBe(2);
    expect(bump.archiveRepo(inv.items.find((i) => i.id === "go")!)).toBeUndefined();
  });

  // SPECSFY: SPEC-0002 AC-011 US-004 FR-004
  test("a new version replaces every checksum on every system", () => {
    const [a, b] = bump.archiveUrls(fonts);
    const next = bump.applyArchiveVersion(fonts, "9.9.9", { [a!]: "aa", [b!]: "bb" });
    expect(next.version).toBe("9.9.9");
    for (const e of Object.values(next.install)) if (e?.method === "archive") expect(e.files!.map((f) => f.sha256)).toEqual(["aa", "bb"]);
  });
});

describe("coverage minimum", () => {
  const { totals, MINIMUM } = require("../../scripts/coverage-check") as typeof import("../../scripts/coverage-check");
  // SPECSFY: SPEC-0006 AC-001 US-001 FR-001
  test("the All files row is read and compared with the minimum", () => {
    const t = totals("File | % Funcs | % Lines | Uncovered\n---\nAll files                                |   87.80 |   90.36 |\n shared/x.ts | 10 | 20 | 3-4");
    expect(t).toEqual({ functions: 87.8, lines: 90.36 });
    expect(t!.lines >= MINIMUM.lines && t!.functions >= MINIMUM.functions).toBe(true);
    expect(totals("no report")).toBeUndefined();
  });
});
