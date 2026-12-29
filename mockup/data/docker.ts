/**
 * Mockup data for the Docker module screens (spec 0082, T008; spec 0087; spec 0088).
 */
import { docker, stackCandidates, stackDetails, stackGraphs } from "../../web/tests/modules/fixtures.ts";
import { buildWorld, DEFAULT_SEED, normalizeVariant, type MockupDataContext, type MockupWorldData } from "../lib/world.ts";

export function index(rawVariant = "default", context: MockupDataContext = {}): { world: MockupWorldData } {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;

  if (variant === "empty") {
    return {
      world: buildWorld("docker", "/docker", variant, seed, {
        docker: { containers: [], services: [], stacks: [], networks: [], volumes: [], images: [] },
      }),
    };
  }

  if (variant === "error") {
    return {
      world: buildWorld("docker", "/docker", variant, seed, {
        dockerCause: "Cannot connect to the Docker daemon at unix:///var/run/docker.sock",
      }),
    };
  }

  return {
    world: buildWorld("docker", "/docker", variant, seed),
  };
}

export function logs(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const world = buildWorld("docker", "/docker/logs/service/svc_app_web", variant, seed);

  if (variant === "empty") {
    return {
      world,
      logs: {
        kind: "service" as const,
        refId: "svc_app_web",
        name: "app_web",
        status: "live" as const,
        lines: [],
      },
    };
  }

  if (variant === "error") {
    return {
      world,
      logs: {
        kind: "service" as const,
        refId: "svc_app_web",
        name: "app_web",
        status: "error" as const,
        lines: [],
        error: "Docker Engine answered 502: daemon unavailable",
      },
    };
  }

  return {
    world,
    logs: {
      kind: "service" as const,
      refId: "svc_app_web",
      name: "app_web",
      status: "live" as const,
      lines: [
        { ts: "2026-12-22T17:10:01.000Z", stream: "stdout" as const, task: "app_web.1", node: "manager-01", line: "Server started on port 8080" },
        { ts: "2026-12-22T17:10:02.150Z", stream: "stdout" as const, task: "app_web.2", node: "worker-01", line: "Health check passed" },
        { ts: "2026-12-22T17:10:03.420Z", stream: "stderr" as const, task: "app_web.1", node: "manager-01", line: "WARN slow query 1420ms" },
      ],
    },
  };
}

export function stackDetail(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const world = buildWorld("docker", "/docker/stacks/portainer", variant, seed);
  const details = stackDetails();

  if (variant === "empty") {
    return {
      world,
      stack: {
        name: "redis",
        state: "ready" as const,
        detail: details.redis!,
      },
    };
  }

  if (variant === "error") {
    return {
      world,
      stack: {
        name: "missing-stack",
        state: "not_found" as const,
        detail: null,
      },
    };
  }

  return {
    world,
    stack: {
      name: "portainer",
      state: "ready" as const,
      detail: details.portainer!,
    },
  };
}

export function stackEditor(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const world = buildWorld("docker", "/docker/stacks/portainer/edit", variant, seed);
  const details = stackDetails();

  if (variant === "empty") {
    return {
      world,
      editor: {
        mode: "new" as const,
        name: "",
        yaml: `services:\n  web:\n    image: nginx:alpine\n    deploy:\n      replicas: 1\n`,
      },
    };
  }

  if (variant === "error") {
    return {
      world,
      editor: {
        mode: "edit" as const,
        name: "n8n-v3",
        sourcePath: "/home/luizeof/stacks-internos/n8n-v3/n8n.yaml",
        baseSha256: details["n8n-v3"]!.file!.sha256,
        yaml: `services:\n  editor:\n    image: [broken\n`,
        error: {
          message: "docker stack config rejected the YAML.",
          issues: [{ line: 3, message: "yaml: line 3: did not find expected node content" }],
        },
      },
    };
  }

  return {
    world,
    editor: {
      mode: "edit" as const,
      name: "n8n-v3",
      sourcePath: details["n8n-v3"]!.file!.path,
      baseSha256: details["n8n-v3"]!.file!.sha256,
      yaml: details["n8n-v3"]!.file!.yaml,
    },
  };
}

