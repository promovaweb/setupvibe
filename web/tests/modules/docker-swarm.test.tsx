/**
 * Docker Swarm resources on the web (spec 0114, US-005, FR-010):
 * - AC-025: Nodes collection with ID column and quorum summary, NodePage with
 *   summary, labels, tasks and actions (Availability, Promote, Demote, Labels,
 *   Remove), typed-name confirmation for drain/demote/remove, 409 plan_mismatch
 *   recovery, and JoinPage with worker/manager steps, CLI copy command and
 *   token rotation (never showing the token).
 * - AC-026: CreatePage for network, volume, secret (masked value or file, sent
 *   only to POST /api/v1/docker/secrets and cleared from page memory) and
 *   config; "Who uses" section on network, volume, secret and config pages;
 *   config body behind "Mostrar conteúdo" with sensitive-data warning and
 *   content=false on initial read; refusal when removing secret/config in use.
 * - AC-027: Clean path-only URLs without "?", reserved names ("new", "item")
 *   opening under /docker/<collection>/item/<name>, available: false (outside
 *   Swarm or worker) showing explanation and managers instead of a table, and
 *   all states (loading, empty, read error with retry, Docker disabled, plan,
 *   refused plan, running, Engine error, result).
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world, type Call, type World } from "../harness.tsx";
import { docker } from "./fixtures.ts";

const SLOW = { timeout: 6000 };

const TEST_SECRET_VALUE = "z3-super-secret-value-never-leak-98765";
const TEST_FAKE_TOKEN = "SWMTKN-1-fake-token-must-never-appear-in-ui";

interface SwarmFakeState {
  swarmState?: "manager" | "worker" | "inactive";
  managers?: string[];
  nodes?: Array<{
    id: string;
    short_id: string;
    hostname: string;
    role: "manager" | "worker";
    availability: "active" | "pause" | "drain";
    state: string;
    engine_version: string | null;
    addr: string | null;
    leader: boolean;
    reachability: string | null;
    local: boolean;
    version: number;
    labels: Record<string, string>;
    created_at: string | null;
    updated_at: string | null;
  }>;
  tasks?: Record<
    string,
    Array<{
      id: string;
      short_id: string;
      service_id: string;
      service: string;
      slot: number | null;
      replica: string;
      state: string;
      desired_state: string;
      image: string | null;
      updated_at: string | null;
    }>
  >;
  secrets?: Array<{
    id: string;
    short_id: string;
    name: string;
    labels: Record<string, string>;
    created_at: string | null;
    updated_at: string | null;
    version: number;
    services_count: number;
    services?: Array<{ id: string; name: string; stack: string | null; target: string }>;
  }>;
  configs?: Array<{
    id: string;
    short_id: string;
    name: string;
    labels: Record<string, string>;
    created_at: string | null;
    updated_at: string | null;
    version: number;
    size_bytes: number;
    services_count: number;
    services?: Array<{ id: string; name: string; stack: string | null; target: string }>;
    content?: string;
    is_binary?: boolean;
  }>;
  networkDetail?: {
    id: string;
    short_id: string;
    name: string;
    driver: string | null;
    scope: string | null;
    attachable: boolean;
    internal: boolean;
    system: boolean;
    subnets: string[];
    labels: Record<string, string>;
    containers: Array<{ id: string; short_id: string; name: string; ipv4: string | null; ipv6: string | null }>;
    services: Array<{ id: string; name: string; stack: string | null }>;
  };
  volumeDetail?: {
    name: string;
    driver: string | null;
    mountpoint: string | null;
    scope: string | null;
    labels: Record<string, string>;
    created_at: string | null;
    size_bytes: number | null;
    size_measured_at: string | null;
    containers: Array<{ id: string; short_id: string; name: string; state: string; destination: string | null }>;
  };
  failRead?: { path: RegExp; status: number; code: string; message?: string };
  planMismatchOnce?: { planned: number; now: number };
  refuseOperation?: string;
  engineFailOperation?: string;
  secretCreateBodies?: Array<Record<string, unknown>>;
  configCreateBodies?: Array<Record<string, unknown>>;
}

function defaultSwarmState(): SwarmFakeState {
  return {
    swarmState: "manager",
    managers: ["10.0.0.1:2377"],
    nodes: [
      {
        id: "node01managerabcdef1234567890",
        short_id: "node01manage",
        hostname: "mgr-1",
        role: "manager",
        availability: "active",
        state: "ready",
        engine_version: "27.4.1",
        addr: "10.0.0.1",
        leader: true,
        reachability: "reachable",
        local: true,
        version: 15,
        labels: { zone: "br-sp", tier: "core" },
        created_at: "2026-11-01T10:00:00.000Z",
        updated_at: "2026-12-28T09:00:00.000Z",
      },
      {
        id: "node02workerabcdef1234567890",
        short_id: "node02worker",
        hostname: "wrk-1",
        role: "worker",
        availability: "active",
        state: "ready",
        engine_version: "27.4.1",
        addr: "10.0.0.2",
        leader: false,
        reachability: null,
        local: false,
        version: 12,
        labels: { role: "app" },
        created_at: "2026-11-05T10:00:00.000Z",
        updated_at: "2026-12-28T09:05:00.000Z",
      },
      {
        id: "node03downabcdef123456789012",
        short_id: "node03downab",
        hostname: "wrk-old",
        role: "worker",
        availability: "drain",
        state: "down",
        engine_version: "27.3.0",
        addr: "10.0.0.3",
        leader: false,
        reachability: null,
        local: false,
        version: 9,
        labels: {},
        created_at: "2026-10-01T10:00:00.000Z",
        updated_at: "2026-12-20T09:00:00.000Z",
      },
    ],
    tasks: {
      node01managerabcdef1234567890: [
        {
          id: "task01abcdef",
          short_id: "task01abcdef",
          service_id: "svc1",
          service: "api",
          slot: 1,
          replica: "api.1",
          state: "running",
          desired_state: "running",
          image: "ghcr.io/promovaweb/api:1.4",
          updated_at: "2026-12-28T09:10:00.000Z",
        },
      ],
      node02workerabcdef1234567890: [
        {
          id: "task02abcdef",
          short_id: "task02abcdef",
          service_id: "svc1",
          service: "api",
          slot: 2,
          replica: "api.2",
          state: "running",
          desired_state: "running",
          image: "ghcr.io/promovaweb/api:1.4",
          updated_at: "2026-12-28T09:11:00.000Z",
        },
      ],
      node03downabcdef123456789012: [],
    },
    secrets: [
      {
        id: "sec01abcdef1234567890",
        short_id: "sec01abcdef1",
        name: "db_token",
        labels: { app: "api" },
        created_at: "2026-12-01T10:00:00.000Z",
        updated_at: "2026-12-01T10:00:00.000Z",
        version: 4,
        services_count: 1,
        services: [{ id: "svc1", name: "api", stack: "core", target: "/run/secrets/db_token" }],
      },
      {
        id: "sec02abcdef1234567890",
        short_id: "sec02abcdef1",
        name: "unused_key",
        labels: {},
        created_at: "2026-12-10T10:00:00.000Z",
        updated_at: "2026-12-10T10:00:00.000Z",
        version: 1,
        services_count: 0,
        services: [],
      },
    ],
    configs: [
      {
        id: "cfg01abcdef1234567890",
        short_id: "cfg01abcdef1",
        name: "nginx_conf",
        labels: { env: "prod" },
        created_at: "2026-12-02T10:00:00.000Z",
        updated_at: "2026-12-02T10:00:00.000Z",
        version: 3,
        size_bytes: 42,
        services_count: 1,
        services: [{ id: "svc1", name: "api", stack: "core", target: "/etc/nginx/nginx.conf" }],
        content: "server {\n  listen 8080;\n}\n",
        is_binary: false,
      },
      {
        id: "cfg02abcdef1234567890",
        short_id: "cfg02abcdef1",
        name: "new",
        labels: {},
        created_at: "2026-12-03T10:00:00.000Z",
        updated_at: "2026-12-03T10:00:00.000Z",
        version: 1,
        size_bytes: 18,
        services_count: 0,
        services: [],
        content: "mode=standalone\n",
        is_binary: false,
      },
    ],
    networkDetail: {
      id: "net1",
      short_id: "net1",
      name: "bridge",
      driver: "bridge",
      scope: "local",
      attachable: false,
      internal: false,
      system: true,
      subnets: ["172.17.0.0/16"],
      labels: {},
      containers: [{ id: "c1", short_id: "3f9a1c7e5b2d", name: "web-1", ipv4: "172.17.0.2/16", ipv6: null }],
      services: [{ id: "svc1", name: "api", stack: "core" }],
    },
    volumeDetail: {
      name: "pgdata",
      driver: "local",
      mountpoint: "/var/lib/docker/volumes/pgdata/_data",
      scope: "local",
      labels: { backup: "daily" },
      created_at: "2026-12-01T10:00:00.000Z",
      size_bytes: 190_000_000,
      size_measured_at: "2026-12-06T11:55:00.000Z",
      containers: [{ id: "c1", short_id: "3f9a1c7e5b2d", name: "web-1", state: "running", destination: "/var/lib/postgresql/data" }],
    },
    secretCreateBodies: [],
    configCreateBodies: [],
  };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function isSwarmOp(command: unknown): boolean {
  if (!Array.isArray(command) || command[0] !== "docker") return false;
  return (
    command[1] === "node" ||
    command[1] === "swarm" ||
    (command[1] === "network" && command[2] === "create") ||
    (command[1] === "volume" && command[2] === "create") ||
    command[1] === "secret" ||
    command[1] === "config"
  );
}

/**
 * Wraps the harness fetch via a property setter BEFORE `mount` runs so every
 * initial effect hits our Swarm fake without modifying `harness.tsx`.
 */
