/**
 * Commands `docker` of spec 0034 (FR-011, FR-012 and FR-013): the five
 * collections read from a fake Engine on a temporary Unix socket, the
 * container actions and the removals with `--dry-run` and the Engine error
 * passed on without force, and the refusal with code 7 before the socket is
 * opened when the Docker access of the service (spec 0030) is off.
 *
 * The fake Engine is local to this file: it answers the reads, the inspect of
 * each kind and the POST and DELETE of the actions, and counts every request.
 * `DOCKER_HOST=unix://<socket>` points the commands at it; nothing touches
 * the real Docker.
 */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Server } from "bun";
import { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { HOME_VARIABLE } from "../core/config/paths";
import { openServiceDb } from "../service/db";
import { createAccount } from "../service/auth/store";

interface EngineContainer {
  Id: string;
  Names: string[];
  Image: string;
  ImageID: string;
  State: string;
  Status: string;
  Created: number;
  Ports: Array<{ IP?: string; PrivatePort: number; PublicPort?: number; Type: string }>;
}

/** Engine with two containers, one service, two networks, two volumes and two images. */
function startEngine(socket: string) {
  const calls: string[] = [];
  const containers: EngineContainer[] = [
    { Id: "a1b2c3d4e5f6a7b8c9d0", Names: ["/web-1"], Image: "nginx:1.27", ImageID: "sha256:img1", State: "running", Status: "Up 2 hours", Created: 1_765_000_000, Ports: [{ IP: "0.0.0.0", PrivatePort: 80, PublicPort: 8080, Type: "tcp" }] },
    { Id: "f6e5d4c3b2a1f6e5d4c3", Names: ["/db-1"], Image: "postgres:17", ImageID: "sha256:img2", State: "exited", Status: "Exited (0) 3 days ago", Created: 1_764_000_000, Ports: [] },
  ];
  const images = [
    { Id: "sha256:img1", RepoTags: ["nginx:1.27"], Size: 190_000_000, Created: 1_760_000_000 },
    { Id: "sha256:img2", RepoTags: ["postgres:17"], Size: 430_000_000, Created: 1_761_000_000 },
  ];
  const volumes = [
    { Name: "pgdata", Driver: "local", Mountpoint: "/var/lib/docker/volumes/pgdata/_data" },
    { Name: "cache", Driver: "local", Mountpoint: "/var/lib/docker/volumes/cache/_data" },
  ];
  const networks = [
    { Id: "net0000000000aa", Name: "bridge", Driver: "bridge", Scope: "local", Containers: { a1b2c3d4e5f6a7b8c9d0: {} } },
    { Id: "net0000000000bb", Name: "app", Driver: "overlay", Scope: "swarm", Containers: {} },
  ];
  const json = (data: unknown, status = 200) => Response.json(data, { status });
  const missing = (what: string) => json({ message: `No such ${what}` }, 404);
  const container = (ref: string) => containers.find((c) => c.Id.startsWith(ref) || c.Names[0] === `/${ref}`);
  const server: Server<undefined> = Bun.serve({
    unix: socket,
    fetch(req) {
      const url = new URL(req.url);
      const path = decodeURIComponent(url.pathname.replace(/^\/v\d+\.\d+/, ""));
      calls.push(`${req.method} ${path}`);
      if (req.method === "GET") {
        if (path === "/version") return json({ ApiVersion: "1.47", Version: "27.4.1" });
        if (path === "/info") return json({ Containers: 2, ContainersRunning: containers.filter((c) => c.State === "running").length, ContainersPaused: 0, ContainersStopped: 1, Images: images.length, OperatingSystem: "Debian", Architecture: "x86_64", ServerVersion: "27.4.1", Swarm: { LocalNodeState: "active", ControlAvailable: true } });
        if (path === "/containers/json") return json(containers);
        if (path === "/services") return json([{ ID: "svc1", Spec: { Name: "api", Mode: { Replicated: { Replicas: 3 } }, TaskTemplate: { ContainerSpec: { Image: "api:2" } } } }]);
        if (path === "/networks") return json(networks);
        if (path === "/volumes") return json({ Volumes: volumes });
        if (path === "/images/json") return json(images);
        const inspect = path.match(/^\/(containers|images|volumes|networks)\/(.+)\/json$/) ?? path.match(/^\/(volumes|networks)\/([^/]+)$/);
        if (inspect) {
          const [, kind, ref] = inspect;
          if (kind === "containers") return container(ref!) ? json({ Id: container(ref!)!.Id, Name: container(ref!)!.Names[0], State: { Status: container(ref!)!.State } }) : missing("container");
          if (kind === "images") return images.find((i) => i.Id === ref || i.RepoTags.includes(ref!)) ? json(images.find((i) => i.Id === ref || i.RepoTags.includes(ref!))) : missing("image");
          if (kind === "volumes") return volumes.find((v) => v.Name === ref) ? json(volumes.find((v) => v.Name === ref)) : missing("volume");
          return networks.find((n) => n.Id.startsWith(ref!) || n.Name === ref) ? json(networks.find((n) => n.Id.startsWith(ref!) || n.Name === ref)) : missing("network");
        }
      }
      const action = path.match(/^\/containers\/([^/]+)\/(start|stop|restart)$/);
      if (req.method === "POST" && action) {
        const c = container(action[1]!);
        if (!c) return missing("container");
        c.State = action[2] === "stop" ? "exited" : "running";
        return new Response(null, { status: 204 });
      }
      if (req.method === "DELETE") {
        const [, kind, ref] = path.match(/^\/(containers|images|volumes|networks)\/(.+)$/) ?? [];
        if (url.searchParams.get("force") === "1" || url.searchParams.get("force") === "true") return json({ message: "force is not expected" }, 400);
        if (kind === "containers") {
          const c = container(ref!);
          if (!c) return missing("container");
          if (c.State === "running") return json({ message: `cannot remove container "/${c.Names[0]!.slice(1)}": container is running: stop the container before removing or force remove` }, 409);
          containers.splice(containers.indexOf(c), 1);
          return new Response(null, { status: 204 });
        }
        if (kind === "images") {
          const image = images.find((i) => i.Id === ref || i.RepoTags.includes(ref!));
          if (!image) return missing("image");
          const user = containers.find((c) => c.ImageID === image.Id);
          if (user) return json({ message: `conflict: unable to delete ${image.RepoTags[0]} (cannot be forced) - image is being used by running container ${user.Names[0]!.slice(1)}` }, 409);
          images.splice(images.indexOf(image), 1);
          return json([{ Deleted: image.Id }]);
        }
        if (kind === "volumes") return volumes.some((v) => v.Name === ref) ? new Response(null, { status: 204 }) : missing("volume");
        if (kind === "networks") return networks.some((n) => n.Id.startsWith(ref!) || n.Name === ref) ? new Response(null, { status: 204 }) : missing("network");
      }
      return json({ message: "page not found" }, 404);
    },
  });
  return { calls, containers, stop: () => server.stop(true) };
}

let dir: string;
let engine: ReturnType<typeof startEngine> | undefined;
const saved = { home: process.env[HOME_VARIABLE], dockerHost: process.env.DOCKER_HOST };

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "sv-docker-cmd-"));
  process.env[HOME_VARIABLE] = join(dir, ".setupvibe");
  process.env.DOCKER_HOST = `unix://${join(dir, "docker.sock")}`;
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

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

