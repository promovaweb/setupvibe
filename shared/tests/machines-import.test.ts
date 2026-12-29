/**
 * Passive import from ssh-config, Tailscale, Swarm, Ansible and Proxmox,
 * deduplication (FR-004) and selective persistence
 * (spec 0118, US-002: AC-005, AC-006, AC-007, AC-008, AC-009, AC-010).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ExitCode } from "../core/app/exit-codes.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { createMachinesCommand } from "../commands/machines.ts";
import { addMachine, addMachineOrigin, listMachines, setMachineHostFingerprint } from "../machines/store.ts";
import { applyImport, previewImport, type SourcesDeps } from "../machines/sources.ts";
import type { SshRunRequest, SshRunResult } from "../machines/ssh.ts";
import type { Context } from "../core/cli/registry.ts";

let root: string;
let fakeHome: string;
let savedSetupvibeHome: string | undefined;
let savedHome: string | undefined;
let sshCalls: SshRunRequest[];

function makeCtx(args: string[], options: Record<string, string | boolean | undefined> = {}, interactive = false): Context {
  return {
    args,
    options,
    json: true,
    path: ["machines", "import"],
    stdout: () => {},
    stderr: () => {},
    interactive,
  };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "sv-machines-import-"));
  fakeHome = join(root, "home");
  mkdirSync(join(fakeHome, ".ssh"), { recursive: true, mode: 0o700 });
  savedSetupvibeHome = process.env[HOME_VARIABLE];
  savedHome = process.env.HOME;
  process.env[HOME_VARIABLE] = join(root, ".setupvibe");
  process.env.HOME = fakeHome;
  sshCalls = [];
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
  if (savedSetupvibeHome === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = savedSetupvibeHome;
  if (savedHome === undefined) delete process.env.HOME;
  else process.env.HOME = savedHome;
});

describe("machines import", () => {
  // SPECSFY: SPEC-0118 AC-005 US-002 FR-003 NFR-003
  test("AC-005: ssh-config reads Include, ignores wildcards and Match, keeps files read-only, preserves alias", async () => {
    const sshDir = join(fakeHome, ".ssh");
    const confD = join(sshDir, "config.d");
    mkdirSync(confD, { recursive: true });
    const mainConfig = [
      "Include config.d/*.conf",
      "",
      "Host alpha",
      "  HostName 10.0.1.1",
      "  User deploy",
      "  Port 2222",
      "",
      "Host beta gamma",
      "  HostName 10.0.1.2",
      "  User ubuntu",
      "",
      "Host *.internal !bad",
      "  User nobody",
      "",
      "Match exec \"touch /tmp/should-never-run\"",
      "  User attacker",
      "",
      "Host *",
      "  ServerAliveInterval 60",
      "",
    ].join("\n");
    const extraConfig = [
      "Host delta",
      "  HostName 10.0.1.4",
      "  User root",
      "",
    ].join("\n");
    writeFileSync(join(sshDir, "config"), mainConfig, { mode: 0o600 });
    writeFileSync(join(confD, "extra.conf"), extraConfig, { mode: 0o600 });

    const resolved: Record<string, { hostname: string; user: string; port: number; identityfile?: string }> = {
      alpha: { hostname: "10.0.1.1", user: "deploy", port: 2222, identityfile: join(sshDir, "id_ed25519") },
      beta: { hostname: "10.0.1.2", user: "ubuntu", port: 22 },
      gamma: { hostname: "10.0.1.2", user: "ubuntu", port: 22 },
      delta: { hostname: "10.0.1.4", user: "root", port: 22 },
    };
    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      sshCalls.push(req);
      // Only ssh -G is allowed for local config evaluation
      expect(req.argv[0]).toBe("ssh");
      expect(req.argv).toContain("-G");
      const alias = req.argv.at(-1)!;
      const r = resolved[alias]!;
      return {
        code: 0,
        stdout: [
          `hostname ${r.hostname}`,
          `user ${r.user}`,
          `port ${r.port}`,
          ...(r.identityfile ? [`identityfile ${r.identityfile}`] : []),
        ].join("\n"),
        stderr: "",
      };
    };

    const preview = await previewImport("ssh-config", {}, { home: fakeHome, run: fakeRun });
    expect(preview.available).toBe(true);
    expect(preview.candidates.map((c) => c.name).sort()).toEqual(["alpha", "beta", "delta", "gamma"]);
    expect(preview.candidates.find((c) => c.name === "alpha")).toMatchObject({
      address: "10.0.1.1",
      user: "deploy",
      port: 2222,
      sshAlias: "alpha",
    });
    // Nothing persisted by preview
    expect(listMachines({ home: fakeHome })).toHaveLength(0);
    // ~/.ssh/config untouched byte-for-byte
    expect(readFileSync(join(sshDir, "config"), "utf8")).toBe(mainConfig);
    expect(readFileSync(join(confD, "extra.conf"), "utf8")).toBe(extraConfig);
  });

  // SPECSFY: SPEC-0118 AC-006 US-002 US-008 FR-003 FR-004 FR-014
  test("AC-006: tailscale imports via listDevices when present, falls back to local peers, links existing machine", async () => {
    addMachine({ name: "manual-ts", address: "100.64.0.10", user: "deploy" }, { home: fakeHome });

    // With injectable listDevices (spec 0117 hook)
    const withCredDeps: SourcesDeps = {
      home: fakeHome,
      listTailscaleDevices: async () => [
        { id: "node-self", name: "local-box", dnsName: "local-box.tail.ts.net", addresses: ["100.64.0.1", "fd7a::1"], isSelf: true },
        { id: "node-1", name: "api-1", dnsName: "api-1.tail.ts.net", addresses: ["100.64.0.10", "fd7a::10"], isSelf: false },
        { id: "node-2", name: "db-1", dnsName: "db-1.tail.ts.net", addresses: ["100.64.0.20", "fd7a::20"], isSelf: false },
      ],
    };
    const preview1 = await previewImport("tailscale", {}, withCredDeps);
    expect(preview1.available).toBe(true);
    expect(preview1.candidates).toHaveLength(2);
    const existing = preview1.candidates.find((c) => c.originRef === "node-1")!;
    expect(existing.status).toBe("existing");
    expect(existing.matchedMachine).toBe("manual-ts");
    expect(existing.address).toBe("100.64.0.10");

    // Apply only links node-1 to manual-ts without duplicating it
    applyImport(preview1, { all: true }, { home: fakeHome });
    const machines = listMachines({ home: fakeHome });
    expect(machines.map((m) => m.name).sort()).toEqual(["db-1", "manual-ts"]);
    expect(machines.find((m) => m.name === "manual-ts")!.origins.some((o) => o.kind === "tailscale" && o.ref === "node-1")).toBe(true);

    // Without credential: falls back to local tailscale status peers with incomplete warning
    const fallbackDeps: SourcesDeps = {
      home: fakeHome,
      listTailscaleDevices: async () => null,
      collectTailscaleStatus: async () => ({
        installed: true,
        state: "Running",
        version: "1.104.6",
        health: [],
        serve: [],
        self: {
          id: "node-self", name: "local", dnsName: "local.tail.ts.net", ips: ["100.64.0.1"], os: "linux",
          online: true, active: true, relay: "", curAddr: "", rxBytes: 0, txBytes: 0, exitNode: false, exitNodeOption: false, tags: [],
          routes: [], capabilities: [], certDomains: [],
        },
        peers: [
          {
            id: "node-3", name: "worker-1", dnsName: "worker-1.tail.ts.net", ips: ["100.64.0.30"], os: "linux",
            online: true, active: false, relay: "sao", curAddr: "", rxBytes: 0, txBytes: 0, exitNode: false, exitNodeOption: false, tags: [],
          },
        ],
      }),
    };
    const preview2 = await previewImport("tailscale", {}, fallbackDeps);
    expect(preview2.available).toBe(true);
    expect(preview2.candidates.map((c) => c.name)).toEqual(["worker-1"]);
    expect(preview2.warnings.join(" ")).toMatch(/incomplete|local/i);
  });

  // SPECSFY: SPEC-0118 AC-007 US-002 US-008 FR-003 FR-014
  test("AC-007: swarm excludes local node and handles non-manager; ansible reads hosts without decrypting vault", async () => {
    // Swarm manager
    const swarmDeps: SourcesDeps = {
      home: fakeHome,
      listSwarmNodes: async () => ({
        available: true,
        swarm_state: "manager",
        reason: null,
        managers: ["10.0.0.1:2377"],
        summary: { total_nodes: 3, active_nodes: 3, managers: 1, reachable_managers: 1, quorum_needed: 1, has_quorum: true },
        nodes: [
          { id: "n1", short_id: "n1", hostname: "mgr-1", role: "manager", availability: "active", state: "ready", engine_version: "27", addr: "10.0.0.1", leader: true, reachability: "reachable", local: true, version: 1, labels: {}, created_at: null, updated_at: null },
          { id: "n2", short_id: "n2", hostname: "wrk-1", role: "worker", availability: "active", state: "ready", engine_version: "27", addr: "10.0.0.2", leader: false, reachability: null, local: false, version: 1, labels: {}, created_at: null, updated_at: null },
          { id: "n3", short_id: "n3", hostname: "wrk-2", role: "worker", availability: "active", state: "ready", engine_version: "27", addr: "10.0.0.3", leader: false, reachability: null, local: false, version: 1, labels: {}, created_at: null, updated_at: null },
        ],
      }),
    };
    const swarmPreview = await previewImport("swarm", {}, swarmDeps);
    expect(swarmPreview.available).toBe(true);
    expect(swarmPreview.candidates.map((c) => c.name)).toEqual(["wrk-1", "wrk-2"]);
    expect(swarmPreview.candidates[0]).toMatchObject({ address: "10.0.0.2", role: "worker", originRef: "n2" });

    // Non-manager Swarm exits 0 with available: false
    const cmd = createMachinesCommand({
      home: fakeHome,
      listSwarmNodes: async () => ({
        available: false,
        swarm_state: "inactive",
        reason: "Docker is not in a Swarm.",
        managers: [],
        nodes: [],
        summary: { total_nodes: 0, active_nodes: 0, managers: 0, reachable_managers: 0, quorum_needed: 0, has_quorum: false },
      }),
    });
    const importCmd = cmd.subcommands!.find((c) => c.name === "import")!;
    const swarmOff = await importCmd.run!(makeCtx(["swarm"]));
    expect(swarmOff.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect((swarmOff.data as { available: boolean; reason: string }).available).toBe(false);
    expect((swarmOff.data as { reason: string }).reason).toMatch(/Swarm/i);

    // Ansible project with encrypted vault file (must never be decrypted)
    const projDir = join(root, "infra");
    mkdirSync(join(projDir, "inventory", "prod", "group_vars", "all"), { recursive: true });
    writeFileSync(join(projDir, "ansible.cfg"), "[defaults]\ninventory = inventory/prod/hosts.yml\n");
    writeFileSync(
      join(projDir, "inventory", "prod", "hosts.yml"),
      [
        "all:",
        "  hosts:",
        "    app-1:",
        "      ansible_host: 192.0.2.10",
        "      ansible_user: deploy",
        "      ansible_port: 2222",
      ].join("\n"),
    );
    writeFileSync(
      join(projDir, "inventory", "prod", "group_vars", "all", "vault.yml"),
      "$ANSIBLE_VAULT;1.1;AES256\n303132333435\n",
    );

    const ansiblePreview = await previewImport(
      "ansible",
      { project: "infra", environment: "prod" },
      {
        home: fakeHome,
        resolveAnsibleProject: () => ({ name: "infra", path: projDir }),
      },
    );
    expect(ansiblePreview.available).toBe(true);
    expect(ansiblePreview.candidates).toHaveLength(1);
    expect(ansiblePreview.candidates[0]).toMatchObject({
      name: "app-1",
      address: "192.0.2.10",
      user: "deploy",
      port: 2222,
      originRef: "infra/prod/app-1",
    });
  });

  // SPECSFY: SPEC-0118 AC-008 US-002 US-008 FR-003 FR-014 NFR-005
  test("AC-008: proxmox lists VMs and containers without templates, reads agent IP, flags no-address", async () => {
    const proxmoxDeps: SourcesDeps = {
      home: fakeHome,
      listProxmoxGuests: async () => [
        { vmid: 100, name: "vm-agent", type: "vm", node: "pve1", status: "running", template: false, configuredIp: null, agentIp: "10.10.0.100" },
        { vmid: 101, name: "ct-static", type: "lxc", node: "pve1", status: "running", template: false, configuredIp: "10.10.0.101", agentIp: null },
        { vmid: 102, name: "vm-dhcp", type: "vm", node: "pve1", status: "running", template: false, configuredIp: null, agentIp: null },
        { vmid: 9000, name: "tpl-debian", type: "vm", node: "pve1", status: "stopped", template: true, configuredIp: null, agentIp: null },
      ],
    };

    const preview = await previewImport("proxmox", { connection: "lab" }, proxmoxDeps);
    expect(preview.available).toBe(true);
    expect(preview.candidates.map((c) => c.name)).toEqual(["vm-agent", "ct-static", "vm-dhcp"]);
    expect(preview.candidates[0]).toMatchObject({ address: "10.10.0.100", addressSource: "qemu-agent", status: "new", originRef: "lab/pve1/100" });
    expect(preview.candidates[1]).toMatchObject({ address: "10.10.0.101", addressSource: "config", status: "new", originRef: "lab/pve1/101" });
    expect(preview.candidates[2]).toMatchObject({ address: null, status: "no-address" });

    // vm-dhcp cannot be imported without --address, succeeds when --address is supplied
    const applied = applyImport(preview, { pick: ["vm-dhcp"], addresses: { "vm-dhcp": "10.10.0.102" } }, { home: fakeHome });
    expect(applied.added).toEqual(["vm-dhcp"]);
    expect(listMachines({ home: fakeHome })[0]!.address).toBe("10.10.0.102");
  });

  // SPECSFY: SPEC-0118 AC-009 US-002 FR-002 FR-004
  test("AC-009: deduplicates by Tailscale node ID, normalized address+port, and warns on shared SSH fingerprint", async () => {
    addMachine({ name: "web-1", address: "web1.example.com", user: "deploy", port: 22 }, { home: fakeHome });
    setMachineHostFingerprint("web-1", "SHA256:SAMEFINGERPRINT", { home: fakeHome });

    // Case-insensitive + trailing dot hostname match
    const ansiblePreview = await previewImport(
      "ansible",
      { project: "infra", environment: "prod" },
      {
        home: fakeHome,
        readAnsibleHosts: async () => [{ host: "web-1-ans", address: "Web1.Example.com.", user: "deploy", port: 22 }],
      },
    );
    expect(ansiblePreview.candidates[0]!.status).toBe("existing");
    expect(ansiblePreview.candidates[0]!.matchedMachine).toBe("web-1");
    applyImport(ansiblePreview, { all: true }, { home: fakeHome });
    expect(listMachines({ home: fakeHome })).toHaveLength(1);
    expect(listMachines({ home: fakeHome })[0]!.origins.some((o) => o.kind === "ansible")).toBe(true);

    // Same Tailscale node ID matches even with different address
    addMachineOrigin("web-1", "tailscale", "ts-node-99", { home: fakeHome });
    const tsPreview = await previewImport("tailscale", {}, {
      home: fakeHome,
      listTailscaleDevices: async () => [{ id: "ts-node-99", name: "web-1-new", dnsName: "web-1.ts.net", addresses: ["100.64.9.9"], isSelf: false }],
    });
    expect(tsPreview.candidates[0]!.status).toBe("existing");
    expect(tsPreview.candidates[0]!.matchedMachine).toBe("web-1");

    // Same SSH fingerprint on different addresses keeps both and warns
    addMachine({ name: "web-clone", address: "198.51.100.20", user: "deploy", port: 22 }, { home: fakeHome });
    setMachineHostFingerprint("web-clone", "SHA256:SAMEFINGERPRINT", { home: fakeHome });
    const all = listMachines({ home: fakeHome });
    expect(all).toHaveLength(2);
    expect(all.find((m) => m.name === "web-1")!.warnings?.join(" ")).toContain("web-clone");
    expect(all.find((m) => m.name === "web-clone")!.warnings?.join(" ")).toContain("web-1");
  });

  // SPECSFY: SPEC-0118 AC-010 US-002 FR-003 FR-004 NFR-002 NFR-003
  test("AC-010: passive import never opens SSH, non-TTY without --pick/--all previews only, --pick saves selected", async () => {
    const fakeRun = async (req: SshRunRequest): Promise<SshRunResult> => {
      sshCalls.push(req);
      return { code: 0, stdout: "", stderr: "" };
    };
    const cmd = createMachinesCommand({
      home: fakeHome,
      run: fakeRun,
      listSwarmNodes: async () => ({
        available: true,
        swarm_state: "manager",
        reason: null,
        managers: ["10.0.0.1:2377"],
        summary: { total_nodes: 3, active_nodes: 3, managers: 1, reachable_managers: 1, quorum_needed: 1, has_quorum: true },
        nodes: [
          { id: "n1", short_id: "n1", hostname: "web-1", role: "worker", availability: "active", state: "ready", engine_version: "27", addr: "10.0.0.11", leader: false, reachability: null, local: false, version: 1, labels: {}, created_at: null, updated_at: null },
          { id: "n2", short_id: "n2", hostname: "web-2", role: "worker", availability: "active", state: "ready", engine_version: "27", addr: "10.0.0.12", leader: false, reachability: null, local: false, version: 1, labels: {}, created_at: null, updated_at: null },
          { id: "n3", short_id: "n3", hostname: "web-3", role: "worker", availability: "active", state: "ready", engine_version: "27", addr: "10.0.0.13", leader: false, reachability: null, local: false, version: 1, labels: {}, created_at: null, updated_at: null },
        ],
      }),
    });
    const importCmd = cmd.subcommands!.find((c) => c.name === "import")!;

    // Non-TTY without --pick/--all shows preview and saves nothing
    const previewRes = await importCmd.run!(makeCtx(["swarm"], {}, false));
    expect(previewRes.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(listMachines({ home: fakeHome })).toHaveLength(0);
    expect(sshCalls).toHaveLength(0);

    // --pick web-1,web-2 --yes saves only those two
    const pickRes = await importCmd.run!(makeCtx(["swarm"], { pick: "web-1,web-2", yes: true }, false));
    expect(pickRes.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect(listMachines({ home: fakeHome }).map((m) => m.name).sort()).toEqual(["web-1", "web-2"]);
    expect((pickRes.data as { added: string[] }).added.sort()).toEqual(["web-1", "web-2"]);
    expect(sshCalls).toHaveLength(0);
  });

  // SPECSFY: SPEC-0118 AC-009 US-002 FR-004
  test("MA1b item 10: import --all deduplicates two candidates pointing to same address+port and skips invalid candidate without aborting", async () => {
    const preview = await previewImport(
      "ansible",
      { project: "infra", environment: "prod" },
      {
        home: fakeHome,
        readAnsibleHosts: async () => [
          { host: "alias-a", address: "203.0.113.50", user: "deploy", port: 22 },
          { host: "alias-b", address: "203.0.113.50", user: "deploy", port: 22 },
          { host: "bad-host", address: "-bad-address", user: "deploy", port: 22 },
          { host: "good-host", address: "203.0.113.51", user: "deploy", port: 22 },
        ],
      },
    );

    const aliasB = preview.candidates.find((c) => c.originalName === "alias-b")!;
    expect(aliasB.status).toBe("existing");
    expect(aliasB.matchedMachine).toBe("alias-a");

    const applied = applyImport(preview, { all: true }, { home: fakeHome });
    expect(applied.added.sort()).toEqual(["alias-a", "good-host"]);
    expect(applied.existing).toEqual(["alias-a"]);
    expect(applied.skipped.some((s) => s.name === "bad-host")).toBe(true);
    expect(listMachines({ home: fakeHome }).map((m) => m.name).sort()).toEqual(["alias-a", "good-host"]);
  });

  // SPECSFY: SPEC-0118 AC-008 US-002 FR-003
  test("MA1b item 11: Proxmox agent IP prefers interface matching VM hardware-address over docker/tailscale interfaces", async () => {
    const { extractProxmoxAgentIp } = require("../machines/sources.ts");
    const agentResponse = {
      result: [
        { name: "lo", "hardware-address": "00:00:00:00:00:00", "ip-addresses": [{ "ip-address-type": "ipv4", "ip-address": "127.0.0.1" }] },
        { name: "docker0", "hardware-address": "02:42:ac:11:00:01", "ip-addresses": [{ "ip-address-type": "ipv4", "ip-address": "172.17.0.1" }] },
        { name: "tailscale0", "hardware-address": "", "ip-addresses": [{ "ip-address-type": "ipv4", "ip-address": "100.64.0.99" }] },
        { name: "ens18", "hardware-address": "BC:24:11:AA:BB:CC", "ip-addresses": [{ "ip-address-type": "ipv4", "ip-address": "10.20.30.40" }] },
      ],
    };
    expect(extractProxmoxAgentIp(agentResponse, ["bc:24:11:aa:bb:cc"])).toBe("10.20.30.40");
  });
});
