/**
 * Stack visual graph and file-vs-Swarm diff tests (spec 0089, AC-011 to AC-013).
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceDb } from "../service/db";
import { DockerClient } from "../service/sources/docker";
import { adoptStack } from "../docker/stack-sources";
import { buildStackGraph } from "../docker/stack-graph";

interface FakeSwarmData {
  services: any[];
  tasks: any[];
  networks?: any[];
  configs?: any[];
  secrets?: any[];
}

function startFakeSwarm(socket: string, data: FakeSwarmData) {
  const server: Server<undefined> = Bun.serve({
    unix: socket,
    fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      const filters = url.searchParams.get("filters");
      const matchLabels = (labels: Record<string, string> | undefined) => {
        if (!filters) return true;
        const parsed = JSON.parse(filters) as { label?: string[] };
        return (parsed.label ?? []).every((cond) => {
          const eq = cond.indexOf("=");
          if (eq === -1) return Boolean(labels && cond in labels);
          return labels?.[cond.slice(0, eq)] === cond.slice(eq + 1);
        });
      };
      if (path === "/version") return Response.json({ ApiVersion: "1.47", Version: "29.7.2" });
      if (path === "/info") return Response.json({ Swarm: { LocalNodeState: "active", ControlAvailable: true } });
      if (path === "/services") return Response.json(data.services.filter((s) => matchLabels(s.Spec?.Labels)));
      if (path === "/tasks") return Response.json(data.tasks);
      if (path === "/networks") return Response.json((data.networks ?? []).filter((n) => matchLabels(n.Labels)));
      if (path === "/configs") return Response.json((data.configs ?? []).filter((c) => matchLabels(c.Spec?.Labels)));
      if (path === "/secrets") return Response.json((data.secrets ?? []).filter((s) => matchLabels(s.Spec?.Labels)));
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
  dir = mkdtempSync(join(tmpdir(), "sv-stack-graph-"));
  homeDir = join(dir, ".setupvibe");
  socket = join(dir, "docker.sock");
  process.env[HOME_VARIABLE] = homeDir;
  process.env.DOCKER_HOST = `unix://${socket}`;
});

afterEach(() => {
  engine?.stop();
  engine = undefined;
  rmSync(dir, { recursive: true, force: true });
  for (const [key, value] of [[HOME_VARIABLE, saved.home], ["DOCKER_HOST", saved.dockerHost]] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("docker stack graph", () => {
  // SPECSFY: AC-011
  test("AC-011 builds graph with service replicas, state, external network/volume and published port edges", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const stackDir = join(dir, "redis");
      mkdirSync(stackDir, { recursive: true });
      const file = join(stackDir, "redis.yaml");
      writeFileSync(file, `
x-common:
  restart: always
services:
  redis:
    image: redis:7
    networks:
      - network_swarm_public
    volumes:
      - redis_data:/data
    ports:
      - "6379:6379"
    deploy:
      replicas: 1
networks:
  network_swarm_public:
    external: true
volumes:
  redis_data:
    external: true
`);

      engine = startFakeSwarm(socket, {
        services: [
          {
            ID: "svc-redis",
            Spec: {
              Name: "redis_redis",
              Labels: { "com.docker.stack.namespace": "redis" },
              Mode: { Replicated: { Replicas: 1 } },
              TaskTemplate: {
                ContainerSpec: {
                  Image: "redis:7@sha256:1234",
                  Mounts: [{ Type: "volume", Source: "redis_data", Target: "/data" }],
                },
                Networks: [{ Target: "net-pub" }],
              },
              EndpointSpec: { Ports: [{ Protocol: "tcp", TargetPort: 6379, PublishedPort: 6379 }] },
            },
          },
        ],
        tasks: [{ ID: "t1", ServiceID: "svc-redis", DesiredState: "running", Status: { State: "running" } }],
        networks: [{ Id: "net-pub", Name: "network_swarm_public", Driver: "overlay", Scope: "swarm" }],
      });

      const client = new DockerClient(socket);
      await adoptStack(client, "redis", file, { db, baseDir: homeDir });

      const graph = await buildStackGraph(client, "redis", { db, baseDir: homeDir });
      expect(graph.stack).toBe("redis");
      expect(graph.source).not.toBeNull();

      const svcNode = graph.nodes.find((n) => n.kind === "service" && n.label === "redis");
      expect(svcNode).toBeDefined();
      expect(svcNode?.replicas).toEqual({ running: 1, desired: 1 });
      expect(svcNode?.status).toBe("ok");

      const netNode = graph.nodes.find((n) => n.kind === "network" && n.label === "network_swarm_public");
      expect(netNode?.external).toBe(true);

      const volNode = graph.nodes.find((n) => n.kind === "volume" && n.label === "redis_data");
      expect(volNode?.external).toBe(true);

      const portNode = graph.nodes.find((n) => n.kind === "port" && n.label.includes("6379"));
      expect(portNode).toBeDefined();

      expect(graph.edges.some((e) => e.from === svcNode!.id && e.to === netNode!.id && e.kind === "network")).toBe(true);
      expect(graph.edges.some((e) => e.from === svcNode!.id && e.to === volNode!.id && e.kind === "volume")).toBe(true);
      expect(graph.edges.some((e) => e.from === svcNode!.id && e.to === portNode!.id && e.kind === "port")).toBe(true);
      expect(graph.diff).toHaveLength(0);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-012
  test("AC-012 marks services as so-no-arquivo, so-no-swarm and diferente with both values", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      const stackDir = join(dir, "app");
      mkdirSync(stackDir, { recursive: true });
      const file = join(stackDir, "app.yaml");
      writeFileSync(file, `
services:
  web:
    image: nginx:1.28
    deploy:
      replicas: 2
  worker:
    image: worker:1
    deploy:
      replicas: 1
`);

      engine = startFakeSwarm(socket, {
        services: [
          {
            ID: "svc-web",
            Spec: {
              Name: "app_web",
              Labels: { "com.docker.stack.namespace": "app" },
              Mode: { Replicated: { Replicas: 1 } },
              TaskTemplate: { ContainerSpec: { Image: "nginx:1.27@sha256:abcd" } },
            },
          },
          {
            ID: "svc-cron",
            Spec: {
              Name: "app_cron",
              Labels: { "com.docker.stack.namespace": "app" },
              Mode: { Replicated: { Replicas: 1 } },
              TaskTemplate: { ContainerSpec: { Image: "cron:1" } },
            },
          },
        ],
        tasks: [
          { ID: "t1", ServiceID: "svc-web", DesiredState: "running", Status: { State: "running" } },
          { ID: "t2", ServiceID: "svc-cron", DesiredState: "running", Status: { State: "running" } },
        ],
      });

      const client = new DockerClient(socket);
      await adoptStack(client, "app", file, { db, baseDir: homeDir });

      const graph = await buildStackGraph(client, "app", { db, baseDir: homeDir });
      const worker = graph.nodes.find((n) => n.kind === "service" && n.label === "worker");
      const cron = graph.nodes.find((n) => n.kind === "service" && n.label === "cron");
      const web = graph.nodes.find((n) => n.kind === "service" && n.label === "web");

      expect(worker?.status).toBe("so-no-arquivo");
      expect(cron?.status).toBe("so-no-swarm");
      expect(web?.status).toBe("diferente");
      expect(web?.diff?.fileImage).toBe("nginx:1.28");
      expect(web?.diff?.swarmImage).toBe("nginx:1.27");
      expect(graph.diff.map((d) => d.service).sort()).toEqual(["cron", "web", "worker"]);
    } finally {
      db.close();
    }
  });

  // SPECSFY: AC-013
  test("AC-013 builds Swarm-only graph with source null for an unmanaged stack", async () => {
    const db = openServiceDb({ path: join(dir, "service.db") });
    try {
      engine = startFakeSwarm(socket, {
        services: [
          {
            ID: "svc-n8n",
            Spec: {
              Name: "n8n-v3_editor",
              Labels: { "com.docker.stack.namespace": "n8n-v3" },
              Mode: { Replicated: { Replicas: 1 } },
              TaskTemplate: {
                ContainerSpec: {
                  Image: "n8nio/n8n:3",
                  Mounts: [{ Type: "volume", Source: "n8n_data", Target: "/home/node/.n8n" }],
                },
                Networks: [{ Target: "net-1" }],
              },
            },
          },
        ],
        tasks: [{ ID: "t1", ServiceID: "svc-n8n", DesiredState: "running", Status: { State: "running" } }],
        networks: [{ Id: "net-1", Name: "network_swarm_public", Driver: "overlay", Scope: "swarm" }],
      });

      const client = new DockerClient(socket);
      const graph = await buildStackGraph(client, "n8n-v3", { db, baseDir: homeDir });
      expect(graph.source).toBeNull();
      expect(graph.nodes.some((n) => n.kind === "service" && n.label === "editor")).toBe(true);
      expect(graph.nodes.some((n) => n.kind === "network" && n.label === "network_swarm_public")).toBe(true);
      expect(graph.nodes.some((n) => n.kind === "volume" && n.label === "n8n_data")).toBe(true);
    } finally {
      db.close();
    }
  });
});
