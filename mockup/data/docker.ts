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