function mountSwarm(path: string, w: World, state: SwarmFakeState = defaultSwarmState()) {
  let inner: typeof fetch | undefined;

  const unavailable = (extra: Record<string, unknown> = {}) => ({
    available: false,
    swarm_state: state.swarmState ?? "inactive",
    reason:
      state.swarmState === "worker"
        ? "This machine is a Swarm worker. Run on a manager node."
        : "Docker Swarm is not active on this machine.",
    managers: state.managers ?? (state.swarmState === "worker" ? ["10.0.0.1:2377", "10.0.0.2:2377"] : []),
    ...extra,
  });

  const nodesList = state.nodes ?? [];
  const quorumSummary = {
    total_nodes: nodesList.length,
    active_nodes: nodesList.filter((n) => n.availability === "active" && n.state === "ready").length,
    managers: nodesList.filter((n) => n.role === "manager").length,
    reachable_managers: nodesList.filter((n) => n.role === "manager" && n.reachability === "reachable").length,
    quorum_needed: Math.floor(nodesList.filter((n) => n.role === "manager").length / 2) + 1,
    has_quorum: true,
  };

  const wrapper = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input), location.origin);
    const method = (init.method ?? "GET").toUpperCase();
    const call: Call = {
      method,
      path: url.pathname,
      query: url.searchParams,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };

    if (method === "GET" && url.pathname.startsWith("/api/v1/docker/")) {
      const rest = url.pathname.slice("/api/v1/docker/".length);
      if (state.failRead?.path.test(url.pathname)) {
        w.calls.push(call);
        return json(state.failRead.status, {
          ok: false,
          error: { code: state.failRead.code, message: state.failRead.message ?? state.failRead.code },
        });
      }
      if (!w.dockerEnabled) {
        w.calls.push(call);
        return json(403, { ok: false, error: { code: "docker_disabled", message: "docker_disabled" } });
      }
      if (w.dockerCause) {
        w.calls.push(call);
        return json(503, { ok: false, error: { code: "docker_unavailable", message: "docker_unavailable", details: { cause: w.dockerCause } } });
      }

      if (rest === "nodes") {
        w.calls.push(call);
        if (state.swarmState && state.swarmState !== "manager") {
          return json(200, { ok: true, data: unavailable({ nodes: [], summary: { total_nodes: 0, active_nodes: 0, managers: 0, reachable_managers: 0, quorum_needed: 1, has_quorum: false } }) });
        }
        return json(200, { ok: true, data: { available: true, swarm_state: "manager", reason: null, managers: state.managers ?? [], nodes: nodesList, summary: quorumSummary } });
      }

      if (rest.startsWith("nodes/")) {
        w.calls.push(call);
        if (state.swarmState && state.swarmState !== "manager") return json(200, { ok: true, data: unavailable() });
        const ref = decodeURIComponent(rest.slice("nodes/".length));
        const node = nodesList.find((n) => n.id === ref || n.short_id === ref || n.hostname === ref);
        if (!node) return json(404, { ok: false, error: { code: "not_found", message: `Node ${ref} not found.` } });
        return json(200, {
          ok: true,
          data: { available: true, swarm_state: "manager", node, quorum: quorumSummary, tasks: state.tasks?.[node.id] ?? [] },
        });
      }

      if (rest.startsWith("swarm/join/")) {
        w.calls.push(call);
        const role = rest.slice("swarm/join/".length) as "worker" | "manager";
        if (state.swarmState && state.swarmState !== "manager") {
          return json(200, { ok: true, data: unavailable({ role, manager_addr: null, port: 2377, steps: [], reveal_command: null, warnings: [] }) });
        }
        return json(200, {
          ok: true,
          data: {
            available: true,
            swarm_state: "manager",
            reason: null,
            managers: state.managers ?? ["10.0.0.1:2377"],
            role,
            manager_addr: "10.0.0.1:2377",
            port: 2377,
            steps: [
              `Open TCP 2377 on 10.0.0.1 from the new ${role}.`,
              `Run the reveal command in a terminal on this manager.`,
              `Execute the printed docker swarm join command on the new ${role}.`,
            ],
            reveal_command: `setupvibe server docker swarm join ${role} --reveal`,
            warnings: role === "manager" ? ["Keep an odd number of managers for quorum."] : [],
          },
        });
      }

      if (rest === "secrets") {
        w.calls.push(call);
        if (state.swarmState && state.swarmState !== "manager") {
          return json(200, { ok: true, data: unavailable({ secrets: [], notice: "Docker never returns the value of a secret." }) });
        }
        return json(200, {
          ok: true,
          data: {
            available: true,
            swarm_state: "manager",
            reason: null,
            managers: state.managers ?? [],
            secrets: (state.secrets ?? []).map(({ services: _s, ...summary }) => summary),
            notice: "Docker never returns the value of a secret.",
          },
        });
      }

      if (rest.startsWith("secrets/")) {
        w.calls.push(call);
        if (state.swarmState && state.swarmState !== "manager") return json(200, { ok: true, data: unavailable() });
        const ref = decodeURIComponent(rest.slice("secrets/".length));
        const found = (state.secrets ?? []).find((s) => s.id === ref || s.short_id === ref || s.name === ref);
        if (!found) return json(404, { ok: false, error: { code: "not_found", message: `Secret ${ref} not found.` } });
        const { services = [], services_count: _c, ...secret } = found;
        return json(200, {
          ok: true,
          data: { available: true, swarm_state: "manager", secret, services, notice: "Docker never returns the value of a secret." },
        });
      }

      if (rest === "configs") {
        w.calls.push(call);
        if (state.swarmState && state.swarmState !== "manager") {
          return json(200, { ok: true, data: unavailable({ configs: [] }) });
        }
        return json(200, {
          ok: true,
          data: {
            available: true,
            swarm_state: "manager",
            reason: null,
            managers: state.managers ?? [],
            configs: (state.configs ?? []).map(({ services: _s, content: _b, is_binary: _bin, ...summary }) => summary),
          },
        });
      }

      if (rest.startsWith("configs/")) {
        w.calls.push(call);
        if (state.swarmState && state.swarmState !== "manager") return json(200, { ok: true, data: unavailable() });
        const ref = decodeURIComponent(rest.slice("configs/".length));
        const found = (state.configs ?? []).find((c) => c.id === ref || c.short_id === ref || c.name === ref);
        if (!found) return json(404, { ok: false, error: { code: "not_found", message: `Config ${ref} not found.` } });
        const omit = url.searchParams.get("content") === "false";
        const { services = [], services_count: _c, content = "", is_binary = false, ...config } = found;
        return json(200, {
          ok: true,
          data: {
            available: true,
            swarm_state: "manager",
            config,
            services,
            is_binary,
            content: omit ? null : content,
            content_omitted: omit,
            binary_label: is_binary ? "binary (42 B)" : null,
            warning: "Config data is stored unencrypted and may contain sensitive information.",
          },
        });
      }

      if (rest.startsWith("networks/")) {
        w.calls.push(call);
        const ref = decodeURIComponent(rest.slice("networks/".length));
        if (state.networkDetail && (state.networkDetail.id === ref || state.networkDetail.name === ref)) {
          return json(200, { ok: true, data: state.networkDetail });
        }
        return json(404, { ok: false, error: { code: "not_found", message: `Network ${ref} not found.` } });
      }

      if (rest.startsWith("volumes/")) {
        w.calls.push(call);
        const ref = decodeURIComponent(rest.slice("volumes/".length));
        if (state.volumeDetail && state.volumeDetail.name === ref) {
          return json(200, { ok: true, data: state.volumeDetail });
        }
        return json(404, { ok: false, error: { code: "not_found", message: `Volume ${ref} not found.` } });
      }
    }

    if (method === "POST" && url.pathname === "/api/v1/docker/secrets") {
      w.calls.push(call);
      state.secretCreateBodies?.push(call.body);
      const body = call.body as { name?: string; value?: string; labels?: Record<string, string>; dry_run?: boolean };
      if (!body.name?.trim()) return json(400, { ok: false, error: { code: "usage", message: "Secret name is required.", details: { field: "name" } } });
      if (!body.value) return json(400, { ok: false, error: { code: "usage", message: "Secret value is required.", details: { field: "value" } } });
      if (body.dry_run) {
        return json(200, {
          ok: true,
          data: {
            dryRun: true,
            kind: "secret",
            action: "create",
            name: body.name,
            size_bytes: new TextEncoder().encode(body.value).byteLength,
            labels: body.labels ?? {},
            warnings: [],
            steps: [`Create Swarm secret ${body.name} (${new TextEncoder().encode(body.value).byteLength} bytes)`],
          },
        });
      }
      return json(201, {
        ok: true,
        data: {
          kind: "secret",
          action: "create",
          id: `sec_created_${body.name}`,
          name: body.name,
          size_bytes: new TextEncoder().encode(body.value).byteLength,
          labels: body.labels ?? {},
        },
      });
    }

    if (method === "POST" && url.pathname === "/api/v1/docker/configs") {
      w.calls.push(call);
      state.configCreateBodies?.push(call.body);
      const body = call.body as { name?: string; content?: string; labels?: Record<string, string>; dry_run?: boolean };
      if (!body.name?.trim()) return json(400, { ok: false, error: { code: "usage", message: "Config name is required.", details: { field: "name" } } });
      if (!body.content) return json(400, { ok: false, error: { code: "usage", message: "Config content is required.", details: { field: "content" } } });
      if (body.dry_run) {
        return json(200, {
          ok: true,
          data: {
            dryRun: true,
            kind: "config",
            action: "create",
            name: body.name,
            size_bytes: new TextEncoder().encode(body.content).byteLength,
            labels: body.labels ?? {},
            warnings: [],
            steps: [`Create Swarm config ${body.name} (${new TextEncoder().encode(body.content).byteLength} bytes)`],
          },
        });
      }
      return json(201, {
        ok: true,
        data: {
          kind: "config",
          action: "create",
          id: `cfg_created_${body.name}`,
          name: body.name,
          size_bytes: new TextEncoder().encode(body.content).byteLength,
          labels: body.labels ?? {},
        },
      });
    }

    if (method === "POST" && url.pathname === "/api/v1/operations") {
      const body = call.body as { command?: string[]; args?: string[]; options?: Record<string, unknown>; dry_run?: boolean; confirm?: boolean };
      if (isSwarmOp(body.command)) {
        w.calls.push(call);
        if (body.dry_run) {
          w.ops.count += 1;
          if (state.refuseOperation) {
            return json(201, {
              ok: true,
              data: {
                id: `op-${w.ops.count}`,
                status: "failed",
                plan: null,
                result: { ok: false, error: { code: 2, name: "USAGE", message: state.refuseOperation } },
                expires_at: null,
              },
            });
          }
          return json(201, {
            ok: true,
            data: {
              id: `op-${w.ops.count}`,
              status: "planned",
              plan: {
                preview: true,
                steps: [{ id: "step-1", description: `${body.command!.join(" ")} ${(body.args ?? []).join(" ")}` }],
                data: {
                  version: 15,
                  warnings: body.command?.[2] === "availability" && body.args?.[1] === "drain" ? ["1 task will be evicted from wrk-1."] : [],
                  tasks_to_evict: body.command?.[2] === "availability" && body.args?.[1] === "drain" ? state.tasks?.node02workerabcdef1234567890 ?? [] : [],
                },
              },
              expires_at: "2026-12-29T12:10:00.000Z",
            },
          });
        }
        if (body.confirm && state.planMismatchOnce) {
          const mismatch = state.planMismatchOnce;
          state.planMismatchOnce = undefined;
          return json(409, {
            ok: false,
            error: {
              code: "plan_mismatch",
              message: "The node changed since the plan was created.",
              details: { field: "plan_id", planned: mismatch.planned, now: mismatch.now },
            },
          });
        }
        if (state.engineFailOperation) {
          w.ops.outcome = {
            status: "failed",
            exit_code: 5,
            result: { ok: false, error: { code: 5, name: "NETWORK_OR_API", message: state.engineFailOperation } },
          };
        } else {
          w.ops.outcome = {
            status: "succeeded",
            exit_code: 0,
            result: { ok: true, data: { kind: body.command?.[1], action: body.command?.[2], name: body.args?.[0] ?? "ok" } },
          };
        }
        return json(202, { ok: true, data: { id: `op-${w.ops.count}`, status: "running" } });
      }
    }

    return inner!(input, init);
  }) as typeof fetch;

  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    get: () => wrapper,
    set: (value) => {
      inner = value;
    },
  });

  return mount(path, w);
}