export function stackSources(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const world = buildWorld("docker", "/docker/stacks/fontes", variant, seed);

  if (variant === "empty") {
    return {
      world,
      sources: {
        state: "empty" as const,
        stacks: [],
        candidates: { stacks: [], partial: false, scannedFiles: 0, searchPaths: [] },
      },
    };
  }

  if (variant === "error") {
    return {
      world,
      sources: {
        state: "error" as const,
        error: "Docker Engine answered 502: daemon unavailable",
      },
    };
  }

  return {
    world,
    sources: {
      state: "ready" as const,
      stacks: docker().stacks,
      candidates: stackCandidates(),
    },
  };
}

export function stackMap(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  const world = buildWorld("docker", "/docker/stacks/n8n-v3/mapa", variant, seed);
  const graphs = stackGraphs();
  const details = stackDetails();

  if (variant === "empty") {
    return {
      world,
      map: {
        name: "redis",
        state: "ready" as const,
        graph: graphs.redis!,
        detail: details.redis!,
      },
    };
  }

  if (variant === "error") {
    return {
      world,
      map: {
        name: "missing-stack",
        state: "not_found" as const,
      },
    };
  }

  return {
    world,
    map: {
      name: "n8n-v3",
      state: "ready" as const,
      graph: graphs["n8n-v3"]!,
      detail: details["n8n-v3"]!,
    },
  };
}

