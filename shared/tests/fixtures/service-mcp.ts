/**
 * Fixture of the MCP over HTTP tests (spec 0032): the real service of spec
 * 0029 on an ephemeral loopback port with a fresh SETUPVIBE_HOME, the auth
 * of spec 0030 installed (so the login limiter is the real one), the MCP
 * route of this spec with a fake live source, a fake command executor and,
 * when asked, a Docker Engine answered on a temporary Unix socket. A URL
 * is generated through `rotateMcpUrl` and an MCP SDK client connects to it
 * over Streamable HTTP.
 *
 * The fakes come from the API fixture of spec 0031 (`FakeLive`,
 * `FakeExecutor`) and from spec 0029 (`startFakeEngine`).
 */
import "../../../main.ts";
import type { Database } from "bun:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { HOME_VARIABLE } from "../../core/config/paths";
import type { EditionId } from "../../core/app/edition";
import { openServiceLog, type ServiceLog } from "../../service/log";
import { Router } from "../../service/router";
import { startService, type ServiceHandle, type ServiceOptions } from "../../service/server";
import { rotateMcpUrl } from "../../service/mcp-http/token";
import { FakeExecutor, FakeLive, freePort } from "./service-api";
import { startFakeEngine, type FakeEngineOptions } from "./service-fakes";

export interface McpFixtureOptions {
  edition?: EditionId;
  docker?: boolean;
  engine?: Omit<FakeEngineOptions, "socket">;
  /** Interval of notifications/progress, in ms. */
  progressMs?: number;
  /** Clock of the MCP route (last_used_at), in ms. */
  now?: () => number;
  /** Do not generate a URL at start. */
  noUrl?: boolean;
}

export interface McpFixture {
  home: string;
  base: string;
  /** URL with the hash, when generated. */
  url: string;
  hash: string;
  handle: ServiceHandle;
  db: Database;
  live: FakeLive;
  exec: FakeExecutor;
  engine?: ReturnType<typeof startFakeEngine>;
  dockerEnabled: { value: boolean };
  /** Calls to the idle-timeout switch: one entry per request it turned off. */
  timeoutsOff: number;
  logPath: string;
  log(): string;
  /** Generates a new URL (the old one stops working). */
  rotate(): string;
  /** Connects an MCP SDK client to a URL (the current one by default). */
  client(url?: string): Promise<Client>;
  /** Raw request to a path of the service. */
  fetch(path: string, init?: RequestInit): Promise<Response>;
  /** Stops and starts the service again on the same SETUPVIBE_HOME. */
  restart(): Promise<void>;
  stop(): Promise<void>;
}

/** Starts the service with the MCP route for one test. */
export async function startMcpFixture(options: McpFixtureOptions = {}): Promise<McpFixture> {
  const saved = process.env[HOME_VARIABLE];
  const home = mkdtempSync(join(tmpdir(), "sv-mcp-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  const dockerSocket = join(home, "docker.sock");
  const engine = options.engine ? startFakeEngine({ socket: dockerSocket, ...options.engine }) : undefined;
  const live = new FakeLive();
  const exec = new FakeExecutor();
  const dockerEnabled = { value: options.docker ?? false };
  const log: ServiceLog = openServiceLog({ stdout: false });
  const clients: Client[] = [];
  const state = { timeoutsOff: 0 };
  const port = freePort();

  const start = () =>
    startService({
      host: "127.0.0.1",
      port,
      router: new Router(),
      handleSignals: false,
      collector: false,
      log,
      auth: { announce: () => {}, passwordParams: { memoryCost: 1024, timeCost: 1 } },
      // The API of spec 0031 with the fakes; the MCP route reuses its runtime.
      api: {
        edition: options.edition ?? "server",
        live,
        executor: exec.exec,
        dockerSocket,
        dockerEnabled: () => dockerEnabled.value,
      },
      mcp: {
        progressMs: options.progressMs,
        now: options.now,
        disableIdleTimeout: (server: { timeout(request: Request, seconds: number): void }, request: Request) => {
          state.timeoutsOff++;
          server.timeout(request, 0);
        },
      },
    } as ServiceOptions);

  let handle = await start();
  const base = handle.url;
  const fixture: McpFixture = {
    home,
    base,
    url: "",
    hash: "",
    handle,
    db: handle.db,
    live,
    exec,
    engine,
    dockerEnabled,
    get timeoutsOff() {
      return state.timeoutsOff;
    },
    logPath: log.path,
    log: () => {
      try {
        return readFileSync(log.path, "utf8");
      } catch {
        return "";
      }
    },
    rotate() {
      const generated = rotateMcpUrl(base, fixture.db);
      fixture.url = generated.url;
      fixture.hash = generated.url.split("/").pop()!;
      return generated.url;
    },
    async client(url = fixture.url) {
      const client = new Client({ name: "sv-test", version: "1.0.0" });
      await client.connect(new StreamableHTTPClientTransport(new URL(url)));
      clients.push(client);
      return client;
    },
    fetch: (path, init) => fetch(`${base}${path}`, init),
    async restart() {
      await handle.stop();
      handle = await start();
      fixture.handle = handle;
      fixture.db = handle.db;
    },
    async stop() {
      for (const client of clients) await client.close().catch(() => {});
      await handle.stop();
      engine?.stop();
      rmSync(home, { recursive: true, force: true });
      if (saved === undefined) delete process.env[HOME_VARIABLE];
      else process.env[HOME_VARIABLE] = saved;
    },
  };
  if (!options.noUrl) fixture.rotate();
  return fixture;
}

/** A JSON-RPC request body. */
export function rpc(method: string, params: Record<string, unknown> = {}, id = 1): string {
  return JSON.stringify({ jsonrpc: "2.0", id, method, params });
}

/** Headers of a Streamable HTTP POST. */
export const MCP_HEADERS: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json, text/event-stream" };

/** Initialize request body. */
export const INITIALIZE = rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "sv-raw", version: "1.0.0" } });

/** p95 of a list of durations. */
export function p95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]!;
}