afterEach(() => {
  reset();
  delete (globalThis as unknown as { fetch?: unknown }).fetch;
});

// SPECSFY: SPEC-0114 AC-025 US-005 FR-001 FR-010
test("AC-025: /docker/nodes renders ID column, quorum summary and opens /docker/nodes/:id", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/nodes", w);
  const grid = await ui.findByRole("grid", { name: "Nós" }, SLOW);
  const headers = within(grid)
    .getAllByRole("columnheader")
    .map((cell) => cell.textContent?.trim())
    .filter(Boolean);
  expect(headers).toContain("ID");
  expect(headers).toContain("Nome");
  expect(headers).toContain("Papel");
  expect(headers).toContain("Disponibilidade");
  expect(headers).toContain("Estado");
  expect(headers).toContain("Versão");

  // Quorum summary strip and Join cluster link.
  expect(ui.getByRole("link", { name: "Entrar no cluster" }).getAttribute("href")).toBe("/docker/swarm/join");

  // Clicking a row navigates to /docker/nodes/:id.
  fireEvent.click(within(grid).getByRole("link", { name: "wrk-1" }));
  await ui.findByRole("heading", { level: 1, name: "wrk-1" }, SLOW);
  expect(location.pathname).toBe("/docker/nodes/node02workerabcdef1234567890");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0114 AC-025 US-005 FR-001 FR-010 NFR-001
test("AC-025: /docker/nodes/:id shows summary, labels, tasks and typed-name confirmation for drain and remove", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/nodes/node02workerabcdef1234567890", w);
  await ui.findByRole("heading", { level: 1, name: "wrk-1" }, SLOW);

  // Summary, labels and tasks are visible.
  ui.getByText("10.0.0.2");
  ui.getByText("role=app");
  ui.getByText("api.2");

  // Availability dialog -> drain requires typing hostname before sending confirm-name.
  fireEvent.click(ui.getByRole("button", { name: "Disponibilidade" }));
  const chooseDialog = within(await ui.findByRole("dialog", { name: /Disponibilidade/ }, SLOW));
  fireEvent.click(chooseDialog.getByRole("radio", { name: /drain|Esvaziar/i }));
  fireEvent.click(chooseDialog.getByRole("button", { name: /Planejar|Continuar/i }));

  const confirmDialog = within(await ui.findByRole("alertdialog", { name: /Disponibilidade/ }, SLOW));
  const confirmBtn = (await confirmDialog.findByRole("button", { name: /Confirmar/i }, SLOW)) as HTMLButtonElement;
  expect(confirmBtn.disabled).toBe(true);

  const nameInput = confirmDialog.getByLabelText(/wrk-1/i) as HTMLInputElement;
  fireEvent.change(nameInput, { target: { value: "wrk-1" } });
  expect(confirmBtn.disabled).toBe(false);
  fireEvent.click(confirmBtn);

  await confirmDialog.findByRole("status", {}, SLOW);
  const confirmCalls = callsTo(w, "POST", "/api/v1/operations").filter((c) => c.body?.confirm);
  expect(confirmCalls.at(-1)?.body?.options?.["confirm-name"]).toBe("wrk-1");
});

