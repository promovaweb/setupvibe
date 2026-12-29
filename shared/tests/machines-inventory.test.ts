/**
 * Machine Ansible inventory export tests (spec 0119, US-006, FR-006, NFR-001,
 * NFR-003, NFR-005, AC-017..AC-019).
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import "../../main.ts";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context } from "../core/cli/registry.ts";
import { createMachinesActionCommands } from "../commands/machines-actions.ts";
import { addProject } from "../ansible/projects.ts";
import { addMachine, getMachine, setMachineHostFingerprint } from "../machines/store.ts";
import { applyMachinesInventory, planMachinesInventory } from "../machines/actions-inventory.ts";
import {
  blockRealProcesses,
  FakeClock,
  HOST_KEY_B64,
  HOST_KEY_FP,
  setupFakeHome,
  trustInFile,
  type FakeHome,
} from "./machines-fakes.ts";

let fake: FakeHome;
let unblock: () => void;
let projectDir: string;

beforeEach(() => {
  fake = setupFakeHome("sv-machines-inv-");
  unblock = blockRealProcesses();
  projectDir = join(fake.root, "infra");
  mkdirSync(join(projectDir, "inventory", "prod"), { recursive: true });
  writeFileSync(
    join(projectDir, "inventory", "prod", "hosts.yml"),
    `all:\n  children:\n    web:\n      hosts: {}\n`,
    "utf8",
  );
  addProject({ path: projectDir, name: "infra" }, { now: () => new Date("2026-12-29T12:00:00Z") });
});

afterEach(() => {
  unblock();
  fake.restore();
});

function createKeyPair(name = "id_ed25519"): string {
  const priv = join(fake.home, ".ssh", name);
  const pub = `${priv}.pub`;
  writeFileSync(priv, "-----BEGIN OPENSSH PRIVATE KEY-----\nPRIVATE_KEY_SECRET_BODY\n-----END OPENSSH PRIVATE KEY-----\n", { mode: 0o600 });
  writeFileSync(pub, `ssh-ed25519 ${HOST_KEY_B64} dev@staycloud\n`, { mode: 0o644 });
  return priv;
}

function add(name: string, address: string, opts: { user?: string; port?: number; keyPath?: string | null } = {}) {
  addMachine({ name, address, user: opts.user ?? "deploy", port: opts.port ?? 22, keyPath: opts.keyPath ?? null }, { home: fake.home });
  trustInFile(fake, address, opts.port ?? 22);
  setMachineHostFingerprint(name, HOST_KEY_FP, { home: fake.home });
}

function fakeAnsibleDeps(hostsAfter: string[]) {
  return {
    which: (program: string) => (program === "ansible-inventory" ? "/usr/bin/ansible-inventory" : null),
    exec: async () => ({
      code: 0,
      stdout: JSON.stringify({ _meta: { hostvars: Object.fromEntries(hostsAfter.map((h) => [h, {}])) }, all: { children: ["web"] }, web: { hosts: hostsAfter } }),
      stderr: "",
    }),
  };
}

function ctxOf(args: string[], options: Record<string, string | boolean | undefined> = {}): Context {
  return { args, options, json: true, path: ["machines", "ansible-inventory"], stdout: () => {}, stderr: () => {}, interactive: false };
}

describe("machines ansible-inventory (AC-017, AC-018, AC-019)", () => {
  // SPECSFY: SPEC-0119 US-006 FR-006 NFR-003 AC-017
  test("AC-017: previews diff without writing, writes with --yes via applyEdit and saves link, requires --create-group for new group", async () => {
    add("web-1", "203.0.113.10", { user: "deploy", port: 2222 });
    add("web-2", "203.0.113.11", { user: "ubuntu", port: 22 });
    const invFile = join(projectDir, "inventory", "prod", "hosts.yml");
    const before = readFileSync(invFile, "utf8");

    const invCmd = createMachinesActionCommands({
      home: fake.home,
      clock: new FakeClock(),
      ansibleDeps: fakeAnsibleDeps(["web-1", "web-2"]),
    }).find((c) => c.name === "ansible-inventory")!;

    // Without --yes: shows diff and writes nothing
    const preview = await invCmd.run!(ctxOf(["web-1", "web-2"], { project: "infra", environment: "prod", group: "web" }));
    expect((preview.data as any).applied).toBe(false);
    expect((preview.data as any).plan.diff).toContain("web-1");
    expect((preview.data as any).plan.diff).toContain("ansible_host");
    expect((preview.data as any).plan.diff).toContain("ansible_user");
    expect((preview.data as any).plan.diff).toContain("ansible_port");
    expect(readFileSync(invFile, "utf8")).toBe(before);

    // New group without --create-group is refused on apply
    const missingGroupPlan = await planMachinesInventory(
      ["web-1"],
      { project: "infra", environment: "prod", group: "db" },
      { home: fake.home },
    );
    expect(missingGroupPlan.groupMissing).toBe(true);
    await expect(
      applyMachinesInventory(missingGroupPlan, { home: fake.home, ansibleDeps: fakeAnsibleDeps(["web-1"]) }),
    ).rejects.toThrow(AppError);

    // With --yes: writes inventory and links machines
    const applied = await invCmd.run!(ctxOf(["web-1", "web-2"], { project: "infra", environment: "prod", group: "web", yes: true }));
    expect(applied.code ?? ExitCode.SUCCESS).toBe(ExitCode.SUCCESS);
    expect((applied.data as any).applied).toBe(true);
    const after = readFileSync(invFile, "utf8");
    expect(after).toContain("web-1");
    expect(after).toContain("203.0.113.10");
    expect(after).toContain("web-2");
    expect(after).toContain("203.0.113.11");

    const m1 = getMachine("web-1", { home: fake.home })!;
    expect(m1.links.some((l) => l.kind === "ansible" && l.project === "infra" && l.environment === "prod" && l.host === "web-1")).toBe(true);
  });

  // SPECSFY: SPEC-0119 US-006 FR-006 NFR-001 AC-018
  test("AC-018: writes ansible_ssh_private_key_file only with --with-key-path, never writes key content, passwords or StrictHostKeyChecking=no", async () => {
    const privPath = createKeyPair("deploy");
    add("web-1", "203.0.113.10", { keyPath: privPath });

    const planWithout = await planMachinesInventory(
      ["web-1"],
      { project: "infra", environment: "prod", group: "web", withKeyPath: false },
      { home: fake.home },
    );
    expect(planWithout.diff).not.toContain("ansible_ssh_private_key_file");
    expect(planWithout.diff).not.toContain("PRIVATE_KEY_SECRET_BODY");
    expect(planWithout.diff).not.toMatch(/ansible_password|ansible_become_pass|StrictHostKeyChecking/i);

    const planWith = await planMachinesInventory(
      ["web-1"],
      { project: "infra", environment: "prod", group: "web", withKeyPath: true },
      { home: fake.home },
    );
    expect(planWith.diff).toContain("ansible_ssh_private_key_file");
    expect(planWith.diff).toContain(privPath);
    expect(planWith.diff).not.toContain("PRIVATE_KEY_SECRET_BODY");
    expect(planWith.diff).not.toMatch(/ansible_password|ansible_become_pass|StrictHostKeyChecking/i);
  });

  // SPECSFY: SPEC-0119 US-006 FR-006 NFR-005 AC-019
  test("AC-019: handles existing host conflict, links existing host with same address/port, and refuses dynamic inventory", async () => {
    writeFileSync(
      join(projectDir, "inventory", "prod", "hosts.yml"),
      `all:\n  children:\n    web:\n      hosts:\n        web-1:\n          ansible_host: 192.0.2.10\n          ansible_user: deploy\n          ansible_port: 22\n        other-name:\n          ansible_host: 203.0.113.20\n          ansible_user: deploy\n          ansible_port: 22\n`,
      "utf8",
    );
    add("web-1", "203.0.113.10");
    add("web-2", "203.0.113.20");

    // web-1 conflicts with existing host (different address); without --update-existing it is not overwritten
    // web-2 matches other-name by address+port -> links to other-name instead of duplicating
    const plan = await planMachinesInventory(
      ["web-1", "web-2"],
      { project: "infra", environment: "prod", group: "web", updateExisting: false },
      { home: fake.home },
    );
    expect(plan.entries[0]!.status).toBe("conflict");
    expect(plan.entries[1]!.status).toBe("existing-address");
    expect(plan.entries[1]!.linkedHost).toBe("other-name");
    expect(plan.diff).not.toContain("203.0.113.10");

    // With --update-existing, web-1 is updated
    const planUpdate = await planMachinesInventory(
      ["web-1"],
      { project: "infra", environment: "prod", group: "web", updateExisting: true },
      { home: fake.home },
    );
    expect(planUpdate.entries[0]!.status).toBe("update");
    expect(planUpdate.diff).toContain("203.0.113.10");

    // Dynamic inventory script is refused
    const dynDir = join(fake.root, "dyn-infra");
    mkdirSync(join(dynDir, "inventory", "prod"), { recursive: true });
    const dynScript = join(dynDir, "inventory", "prod", "dyn.sh");
    writeFileSync(dynScript, "#!/bin/sh\necho '{}'\n", "utf8");
    chmodSync(dynScript, 0o755);
    addProject({ path: dynDir, name: "dyn-infra" }, { now: () => new Date("2026-12-29T12:00:00Z") });

    let dynErr: unknown;
    try {
      await planMachinesInventory(["web-1"], { project: "dyn-infra", environment: "prod" }, { home: fake.home });
    } catch (e) {
      dynErr = e;
    }
    expect(dynErr).toBeInstanceOf(AppError);
    expect((dynErr as AppError).code).toBe(ExitCode.USAGE);
  });
});
