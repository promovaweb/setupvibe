/**
 * Swarm stacks core and CLI tests (spec 0089, AC-006 to AC-010, FR-005 to
 * FR-007, NFR-001, NFR-002): in-place save with baseSha256 lock, version
 * retention, cwd validation, deploy from source file, drift detection, removal
 * of adopted vs setupvibe stacks, and removal of YAML reconstruction.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { buildServer } from "../core/mcp/server";
import { dockerRoutes } from "../service/api/routes/docker";
import * as stacksMod from "../docker/stacks";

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

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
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
      if (path === "/services") return Response.json(state.services.filter((s) => matchLabelFilter(s.Spec.Labels, filters)));
      if (path === "/tasks") return Response.json(state.tasks);
      if (path === "/networks") return Response.json(state.networks.filter((n) => matchLabelFilter(n.Labels, filters)));
      if (path === "/configs") return Response.json(state.configs.filter((c) => matchLabelFilter(c.Spec.Labels, filters)));
      if (path === "/secrets") return Response.json(state.secrets.filter((s) => matchLabelFilter(s.Spec.Labels, filters)));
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

afterEach(() => {
  engine?.stop();
  engine = undefined;
  stacksMod.setStackCliRunner(undefined);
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
  // SPECSFY: AC-006
  test("AC-006 edits adopted source file in place, preserves mode, archives 0600 version and updates sha256", async () => {
    const srcDir = join(dir, "srv", "redis");
    mkdirSync(srcDir, { recursive: true });
    const srcFile = join(srcDir, "redis.yaml");
    const original = "# keep my comment\nservices:\n  redis:\n    image: redis:7\n";
    writeFileSync(srcFile, original, { mode: 0o644 });
    chmodSync(srcFile, 0o644);
    const s1 = sha256(original);

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
      ],
    });
    stacksMod.setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));

    const adopted = await runCmd(["docker", "stack", "adopt"], ["redis"], { file: srcFile, yes: true });
    expect(adopted.code).toBe(0);

    const updated = "# keep my comment\nservices:\n  redis:\n    image: redis:7.4\n";
    const tmpInput = join(dir, "input.yaml");
    writeFileSync(tmpInput, updated);

    const savedRes = await runCmd(["docker", "stack", "save"], ["redis"], { file: tmpInput, "base-sha256": s1 });
    expect(savedRes.code).toBe(0);
    expect(readFileSync(srcFile, "utf8")).toBe(updated);
    expect(statSync(srcFile).mode & 0o777).toBe(0o644);

    const versionsDir = join(homeDir, "stacks", "redis", "versions");
    expect(existsSync(versionsDir)).toBe(true);
    expect(statSync(versionsDir).mode & 0o777).toBe(0o700);
    const versions = readdirSync(versionsDir).filter((f) => f.endsWith(".yml"));
    expect(versions).toHaveLength(1);
    const vPath = join(versionsDir, versions[0]!);
    expect(statSync(vPath).mode & 0o777).toBe(0o600);
    expect(readFileSync(vPath, "utf8")).toBe(original);

    const detail = await runCmd(["docker", "stack", "show"], ["redis"]);
    expect(detail.code).toBe(0);
    expect(detail.data.source?.sha256).toBe(sha256(updated));
  });

  // SPECSFY: AC-007
  test("AC-007 rejects save with conflict and currentSha256 when source file changed externally", async () => {
    const srcDir = join(dir, "srv", "redis");
    mkdirSync(srcDir, { recursive: true });
    const srcFile = join(srcDir, "redis.yaml");
    const v1 = "services:\n  redis:\n    image: redis:7\n";
    writeFileSync(srcFile, v1);
    const s1 = sha256(v1);

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
      ],
    });
    stacksMod.setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));

    const adopted = await runCmd(["docker", "stack", "adopt"], ["redis"], { file: srcFile, yes: true });
    expect(adopted.code).toBe(0);

    // External edit on disk -> S2
    const v2 = "services:\n  redis:\n    image: redis:7-alpine\n";
    writeFileSync(srcFile, v2);
    const s2 = sha256(v2);

    const attempt = join(dir, "attempt.yaml");
    writeFileSync(attempt, "services:\n  redis:\n    image: redis:8\n");

    const res = await runCmd(["docker", "stack", "save"], ["redis"], { file: attempt, "base-sha256": s1 });
    expect(res.code).not.toBe(0);
    expect(res.data?.code).toBe("conflict");
    expect(res.data?.currentSha256).toBe(s2);
    expect(readFileSync(srcFile, "utf8")).toBe(v2);
  });

  // SPECSFY: AC-008
  test("AC-008 runs docker stack config -c - via stdin and deploy with cwd set to source file directory", async () => {
    const srcDir = join(dir, "srv", "app");
    mkdirSync(srcDir, { recursive: true });
    const srcFile = join(srcDir, "stack.yml");
    const initialYaml = "services:\n  web:\n    image: nginx:1.27\n    env_file: ./app.env\n";
    writeFileSync(srcFile, initialYaml);
    const s1 = sha256(initialYaml);

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "app_web", Labels: { "com.docker.stack.namespace": "app" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "nginx:1.27" } } } },
      ],
    });

    const calls: Array<{ argv: string[]; cwd?: string; stdin?: string }> = [];
    let rejectConfig = false;
    stacksMod.setStackCliRunner(async (argv, opts) => {
      calls.push({ argv, cwd: (opts as any)?.cwd, stdin: opts?.stdin });
      if (argv[0] === "stack" && argv[1] === "config" && rejectConfig) {
        return { exitCode: 1, stdout: "", stderr: "yaml: line 2: invalid env_file" };
      }
      return { exitCode: 0, stdout: "services: {}\n", stderr: "" };
    });

    expect((await runCmd(["docker", "stack", "adopt"], ["app"], { file: srcFile, yes: true })).code).toBe(0);

    const nextYaml = "services:\n  web:\n    image: nginx:1.28\n    env_file: ./app.env\n";
    const input = join(dir, "next.yml");
    writeFileSync(input, nextYaml);

    // 1. Rejected config does not write
    rejectConfig = true;
    const bad = await runCmd(["docker", "stack", "save"], ["app"], { file: input, "base-sha256": s1 });
    expect(bad.code).not.toBe(0);
    expect(readFileSync(srcFile, "utf8")).toBe(initialYaml);

    // 2. Valid config runs with `-c -`, stdin = nextYaml, cwd = realpath(srcDir)
    rejectConfig = false;
    calls.length = 0;
    const ok = await runCmd(["docker", "stack", "save"], ["app"], { file: input, "base-sha256": s1 });
    expect(ok.code).toBe(0);
    expect(calls[0]!.argv).toEqual(["stack", "config", "-c", "-"]);
    expect(calls[0]!.stdin).toBe(nextYaml);
    expect(calls[0]!.cwd).toBe(realpathSync(srcDir));

    // 3. Deploy validates and deploys with cwd = realpath(srcDir)
    calls.length = 0;
    const dep = await runCmd(["docker", "stack", "deploy"], ["app"], { yes: true });
    expect(dep.code).toBe(0);
    expect(calls.some((c) => c.argv[1] === "config" && c.cwd === realpathSync(srcDir))).toBe(true);
    expect(calls.some((c) => c.argv[1] === "deploy" && c.cwd === realpathSync(srcDir))).toBe(true);
  });

  // SPECSFY: AC-009
  test("AC-009 deploys from source file, records deployed_at and deployed_sha256, and reports drift after edits", async () => {
    const srcDir = join(dir, "srv", "redis");
    mkdirSync(srcDir, { recursive: true });
    const srcFile = join(srcDir, "redis.yaml");
    const yaml = "services:\n  redis:\n    image: redis:7\n";
    writeFileSync(srcFile, yaml);

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
      ],
    });

    const calls: string[][] = [];
    stacksMod.setStackCliRunner(async (argv) => {
      calls.push(argv);
      return { exitCode: 0, stdout: "Updating service redis_redis\n", stderr: "" };
    });

    expect((await runCmd(["docker", "stack", "adopt"], ["redis"], { file: srcFile, yes: true })).code).toBe(0);

    const dep = await runCmd(["docker", "stack", "deploy"], ["redis"], { yes: true });
    expect(dep.code).toBe(0);
    const deployCall = calls.find((c) => c[1] === "deploy");
    expect(deployCall).toBeDefined();
    expect(deployCall).toContain("-c");
    expect(deployCall).toContain(realpathSync(srcFile));
    expect(deployCall!.at(-1)).toBe("redis");

    const afterDeploy = await runCmd(["docker", "stack", "show"], ["redis"]);
    expect(afterDeploy.code).toBe(0);
    expect(afterDeploy.data.source?.deployedSha256).toBe(sha256(yaml));
    expect(typeof afterDeploy.data.source?.deployedAt).toBe("string");
    expect(afterDeploy.data.source?.drift).toBe(false);

    // Edit file -> drift becomes true
    writeFileSync(srcFile, "services:\n  redis:\n    image: redis:7.4\n");
    const afterEdit = await runCmd(["docker", "stack", "show"], ["redis"]);
    expect(afterEdit.code).toBe(0);
    expect(afterEdit.data.source?.drift).toBe(true);
  });

  // SPECSFY: AC-010
  test("AC-010 refuses save and deploy on unmanaged running stacks and removes export command, route, tool and helper", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "n8n-v3_editor", Labels: { "com.docker.stack.namespace": "n8n-v3" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "n8nio/n8n:3" } } } },
      ],
    });
    stacksMod.setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));

    const input = join(dir, "n8n.yaml");
    writeFileSync(input, "services:\n  editor:\n    image: n8nio/n8n:3\n");

    const saveRes = await runCmd(["docker", "stack", "save"], ["n8n-v3"], { file: input });
    expect(saveRes.code).not.toBe(0);
    expect(saveRes.message.toLowerCase()).toMatch(/adopt|source/);

    const deployRes = await runCmd(["docker", "stack", "deploy"], ["n8n-v3"], { "dry-run": true });
    expect(deployRes.code).not.toBe(0);
    expect(deployRes.message.toLowerCase()).toMatch(/adopt|source/);

    // No export command, route, MCP tool or helper
    expect(find(["docker", "stack", "export"])).toBeUndefined();
    expect(dockerRoutes.some((r) => r.path.includes("/export"))).toBe(false);
    const { catalog } = buildServer({ defaultEdition: "server" });
    expect(catalog.tools.some((t) => t.name === "docker_stack_export")).toBe(false);
    expect("exportStackYaml" in stacksMod).toBe(false);
    expect("RECONSTRUCTED_WARNING" in stacksMod).toBe(false);
  });

  test("remove with --delete-file never deletes an adopted source file but removes managed_stacks row", async () => {
    const srcDir = join(dir, "srv", "redis");
    mkdirSync(srcDir, { recursive: true });
    const srcFile = join(srcDir, "redis.yaml");
    writeFileSync(srcFile, "services:\n  redis:\n    image: redis:7\n");

    engine = startFakeSwarm(join(dir, "docker.sock"), {
      services: [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
      ],
    });
    stacksMod.setStackCliRunner(async (argv) => {
      if (argv[1] === "rm") engine!.state.services = [];
      return { exitCode: 0, stdout: "Removing service redis_redis\n", stderr: "" };
    });

    expect((await runCmd(["docker", "stack", "adopt"], ["redis"], { file: srcFile, yes: true })).code).toBe(0);

    const plan = await runCmd(["docker", "stack", "remove"], ["redis"], { "dry-run": true, "delete-file": true });
    expect(plan.code).toBe(0);
    expect(plan.data.plan.warnings.some((w: string) => /adopted|source/i.test(w))).toBe(true);

    const removed = await runCmd(["docker", "stack", "remove"], ["redis"], { yes: true, "delete-file": true });
    expect(removed.code).toBe(0);
    expect(removed.data.fileDeleted).toBe(false);
    expect(existsSync(srcFile)).toBe(true);
  });

  test("keeps at most 10 previous versions and enforces 0700/0600 on setupvibe stacks", async () => {
    engine = startFakeSwarm(join(dir, "docker.sock"));
    stacksMod.setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));

    const input1 = join(dir, "v1.yml");
    writeFileSync(input1, "services:\n  web:\n    image: nginx:1.27\n");
    const first = await runCmd(["docker", "stack", "save"], ["my_app-1"], { file: input1 });
    expect(first.code).toBe(0);

    const stackDir = join(homeDir, "stacks", "my_app-1");
    const versionsDir = join(stackDir, "versions");
    mkdirSync(versionsDir, { recursive: true, mode: 0o700 });
    for (let i = 1; i <= 10; i++) {
      writeFileSync(join(versionsDir, `20261201-0000${String(i).padStart(2, "0")}.yml`), `services:\n  v${i}:\n    image: alpine:3\n`, { mode: 0o600 });
    }

    const input2 = join(dir, "v2.yml");
    writeFileSync(input2, "services:\n  web:\n    image: nginx:1.28\n");
    const second = await runCmd(["docker", "stack", "save"], ["my_app-1"], { file: input2, "base-sha256": first.data.sha256 });
    expect(second.code).toBe(0);

    const after = readdirSync(versionsDir).sort();
    expect(after).toHaveLength(10);
    expect(after).not.toContain("20261201-000001.yml");
    expect(statSync(stackDir).mode & 0o777).toBe(0o700);
    expect(statSync(join(stackDir, "stack.yml")).mode & 0o777).toBe(0o600);
    expect(statSync(versionsDir).mode & 0o777).toBe(0o700);
    expect(statSync(join(versionsDir, after.at(-1)!)).mode & 0o777).toBe(0o600);
  });
});