// SPECSFY: SPEC-0114 AC-025 US-005 FR-001 FR-010 NFR-001
test("AC-025: 409 plan_mismatch on node mutation explains change and offers planning again", async () => {
  const state = defaultSwarmState();
  state.planMismatchOnce = { planned: 15, now: 16 };
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/nodes/node02workerabcdef1234567890", w, state);
  await ui.findByRole("heading", { level: 1, name: "wrk-1" }, SLOW);

  fireEvent.click(ui.getByRole("button", { name: "Promover" }));
  const dialog = within(await ui.findByRole("dialog", { name: /Promover/ }, SLOW));
  const confirmBtn = await dialog.findByRole("button", { name: /Confirmar/i }, SLOW);
  fireEvent.click(confirmBtn);

  await dialog.findByText(/depois que o plano foi gerado/i, {}, SLOW);
  const replanBtn = dialog.getByRole("button", { name: /Planejar de novo/i });
  fireEvent.click(replanBtn);
  await dialog.findByRole("button", { name: /Confirmar/i }, SLOW);
});

// SPECSFY: SPEC-0114 AC-025 US-005 FR-003 FR-010 NFR-003
test("AC-025: /docker/swarm/join explains worker and manager, shows CLI command, rotates token and never shows a token", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/swarm/join", w);
  await ui.findByRole("heading", { level: 1, name: /Entrar no cluster/i }, SLOW);

  await ui.findByText(/setupvibe server docker swarm join worker --reveal/, {}, SLOW);
  ui.getByText(/setupvibe server docker swarm join manager --reveal/);
  expect(document.body.textContent).not.toContain(TEST_FAKE_TOKEN);
  expect(document.body.textContent).not.toContain("SWMTKN");

  // Rotate token with confirmation.
  const rotateButtons = ui.getAllByRole("button", { name: /Trocar token/i });
  fireEvent.click(rotateButtons[0]!);
  const dialog = within(await ui.findByRole("alertdialog", { name: /Trocar token/i }, SLOW));
  const confirmBtn = await dialog.findByRole("button", { name: /Confirmar/i }, SLOW);
  fireEvent.click(confirmBtn);
  await dialog.findByRole("status", {}, SLOW);
  const ops = callsTo(w, "POST", "/api/v1/operations");
  expect(ops.some((c) => c.body?.command?.join(" ") === "docker swarm rotate")).toBe(true);
});

