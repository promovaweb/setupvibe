/**
 * Tests for SPEC-0084: mandatory Docker Swarm (Linux, Remote, Server) and
 * Portainer deployed as a Docker Swarm stack with DOCKER-USER Tailscale
 * firewall rule, migration from compose/v1, removal and doctor findings.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import development from "../../linux/inventory.json";
import server from "../../server/inventory.json";
import schema from "../inventory.schema.json";
import type { Inventory, Item } from "../inventory";
import { resolveInstall } from "../inventory";
import { resolveAnswers } from "../auto/answers";
import { selectItems } from "../auto/selection";
import { autoPlan, daemonSettings, PORTAINER_TAKEOVER, swarmSteps, type AutoContext } from "../auto/plan";
import { describeCmd } from "../exec/runner";
import { removePlan } from "../ops/inventory-ops";
import { setupvibeFindings } from "../ops/maintenance";
import "../../linux/src/edition";
import { autoCommand } from "../commands/auto";

const devInv = development as Inventory;
const srvInv = server as Inventory;

function makeCtx(overrides: Partial<AutoContext> = {}): AutoContext {
  const inventory = overrides.inventory ?? devInv;
  const system = overrides.system ?? "debian";
  const selection =
    overrides.selection ??
    selectItems({
      inventory,
      system,
      headless: true,
      profile: "none",
      only: ["docker"],
    });
  return {
    inventory,
    edition: overrides.edition ?? "linux",
    system,
    arch: "amd64",
    distro: { distro: "debian", codename: "trixie" },
    variant: "local",
    user: "deploy",
    userHasKey: true,
    initDone: true,
    memoryGb: 8,
    answers: resolveAnswers({}, {}),
    selection,
    createdNopasswd: false,
    home: "/home/deploy",
    shell: false,
    ...overrides,
  };
}

describe("SPEC-0084: AC-001 Swarm on Docker install", () => {
  // SPECSFY: SPEC-0084 AC-001 US-001 FR-001 NFR-001
  test("linux, remote and server plans add swarm-init and swarm-network after docker-daemon", () => {
    for (const [edition, inv, variant] of [
      ["linux", devInv, "local"],
      ["remote", devInv, "remote-headless"],
      ["server", srvInv, "remote-exposed"],
    ] as const) {
      const selection = selectItems({ inventory: inv, system: "debian", headless: true, profile: "none", only: ["docker"] });
      const plan = autoPlan(makeCtx({ inventory: inv, edition, variant, selection }));
      const ids = plan.steps.map((s) => s.id);
      expect(ids, edition).toContain("docker-daemon");
      expect(ids, edition).toContain("swarm-init");
      expect(ids, edition).toContain("swarm-network");
      expect(ids.indexOf("docker-daemon"), edition).toBeLessThan(ids.indexOf("swarm-init"));
      expect(ids.indexOf("swarm-init"), edition).toBeLessThan(ids.indexOf("swarm-network"));

      const initStep = plan.steps.find((s) => s.id === "swarm-init")!;
      expect(initStep.skipIf).toBeDefined();
      expect(describeCmd(initStep.skipIf!)).toContain("Swarm.LocalNodeState");

      const netStep = plan.steps.find((s) => s.id === "swarm-network")!;
      expect(netStep.skipIf).toBeDefined();
      expect(describeCmd(netStep.skipIf!)).toContain("network_swarm_public");
      const netCmd = describeCmd(netStep.commands[0]!);
      expect(netCmd).toContain("--driver overlay");
      expect(netCmd).toContain("--attachable");
      expect(netCmd).toContain("network_swarm_public");
    }
  });

  // SPECSFY: SPEC-0084 AC-001 US-001 FR-001 NFR-001
  test("server --join keeps swarm-join and does not run swarm-init or swarm-network", () => {
    const selection = selectItems({ inventory: srvInv, system: "debian", headless: true, profile: "none", only: ["docker"] });
    const answers = resolveAnswers({ "advertise-addr": "10.0.0.5:2377" }, { SETUPVIBE_SWARM_TOKEN: "SWMTKN-worker-1" });
    const plan = autoPlan(makeCtx({ inventory: srvInv, edition: "server", variant: "remote-exposed", selection, answers }));
    const ids = plan.steps.map((s) => s.id);
    expect(ids).toContain("swarm-join");
    expect(ids).not.toContain("swarm-init");
    expect(ids).not.toContain("swarm-network");
  });

  // SPECSFY: SPEC-0084 AC-001 US-001 FR-001 NFR-001
  test("swarm-init resolves default-route IP for --advertise-addr when omitted and keeps --encrypted-network", () => {
    const steps = swarmSteps(resolveAnswers({ "encrypted-network": true }, {}));
    expect(steps.map((s) => s.id)).toEqual(["swarm-init", "swarm-network"]);
    const initCmd = describeCmd(steps[0]!.commands[0]!);
    expect(initCmd).toContain("docker swarm init");
    expect(initCmd).toContain("--advertise-addr");
    expect(initCmd).toContain("route");
    expect(describeCmd(steps[1]!.commands[0]!)).toContain("--opt encrypted");

    const explicit = swarmSteps(resolveAnswers({ "advertise-addr": "10.0.0.5" }, {}));
    expect(describeCmd(explicit[0]!.commands[0]!)).toBe("sudo docker swarm init --advertise-addr 10.0.0.5");
  });

  // SPECSFY: SPEC-0084 AC-001 US-001 FR-001 NFR-001
  test("daemonSettings omits live-restore on linux, remote and server so dockerd allows Swarm mode", () => {
    expect(daemonSettings("linux")["live-restore"]).toBeUndefined();
    expect(daemonSettings("remote")["live-restore"]).toBeUndefined();
    expect(daemonSettings("server")["live-restore"]).toBeUndefined();
    expect(daemonSettings("linux", { "live-restore": true })["live-restore"]).toBeUndefined();
  });

  // SPECSFY: SPEC-0084 AC-001 US-001 FR-001 NFR-001
  test("auto --manager option remains for compatibility and notes default behavior in help", () => {
    const opt = autoCommand.options?.find((o) => o.name === "--manager");
    expect(opt).toBeDefined();
    expect(opt!.description.toLowerCase()).toMatch(/default|compat/);
  });
});

describe("SPEC-0084: AC-002 Portainer as Docker Swarm stack", () => {
  // SPECSFY: SPEC-0084 AC-002 US-002 FR-002 NFR-001
  test("schema and inventories use method stack for Portainer and mark macOS unsupported", () => {
    expect(schema.$defs.install.properties.method.enum).toContain("stack");
    expect(schema.$defs.install.properties.method.enum).not.toContain("compose");

    const devPortainer = devInv.items.find((i) => i.id === "portainer")!;
    const srvPortainer = srvInv.items.find((i) => i.id === "portainer")!;
    expect(resolveInstall(devPortainer, "debian")?.method).toBe("stack");
    expect(resolveInstall(devPortainer, "ubuntu")?.method).toBe("stack");
    expect(resolveInstall(devPortainer, "macos")?.method).toBe("unsupported");
    expect(resolveInstall(devPortainer, "macos")?.reason).toBeTruthy();
    expect(resolveInstall(srvPortainer, "debian")?.method).toBe("stack");

    expect(devPortainer.verify.command).toContain("portainer_portainer");
    expect(srvPortainer.verify.command).toContain("portainer_portainer");
  });

  // SPECSFY: SPEC-0084 AC-002 US-002 FR-002 NFR-001
  test("portainer step writes stack.yml in Stacksfy pattern and deploys with docker stack deploy (no docker compose)", () => {
    const selection = selectItems({ inventory: devInv, system: "debian", headless: true, profile: "none", only: ["portainer"] });
    const plan = autoPlan(makeCtx({ edition: "linux", variant: "local", selection }));
    const ids = plan.steps.map((s) => s.id);
    expect(ids.indexOf("swarm-network")).toBeLessThan(ids.indexOf("portainer"));

    const step = plan.steps.find((s) => s.id === "portainer")!;
    const allCmds = step.commands.map(describeCmd).join("\n");
    expect(allCmds).not.toContain("docker compose");
    expect(allCmds).toContain("docker stack deploy --detach=true -c /home/deploy/.setupvibe/portainer/stack.yml portainer");

    const writeCmd = step.commands.find((c) => c.argv.includes("/home/deploy/.setupvibe/portainer/stack.yml"))!;
    expect(writeCmd).toBeDefined();
    const yaml = writeCmd.input ?? "";
    expect(yaml).toContain("agent:");
    expect(yaml).toContain(`portainer/agent:${devInv.items.find((i) => i.id === "portainer")!.version}`);
    expect(yaml).toContain("mode: global");
    expect(yaml).toContain("portainer:");
    expect(yaml).toContain("-H tcp://tasks.agent:9001 --tlsskipverify");
    expect(yaml).toContain("node.role == manager");
    expect(yaml).toContain("mode: host");
    expect(yaml).toContain("9443");
    expect(yaml).toContain("portainer_data");
    expect(yaml).toContain("network_swarm_public");
    expect(yaml).not.toContain("traefik.");
  });
});

describe("SPEC-0084: AC-003 Migration from compose and SetupVibe 1", () => {
  // SPECSFY: SPEC-0084 AC-003 US-002 FR-003 NFR-001
  test("PORTAINER_TAKEOVER migrates compose data into empty portainer_data volume, removes old container and compose.yml, keeps old data dir", () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-portainer-mig-"));
    try {
      const bin = join(dir, "bin");
      const calls = join(dir, "calls");
      const composeData = join(dir, "portainer", "data");
      const legacyData = join(dir, "portainer_data");
      const composeFile = join(dir, "portainer", "compose.yml");
      const volumeDir = join(dir, "vol-portainer_data");
      mkdirSync(bin, { recursive: true });
      mkdirSync(composeData, { recursive: true });
      mkdirSync(legacyData, { recursive: true });
      mkdirSync(volumeDir, { recursive: true });
      writeFileSync(join(composeData, "portainer.db"), "compose-v2-data");
      writeFileSync(composeFile, "services:\n  portainer: {}\n");

      const fakeDocker = `#!/bin/sh
printf '%s\\n' "$*" >> "${calls}"
case "$1 $2" in
  "volume inspect") exit 1 ;;
  "volume create") mkdir -p "${volumeDir}"; exit 0 ;;
  "inspect portainer") exit 0 ;;
  "stop portainer") exit 0 ;;
  "rm -f") exit 0 ;;
  "run --rm")
    # Simulate copying /from/. into /to/ only when /to is empty
    if [ -z "$(ls -A "${volumeDir}" 2>/dev/null)" ]; then
      cp -a "${composeData}/." "${volumeDir}/"
    fi
    exit 0 ;;
esac
exit 0
`;
      writeFileSync(join(bin, "docker"), fakeDocker, { mode: 0o755 });

      const r = Bun.spawnSync(["sh", "-c", PORTAINER_TAKEOVER, "sh", composeData, legacyData, composeFile], {
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
        stdout: "pipe",
        stderr: "pipe",
      });
      expect(r.exitCode, r.stderr.toString()).toBe(0);

      const log = readFileSync(calls, "utf8");
      expect(log).toContain("volume create portainer_data");
      expect(log).toContain("stop portainer");
      expect(log).toContain("rm -f portainer");
      expect(log).toContain("portainer_data:/to");
      expect(readFileSync(join(volumeDir, "portainer.db"), "utf8")).toBe("compose-v2-data");
      expect(existsSync(composeFile)).toBe(false);
      // Old data directory stays intact
      expect(readFileSync(join(composeData, "portainer.db"), "utf8")).toBe("compose-v2-data");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("SPEC-0084: AC-004 Tailscale firewall rule on Remote and Server", () => {
  // SPECSFY: SPEC-0084 AC-004 US-003 FR-004 NFR-001
  test("remote and server add portainer:firewall with DOCKER-USER iptables/ip6tables and systemd unit; linux local does not", () => {
    const devSel = selectItems({ inventory: devInv, system: "debian", headless: true, profile: "none", only: ["portainer"] });
    const srvSel = selectItems({ inventory: srvInv, system: "debian", headless: true, profile: "none", only: ["portainer"] });

    const linuxLocal = autoPlan(makeCtx({ edition: "linux", variant: "local", selection: devSel }));
    expect(linuxLocal.steps.find((s) => s.id === "portainer:firewall")).toBeUndefined();

    for (const [edition, inv, sel, variant] of [
      ["remote", devInv, devSel, "remote-headless"],
      ["server", srvInv, srvSel, "remote-exposed"],
    ] as const) {
      const plan = autoPlan(makeCtx({ inventory: inv, edition, variant, selection: sel }));
      const fw = plan.steps.find((s) => s.id === "portainer:firewall")!;
      expect(fw, edition).toBeDefined();
      const unitCmd = fw.commands.find((c) => c.argv.includes("/etc/systemd/system/setupvibe-portainer-firewall.service"))!;
      expect(unitCmd, edition).toBeDefined();
      const unit = unitCmd.input ?? "";
      expect(unit).toContain("After=docker.service");
      expect(unit).toContain("iptables");
      expect(unit).toContain("ip6tables");
      expect(unit).toContain("DOCKER-USER");
      expect(unit).toContain("tailscale0");
      expect(unit).toContain("9443");
      expect(fw.description.toLowerCase()).toMatch(/tailscale|ssh/);
    }
  });
});

describe("SPEC-0084: AC-005 Removal and doctor findings", () => {
  // SPECSFY: SPEC-0084 AC-005 US-002 US-003 FR-005 NFR-001
  test("remove portainer runs docker stack rm portainer, removes firewall rule/unit and keeps volume", () => {
    const portainer = devInv.items.find((i) => i.id === "portainer")!;
    const plan = removePlan([portainer], "debian", { home: "/home/deploy" });
    expect(plan.refused).toEqual([]);
    expect(plan.steps).toHaveLength(1);
    const cmds = plan.steps[0]!.commands.map(describeCmd).join("\n");
    expect(cmds).toContain("docker stack rm portainer");
    expect(cmds).toContain("setupvibe-portainer-firewall.service");
    expect(cmds).toContain("DOCKER-USER");
    expect(cmds).not.toContain("volume rm");
  });

  // SPECSFY: SPEC-0084 AC-005 US-001 US-003 FR-005 NFR-001
  test("doctor reports inactive Swarm with install docker fix and missing 9443 rule on remote/server", () => {
    const findings = setupvibeFindings({
      inventory: srvInv,
      supported: undefined,
      init: { done: true, at: "2026-12-19T00:00:00.000Z", version: "2.0.0-dev.96", system: "debian", prerequisites: ["build-deps", "mise"] },
      selection: [
        { id: "docker", version: "29.0", status: "ok" },
        { id: "portainer", version: "2.45.3", status: "ok" },
      ],
      rcHasBlock: true,
      exists: () => true,
      path: "/home/deploy/.local/bin:/usr/bin",
      home: "/home/deploy",
      swarmInactive: true,
      portainerFirewallMissing: true,
    });
    const swarm = findings.find((f) => f.id === "docker-swarm");
    expect(swarm).toBeDefined();
    expect(swarm!.level).toBe("warn");
    expect(swarm!.fix).toContain("install docker");

    const fw = findings.find((f) => f.id === "portainer-firewall");
    expect(fw).toBeDefined();
    expect(fw!.level).toBe("warn");
    expect(fw!.text).toContain("9443");
  });
});

describe("SPEC-0084: AC-001 Swarm init is not skipped on an inactive node", () => {
  // SPECSFY: SPEC-0084 AC-001 US-001 FR-001 NFR-001
  test("the swarm-init skip check matches only the exact state active", () => {
    const step = swarmSteps({} as Parameters<typeof swarmSteps>[0]).find((s) => s.id === "swarm-init");
    const script = step?.skipIf?.argv.at(-1) ?? "";
    expect(script).toContain("grep -qx active");
    const run = (state: string) =>
      Bun.spawnSync(["sh", "-c", script.replace("docker info --format '{{.Swarm.LocalNodeState}}'", `printf '%s\\n' ${state}`)]).exitCode;
    expect(run("inactive")).not.toBe(0);
    expect(run("pending")).not.toBe(0);
    expect(run("active")).toBe(0);
  });
});
