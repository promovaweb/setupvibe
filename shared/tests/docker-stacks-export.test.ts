/**
 * Swarm stack YAML export tests (spec 0088, FR-005, AC-007):
 * reconstructs Compose YAML from running Swarm services, networks, configs
 * and secrets without writing to disk unless `--save` is passed.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { withEdition } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";

let dir: string;
let homeDir: string;
let server: Server<undefined> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-export-"));
  homeDir = join(dir, ".setupvibe");
  process.env[HOME_VARIABLE] = homeDir;
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
});

afterEach(async () => {
  server?.stop(true);
  server = undefined;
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

describe("docker stack export", () => {
  // SPECSFY: AC-007
  test("AC-007 reconstructs Compose YAML from running Swarm services and only saves with --save", async () => {
    const socket = join(dir, "docker.sock");
    server = Bun.serve({
      unix: socket,
      fetch(req) {
        const url = new URL(req.url);
        const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
        if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
        if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
        if (path === "/services") {
          return Response.json([
            {
              ID: "svc-redis",
              Spec: {
                Name: "redis_redis",
                Labels: {
                  "com.docker.stack.namespace": "redis",
                  "com.docker.stack.image": "redis:7-alpine",
                  "app.tier": "cache",
                },
                Mode: { Replicated: { Replicas: 1 } },
                TaskTemplate: {
                  ContainerSpec: {
                    Image: "redis:7-alpine@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
                    Command: ["redis-server"],
                    Args: ["--appendonly", "yes"],
                    Env: ["REDIS_REPLICATION_MODE=master"],
                    Labels: { "com.docker.stack.namespace": "redis", "custom.label": "ok" },
                    Mounts: [
                      { Type: "volume", Source: "redis_data", Target: "/data" },
                      { Type: "bind", Source: "/etc/localtime", Target: "/etc/localtime", ReadOnly: true },
                    ],
                    Configs: [{ ConfigID: "cfg-1", ConfigName: "redis_conf", File: { Name: "/usr/local/etc/redis/redis.conf" } }],
                    Secrets: [{ SecretID: "sec-1", SecretName: "shared_pass", File: { Name: "redis_pass" } }],
                  },
                  Networks: [{ Target: "net-stack" }, { Target: "net-ext" }],
                  Placement: { Constraints: ["node.role == manager"] },
                  Resources: {
                    Limits: { NanoCPUs: 1_000_000_000, MemoryBytes: 536870912 },
                    Reservations: { NanoCPUs: 250_000_000, MemoryBytes: 134217728 },
                  },
                  RestartPolicy: { Condition: "on-failure", Delay: 5_000_000_000, MaxAttempts: 3 },
                },
                UpdateConfig: { Parallelism: 1, Delay: 10_000_000_000, Order: "start-first" },
                EndpointSpec: {
                  Ports: [{ Protocol: "tcp", TargetPort: 6379, PublishedPort: 6379, PublishMode: "ingress" }],
                },
              },
            },
          ]);
        }
        if (path === "/networks") {
          return Response.json([
            { Id: "net-stack", Name: "redis_internal", Driver: "overlay", Scope: "swarm", Labels: { "com.docker.stack.namespace": "redis" } },
            { Id: "net-ext", Name: "traefik_public", Driver: "overlay", Scope: "swarm", Labels: {} },
          ]);
        }
        if (path === "/configs") {
          return Response.json([{ ID: "cfg-1", Spec: { Name: "redis_conf", Labels: { "com.docker.stack.namespace": "redis" } } }]);
        }
        if (path === "/secrets") {
          return Response.json([{ ID: "sec-1", Spec: { Name: "shared_pass", Labels: {} } }]);
        }
        return Response.json([]);
      },
    });

    const cmd = find(["docker", "stack", "export"]);
    expect(cmd?.run).toBeDefined();
    const ctx: Context = { args: ["redis"], options: {}, json: true, path: ["docker", "stack", "export"], stdout: () => {}, stderr: () => {}, interactive: false };
    const res = (await withEdition("server", () => cmd!.run!(ctx))) as Result;
    const data = res.data as { yaml: string; warnings: string[] };

    expect(data.warnings.some((w) => w.toLowerCase().includes("reconstructed") || w.toLowerCase().includes("review"))).toBe(true);
    expect(existsSync(join(homeDir, "stacks", "redis", "stack.yml"))).toBe(false);

    const parsed = Bun.YAML.parse(data.yaml) as Record<string, any>;
    expect(parsed.services.redis.image).toBe("redis:7-alpine");
    expect(parsed.services.redis.image).not.toContain("@sha256:");
    expect(parsed.services.redis.entrypoint).toEqual(["redis-server"]);
    expect(parsed.services.redis.command).toEqual(["--appendonly", "yes"]);
    expect(parsed.services.redis.environment).toContain("REDIS_REPLICATION_MODE=master");
    expect(parsed.services.redis.labels).toEqual({ "custom.label": "ok" });
    expect(parsed.services.redis.ports).toBeDefined();
    expect(parsed.services.redis.volumes).toBeDefined();
    expect(parsed.services.redis.deploy.mode).toBe("replicated");
    expect(parsed.services.redis.deploy.replicas).toBe(1);
    expect(parsed.services.redis.deploy.placement.constraints).toEqual(["node.role == manager"]);
    expect(parsed.services.redis.deploy.resources.limits.cpus).toBe("1");
    expect(parsed.services.redis.deploy.restart_policy.condition).toBe("on-failure");
    expect(parsed.services.redis.deploy.update_config.order).toBe("start-first");
    expect(parsed.networks.traefik_public).toMatchObject({ external: true });
    expect(parsed.secrets.shared_pass).toMatchObject({ external: true });

    // Saving with --save writes stack.yml with mode 0600.
    const mod = await import("../docker/stacks.ts");
    mod.setStackCliRunner(async () => ({ exitCode: 0, stdout: data.yaml, stderr: "" }));
    const saveCtx: Context = { args: ["redis"], options: { save: true, yes: true }, json: true, path: ["docker", "stack", "export"], stdout: () => {}, stderr: () => {}, interactive: false };
    const savedRes = (await withEdition("server", () => cmd!.run!(saveCtx))) as Result;
    expect(savedRes.code ?? 0).toBe(0);
    const savedPath = join(homeDir, "stacks", "redis", "stack.yml");
    expect(existsSync(savedPath)).toBe(true);
    expect(statSync(savedPath).mode & 0o777).toBe(0o600);
  });
});
