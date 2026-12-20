import omarchyJson from "../../omarchy/inventory.json";
/** Testa respostas, seleção, plano, trava e execução de setupvibe auto (seção 9). */
import "../../linux/src/edition.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import developmentJson from "../../linux/inventory.json";
import serverJson from "../../server/inventory.json";
import type { Inventory, Item } from "../inventory";
import { describeCmd, type Cmd, type Runner } from "../exec/runner";
import { readAnswersFile, resolveAnswers } from "../auto/answers";
import { checkItems, isStackItem } from "../auto/check";
import { orderByRequirements, selectItems } from "../auto/selection";
import { autoPlan, daemonSettings, PORTAINER_TAKEOVER, securityApplies, swapSizeGb, swarmSteps, type AutoContext } from "../auto/plan";
import { childArgs, selfArgv } from "../commands/auto";
import { acquireLock, processAlive } from "../state/lock";
import { HOME_VARIABLE } from "../core/config/paths";
import { ExitCode } from "../core/app/exit-codes";

const development = developmentJson as Inventory;
const server = serverJson as Inventory;
const ids = (items: { id: string }[]) => items.map((i) => i.id);

describe("answers", () => {
  // SPECSFY: SPEC-0004 AC-001 US-001 FR-001
  test("options win over variables, variables over the file", () => {
    const a = resolveAnswers({ user: "opt" }, { SETUPVIBE_USER: "env", SETUPVIBE_PROFILE: "remoto" }, { user: "file", profile: "essencial", git: { name: "File Name" } });
    expect(a.user).toBe("opt");
    expect(a.profile).toBe("remoto");
    expect(a.gitName).toBe("File Name");
  });

  // SPECSFY: SPEC-0004 AC-001 US-001 FR-001
  test("lists, flags and secrets", () => {
    const a = resolveAnswers({ exclude: "docker, go", reboot: true }, { SETUPVIBE_KEEP_NOPASSWD: "1", TAILSCALE_AUTHKEY: "tskey-x", GH_TOKEN: "ghp" });
    expect(a.exclude).toEqual(["docker", "go"]);
    expect(a.reboot).toBe(true);
    expect(a.keepNopasswd).toBe(true);
    expect(a.tailscaleAuthKey).toBe("tskey-x");
    expect(a.manager).toBe(false);
  });

  // SPECSFY: SPEC-0004 AC-002 US-001 FR-001 NFR-001
  test("the answers file refuses secrets", () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-answers-"));
    const ok = join(dir, "ok.json");
    const bad = join(dir, "bad.json");
    writeFileSync(ok, JSON.stringify({ user: "deploy", exclude: ["docker"] }));
    writeFileSync(bad, JSON.stringify({ user: "deploy", tailscaleAuthKey: "tskey" }));
    expect(readAnswersFile(ok).exclude).toEqual(["docker"]);
    expect(() => readAnswersFile(bad)).toThrow("must not contain secrets");
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("selection", () => {
  // SPECSFY: SPEC-0004 AC-003 US-001 FR-001
  test("without a profile, everything installable on the system", () => {
    const s = selectItems({ inventory: development, system: "debian", headless: false });
    expect(ids(s.items)).toContain("docker");
    expect(ids(s.items)).toContain("nerd-fonts");
    expect(ids(s.items)).not.toContain("mise");
    expect(s.skipped.find((x) => x.id === "windows-essentials")?.reason).toBe("Windows only.");
  });

  test("profile none (config export) keeps only the items in only, plus their requirements", () => {
    const s = selectItems({ inventory: development, system: "debian", headless: false, profile: "none", only: ["node"] });
    expect(ids(s.items)).toContain("node");
    expect(ids(s.items)).not.toContain("docker");
    expect(ids(s.items).length).toBeLessThan(5);
  });

  // SPECSFY: SPEC-0004 AC-003 US-001 FR-001
  test("headless machines drop GUI items", () => {
    const s = selectItems({ inventory: development, system: "debian", headless: true });
    expect(ids(s.items)).not.toContain("nerd-fonts");
    expect(s.skipped.find((x) => x.id === "nerd-fonts")?.reason).toContain("headless");
  });

  test("headless macOS skips items that require Docker when Docker Desktop is skipped, while keeping preinstalled dependents", () => {
    const dockerDependent: Item = {
      ...development.items.find((i) => i.id === "portainer")!,
      id: "docker-helper",
      install: { macos: { method: "brew", formula: "docker-helper" } },
    };
    const inv: Inventory = { ...development, items: [...development.items, dockerDependent] };
    const s = selectItems({ inventory: inv, system: "macos", headless: true });
    expect(ids(s.items)).not.toContain("docker");
    expect(ids(s.items)).not.toContain("portainer");
    expect(ids(s.items)).not.toContain("docker-helper");
    expect(s.skipped.find((x) => x.id === "docker-helper")?.reason).toContain("requires docker");
    // zsh is preinstalled on macOS, so oh-my-zsh still installs.
    expect(ids(s.items)).toContain("oh-my-zsh");
  });

  test("WSL with Docker Desktop integration keeps Portainer even though docker install is skipped", () => {
    const s = selectItems({ inventory: development, system: "wsl", headless: true, wsl: { systemd: true, dockerDesktop: true } });
    expect(ids(s.items)).not.toContain("docker");
    expect(ids(s.items)).toContain("portainer");
  });

  // SPECSFY: SPEC-0016 AC-007 US-003 FR-003
  test("Omarchy skips what it already ships", () => {
    const s = selectItems({ inventory: omarchyJson as Inventory, system: "omarchy", headless: false });
    for (const id of ["herdr", "starship", "bat", "docker"]) expect(ids(s.items)).not.toContain(id);
    expect(s.skipped.find((x) => x.id === "herdr")?.reason).toBe("already part of omarchy");
  });

  // SPECSFY: SPEC-0004 AC-003 US-001 FR-001
  test("profiles, --only, --exclude and requirements", () => {
    const s = selectItems({ inventory: development, system: "ubuntu", headless: false, profile: "essencial", only: ["composer"], exclude: ["nerd-fonts"] });
    expect(ids(s.items)).toContain("composer");
    expect(ids(s.items)).toContain("php");
    expect(ids(s.items)).not.toContain("nerd-fonts");
    expect(ids(s.items)).toContain("docker");
    expect(ids(s.items)).not.toContain("ruby");
    expect(() => selectItems({ inventory: development, system: "ubuntu", headless: false, only: ["nope"] })).toThrow("Unknown inventory item");
  });

  // SPECSFY: SPEC-0004 AC-003 US-001 FR-001
  test("requirements come first", () => {
    const s = selectItems({ inventory: development, system: "ubuntu", headless: false, profile: "essencial", only: ["rails", "composer"] });
    const order = ids(s.items);
    expect(order.indexOf("ruby")).toBeLessThan(order.indexOf("bundler"));
    expect(order.indexOf("bundler")).toBeLessThan(order.indexOf("rails"));
    expect(order.indexOf("php")).toBeLessThan(order.indexOf("composer"));
  });

  // SPECSFY: SPEC-0004 AC-003 US-001 FR-001
  test("cycles are reported", () => {
    const a = { id: "a", requires: ["b"] } as never;
    const b = { id: "b", requires: ["a"] } as never;
    expect(() => orderByRequirements([a, b], new Map([["a", a], ["b", b]]))).toThrow("cycle");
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
    initDone: false,
    memoryGb: 8,
    answers: resolveAnswers({}, {}),
    selection: selectItems({ inventory, system, headless: false, profile: "essencial" }),
    createdNopasswd: false,
    home: "/home/deploy",
    ...overrides,
  };
}

describe("plan", () => {
  test("o perfil essencial prepara o Chromium compatível com o Playwright em cada sistema", () => {
    for (const inventory of [development, server, omarchyJson as Inventory]) {
      const browser = inventory.items.find((item) => item.id === "playwright-chromium")!;
      for (const system of inventory.systems) {
        const plan = autoPlan(ctx({ inventory, edition: inventory.edition, system, initDone: true }));
        const commands = plan.steps.find((step) => step.id === browser.id)?.commands;
        expect(commands?.some((cmd) => cmd.argv.includes("playwright@" + browser.version))).toBe(true);
        expect(commands?.at(-1)?.argv.at(-1)).toBe("chromium");
        // --with-deps only knows APT; Omarchy and the Arch family (spec 0075) bring the libraries with chromium from pacman, and the Universal Blue desktop images already carry them (spec 0079).
        expect(commands?.at(-1)?.argv.includes("--with-deps")).toBe(!["macos", "windows", "omarchy", "arch", "bluefin"].includes(system));
        expect(commands?.some((cmd) => cmd.argv[0] === "omarchy")).toBe(system === "omarchy");
        expect(commands?.some((cmd) => cmd.argv.join(" ") === "pacman -S --needed --noconfirm chromium")).toBe(system === "arch");
      }
    }
  });

  // SPECSFY: SPEC-0004 AC-004 US-002 FR-002
  test("starts with init when it was not done, and refreshes the index otherwise", () => {
    expect(autoPlan(ctx()).steps.map((s) => s.id).slice(0, 3)).toEqual(["package-index", "build-deps", "mise"]);
    expect(autoPlan(ctx({ initDone: true })).steps.map((s) => s.id).slice(0, 2)).toEqual(["package-index", "sshpass"]);
  });

  // SPECSFY: SPEC-0016 AC-012 US-004 FR-004
  test("security module: always on the server, on exposed Linux machines, or when selected", () => {
    const sel = selectItems({ inventory: development, system: "debian", headless: true, profile: "essencial" });
    expect(securityApplies("server", "local", sel)).toBe(true);
    expect(securityApplies("linux", "remote-exposed", sel)).toBe(true);
    expect(securityApplies("linux", "remote-headless", sel)).toBe(false);
    const remoto = selectItems({ inventory: development, system: "debian", headless: true, profile: "remoto" });
    expect(securityApplies("linux", "remote-headless", remoto)).toBe(true);
    expect(autoPlan(ctx({ variant: "remote-exposed" })).steps.some((s) => s.id === "ufw")).toBe(true);
    expect(autoPlan(ctx()).steps.some((s) => s.id === "ufw")).toBe(false);
  });

  test("remoto adds lingering and a swap file on small machines", () => {
    const selection = selectItems({ inventory: development, system: "debian", headless: true, profile: "remoto" });
    const small = autoPlan(ctx({ selection, memoryGb: 1, variant: "remote-headless" }));
    expect(small.steps.find((s) => s.id === "linger")?.commands.map(describeCmd)).toEqual(["sudo loginctl enable-linger deploy"]);
    expect(small.steps.find((s) => s.id === "swap")?.description).toBe("Create a 2 GB swap file");
    expect(autoPlan(ctx({ selection, memoryGb: 16 })).steps.some((s) => s.id === "swap")).toBe(false);
    expect(swapSizeGb(3)).toBe(4);
  });

  // SPECSFY: SPEC-0004 AC-006 US-002 FR-002 NFR-001
  // SPECSFY: SPEC-0018 AC-009 US-003 FR-003
  test("Git identity, Tailscale login and the temporary sudo rule", () => {
    const selection = selectItems({ inventory: development, system: "debian", headless: false, profile: "essencial", only: ["tailscale"] });
    const plan = autoPlan(ctx({ selection, answers: resolveAnswers({ "git-name": "Ana", "git-email": "ana@example.com" }, { TAILSCALE_AUTHKEY: "tskey-1" }), createdNopasswd: true }));
    const stepIds = plan.steps.map((s) => s.id);
    expect(stepIds).toContain("git-identity");
    const up = plan.steps.find((s) => s.id === "tailscale-up")!;
    expect(describeCmd(up.commands[0]!)).not.toContain("tskey-1");
    expect(stepIds.at(-1)).toBe("sudo-nopasswd-remove");
    const kept = autoPlan(ctx({ createdNopasswd: true, answers: resolveAnswers({ "keep-nopasswd": true }, {}) }));
    expect(kept.steps.some((s) => s.id === "sudo-nopasswd-remove")).toBe(false);
  });

  test("Portainer deploys as a Swarm stack and adds firewall rule on remote machines", () => {
    const selection = selectItems({ inventory: development, system: "debian", headless: true, profile: "essencial", only: ["portainer"] });
    const remotePlan = autoPlan(ctx({ selection, edition: "remote", variant: "remote-exposed" }));
    const remote = remotePlan.steps.find((s) => s.id === "portainer")!;
    expect(remote.commands[1]!.input).toContain("mode: host");
    expect(remotePlan.steps.find((s) => s.id === "portainer:firewall")).toBeDefined();

    const localPlan = autoPlan(ctx({ selection }));
    const local = localPlan.steps.find((s) => s.id === "portainer")!;
    expect(localPlan.steps.find((s) => s.id === "portainer:firewall")).toBeUndefined();
    expect(local.commands[1]!.input).toContain("portainer/portainer-ce:2.45.3");
    expect(local.commands[1]!.input).toContain("portainer/agent:2.45.3");
    // Legacy container is migrated to volume portainer_data before stack deploy.
    expect(local.commands[2]!.argv.slice(0, 3)).toEqual(["sh", "-c", PORTAINER_TAKEOVER]);
    expect(local.commands[2]!.argv.at(-3)).toEndWith("/.setupvibe/portainer/data");
    expect(local.commands[2]!.argv.at(-2)).toEndWith("/.setupvibe/portainer_data");
    expect(local.commands[2]!.argv.at(-1)).toEndWith("/.setupvibe/portainer/compose.yml");
    expect(local.commands[3]!.argv).toContain("deploy");
  });

  describe("Portainer takeover", () => {
    // A fake docker that simulates volume portainer_data, inspect/stop/rm and migration.
    const run = (hasContainer: boolean, opts: { composeData?: boolean; legacy?: boolean; volumeFiles?: string[]; hasComposeFile?: boolean }) => {
      const dir = mkdtempSync(join(tmpdir(), "sv-portainer-"));
      try {
        const bin = join(dir, "bin");
        const composeDir = join(dir, "portainer", "data");
        const legacyDir = join(dir, "portainer_data");
        const composeFile = join(dir, "portainer", "compose.yml");
        const volumeDir = join(dir, "vol-portainer_data");
        mkdirSync(bin, { recursive: true });
        mkdirSync(join(dir, "portainer"), { recursive: true });
        mkdirSync(volumeDir, { recursive: true });
        for (const f of opts.volumeFiles ?? []) writeFileSync(join(volumeDir, f), "existing");
        if (opts.composeData) {
          mkdirSync(composeDir, { recursive: true });
          writeFileSync(join(composeDir, "portainer.db"), "v2-compose");
        }
        if (opts.legacy) {
          mkdirSync(legacyDir, { recursive: true });
          writeFileSync(join(legacyDir, "portainer.db"), "v1");
        }
        if (opts.hasComposeFile) writeFileSync(composeFile, "services:\n  portainer: {}\n");
        const fakeDocker = `#!/bin/sh
echo "$*" >> "${dir}/calls"
case "$1 $2" in
  "volume inspect") exit 0 ;;
  "inspect portainer") [ "${hasContainer ? "1" : ""}" = "1" ] && exit 0 || exit 1 ;;
  "stop portainer"|"rm -f") exit 0 ;;
  "run --rm")
    src=""
    for arg in "$@"; do
      case "$arg" in
        *:/from:ro) src="\${arg%:/from:ro}" ;;
      esac
    done
    if [ -n "$src" ] && [ -z "$(ls -A "${volumeDir}" 2>/dev/null)" ]; then
      cp -a "$src/." "${volumeDir}/"
    fi
    exit 0 ;;
esac
exit 0
`;
        writeFileSync(join(bin, "docker"), fakeDocker, { mode: 0o755 });
        const r = Bun.spawnSync(["sh", "-c", PORTAINER_TAKEOVER, "sh", composeDir, legacyDir, composeFile], {
          env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
        });
        const calls = (() => { try { return readFileSync(join(dir, "calls"), "utf8"); } catch { return ""; } })();
        const db = (() => { try { return readFileSync(join(volumeDir, "portainer.db"), "utf8"); } catch { return null; } })();
        return { code: r.exitCode, calls, db, composeExists: (() => { try { readFileSync(composeFile); return true; } catch { return false; } })() };
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };

    // SPECSFY: SPEC-0012 AC-008 US-003 FR-003
    test("without a portainer container or data, nothing is removed", () => {
      const r = run(false, {});
      expect(r.code).toBe(0);
      expect(r.calls).not.toContain("rm -f");
      expect(r.db).toBeNull();
    });

    // SPECSFY: SPEC-0012 AC-008 US-003 FR-003
    test("the SetupVibe 2 compose container is replaced, its data copied and compose.yml removed", () => {
      const r = run(true, { composeData: true, hasComposeFile: true });
      expect(r.code).toBe(0);
      expect(r.calls).toContain("stop portainer");
      expect(r.calls).toContain("rm -f portainer");
      expect(r.db).toBe("v2-compose");
      expect(r.composeExists).toBe(false);
    });

    // SPECSFY: SPEC-0012 AC-008 US-003 FR-003
    test("the SetupVibe 1 container is replaced and its data copied", () => {
      const r = run(true, { legacy: true });
      expect(r.code).toBe(0);
      expect(r.calls).toContain("stop portainer");
      expect(r.calls).toContain("rm -f portainer");
      expect(r.db).toBe("v1");
    });

    // SPECSFY: SPEC-0012 AC-009 US-003 FR-003
    test("data already in portainer_data volume is never overwritten", () => {
      const r = run(true, { legacy: true, volumeFiles: ["portainer.db"] });
      expect(r.code).toBe(0);
      expect(r.calls).toContain("rm -f portainer");
      expect(r.db).toBe("existing");
    });
  });

  // SPECSFY: SPEC-0004 AC-007 US-003 FR-003 NFR-001
  test("server: Swarm init by default or join, with the token kept out of the argv", () => {
    const init = swarmSteps(resolveAnswers({ manager: true, "advertise-addr": "10.0.0.5" }, {}));
    expect(init.map((s) => s.id)).toEqual(["swarm-init", "swarm-network"]);
    expect(describeCmd(init[0]!.commands[0]!)).toBe("sudo docker swarm init --advertise-addr 10.0.0.5");
    const join = swarmSteps(resolveAnswers({ "advertise-addr": "10.0.0.5:2377" }, { SETUPVIBE_SWARM_TOKEN: "SWMTKN-secret" }));
    expect(describeCmd(join[0]!.commands[0]!)).not.toContain("SWMTKN-secret");
    expect(() => swarmSteps(resolveAnswers({}, { SETUPVIBE_SWARM_TOKEN: "x" }))).toThrow("--advertise-addr");
    expect(swarmSteps(resolveAnswers({}, {})).map((s) => s.id)).toEqual(["swarm-init", "swarm-network"]);
  });

  // SPECSFY: SPEC-0004 AC-007 US-003 FR-003 NFR-001
  // SPECSFY: SPEC-0016 AC-012 US-004 FR-004
  test("the server plan applies security and opens the Swarm ports for a manager", () => {
    const selection = selectItems({ inventory: server, system: "ubuntu", headless: true });
    const plan = autoPlan(ctx({ inventory: server, edition: "server", system: "ubuntu", selection, answers: resolveAnswers({ manager: true }, {}) }));
    const all = plan.steps.flatMap((s) => s.commands.map(describeCmd)).join("\n");
    expect(all).toContain("ufw allow 2377/tcp");
    expect(plan.steps.map((s) => s.id)).toContain("swarm-init");
  });
});

describe("re-run helpers", () => {
  // SPECSFY: SPEC-0004 AC-006 US-002 FR-002 NFR-001
  test("child arguments drop the root-only options", () => {
    expect(childArgs(["auto", "--user", "deploy", "--ssh-key=ssh-ed25519 AAAA", "--profile", "remoto", "--json"])).toEqual(["auto", "--profile", "remoto", "--json"]);
  });

  // SPECSFY: SPEC-0004 AC-006 US-002 FR-002 NFR-001
  test("self argv from source and compiled", () => {
    expect(selfArgv(["bun", "/repo/linux/src/main.ts", "auto"], "/usr/bin/bun")).toEqual(["/usr/bin/bun", "/repo/linux/src/main.ts"]);
    expect(selfArgv(["bun", "/$bunfs/root/setupvibe", "auto"], "/usr/local/bin/setupvibe")).toEqual(["/usr/local/bin/setupvibe"]);
  });
});

describe("lock", () => {
  let dir: string;
  const previous = process.env[HOME_VARIABLE];
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "sv-lock-"));
    process.env[HOME_VARIABLE] = dir;
  });
  afterAll(() => {
    if (previous === undefined) delete process.env[HOME_VARIABLE];
    else process.env[HOME_VARIABLE] = previous;
    rmSync(dir, { recursive: true, force: true });
  });

  // SPECSFY: SPEC-0004 AC-005 US-002 FR-002
  test("a live owner blocks a second run; a dead one is taken over", () => {
    const release = acquireLock();
    expect(release).toBeDefined();
    expect(acquireLock(process.pid + 1_000_000)).toBeUndefined();
    release!();
    writeFileSync(join(dir, "run.lock"), "999999999");
    expect(processAlive(999999999)).toBe(false);
    const again = acquireLock();
    expect(readFileSync(join(dir, "run.lock"), "utf8")).toBe(String(process.pid));
    again!();
  });
});

describe("command", () => {
  const root = join(import.meta.dir, "../..");
  const run = (entry: string, args: string[]) => {
    const p = Bun.spawnSync(["bun", "run", entry, ...args], { cwd: root, env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: join(root, "node_modules", ".tmp-setupvibe-home") }, stdin: "ignore" });
    return { code: p.exitCode, stdout: p.stdout.toString() };
  };

  // SPECSFY: SPEC-0004 AC-004 US-002 FR-002
  test("auto --dry-run lists the whole plan", () => {
    const r = run("linux/src/main.ts", ["auto", "--dry-run", "--json"]);
    expect(r.code).toBe(0);
    const data = JSON.parse(r.stdout).data;
    expect(data.dryRun).toBe(true);
    expect(data.items).toContain("node");
  });

  // SPECSFY: SPEC-0004 AC-004 US-002 FR-002
  test("auto --plan writes the plan to a file", () => {
    const file = join(root, "node_modules", ".tmp-setupvibe-plan.json");
    expect(run("server/src/main.ts", ["auto", "--plan", file, "--manager"]).code).toBe(0);
    expect(JSON.parse(readFileSync(file, "utf8")).steps.map((s: { id: string }) => s.id)).toContain("swarm-init");
  });

  // SPECSFY: SPEC-0004 AC-002 US-001 FR-001 NFR-001
  test("unknown items are a usage error", () => {
    expect(run("linux/src/main.ts", ["auto", "--dry-run", "--only", "nope"]).code).toBe(ExitCode.USAGE);
  });
});

describe("docker and time sync fixes from the container tests", () => {
  // SPECSFY: SPEC-0004 AC-008 US-003 FR-003
  test("the working user joins the docker group after a native Docker install", () => {
    const selection = selectItems({ inventory: server, system: "ubuntu", headless: true });
    const plan = autoPlan(ctx({ inventory: server, edition: "server", system: "ubuntu", selection }));
    const group = plan.steps.find((s) => s.id === "docker-group")!;
    expect(group.commands.map(describeCmd)[0]).toBe("sudo usermod --append --groups docker deploy");
    const ids = plan.steps.map((s) => s.id);
    expect(ids.indexOf("docker")).toBeLessThan(ids.indexOf("docker-group"));
  });

  test("NTP is optional and timesyncd is installed on Debian-family systems", () => {
    const selection = selectItems({ inventory: server, system: "debian", headless: true });
    const plan = autoPlan(ctx({ inventory: server, edition: "server", system: "debian", selection }));
    const time = plan.steps.find((s) => s.id === "time-sync")!;
    expect(time.commands[0]!.optional).toBe(true);
    expect(plan.steps.find((s) => s.id === "security-packages")!.commands.map(describeCmd)[0]).toContain("systemd-timesyncd");
  });
});

describe("remote access and docker on exposed Linux machines", () => {
  const { daemonSettings } = require("../auto/plan") as typeof import("../auto/plan");
  const { finalText } = require("../commands/auto") as typeof import("../commands/auto");
  const { resolveAnswers } = require("../auto/answers") as typeof import("../auto/answers");

  test("a reachable Linux machine publishes container ports on 127.0.0.1", () => {
    expect(daemonSettings("linux", {}, "remote-exposed").ip).toBe("127.0.0.1");
    expect(daemonSettings("linux", {}, "local").ip).toBeUndefined();
    expect(daemonSettings("linux", { ip: "0.0.0.0" }, "remote-headless").ip).toBe("0.0.0.0");
    expect(daemonSettings("server", {}, "remote-exposed").ip).toBeUndefined();
  });

  // SPECSFY: SPEC-0004 AC-009 US-003 FR-003
  test("--tailscale-ssh comes from the option or the environment", () => {
    expect(resolveAnswers({ "tailscale-ssh": true }, {}).tailscaleSsh).toBe(true);
    expect(resolveAnswers({}, { SETUPVIBE_TAILSCALE_SSH: "1" }).tailscaleSsh).toBe(true);
    expect(resolveAnswers({}, {}).tailscaleSsh).toBe(false);
  });

  test("the closing text lists skipped parts and the new shell hint", () => {
    const text = finalText({ failed: 0, log: "/l", skipped: [{ id: "ssh-hardening", reason: "no key" }], shell: true });
    expect(text).toContain("ssh-hardening: no key");
    expect(text).toContain("exec $SHELL -l");
    expect(finalText({ failed: 0, log: "/l", skipped: [], shell: false })).not.toContain("Skipped");
  });
});

test("auto excludes Promovaweb tools unless explicitly requested", () => {
  const inventory: Inventory = { ...development, items: [...development.items, {
    homepage: "https://example.test/catalog-test", versionPolicy: "exact", default: false,
    id: "catalog-test", name: "Catalog test", category: "promovaweb", version: "1.0.0",
    description: { en: "Optional catalog CLI", "pt-BR": "Optional catalog CLI" },
    details: { en: "Optional catalog CLI for the test.", "pt-BR": "CLI opcional do catálogo para o teste." },
    install: { unix: { method: "mise", tool: "npm:@promovaweb/catalog-test@1.0.0" } },
    verify: { command: "catalog-test --version", expect: "1.0.0" },
  }] };
  const input = { inventory, system: "debian" as const, headless: true };
  expect(selectItems(input)).toEqual(selectItems({ ...input, inventory: development }));
  expect(ids(selectItems({ ...input, only: ["catalog-test"] }).items)).toContain("catalog-test");
  expect(ids(selectItems({ ...input, ids: ["catalog-test"] }).items)).toEqual(["catalog-test"]);
});

describe("compose items: plan order and same-session check", () => {
  test("compose items run after docker-group and docker-daemon so the daemon is active and configured", () => {
    const linuxSelection = selectItems({ inventory: development, system: "debian", headless: true, profile: "none", only: ["portainer"] });
    const linuxIds = autoPlan(ctx({ selection: linuxSelection })).steps.map((s) => s.id);
    expect(linuxIds.indexOf("docker")).toBeLessThan(linuxIds.indexOf("docker-group"));
    expect(linuxIds.indexOf("docker-group")).toBeLessThan(linuxIds.indexOf("docker-daemon"));
    expect(linuxIds.indexOf("docker-daemon")).toBeLessThan(linuxIds.indexOf("portainer"));

    const serverSelection = selectItems({ inventory: server, system: "debian", headless: true, profile: "none", only: ["portainer"] });
    const serverIds = autoPlan(ctx({ inventory: server, edition: "server", system: "debian", selection: serverSelection })).steps.map((s) => s.id);
    expect(serverIds.indexOf("docker-group")).toBeLessThan(serverIds.indexOf("docker-daemon"));
    expect(serverIds.indexOf("docker-daemon")).toBeLessThan(serverIds.indexOf("portainer"));
  });

  test("daemonSettings preserves nested-container vfs and containerd-snapshotter keys when merging", () => {
    const preseeded = { features: { "containerd-snapshotter": false }, "storage-driver": "vfs" };
    const linux = daemonSettings("linux", preseeded, "local");
    expect(linux["storage-driver"]).toBe("vfs");
    expect(linux.features).toEqual({ "containerd-snapshotter": false });
    expect(linux["log-driver"]).toBe("json-file");
    expect(linux["live-restore"]).toBeUndefined();

    const srv = daemonSettings("server", preseeded, "remote-exposed");
    expect(srv["storage-driver"]).toBe("vfs");
    expect(srv.features).toEqual({ "containerd-snapshotter": false });
    expect(srv["live-restore"]).toBeUndefined();
  });

  test("checkItems retries any stack item with sudo when the session lacks the docker group yet", async () => {
    const portainer = development.items.find((i) => i.id === "portainer")!;
    const customStack: Item = {
      ...portainer,
      id: "custom-stack",
      name: "Custom Stack",
      verify: { command: "docker service ls --filter name=custom_stack", expect: "running" },
    };
    expect(isStackItem(portainer)).toBe(true);
    expect(isStackItem(customStack)).toBe(true);

    const calls: Cmd[] = [];
    const runner: Runner = {
      dryRun: false,
      async exec(cmd) {
        calls.push(cmd);
        if (!cmd.sudo) {
          return { code: 1, stdout: "", stderr: "permission denied while trying to connect to the docker API at unix:///var/run/docker.sock\n" };
        }
        const script = cmd.argv[cmd.argv.length - 1] ?? "";
        if (script.includes("custom_stack")) return { code: 0, stdout: "running\n", stderr: "" };
        return { code: 0, stdout: `portainer_portainer|portainer/portainer-ce:${portainer.version}|1/1\n`, stderr: "" };
      },
    };

    const results = await checkItems([portainer, customStack], runner, "/home/tester");
    expect(results.map((r) => ({ id: r.id, status: r.status }))).toEqual([
      { id: "portainer", status: "ok" },
      { id: "custom-stack", status: "ok" },
    ]);
    expect(calls.map((c) => Boolean(c.sudo))).toEqual([false, true, false, true]);
  });

  test("checkItems skips sudo when stack verify already succeeds or fails for a non-permission error", async () => {
    const portainer = server.items.find((i) => i.id === "portainer")!;
    const calls: Cmd[] = [];
    const okRunner: Runner = {
      dryRun: false,
      async exec(cmd) {
        calls.push(cmd);
        return { code: 0, stdout: `portainer_portainer|portainer/portainer-ce:${portainer.version}|1/1\n`, stderr: "" };
      },
    };
    expect((await checkItems([portainer], okRunner, "/home/tester"))[0]!.status).toBe("ok");
    expect(calls).toHaveLength(1);
    expect(calls[0]!.sudo).toBeUndefined();

    calls.length = 0;
    const missingRunner: Runner = {
      dryRun: false,
      async exec(cmd) {
        calls.push(cmd);
        return { code: 1, stdout: "", stderr: "Error: No such service: portainer_portainer\n" };
      },
    };
    const missing = await checkItems([portainer], missingRunner, "/home/tester");
    expect(missing[0]!.status).toBe("fail");
    expect(missing[0]!.output).toContain("No such service: portainer_portainer");
    expect(calls).toHaveLength(1);
  });

  test("checkItems keeps docker error from sudo fallback, or original permission error when sudo needs a password", async () => {
    const portainer = development.items.find((i) => i.id === "portainer")!;
    const missingAfterSudo: Runner = {
      dryRun: false,
      async exec(cmd) {
        if (!cmd.sudo) return { code: 1, stdout: "", stderr: "permission denied while trying to connect to the docker API at unix:///var/run/docker.sock\n" };
        return { code: 1, stdout: "", stderr: "Error: No such service: portainer_portainer\n" };
      },
    };
    const r1 = await checkItems([portainer], missingAfterSudo, "/home/tester");
    expect(r1[0]!.status).toBe("fail");
    expect(r1[0]!.output).toContain("No such service: portainer_portainer");

    const passwordNeeded: Runner = {
      dryRun: false,
      async exec(cmd) {
        if (!cmd.sudo) return { code: 1, stdout: "", stderr: "permission denied while trying to connect to the docker API at unix:///var/run/docker.sock\n" };
        return { code: 1, stdout: "", stderr: "sudo: a password is required\n" };
      },
    };
    const r2 = await checkItems([portainer], passwordNeeded, "/home/tester");
    expect(r2[0]!.status).toBe("fail");
    expect(r2[0]!.output).toContain("permission denied");
  });

  test("checkItems never retries non-stack items with sudo on permission denied", async () => {
    const docker = development.items.find((i) => i.id === "docker")!;
    expect(isStackItem(docker)).toBe(false);
    const calls: Cmd[] = [];
    const runner: Runner = {
      dryRun: false,
      async exec(cmd) {
        calls.push(cmd);
        return { code: 1, stdout: "", stderr: "permission denied\n" };
      },
    };
    const res = await checkItems([docker], runner, "/home/tester");
    expect(res[0]!.status).toBe("fail");
    expect(calls).toHaveLength(1);
  });
});