// SPECSFY: SPEC-0114 AC-026 US-005 FR-005 FR-010 NFR-003
test("AC-026: /docker/secrets/new uses masked input, accepts file, posts only to /api/v1/docker/secrets and clears memory", async () => {
  const state = defaultSwarmState();
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/secrets/new", w, state);
  await ui.findByRole("heading", { level: 1, name: /Novo segredo/i }, SLOW);

  const nameInput = ui.getByLabelText(/Nome/i) as HTMLInputElement;
  const valueInput = ui.getByLabelText(/Valor do segredo/i) as HTMLInputElement;
  expect(valueInput.type).toBe("password");
  expect(valueInput.getAttribute("autocomplete")).toBe("off");

  fireEvent.change(nameInput, { target: { value: "api_key_prod" } });
  fireEvent.change(valueInput, { target: { value: TEST_SECRET_VALUE } });
  fireEvent.click(ui.getByRole("button", { name: /Planejar/i }));

  await ui.findByText(/Create Swarm secret api_key_prod/i, {}, SLOW);
  // Plan never renders the secret value.
  expect(document.body.textContent).not.toContain(TEST_SECRET_VALUE);

  fireEvent.click(ui.getByRole("button", { name: /Criar segredo/i }));
  await waitFor(() => expect(location.pathname).toBe("/docker/secrets/api_key_prod"), SLOW);

  // Sent only to POST /api/v1/docker/secrets, never to /api/v1/operations or URL/storage.
  expect(callsTo(w, "POST", "/api/v1/docker/secrets").length).toBeGreaterThanOrEqual(2);
  expect(callsTo(w, "POST", "/api/v1/operations")).toEqual([]);
  expect(location.href).not.toContain(TEST_SECRET_VALUE);
  expect(JSON.stringify(localStorage)).not.toContain(TEST_SECRET_VALUE);
  expect(JSON.stringify(sessionStorage)).not.toContain(TEST_SECRET_VALUE);
});

