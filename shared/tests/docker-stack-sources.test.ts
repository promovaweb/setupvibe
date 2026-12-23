/**
 * Managed stack sources, candidate discovery, adoption and release tests
 * (spec 0089, AC-001 to AC-005, AC-016).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceDb } from "../service/db";
import { DockerClient } from "../service/sources/docker";
import { listStacks, saveStackFile, setStackCliRunner } from "../docker/stacks";
import {
  adoptStack,
  findStackCandidates,
  getManagedStack,
  listManagedStacks,
  planStackAdopt,
  releaseStack,
} from "../docker/stack-sources";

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

function startFakeSwarm(socket: string, services: FakeSwarmService[], tasks: FakeSwarmTask[] = []) {
  const server: Server<undefined> = Bun.serve({
    unix: socket,
    fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      const filters = url.searchParams.get("filters");
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
      if (path === "/services") {
        if (!filters) return Response.json(services);
        const parsed = JSON.parse(filters) as { label?: string[] };
        const matched = services.filter((s) =>
          (parsed.label ?? []).every((cond) => {
            const eq = cond.indexOf("=");
            if (eq === -1) return Boolean(s.Spec.Labels && cond in s.Spec.Labels);
            return s.Spec.Labels?.[cond.slice(0, eq)] === cond.slice(eq + 1);
          }),
        );
        return Response.json(matched);
      }
      if (path === "/tasks") return Response.json(tasks);
      return Response.json([]);
    },
  });
  return { stop: () => server.stop(true) };
}

let dir: string;
let homeDir: string;
let socket: string;
let engine: ReturnType<typeof startFakeSwarm> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-stack-sources-"));
  homeDir = join(dir, ".setupvibe");
  socket = join(dir, "docker.sock");
  process.env[HOME_VARIABLE] = homeDir;
  process.env.DOCKER_HOST = `unix://${socket}`;
});

afterEach(() => {
  engine?.stop();
  engine = undefined;
  setStackCliRunner(undefined);
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("managed stack sources", () => {
  // SPECSFY: AC-001
  test("AC-001 lists managed stacks with source metadata and unmanaged stacks as source null", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const redisDir = join(dir, "srv", "redis");
      mkdirSync(redisDir, { recursive: true });
      const redisFile = join(redisDir, "redis.yaml");
      writeFileSync(redisFile, "services:\n  redis:\n    image: redis:7\n");

      engine = startFakeSwarm(socket, [
        { ID: "s1", Spec: { Name: "n8n-v3_editor", Labels: { "com.docker.stack.namespace": "n8n-v3" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "n8nio/n8n:3" } } } },
        { ID: "s2", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
      ], [
        { ID: "t1", ServiceID: "s1", DesiredState: "running", Status: { State: "running" } },
        { ID: "t2", ServiceID: "s2", DesiredState: "running", Status: { State: "running" } },
      ]);

      const client = new DockerClient(socket);
      await adoptStack(client, "redis", redisFile, { db, baseDir: homeDir });

      const stacks = await listStacks(client, { db, baseDir: homeDir });
      const redis = stacks.find((s) => s.name === "redis");
      const n8n = stacks.find((s) => s.name === "n8n-v3");

      expect(redis?.origin).toBe("adopted");
      expect(redis?.source?.path).toBe(realpathSync(redisFile));
      expect(redis?.source?.missing).toBe(false);
      expect(n8n?.origin).toBe("none");
      expect(n8n?.source).toBeNull();
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-002
  test("AC-002 ranks candidate files by matching services and images and skips oversized or non-YAML files", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const searchRoot = join(dir, "search");
      mkdirSync(join(searchRoot, "a"), { recursive: true });
      mkdirSync(join(searchRoot, "b"), { recursive: true });
      mkdirSync(join(searchRoot, "node_modules", "pkg"), { recursive: true });

      const matchFile = join(searchRoot, "a", "redis.yaml");
      writeFileSync(matchFile, "services:\n  redis:\n    image: redis:7\n");

      const otherFile = join(searchRoot, "b", "outro.yaml");
      writeFileSync(otherFile, "services:\n  cache:\n    image: memcached:1.6\n");

      const hugeFile = join(searchRoot, "b", "huge.yaml");
      writeFileSync(hugeFile, `services:\n  redis:\n    image: redis:7\n# ${"x".repeat(520 * 1024)}\n`);

      const invalidYaml = join(searchRoot, "b", "broken.yaml");
      writeFileSync(invalidYaml, "services: [unclosed\n");

      const ignoredFile = join(searchRoot, "node_modules", "pkg", "redis.yaml");
      writeFileSync(ignoredFile, "services:\n  redis:\n    image: redis:7\n");

      engine = startFakeSwarm(socket, [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7@sha256:abcdef1234" } } } },
      ]);

      const client = new DockerClient(socket);
      const res = await findStackCandidates(client, { name: "redis", db, baseDir: homeDir, searchPaths: [searchRoot] });
      expect(res.stacks).toHaveLength(1);
      const candidates = res.stacks[0]!.candidates;
      expect(candidates.length).toBeGreaterThanOrEqual(1);
      expect(candidates[0]!.path).toBe(realpathSync(matchFile));
      expect(candidates[0]!.common).toEqual(["redis"]);
      expect(candidates[0]!.imageMatches).toBe(1);
      expect(candidates.some((c) => c.path.includes("huge.yaml"))).toBe(false);
      expect(candidates.some((c) => c.path.includes("broken.yaml"))).toBe(false);
      expect(candidates.some((c) => c.path.includes("node_modules"))).toBe(false);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-003
  test("AC-003 adopts a stack with comparison plan and stores resolved absolute path and sha256 in managed_stacks", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const fileDir = join(dir, "a");
      mkdirSync(fileDir, { recursive: true });
      const file = join(fileDir, "redis.yaml");
      writeFileSync(file, "services:\n  redis:\n    image: redis:7\n  sentinel:\n    image: redis:7\n");

      engine = startFakeSwarm(socket, [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
        { ID: "s2", Spec: { Name: "redis_extra", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "busybox:1" } } } },
      ]);

      const client = new DockerClient(socket);
      const plan = await planStackAdopt(client, "redis", file, { db, baseDir: homeDir });
      expect(plan.common).toEqual(["redis"]);
      expect(plan.onlyInFile).toEqual(["sentinel"]);
      expect(plan.onlyInSwarm).toEqual(["extra"]);

      const adopted = await adoptStack(client, "redis", file, { db, baseDir: homeDir });
      expect(adopted.row.name).toBe("redis");
      expect(adopted.row.source_path).toBe(realpathSync(file));
      expect(adopted.row.source_sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(adopted.row.origin).toBe("adopted");

      const fromDb = getManagedStack("redis", db, { baseDir: homeDir });
      expect(fromDb?.source_path).toBe(realpathSync(file));
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-004
  test("AC-004 refuses adoption when no service matches, path is missing or file is already adopted by another stack", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const fileDir = join(dir, "files");
      mkdirSync(fileDir, { recursive: true });
      const wrongFile = join(fileDir, "cache.yaml");
      writeFileSync(wrongFile, "services:\n  cache:\n    image: memcached:1.6\n");

      const sharedFile = join(fileDir, "shared.yaml");
      writeFileSync(sharedFile, "services:\n  redis:\n    image: redis:7\n  app:\n    image: nginx:1\n");

      engine = startFakeSwarm(socket, [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
        { ID: "s2", Spec: { Name: "other_app", Labels: { "com.docker.stack.namespace": "other" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "nginx:1" } } } },
      ]);

      const client = new DockerClient(socket);

      await expect(adoptStack(client, "redis", wrongFile, { db, baseDir: homeDir })).rejects.toThrow(/redis/);
      expect(listManagedStacks(db, { baseDir: homeDir })).toHaveLength(0);

      await expect(adoptStack(client, "redis", join(fileDir, "nope.yaml"), { db, baseDir: homeDir })).rejects.toThrow();
      expect(listManagedStacks(db, { baseDir: homeDir })).toHaveLength(0);

      // Adopting the same file for two different stacks is refused.
      await adoptStack(client, "redis", sharedFile, { db, baseDir: homeDir });
      await expect(adoptStack(client, "other", sharedFile, { db, baseDir: homeDir })).rejects.toThrow(/already|redis/i);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-005
  test("AC-005 releases a managed stack without touching the source file or Swarm services", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const fileDir = join(dir, "srv");
      mkdirSync(fileDir, { recursive: true });
      const file = join(fileDir, "redis.yaml");
      const content = "services:\n  redis:\n    image: redis:7\n";
      writeFileSync(file, content);

      engine = startFakeSwarm(socket, [
        { ID: "s1", Spec: { Name: "redis_redis", Labels: { "com.docker.stack.namespace": "redis" }, Mode: { Replicated: { Replicas: 1 } }, TaskTemplate: { ContainerSpec: { Image: "redis:7" } } } },
      ]);

      const client = new DockerClient(socket);
      await adoptStack(client, "redis", file, { db, baseDir: homeDir });
      expect(getManagedStack("redis", db, { baseDir: homeDir })).not.toBeNull();

      const res = releaseStack("redis", { db, baseDir: homeDir });
      expect(res.released).toBe(true);
      expect(getManagedStack("redis", db, { baseDir: homeDir })).toBeNull();
      expect(existsSync(file)).toBe(true);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-016
  test("AC-016 lazily registers existing ~/.setupvibe/stacks and portainer files and registers newly saved stacks", async () => {
    mkdirSync(join(homeDir, "stacks", "demo"), { recursive: true, mode: 0o700 });
    writeFileSync(join(homeDir, "stacks", "demo", "stack.yml"), "services:\n  web:\n    image: nginx:1.27\n", { mode: 0o600 });
    mkdirSync(join(homeDir, "portainer"), { recursive: true, mode: 0o700 });
    writeFileSync(join(homeDir, "portainer", "stack.yml"), "services:\n  portainer:\n    image: portainer/portainer-ce:latest\n", { mode: 0o600 });

    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const rows = listManagedStacks(db, { baseDir: homeDir });
      const names = rows.map((r) => r.name).sort();
      expect(names).toEqual(["demo", "portainer"]);
      expect(rows.find((r) => r.name === "demo")?.origin).toBe("setupvibe");
      expect(rows.find((r) => r.name === "portainer")?.origin).toBe("portainer");

      // Creating a brand-new stack via saveStackFile stores ~/.setupvibe/stacks/fresh/stack.yml and registers it.
      setStackCliRunner(async () => ({ exitCode: 0, stdout: "services: {}\n", stderr: "" }));
      engine = startFakeSwarm(socket, []);
      const client = new DockerClient(socket);
      const saved = await saveStackFile("fresh", "services:\n  api:\n    image: node:24\n", socket, {
        db,
        baseDir: homeDir,
        client,
      });
      expect(saved.saved).toBe(true);
      expect(saved.origin).toBe("setupvibe");
      expect(getManagedStack("fresh", db, { baseDir: homeDir })?.origin).toBe("setupvibe");
    } finally {
      db.close();
    }
  });
});
