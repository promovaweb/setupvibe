/**
 * Storybook decorators for components that depend on wouter routing, AppProvider
 * session/system state or the service API / WebSocket client (spec 0082, T007).
 *
 * Uses an in-memory mock compatible with the envelopes in `web/tests/harness.tsx`
 * so no story touches the network.
 */
import { useEffect, useState, type ReactNode } from "react";
import type { Decorator } from "@storybook/react";
import { Router } from "wouter";
import { AppProvider } from "../web/src/app/state.tsx";
import { live } from "../web/src/lib/live.ts";
import { DEFAULT_PALETTE, type PaletteId } from "../web/src/lib/theme.ts";
import type {
  CliEnvelope,
  ModuleEntry,
  OperationStatus,
  PlanStep,
  RunEvent,
  SystemInfo,
} from "../web/src/lib/types.ts";

/** Creates a wouter location hook backed by React state so Storybook's URL never mutates. */
export function useMemoryLocation(initialPath = "/") {
  const [path, setPath] = useState(initialPath);
  return [path, setPath] as [string, (to: string) => void];
}

/**
 * Wraps children in a wouter Router backed by in-memory state. The query of the
 * path is kept apart and given to wouter by `searchHook`, so a story can open a
 * tab or an item that the page reads from the address (`/?fwtab=groups`).
 */
export function MemoryRouter({
  initialPath = "/",
  children,
}: {
  initialPath?: string;
  children: ReactNode;
}) {
  const [location, setLocation] = useState(initialPath);
  const cut = location.indexOf("?");
  const path = cut < 0 ? location : location.slice(0, cut);
  const search = cut < 0 ? "" : location.slice(cut + 1);
  const hook = () => [path, setLocation] as [string, (to: string) => void];
  const searchHook = () => search;
  return <Router hook={hook} searchHook={searchHook}>{children}</Router>;
}

const DEFAULT_MODULES: ModuleEntry[] = [
  { id: "inventory", title: "inventory", route: "/api/v1/inventory" },
  { id: "user", title: "user", route: "/api/v1/users" },
  { id: "doctor", title: "doctor", route: "/api/v1/doctor" },
  { id: "logs", title: "logs", route: "/api/v1/logs" },
  { id: "tailscale", title: "tailscale", route: "/api/v1/tailscale" },
  { id: "machine", title: "machine", route: "/api/v1/machine" },
  { id: "docker", title: "docker", route: "/api/v1/docker/info" },
  { id: "about", title: "about", route: "/api/v1/system" },
];

export interface MockServiceOptions {
  path?: string;
  edition?: string;
  hostname?: string;
  version?: string;
  palette?: PaletteId;
  system?: Partial<SystemInfo>;
  modules?: ModuleEntry[];
  insecureConnection?: boolean;
  /** Live WebSocket connection state preset. */
  connection?: "connected" | "disconnected";
  /** Operation dialog state presets. */
  operationMode?: "plan" | "loading" | "error" | "sudo" | "running" | "succeeded";
  operationSteps?: PlanStep[];
  operationEvents?: RunEvent[];
  operationError?: string;
  operationOutcome?: {
    status: OperationStatus;
    exit_code: number;
    result: CliEnvelope | null;
  };
}

