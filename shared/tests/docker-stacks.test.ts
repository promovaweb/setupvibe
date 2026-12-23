/**
 * Swarm stacks core and CLI tests (spec 0088, FR-001, FR-003, FR-004,
 * FR-006, FR-007, NFR-001, NFR-003): listing, creating, YAML validation,
 * version retention, deploy plan, removal, Portainer notice and file modes.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";

interface FakeSwarmService {
  ID: string;
  Spec: {
    Name: string;
    Labels?: Record<string, string>;
    Mode: { Replicated?: { Replicas: number }; Global?: Record<string, never> };
    TaskTemplate: { ContainerSpec: { Image: string } };
  };
}

interface FakeSwarmTask {
  ID: string;
  ServiceID: string;
  DesiredState: string;
  Status: { State: string };
}

interface FakeSwarmState {
  services: FakeSwarmService[];
  tasks: FakeSwarmTask[];
  networks: Array<{ Id: string; Name: string; Driver: string; Scope: string; Labels?: Record<string, string> }>;
  configs: Array<{ ID: string; Spec: { Name: string; Labels?: Record<string, string> } }>;
  secrets: Array<{ ID: string; Spec: { Name: string; Labels?: Record<string, string> } }>;
}

function startFakeSwarm(socket: string, initial: Partial<FakeSwarmState> = {}) {
  const state: FakeSwarmState = {
    services: initial.services ?? [],
    tasks: initial.tasks ?? [],
    networks: initial.networks ?? [],
    configs: initial.configs ?? [],
    secrets: initial.secrets ?? [],
  };

  function matchLabelFilter(labels: Record<string, string> | undefined, rawFilters: string | null): boolean {
    if (!rawFilters) return true;
    const parsed = JSON.parse(rawFilters) as { label?: string[] };
    if (!parsed.label?.length) return true;
    return parsed.label.every((cond) => {
      const eq = cond.indexOf("=");
      if (eq === -1) return Boolean(labels && cond in labels);
      const k = cond.slice(0, eq);
      const v = cond.slice(eq + 1);
      return labels?.[k] === v;
    });
  }

  const server: Server<undefined> = Bun.serve({
    unix: socket,
    fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      const filters = url.searchParams.get("filters");
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
      if (path === "/services") {
        return Response.json(state.services.filter((s) => matchLabelFilter(s.Spec.Labels, filters)));
      }
      if (path === "/tasks") return Response.json(state.tasks);
      if (path === "/networks") {
        return Response.json(state.networks.filter((n) => matchLabelFilter(n.Labels, filters)));
      }
      if (path === "/configs") {
        return Response.json(state.configs.filter((c) => matchLabelFilter(c.Spec.Labels, filters)));
      }
      if (path === "/secrets") {
        return Response.json(state.secrets.filter((s) => matchLabelFilter(s.Spec.Labels, filters)));
      }
      return Response.json({ message: "not found" }, { status: 404 });
    },
  });

  return { state, stop: () => server.stop(true) };
}

let dir: string;
let homeDir: string;
let engine: ReturnType<typeof startFakeSwarm> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-stacks-"));
  homeDir = join(dir, ".setupvibe");
  process.env[HOME_VARIABLE] = homeDir;
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
});

afterEach(async () => {
  engine?.stop();
  engine = undefined;
  try {
    const mod = await import("../docker/stacks.ts");
    mod.setStackCliRunner?.(undefined);
  } catch {
    // Module does not exist yet during RED phase.
  }
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function find(path: string[]): Command | undefined {
  return withEdition("server", () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function runCmd(path: string[], args: string[] = [], options: Record<string, string | boolean> = {}) {
  const command = find(path);
  if (!command?.run) return { code: -1, data: undefined as any, text: `command ${path.join(" ")} not found`, message: `command ${path.join(" ")} not found` };
  const ctx: Context = { args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const r = (await withEdition("server", () => command.run!(ctx))) as Result;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text, message: "" };
  } catch (err) {
    if (err instanceof AppError) return { code: err.code, data: err.details as any, text: err.message, message: err.message };
    throw err;
  }
}

describe("docker stacks", () => {
  // SPECSFY: AC-001
  test("AC-001 lists stacks with services, running/desired replicas and file origin", async () => {
    mkdirSync(join(homeDir, "portainer"), { recursive: true, mode: 0o700 });
    writeFileSync(join(homeDir, "portainer", "stack.yml"), "services:\n  portainer:\n    image: portainer/portainer-ce:latest\n", { mode: 0o600 });

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "n8n-v3_editor", Labels: { "com.docker.stack.namespace": "n8n-v3" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "n8nio/n8n:3" } } } },
        { ID: "s2", Spec: { Name: "n8n-v3_worker", Labels: { "com.docker.stack.namespace": "n8n-v3" }, Mode: { Replicated: { Replicas: 2 } }, TaskTemplate: { ContainerSpec: { Image: "n8nio/n8n:3" } } } },
        { ID: "s3", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
        { ID: "s4", Spec: { Name: "portainer_portainer", Labels: { "com.docker.stack.namespace": "portainer" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "portainer/portainer-ce:latest" } } } },
      ],
      tasks: [
        { ID: "t1", ServiceID: "s1", DesiredState: "running", Status: { State: "running" } },
        { ID: "t2", ServiceID: "s2", DesiredState: "running", Status: { State: "running" } },
        { ID: "t3", ServiceID: "s2", DesiredState: "running", Status: { State: "starting" } },
        { ID: "t4", ServiceID: "s3", DesiredState: "running", Status: { State: "running" } },
        { ID: "t5", ServiceID: "s4", DesiredState: "running", Status: { State: "running" } },
      ],
    });

    const res = await runCmd(["docker", "stacks"]);
    expect(res.code).toBe(0);
    const stacks = res.data.stacks as Array<{ name: string; services: number; runningReplicas: number; desiredReplicas: number; origin: string }>;
    expect(stacks.map((s) => s.name)).toEqual(["n8n-v3", "portainer", "redis"]);
    expect(stacks.find((s) => s.name === "n8n-v3")).toMatchObject({ services: 2, runningReplicas: 2, desiredReplicas: 3, origin: "none" });
    expect(stacks.find((s) => s.name === "redis")).toMatchObject({ services: 1, runningReplicas: 1, desiredReplicas: 1, origin: "none" });
    expect(stacks.find((s) => s.name === "portainer")).toMatchObject({ services: 1, runningReplicas: 1, desiredReplicas: 1, origin: "portainer" });
  });

  // SPECSFY: AC-004
  test("AC-004 creates a new stack file, previews deploy plan and runs docker stack deploy", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"));
    const mod = await import("../docker/stacks.ts");
    const cliCalls: Array<{ argv: string[]; env?: Record<string, string | undefined> }> = [];
    mod.setStackCliRunner(async (argv, opts) => {
      cliCalls.push({ argv, env: opts?.env });
      if (argv[0] === "stack" && argv[1] === "config") return { exitCode: 0, stdout: "services:\n  web:\n    image: nginx:1.27\n", stderr: "" };
      if (argv[0] === "stack" && argv[1] === "deploy") {
        engine!.state.services.push({
          ID: "svc-demo-web",
          Spec: { Name: "demo_web", Labels: { "com.docker.stack.namespace": "demo" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "nginx:1.27" } } },
        });
        engine!.state.tasks.push({ ID: "t-demo-1", ServiceID: "svc-demo-web", DesiredState: "running", Status: { State: "running" } });
        return { exitCode: 0, stdout: "Creating service demo_web\n", stderr: "" };
      }
      return { exitCode: 0, stdout: "", stderr: "" };
    });

    const srcFile = join(dir, "demo.yml");
    writeFileSync(srcFile, "services:\n  web:\n    image: nginx:1.27\n");

    const savedRes = await runCmd(["docker", "stack", "save"], ["demo"], { file: srcFile });
    expect(savedRes.code).toBe(0);
    expect(existsSync(join(homeDir, "stacks", "demo", "stack.yml"))).toBe(true);

    const plan = await runCmd(["docker", "stack", "deploy"], ["demo"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.plan.create).toEqual(["demo_web"]);

    const deployed = await runCmd(["docker", "stack", "deploy"], ["demo"], { yes: true });
    expect(deployed.code).toBe(0);
    expect(existsSync(deployed.data.log)).toBe(true);
    expect(cliCalls.some((c) => c.argv.includes("deploy") && c.argv.includes("--with-registry-auth") && c.argv.includes("--detach=true"))).toBe(true);

    const list = await runCmd(["docker", "stacks"]);
    expect(list.data.stacks.some((s: { name: string }) => s.name === "demo")).toBe(true);
  });

  // SPECSFY: AC-005
  test("AC-005 rejects invalid YAML from docker stack config without overwriting file or versions", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"));
    const mod = await import("../docker/stacks.ts");
    const stackDir = join(homeDir, "stacks", "app");
    mkdirSync(stackDir, { recursive: true, mode: 0o700 });
    const stackFile = join(stackDir, "stack.yml");
    const original = "services:\n  web:\n    image: nginx:1.27\n";
    writeFileSync(stackFile, original, { mode: 0o600 });

    mod.setStackCliRunner(async (argv) => {
      if (argv[0] === "stack" && argv[1] === "config") {
        return { exitCode: 1, stdout: "", stderr: "yaml: line 3: mapping values are not allowed in this context" };
      }
      return { exitCode: 0, stdout: "", stderr: "" };
    });

    const badFile = join(dir, "bad.yml");
    writeFileSync(badFile, "services:\n  web:\n    image: : bad\n");

    const res = await runCmd(["docker", "stack", "save"], ["app"], { file: badFile });
    expect(res.code).not.toBe(0);
    expect(res.message).toContain("line 3");
    expect(readFileSync(stackFile, "utf8")).toBe(original);
    expect(existsSync(join(stackDir, "versions"))).toBe(false);
  });

  // SPECSFY: AC-006
  test("AC-006 keeps at most 10 previous versions and skips versioning when content is unchanged", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"));
    const mod = await import("../docker/stacks.ts");
    mod.setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));

    const stackDir = join(homeDir, "stacks", "app");
    const versionsDir = join(stackDir, "versions");
    mkdirSync(versionsDir, { recursive: true, mode: 0o700 });
    for (let i = 1; i <= 10; i++) {
      const name = `20261201-0000${String(i).padStart(2, "0")}.yml`;
      writeFileSync(join(versionsDir, name), `services:\n  v${i}:\n    image: alpine:3\n`, { mode: 0o600 });
    }
    const currentYaml = "services:\n  current:\n    image: alpine:3\n";
    writeFileSync(join(stackDir, "stack.yml"), currentYaml, { mode: 0o600 });

    // Saving identical content does not create a new version.
    const sameFile = join(dir, "same.yml");
    writeFileSync(sameFile, currentYaml);
    const sameRes = await runCmd(["docker", "stack", "save"], ["app"], { file: sameFile });
    expect(sameRes.code).toBe(0);
    expect(readdirSync(versionsDir).sort()).toHaveLength(10);
    expect(readdirSync(versionsDir)).toContain("20261201-000001.yml");

    // Saving different content archives previous and drops the oldest, keeping 10.
    const nextFile = join(dir, "next.yml");
    writeFileSync(nextFile, "services:\n  next:\n    image: alpine:3.20\n");
    const nextRes = await runCmd(["docker", "stack", "save"], ["app"], { file: nextFile });
    expect(nextRes.code).toBe(0);
    const after = readdirSync(versionsDir).sort();
    expect(after).toHaveLength(10);
    expect(after).not.toContain("20261201-000001.yml");
    expect(readFileSync(join(versionsDir, after.at(-1)!), "utf8")).toBe(currentYaml);
  });

  // SPECSFY: AC-008
  test("AC-008 deploy plan lists create, update and prune removals, and executes after confirmation", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s-web", Spec: { Name: "app_web", Labels: { "com.docker.stack.namespace": "app" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "app:1" } } } },
        { ID: "s-old", Spec: { Name: "app_legacy", Labels: { "com.docker.stack.namespace": "app" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "old:1" } } } },
      ],
    });
    const stackDir = join(homeDir, "stacks", "app");
    mkdirSync(stackDir, { recursive: true, mode: 0o700 });
    writeFileSync(join(stackDir, "stack.yml"), "services:\n  web:\n    image: app:2\n  cache:\n    image: redis:7\n", { mode: 0o600 });

    const mod = await import("../docker/stacks.ts");
    const calls: string[][] = [];
    mod.setStackCliRunner(async (argv) => {
      calls.push(argv);
      return { exitCode: 0, stdout: "Updating service app_web\nCreating service app_cache\n", stderr: "" };
    });

    const plan = await runCmd(["docker", "stack", "deploy"], ["app"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan.create).toEqual(["app_cache"]);
    expect(plan.data.plan.update).toEqual(["app_web"]);
    expect(plan.data.plan.remove).toEqual([]);
    expect(calls).toHaveLength(0);

    const prunePlan = await runCmd(["docker", "stack", "deploy"], ["app"], { "dry-run": true, prune: true });
    expect(prunePlan.code).toBe(0);
    expect(prunePlan.data.plan.remove).toEqual(["app_legacy"]);

    const applied = await runCmd(["docker", "stack", "deploy"], ["app"], { prune: true, yes: true });
    expect(applied.code).toBe(0);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain("--prune");
    expect(existsSync(applied.data.log)).toBe(true);
  });

  // SPECSFY: AC-009
  test("AC-009 removes stack keeping file as stopped, and deletes stack directory with --delete-file", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "demo_web", Labels: { "com.docker.stack.namespace": "demo" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "nginx:1.27" } } } },
      ],
      networks: [{ Id: "n1", Name: "demo_default", Driver: "overlay", Scope: "swarm", Labels: { "com.docker.stack.namespace": "demo" } }],
      configs: [{ ID: "c1", Spec: { Name: "demo_cfg", Labels: { "com.docker.stack.namespace": "demo" } } }],
      secrets: [{ ID: "sec1", Spec: { Name: "demo_sec", Labels: { "com.docker.stack.namespace": "demo" } } }],
    });
    const stackDir = join(homeDir, "stacks", "demo");
    mkdirSync(stackDir, { recursive: true, mode: 0o700 });
    writeFileSync(join(stackDir, "stack.yml"), "services:\n  web:\n    image: nginx:1.27\n", { mode: 0o600 });

    const mod = await import("../docker/stacks.ts");
    const calls: string[][] = [];
    mod.setStackCliRunner(async (argv) => {
      calls.push(argv);
      if (argv[0] === "stack" && argv[1] === "rm") {
        engine!.state.services = [];
        engine!.state.networks = [];
        engine!.state.configs = [];
        engine!.state.secrets = [];
      }
      return { exitCode: 0, stdout: "Removing service demo_web\n", stderr: "" };
    });

    const plan = await runCmd(["docker", "stack", "remove"], ["demo"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan.services).toEqual(["demo_web"]);
    expect(plan.data.plan.networks).toEqual(["demo_default"]);
    expect(plan.data.plan.configs).toEqual(["demo_cfg"]);
    expect(plan.data.plan.secrets).toEqual(["demo_sec"]);

    const removed = await runCmd(["docker", "stack", "remove"], ["demo"], { yes: true });
    expect(removed.code).toBe(0);
    expect(calls[0]).toEqual(["stack", "rm", "demo"]);
    expect(existsSync(join(stackDir, "stack.yml"))).toBe(true);

    const listAfter = await runCmd(["docker", "stacks"]);
    const demo = listAfter.data.stacks.find((s: { name: string }) => s.name === "demo");
    expect(demo).toMatchObject({ name: "demo", status: "stopped", origin: "setupvibe", services: 0 });

    const deleted = await runCmd(["docker", "stack", "remove"], ["demo"], { yes: true, "delete-file": true });
    expect(deleted.code).toBe(0);
    expect(existsSync(stackDir)).toBe(false);
  });

  // SPECSFY: AC-010
  test("AC-010 portainer stack uses ~/.setupvibe/portainer/stack.yml and warns on deploy and remove plans", async () => {
    mkdirSync(join(homeDir, "portainer"), { recursive: true, mode: 0o700 });
    const portainerFile = join(homeDir, "portainer", "stack.yml");
    writeFileSync(portainerFile, "services:\n  portainer:\n    image: portainer/portainer-ce:latest\n", { mode: 0o600 });

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "sp", Spec: { Name: "portainer_portainer", Labels: { "com.docker.stack.namespace": "portainer" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "portainer/portainer-ce:latest" } } } },
      ],
    });

    const deployPlan = await runCmd(["docker", "stack", "deploy"], ["portainer"], { "dry-run": true });
    expect(deployPlan.code).toBe(0);
    expect(deployPlan.data.plan.file).toBe(portainerFile);
    expect(deployPlan.data.plan.warnings.some((w: string) => w.toLowerCase().includes("portainer"))).toBe(true);

    const removePlan = await runCmd(["docker", "stack", "remove"], ["portainer"], { "dry-run": true });
    expect(removePlan.code).toBe(0);
    expect(removePlan.data.plan.warnings.some((w: string) => w.toLowerCase().includes("portainer"))).toBe(true);
  });

  // SPECSFY: AC-014
  test("AC-014 refuses invalid stack names and writes stack directory as 0700 and files/versions as 0600", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"));
    const mod = await import("../docker/stacks.ts");
    mod.setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));

    const srcFile = join(dir, "valid.yml");
    writeFileSync(srcFile, "services:\n  web:\n    image: nginx:1.27\n");

    const traversal = await runCmd(["docker", "stack", "save"], ["../etc"], { file: srcFile });
    expect(traversal.code).toBe(ExitCode.USAGE);

    const uppercase = await runCmd(["docker", "stack", "save"], ["App Web"], { file: srcFile });
    expect(uppercase.code).toBe(ExitCode.USAGE);

    const first = await runCmd(["docker", "stack", "save"], ["my_app-1"], { file: srcFile });
    expect(first.code).toBe(0);

    const srcFile2 = join(dir, "valid2.yml");
    writeFileSync(srcFile2, "services:\n  web:\n    image: nginx:1.28\n");
    const second = await runCmd(["docker", "stack", "save"], ["my_app-1"], { file: srcFile2 });
    expect(second.code).toBe(0);

    const stackDir = join(homeDir, "stacks", "my_app-1");
    const stackFile = join(stackDir, "stack.yml");
    const versionsDir = join(stackDir, "versions");
    const versionFile = join(versionsDir, readdirSync(versionsDir)[0]!);

    expect(statSync(stackDir).mode & 0o777).toBe(0o700);
    expect(statSync(stackFile).mode & 0o777).toBe(0o600);
    expect(statSync(versionsDir).mode & 0o777).toBe(0o700);
    expect(statSync(versionFile).mode & 0o777).toBe(0o600);
  });
});