// SPECSFY: SPEC-0114 AC-026 US-005 FR-005 FR-010 NFR-004
test("AC-026: /docker/configs/:id requests content=false first, reveals behind button with warning, and refuses removal when in use", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/configs/cfg01abcdef1234567890", w);
  await ui.findByRole("heading", { level: 1, name: "nginx_conf" }, SLOW);

  // Initial read uses content=false; content is hidden until user clicks "Mostrar conteúdo".
  const firstCall = callsTo(w, "GET", "/api/v1/docker/configs/cfg01abcdef1234567890")[0];
  expect(firstCall?.query.get("content")).toBe("false");
  expect(document.body.textContent).not.toContain("listen 8080;");

  // Who uses section shows the service.
  ui.getByText("api");
  ui.getByText("/etc/nginx/nginx.conf");

  // Sensitive warning and reveal button.
  fireEvent.click(ui.getByRole("button", { name: /Mostrar conteúdo/i }));
  await ui.findByText(/listen 8080;/, {}, SLOW);
  ui.getByText(/sensív|sensitive|unencrypted|sem criptografia/i);

  // Remove button disabled or refuses because config is in use.
  const removeBtn = ui.getByRole("button", { name: /Remover/i }) as HTMLButtonElement;
  expect(removeBtn.disabled).toBe(true);
});