class StoryWebSocket {
  static mode: "connected" | "disconnected" = "connected";
  readyState = 1;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  constructor(_url: string) {
    queueMicrotask(() => {
      if (StoryWebSocket.mode === "disconnected") {
        this.readyState = 3;
        this.onclose?.({ code: 1006 });
      } else {
        this.onopen?.({});
      }
    });
  }
  send(_data: string): void {}
  close(_code = 1000): void {
    this.readyState = 3;
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function installMockApi(options: MockServiceOptions): () => void {
  const prevFetch = globalThis.fetch;
  const prevWs = globalThis.WebSocket;
  const edition = options.edition ?? "server";
  const hostname = options.hostname ?? "vps-01";
  const version = options.version ?? "2.0.0-dev.95";
  const palette = options.palette ?? DEFAULT_PALETTE;
  const modules = options.modules ?? DEFAULT_MODULES;
  const opMode = options.operationMode ?? "plan";
  const steps: PlanStep[] = options.operationSteps ?? [
    { id: "btop", action: "install", description: "Install btop 1.4.0 via native package" },
    { id: "jq", action: "install", description: "Install jq 1.7.1 via native package" },
  ];

  StoryWebSocket.mode = options.connection ?? "connected";
  (globalThis as unknown as { WebSocket: typeof StoryWebSocket }).WebSocket = StoryWebSocket;

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    // Allow non-API requests (e.g. Vite HMR / static assets in Storybook browser) to pass through.
    if (!raw.includes("/api/v1/")) {
      return prevFetch(input as RequestInfo, init);
    }

    const url = new URL(raw, "http://127.0.0.1:7373");
    const method = (init?.method ?? "GET").toUpperCase();
    const path = url.pathname;
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;

    if (method === "GET" && path === "/api/v1/auth/session") {
      return jsonResponse({
        ok: true,
        data: { authenticated: true, setupRequired: false, apiEnabled: true, dockerEnabled: true },
      });
    }
    if (method === "GET" && path === "/api/v1/system") {
      return jsonResponse({
        ok: true,
        data: {
          version,
          edition,
          hostname,
          default_edition: edition,
          os: "Ubuntu 24.04 LTS",
          tui: { palette },
          ...options.system,
        },
      });
    }
    if (method === "GET" && path === "/api/v1/modules") {
      return jsonResponse({ ok: true, data: modules });
    }
    if (method === "GET" && path === "/api/v1/overview") {
      return jsonResponse({
        ok: true,
        data: {
          at: "2026-12-18T12:00:00.000Z",
          next: { key: "overview.nextNone", target: "inventory" },
          cards: [
            {
              module: "inventory",
              number: 1,
              title_key: "tab.inventory",
              state: "ok",
              summary: [{ label: "summary.installed", value: "12" }],
            },
            {
              module: "doctor",
              number: 3,
              title_key: "tab.doctor",
              state: "warn",
              summary: [{ label: "doctor.warnings", value: "1", tone: "warn" }],
            },
          ],
        },
      });
    }
    if (method === "GET" && path === "/api/v1/migration") {
      return jsonResponse({
        ok: true,
        data: {
          available: false,
          reason: "not-found",
          edition,
          target: edition,
          v1: { found: false, traces: [] },
          files: [],
          moved: { zshrc: [], tmux: [] },
          duplicates: [],
          linuxbrew: false,
          command: `setupvibe ${edition} migrate`,
        },
      });
    }
    if (method === "GET" && path === "/api/v1/settings") {
      return jsonResponse({
        ok: true,
        data: {
          username: "luiz",
          apiEnabled: true,
          dockerEnabled: true,
          palette,
          docker: { socketAccessible: true },
          apiKey: { exists: false },
          mcpUrl: { exists: false },
          connection: options.insecureConnection
            ? { secure: false, reason: "plain" }
            : { secure: true, reason: "loopback" },
        },
      });
    }
    if (method === "POST" && path === "/api/v1/operations") {
      if (opMode === "loading") {
        return new Promise<Response>(() => {
          // Intentionally pending to showcase the Loading state.
        });
      }
      if (opMode === "error") {
        return jsonResponse(
          {
            ok: false,
            error: {
              code: "operation_failed",
              message: options.operationError ?? "The service refused the operation plan.",
            },
          },
          500,
        );
      }
      if (!body?.confirm) {
        return jsonResponse(
          {
            ok: true,
            data: {
              id: "plan-1",
              status: "planned",
              plan: {
                preview: true,
                data: { dryRun: true, steps },
                ...(opMode === "sudo" ? { sudo: { required: true, passwordless: false } } : {}),
              },
              expires_at: "2026-12-18T23:59:59.000Z",
            },
          },
          201,
        );
      }
      return jsonResponse(
        {
          ok: true,
          data: {
            id: "run-1",
            mode: "run",
            status: opMode === "succeeded" ? "succeeded" : "running",
            command: body.command,
            args: body.args,
            options: body.options,
            plan_id: body.plan_id,
          },
        },
        202,
      );
    }
    if (method === "GET" && path.startsWith("/api/v1/operations/")) {
      const events = (options.operationEvents ?? []).map((event, index) => ({
        seq: index + 1,
        at: "2026-12-18T12:00:01.000Z",
        event,
      }));
      return jsonResponse({
        ok: true,
        data: {
          id: "run-1",
          mode: "run",
          status: options.operationOutcome?.status ?? (opMode === "succeeded" ? "succeeded" : "running"),
          exit_code: options.operationOutcome?.exit_code ?? 0,
          result: options.operationOutcome?.result ?? { ok: true, data: { results: [] } },
          events,
        },
      });
    }

    return jsonResponse({ ok: false, error: { code: "not_found", message: "not_found" } }, 404);
  }) as typeof fetch;

  return () => {
    live.disconnect();
    globalThis.fetch = prevFetch;
    globalThis.WebSocket = prevWs;
  };
}

function MockServiceBoundary({
  options,
  children,
}: {
  options: MockServiceOptions;
  children: ReactNode;
}) {
  // Install synchronously before AppProvider runs its initial effect.
  const [cleanup] = useState(() => installMockApi(options));

  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  return (
    <MemoryRouter initialPath={options.path ?? "/"}>
      <AppProvider>{children}</AppProvider>
    </MemoryRouter>
  );
}

/** Decorator that provides an authenticated AppProvider and in-memory API/WebSocket mocks. */
export function withMockService(options: MockServiceOptions = {}): Decorator {
  return (Story) => (
    <MockServiceBoundary options={options}>
      <Story />
    </MockServiceBoundary>
  );
}