/** Sample Swarm data for mockup routes (spec 0114). Never holds secret values or join tokens. */
function swarmSample(variant: "default" | "empty" | "error") {
  const unavailable =
    variant === "empty"
      ? {
          available: false as const,
          swarm_state: "worker" as const,
          reason: "This machine is a Swarm worker. Run on a manager node.",
          managers: ["10.0.0.1:2377", "10.0.0.2:2377"],
        }
      : null;

  return {
    error: variant === "error" ? "Docker Engine answered 502: daemon unavailable" : null,
    nodes: unavailable
      ? { ...unavailable, nodes: [], summary: { total_nodes: 0, active_nodes: 0, managers: 0, reachable_managers: 0, quorum_needed: 1, has_quorum: false } }
      : {
          available: true as const,
          swarm_state: "manager" as const,
          reason: null,
          managers: ["10.0.0.1:2377"],
          nodes: [
            {
              id: "node01managerabcdef1234567890",
              short_id: "node01manage",
              hostname: "mgr-1",
              role: "manager" as const,
              availability: "active" as const,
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
              role: "worker" as const,
              availability: "active" as const,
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
          ],
          summary: { total_nodes: 2, active_nodes: 2, managers: 1, reachable_managers: 1, quorum_needed: 1, has_quorum: true },
        },
    nodeDetail: unavailable
      ? unavailable
      : {
          available: true as const,
          swarm_state: "manager" as const,
          node: {
            id: "node02workerabcdef1234567890",
            short_id: "node02worker",
            hostname: "wrk-1",
            role: "worker" as const,
            availability: "active" as const,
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
          quorum: { total_nodes: 2, active_nodes: 2, managers: 1, reachable_managers: 1, quorum_needed: 1, has_quorum: true },
          tasks: [
            {
              id: "task02abcdef",
              short_id: "task02abcdef",
              service_id: "svc1",
              service: "api",
              slot: 2,
              replica: "api.2",
              state: "running",
              desired_state: "running",
              image: "nginx:1.27",
              updated_at: "2026-12-28T09:11:00.000Z",
            },
          ],
        },
    join: (role: "worker" | "manager") =>
      unavailable
        ? { ...unavailable, role, manager_addr: null, port: 2377, steps: [], reveal_command: null, warnings: [] }
        : {
            available: true as const,
            swarm_state: "manager" as const,
            reason: null,
            managers: ["10.0.0.1:2377"],
            role,
            manager_addr: "10.0.0.1:2377",
            port: 2377,
            steps: [
              `Open TCP 2377 on 10.0.0.1 from the new ${role}.`,
              "Run the CLI reveal command on this manager in a terminal.",
              `Run the printed docker swarm join command on the new ${role}.`,
            ],
            reveal_command: `setupvibe server docker swarm join ${role} --reveal`,
            warnings: role === "manager" ? ["Keep an odd number of managers for quorum."] : [],
          },
    secretDetail: unavailable
      ? unavailable
      : {
          available: true as const,
          swarm_state: "manager" as const,
          secret: {
            id: "sec01abcdef1234567890",
            short_id: "sec01abcdef1",
            name: "db_token",
            labels: { app: "api" },
            created_at: "2026-12-01T10:00:00.000Z",
            updated_at: "2026-12-01T10:00:00.000Z",
            version: 4,
          },
          services: [{ id: "svc1", name: "api", stack: "core", target: "/run/secrets/db_token" }],
          notice: "Docker never returns the value of a secret.",
        },
    configDetail: unavailable
      ? unavailable
      : {
          available: true as const,
          swarm_state: "manager" as const,
          config: {
            id: "cfg01abcdef1234567890",
            short_id: "cfg01abcdef1",
            name: "nginx_conf",
            labels: { env: "prod" },
            created_at: "2026-12-02T10:00:00.000Z",
            updated_at: "2026-12-02T10:00:00.000Z",
            version: 3,
            size_bytes: 42,
          },
          services: [{ id: "svc1", name: "api", stack: "core", target: "/etc/nginx/nginx.conf" }],
          is_binary: false,
          content: "server {\n  listen 8080;\n}\n",
          content_omitted: false,
          binary_label: null,
          warning: "Config data is stored unencrypted and may contain sensitive information.",
        },
  };
}

export function swarmNodes(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/nodes", variant, seed), swarm: swarmSample(variant) };
}

export function swarmNode(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/nodes/node02workerabcdef1234567890", variant, seed), swarm: swarmSample(variant) };
}

export function swarmJoin(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/swarm/join", variant, seed), swarm: swarmSample(variant) };
}

export function swarmCreate(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/secrets/new", variant, seed), swarm: swarmSample(variant) };
}

export function swarmSecret(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/secrets/sec01abcdef1234567890", variant, seed), swarm: swarmSample(variant) };
}

export function swarmConfig(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/configs/cfg01abcdef1234567890", variant, seed), swarm: swarmSample(variant) };
}

/** Sample local log history data for mockup routes (spec 0115). */
function logHistorySample(variant: "default" | "empty" | "error") {
  const warning = "Logs may contain sensitive data (tokens, headers, query parameters).";
  if (variant === "error") {
    return { error: "Could not read log history store" };
  }
  const empty = variant === "empty";
  const sources = empty
    ? []
    : [
        {
          id: 1,
          kind: "service" as const,
          source_key: "app_web",
          target_id: "svc_app_web",
          enabled: true,
          retention_days: 14,
          cursor_ts: "2026-12-28T23:50:00.000000000Z",
          last_collected_at: "2026-12-28T23:55:00.000Z",
          last_error: null,
          total_lines: 420,
          total_bytes: 128 * 1024 * 1024,
          days_count: 2,
          created_at: "2026-12-20T10:00:00.000Z",
          updated_at: "2026-12-28T23:55:00.000Z",
        },
        {
          id: 2,
          kind: "container" as const,
          source_key: "web-1",
          target_id: "c1",
          enabled: false,
          retention_days: 7,
          cursor_ts: "2026-12-27T12:00:00.000000000Z",
          last_collected_at: "2026-12-27T12:05:00.000Z",
          last_error: "container not found in Engine",
          total_lines: 80,
          total_bytes: 12 * 1024 * 1024,
          days_count: 1,
          created_at: "2026-12-21T10:00:00.000Z",
          updated_at: "2026-12-27T12:05:00.000Z",
        },
      ];

  const days = empty
    ? []
    : [
        {
          day: "2026-12-28",
          file_rel: "service/app_web/2026-12-28.jsonl",
          line_count: 300,
          size_bytes: 90 * 1024 * 1024,
          first_ts: "2026-12-28T00:01:00.000Z",
          last_ts: "2026-12-28T23:50:00.000Z",
          updated_at: "2026-12-28T23:55:00.000Z",
        },
        {
          day: "2026-12-27",
          file_rel: "service/app_web/2026-12-27.jsonl",
          line_count: 120,
          size_bytes: 38 * 1024 * 1024,
          first_ts: "2026-12-27T01:00:00.000Z",
          last_ts: "2026-12-27T23:40:00.000Z",
          updated_at: "2026-12-27T23:45:00.000Z",
        },
      ];

  const gaps = empty
    ? []
    : [
        {
          id: 1,
          from_ts: "2026-12-28T08:00:00.000Z",
          to_ts: "2026-12-28T09:15:00.000Z",
          reason: "engine_log_rotated",
          recorded_at: "2026-12-28T09:16:00.000Z",
        },
      ];

  const entries = empty
    ? []
    : [
        {
          ts: "2026-12-28T07:55:00.000Z",
          stream: "stdout" as const,
          task: "app_web.1.aaa111",
          node: "mgr-1",
          line: "Server listening on port 8080",
        },
        {
          ts: "2026-12-28T09:20:00.000Z",
          stream: "stderr" as const,
          task: "app_web.1.bbb222",
          node: "wrk-1",
          line: "upstream timeout after 5000ms while waiting for backend worker pool",
          truncated: true,
        },
        {
          ts: "2026-12-28T09:21:00.000Z",
          stream: "stdout" as const,
          task: "app_web.1.bbb222",
          node: "wrk-1",
          line: `Long diagnostic payload: ${"payload-chunk-".repeat(24)}done`,
        },
        {
          ts: "2026-12-28T09:22:00.000Z",
          stream: "stderr" as const,
          task: "app_web.2.ccc333",
          node: "wrk-2",
          // A colored line and an unbroken token: the screen drops the ANSI codes and wraps inside its width.
          line: `\x1b[31mERROR\x1b[0m token=${"a1b2c3d4".repeat(256)}`,
        },
      ];

  return {
    error: null,
    sources: {
      sources,
      total_bytes: empty ? 0 : 140 * 1024 * 1024,
      max_bytes: 500 * 1024 * 1024,
      max_mb: 500,
      sensitive_data_warning: warning,
    },
    sourceDetail: {
      source: sources[0] ?? {
        id: 1,
        kind: "service" as const,
        source_key: "app_web",
        target_id: "svc_app_web",
        enabled: true,
        retention_days: 14,
        cursor_ts: null,
        last_collected_at: null,
        last_error: null,
        total_lines: 0,
        total_bytes: 0,
        days_count: 0,
        created_at: "2026-12-20T10:00:00.000Z",
        updated_at: "2026-12-20T10:00:00.000Z",
      },
      days,
      gaps,
      max_bytes: 500 * 1024 * 1024,
      max_mb: 500,
      sensitive_data_warning: warning,
    },
    entries: {
      kind: "service" as const,
      source_key: "app_web",
      entries,
      next_cursor: null,
      gaps,
      corrupt_lines: empty ? 0 : 1,
      sensitive_data_warning: warning,
    },
  };
}

export function logHistorySources(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/logs/history", variant, seed), logHistory: logHistorySample(variant) };
}

export function logHistorySource(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/logs/history/service/app_web", variant, seed), logHistory: logHistorySample(variant) };
}

export function logHistoryDay(rawVariant = "default", context: MockupDataContext = {}) {
  const variant = normalizeVariant(rawVariant);
  const seed = context.seed ?? DEFAULT_SEED;
  return { world: buildWorld("docker", "/docker/logs/history/service/app_web/2026-12-28", variant, seed), logHistory: logHistorySample(variant) };
}