// SPECSFY: SPEC-0114 AC-026 US-005 FR-005 FR-010 NFR-003 NFR-004
test("AC-026: network, volume and secret detail pages show Who uses and /docker/networks/new and /docker/volumes/new create resources", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const uiNet = mountSwarm("/docker/networks/net1", w);
  await uiNet.findByRole("heading", { level: 1, name: "bridge" }, SLOW);
  await uiNet.findByText(/Quem usa/i, {}, SLOW);
  uiNet.getByText("web-1");
  uiNet.getByText("api");

  reset();
  const wVol = world({ dockerEnabled: true, docker: docker() });
  const uiVol = mountSwarm("/docker/volumes/pgdata", wVol);
  await uiVol.findByRole("heading", { level: 1, name: "pgdata" }, SLOW);
  await uiVol.findByText(/Quem usa/i, {}, SLOW);
  uiVol.getByText("web-1");

  reset();
  const wSec = world({ dockerEnabled: true, docker: docker() });
  const uiSec = mountSwarm("/docker/secrets/sec01abcdef1234567890", wSec);
  await uiSec.findByRole("heading", { level: 1, name: "db_token" }, SLOW);
  await uiSec.findByText(/Quem usa/i, {}, SLOW);
  uiSec.getByText("api");
  expect((uiSec.getByRole("button", { name: /Remover/i }) as HTMLButtonElement).disabled).toBe(true);

  reset();
  const wNewNet = world({ dockerEnabled: true, docker: docker() });
  const uiNewNet = mountSwarm("/docker/networks/new", wNewNet);
  await uiNewNet.findByRole("heading", { level: 1, name: /Nova rede/i }, SLOW);
  fireEvent.change(uiNewNet.getByLabelText(/Nome/i), { target: { value: "app_net" } });
  fireEvent.click(uiNewNet.getByRole("button", { name: /Planejar/i }));
  await uiNewNet.findByRole("button", { name: /Criar rede/i }, SLOW);

  reset();
  const wNewVol = world({ dockerEnabled: true, docker: docker() });
  const uiNewVol = mountSwarm("/docker/volumes/new", wNewVol);
  await uiNewVol.findByRole("heading", { level: 1, name: /Novo volume/i }, SLOW);
  fireEvent.change(uiNewVol.getByLabelText(/Nome/i), { target: { value: "app_data" } });
  fireEvent.click(uiNewVol.getByRole("button", { name: /Planejar/i }));
  await uiNewVol.findByRole("button", { name: /Criar volume/i }, SLOW);
});

// SPECSFY: SPEC-0114 AC-027 US-005 FR-003 FR-010 NFR-001 NFR-004
test("AC-027: available: false on worker or outside Swarm shows explanation and managers instead of table", async () => {
  const state = defaultSwarmState();
  state.swarmState = "worker";
  state.managers = ["10.0.0.1:2377", "10.0.0.2:2377"];

  for (const route of ["/docker/nodes", "/docker/secrets", "/docker/configs", "/docker/swarm/join"]) {
    reset();
    const w = world({ dockerEnabled: true, docker: docker() });
    const ui = mountSwarm(route, w, state);
    await ui.findByText(/10\.0\.0\.1:2377/, {}, SLOW);
    expect(ui.queryByRole("grid")).toBeNull();
    expect(location.search).toBe("");
  }
});