/** Runs a command in-process like the CLI: an AppError becomes its exit code. */
async function run(id: EditionId, path: string[], args: string[] = [], options: Record<string, string | boolean> = {}) {
  const command = find(id, path);
  if (!command?.run) return { code: -1, data: undefined as any, text: `command ${path.join(" ")} not found`, message: "" };
  const ctx: Context = { args, options, json: true, path, stdout: () => {}, stderr: () => {}, interactive: false };
  try {
    const r = (await withEdition(id, () => command.run!(ctx))) as Result;
    return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text, message: "" };
  } catch (error) {
    if (error instanceof AppError) return { code: error.code, data: error.details as any, text: error.message, message: error.message };
    throw error;
  }
}

/** Service account with the Docker access on or off (spec 0030). */
function serviceAccount(dockerEnabled: boolean) {
  const db = openServiceDb();
  createAccount(db, { username: "admin", passwordHash: "x", settings: { apiEnabled: false, dockerEnabled } });
  db.close();
}

const EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];

describe("docker commands", () => {
  // SPECSFY: SPEC-0034 AC-022 US-008 FR-011 FR-012 FR-013 NFR-002 NFR-004
  test("AC-022 docker containers, services, networks, volumes e images devolvem as colunas de FR-011 nas quatro edições", async () => {
    engine = startEngine(join(dir, "docker.sock"));
    for (const id of EDITIONS) expect(find(id, ["docker", "containers"])?.run, `${id} docker containers`).toBeDefined();
    expect(find("macos", ["docker"])).toBeUndefined();

    const containers = await run("server", ["docker", "containers"]);
    expect(containers.code).toBe(0);
    const web = containers.data.containers.find((c: { name: string }) => c.name === "web-1");
    for (const field of ["id", "short_id", "name", "image", "state", "status", "ports", "cpu_percent", "mem_bytes", "created"]) expect(web).toHaveProperty(field);
    expect(web.short_id).toBe("a1b2c3d4e5f6");
    expect(web.ports).toEqual([{ ip: "0.0.0.0", private: 80, public: 8080, type: "tcp" }]);

    const services = await run("server", ["docker", "services"]);
    expect(services.data.services).toEqual([{ id: "svc1", name: "api", mode: "replicated", replicas: 3, image: "api:2" }]);

    const networks = await run("linux", ["docker", "networks"]);
    expect(networks.data.networks.find((n: { name: string }) => n.name === "bridge")).toMatchObject({ driver: "bridge", scope: "local", containers: 1 });

    const volumes = await run("omarchy", ["docker", "volumes"]);
    for (const v of volumes.data.volumes) for (const field of ["name", "driver", "mountpoint", "size_bytes", "size_measured_at"]) expect(v).toHaveProperty(field);
    // No measurement yet: the size is null ("medindo") until the 10-minute round.
    expect(volumes.data.volumes.find((v: { name: string }) => v.name === "pgdata").size_bytes).toBeNull();

    const images = await run("remote", ["docker", "images"]);
    const nginx = images.data.images.find((i: { tags: string[] }) => i.tags.includes("nginx:1.27"));
    expect(nginx).toMatchObject({ size_bytes: 190_000_000, in_use: 1 });
    expect(nginx).toHaveProperty("created");

    const info = await run("server", ["docker", "info"]);
    expect(info.data).toMatchObject({ engine_version: "27.4.1", containers: 2, running: 1 });
    // Reads never change anything on the Engine.
    expect(engine.calls.every((c) => c.startsWith("GET "))).toBe(true);
  });

  // SPECSFY: SPEC-0034 AC-023 US-008 FR-011 FR-012 FR-013 FR-017
  test("AC-023 docker container stop planeja com --dry-run, executa sem force e repassa o erro do Engine com o código 5", async () => {
    engine = startEngine(join(dir, "docker.sock"));
    const plan = await run("server", ["docker", "container", "stop"], ["web-1"], { "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.dryRun).toBe(true);
    expect(plan.data.steps[0].description).toContain("web-1");
    expect(engine.calls.some((c) => c.startsWith("POST "))).toBe(false);

    const stopped = await run("server", ["docker", "container", "stop"], ["web-1"]);
    expect(stopped.code).toBe(0);
    expect(stopped.data).toMatchObject({ action: "stop", kind: "container", state: "exited" });
    expect(engine.calls).toContain("POST /containers/a1b2c3d4e5f6a7b8c9d0/stop");

    const started = await run("server", ["docker", "container", "start"], ["web-1"]);
    expect(started.data.state).toBe("running");
    const restarted = await run("server", ["docker", "container", "restart"], ["a1b2c3d4e5f6"]);
    expect(restarted.code).toBe(0);

    // Removing asks for confirmation: without --yes in a non-interactive run it refuses with 2.
    const unconfirmed = await run("server", ["docker", "image", "remove"], ["nginx:1.27"]);
    expect(unconfirmed.code).toBe(ExitCode.USAGE);
    expect(engine.calls.some((c) => c.startsWith("DELETE "))).toBe(false);

    // An image in use: the Engine message comes back as it is, with code 5 and no force.
    const inUse = await run("server", ["docker", "image", "remove"], ["nginx:1.27"], { yes: true });
    expect(inUse.code).toBe(ExitCode.NETWORK_OR_API);
    expect(inUse.message).toContain("image is being used by running container web-1");
    expect(engine.calls.filter((c) => c.startsWith("DELETE ")).every((c) => !c.includes("force"))).toBe(true);

    const gone = await run("server", ["docker", "container", "remove"], ["nope"], { yes: true });
    expect(gone.code).toBe(ExitCode.NOT_FOUND);
    const volume = await run("server", ["docker", "volume", "remove"], ["cache"], { yes: true });
    expect(volume.code).toBe(0);
    const network = await run("server", ["docker", "network", "remove"], ["app"], { yes: true });
    expect(network.code).toBe(0);
  });

  // SPECSFY: SPEC-0034 AC-024 US-008 FR-011 FR-012 FR-013 NFR-001
  test("AC-024 com o acesso ao Docker desligado os commands saem com 7 sem abrir o socket, e sem o socket saem com 6", async () => {
    engine = startEngine(join(dir, "docker.sock"));
    serviceAccount(false);
    for (const [path, args, options] of [
      [["docker", "containers"], [], {}],
      [["docker", "info"], [], {}],
      [["docker", "container", "stop"], ["web-1"], {}],
      [["docker", "image", "remove"], ["nginx:1.27"], { yes: true }],
    ] as Array<[string[], string[], Record<string, boolean>]>) {
      const refused = await run("server", path, args, options);
      expect(refused.code, path.join(" ")).toBe(ExitCode.PERMISSION);
      expect(refused.message).toBe("Docker access is off; turn it on in the service settings.");
    }
    expect(engine.calls).toHaveLength(0);

    // Access on, socket missing: code 6 and the install hint.
    rmSync(join(dir, ".setupvibe"), { recursive: true, force: true });
    serviceAccount(true);
    engine.stop();
    engine = undefined;
    const missing = await run("server", ["docker", "containers"]);
    expect(missing.code).toBe(ExitCode.NOT_FOUND);
    expect(missing.message).toContain("install docker");
  });
});