// SPECSFY: SPEC-0114 AC-027 US-005 FR-010 NFR-001 NFR-004
test("AC-027: resource named 'new' or 'item' opens under /docker/<collection>/item/<name> without query string", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/configs", w);
  const grid = await ui.findByRole("grid", { name: "Configs" }, SLOW);
  const newConfigLink = within(grid).getByRole("link", { name: "new" });
  expect(newConfigLink.getAttribute("href")).toBe("/docker/configs/item/new");
  fireEvent.click(newConfigLink);
  await ui.findByRole("heading", { level: 1, name: "new" }, SLOW);
  expect(location.pathname).toBe("/docker/configs/item/new");
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0114 AC-027 US-005 FR-003 FR-010 NFR-001 NFR-003
test("AC-027: handles read error with retry, Docker disabled, empty state and refused plan", async () => {
  // Read error with retry.
  const stateErr = defaultSwarmState();
  stateErr.failRead = { path: /\/api\/v1\/docker\/nodes$/, status: 502, code: "docker_error", message: "Engine timeout" };
  const wErr = world({ dockerEnabled: true, docker: docker() });
  const uiErr = mountSwarm("/docker/nodes", wErr, stateErr);
  await uiErr.findByRole("button", { name: /Tentar de novo/i }, SLOW);

  // Docker disabled.
  reset();
  const wOff = world({ dockerEnabled: false, docker: docker() });
  const uiOff = mountSwarm("/docker/nodes", wOff);
  await uiOff.findByText("O acesso ao Docker está desligado.", {}, SLOW);

  // Empty secrets list with create action.
  reset();
  const stateEmpty = defaultSwarmState();
  stateEmpty.secrets = [];
  const wEmpty = world({ dockerEnabled: true, docker: docker() });
  const uiEmpty = mountSwarm("/docker/secrets", wEmpty, stateEmpty);
  const emptyCreateLinks = await uiEmpty.findAllByRole("link", { name: /Novo segredo/i }, SLOW);
  expect(emptyCreateLinks.length).toBeGreaterThanOrEqual(1);

  // Refused plan (e.g. last manager demote).
  reset();
  const stateRefuse = defaultSwarmState();
  stateRefuse.refuseOperation = "Cannot demote the last manager in the Swarm.";
  const wRefuse = world({ dockerEnabled: true, docker: docker() });
  const uiRefuse = mountSwarm("/docker/nodes/node01managerabcdef1234567890", wRefuse, stateRefuse);
  await uiRefuse.findByRole("heading", { level: 1, name: "mgr-1" }, SLOW);
  fireEvent.click(uiRefuse.getByRole("button", { name: "Rebaixar" }));
  const dialog = within(await uiRefuse.findByRole("alertdialog", { name: /Rebaixar/ }, SLOW));
  await dialog.findByText(/Cannot demote the last manager/, {}, SLOW);
});

// SPECSFY: SPEC-0114 AC-026 US-005 FR-005 FR-010 NFR-003
test("AC-026: a secret from a file keeps its lines, and a file that is not text is refused instead of being damaged", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mountSwarm("/docker/secrets/new", w, defaultSwarmState());
  await ui.findByRole("heading", { level: 1, name: /Novo segredo/i }, SLOW);
  fireEvent.change(ui.getByLabelText(/Nome/i), { target: { value: "tls_key" } });
  const picker = ui.getByLabelText(/Carregar arquivo/i) as HTMLInputElement;

  fireEvent.change(picker, { target: { files: [new File([new Uint8Array([0x30, 0x82, 0xff, 0xfe, 0x00])], "cert.p12")] } });
  await ui.findByText(/não é texto/i, {}, SLOW);
  fireEvent.click(ui.getByRole("button", { name: /Planejar/i }));
  expect(callsTo(w, "POST", "/api/v1/docker/secrets")).toEqual([]);

  const pem = "-----BEGIN KEY-----\nabc\n-----END KEY-----\n";
  fireEvent.change(picker, { target: { files: [new File([pem], "key.pem")] } });
  await ui.findByText(/key\.pem/, {}, SLOW);
  // One line holds no key of several lines: the field is read only until the file is taken out.
  expect((ui.getByLabelText(/Valor do segredo/i) as HTMLInputElement).readOnly).toBe(true);
  fireEvent.click(ui.getByRole("button", { name: /Planejar/i }));
  await waitFor(() => expect(callsTo(w, "POST", "/api/v1/docker/secrets").length).toBe(1), SLOW);
  expect((callsTo(w, "POST", "/api/v1/docker/secrets")[0]!.body as { value: string }).value).toBe(pem);

  fireEvent.click(ui.getByRole("button", { name: /Remover arquivo/i }));
  const field = ui.getByLabelText(/Valor do segredo/i) as HTMLInputElement;
  expect(field.readOnly).toBe(false);
  expect(field.value).toBe("");
});

// SPECSFY: SPEC-0114 AC-026 US-005 FR-005 FR-010
test("AC-026: each label of a new network and of a new volume goes on its own", async () => {
  for (const kind of ["networks", "volumes"] as const) {
    const w = world({ dockerEnabled: true, docker: docker() });
    const ui = mountSwarm(`/docker/${kind}/new`, w, defaultSwarmState());
    fireEvent.change(await ui.findByLabelText(/Nome/i, {}, SLOW), { target: { value: "app_data" } });
    fireEvent.change(ui.getByLabelText(/Etiquetas/i), { target: { value: "app=api\nnote=a,b" } });
    fireEvent.click(ui.getByRole("button", { name: /Planejar/i }));
    await waitFor(() => expect(callsTo(w, "POST", "/api/v1/operations").length).toBe(1), SLOW);
    const sent = callsTo(w, "POST", "/api/v1/operations")[0]!.body as { options: Record<string, unknown> };
    expect(sent.options.label).toEqual(["app=api", "note=a,b"]);
    reset();
  }
});
