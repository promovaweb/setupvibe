/**
 * Shared fakes for the machines tests of spec 0118, batch 2 (AC-019 to
 * AC-028, AC-043, AC-044): a temporary home with `known_hosts`, a fake SSH
 * runner, a fake clock, a fake Tailscale API client and guards that make
 * the real `Bun.spawn` and `fetch` fail (NFR-002). Nothing here opens a
 * connection, reads `~/.ssh` or touches `~/.setupvibe`.
 */
import { spyOn } from "bun:test";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import type { SshRunRequest, SshRunResult, SshRunner } from "../machines/ssh.ts";
import type { TailscaleApiClient } from "../tailscale/api.ts";

export const HOST_KEY_B64 = "AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl";
export const HOST_KEY_FP = `SHA256:${createHash("sha256").update(Buffer.from(HOST_KEY_B64, "base64")).digest("base64").replace(/=+$/, "")}`;
export const OTHER_KEY_B64 = "AAAAC3NzaC1lZDI1NTE5AAAAIDifferentHostKeyBlob123456789012345678901234";

export interface FakeHome {
  root: string;
  home: string;
  knownHosts: string;
  restore(): void;
}

/** Temporary HOME and SetupVibe home with an empty `known_hosts`. */
export function setupFakeHome(prefix: string): FakeHome {
  const root = mkdtempSync(join(tmpdir(), prefix));
  const home = join(root, "home");
  mkdirSync(join(home, ".ssh"), { recursive: true, mode: 0o700 });
  const knownHosts = join(home, ".ssh", "known_hosts");
  writeFileSync(knownHosts, "", { mode: 0o600 });
  const saved = { sv: process.env[HOME_VARIABLE], home: process.env.HOME };
  process.env[HOME_VARIABLE] = join(root, ".setupvibe");
  process.env.HOME = home;
  return {
    root,
    home,
    knownHosts,
    restore() {
      rmSync(root, { recursive: true, force: true });
      if (saved.sv === undefined) delete process.env[HOME_VARIABLE];
      else process.env[HOME_VARIABLE] = saved.sv;
      if (saved.home === undefined) delete process.env.HOME;
      else process.env.HOME = saved.home;
    },
  };
}

/** Adds a trusted host line to the fake `known_hosts`. */
export function trustInFile(fake: FakeHome, address: string, port = 22, keyB64 = HOST_KEY_B64): void {
  const target = port === 22 ? address : `[${address}]:${port}`;
  writeFileSync(fake.knownHosts, `${readFileSync(fake.knownHosts, "utf8")}${target} ssh-ed25519 ${keyB64}\n`);
}

export interface SshCall {
  req: SshRunRequest;
  /** Destination after `--`. */
  target: string;
  /** Remote command tokens after the destination. */
  remote: string[];
  /** Value of `-o HostName=` or the address of `user@address`. */
  address: string;
}

export type SshHandler = (call: SshCall) => Promise<SshRunResult> | SshRunResult;

/**
 * A fake runner: `ssh-keygen -F` answers from the fake `known_hosts`,
 * `ssh-keyscan` and `ssh` go to the handlers. Every call is recorded.
 */
export function fakeRunner(
  fake: FakeHome,
  handlers: { ssh?: SshHandler; keyscan?: (address: string, port: number) => SshRunResult },
): { run: SshRunner; calls: SshRunRequest[]; sshCalls: SshCall[] } {
  const calls: SshRunRequest[] = [];
  const sshCalls: SshCall[] = [];
  const run: SshRunner = async (req) => {
    calls.push(req);
    const [cmd] = req.argv;
    if (cmd === "ssh-keygen" && req.argv.includes("-F")) {
      const target = req.argv[req.argv.indexOf("-F") + 1]!;
      const lines = readFileSync(fake.knownHosts, "utf8").split("\n").filter((l) => l.split(/\s+/)[0] === target);
      return lines.length ? { code: 0, stdout: `# Host ${target} found: line 1\n${lines.join("\n")}\n`, stderr: "" } : { code: 1, stdout: "", stderr: "" };
    }
    if (cmd === "ssh-keyscan") {
      const port = Number(req.argv[req.argv.indexOf("-p") + 1]);
      const address = req.argv.at(-1)!;
      return handlers.keyscan ? handlers.keyscan(address, port) : { code: 1, stdout: "", stderr: "no keyscan" };
    }
    if (cmd === "ssh") {
      const sep = req.argv.indexOf("--");
      const target = req.argv[sep + 1]!;
      const remote = req.argv.slice(sep + 2);
      const hostOpt = req.argv.find((a) => a.startsWith("HostName="));
      const address = hostOpt ? hostOpt.slice("HostName=".length) : target.slice(target.indexOf("@") + 1);
      const call = { req, target, remote, address };
      sshCalls.push(call);
      if (!handlers.ssh) return { code: 255, stdout: "", stderr: "no ssh handler" };
      return handlers.ssh(call);
    }
    return { code: 127, stdout: "", stderr: `unexpected program ${cmd}` };
  };
  return { run, calls, sshCalls };
}

/** A clock whose time only moves with `advance`. */
export class FakeClock {
  t = 0;
  private timers: Array<{ at: number; resolve: () => void; reject: (e: unknown) => void; signal?: AbortSignal }> = [];
  now = () => new Date(Date.UTC(2026, 11, 29, 12, 0, 0) + this.t);
  sleep = (ms: number, signal?: AbortSignal): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason ?? new Error("aborted"));
      const timer = { at: this.t + ms, resolve, reject, signal };
      this.timers.push(timer);
      signal?.addEventListener("abort", () => {
        this.timers = this.timers.filter((x) => x !== timer);
        reject(signal.reason ?? new Error("aborted"));
      }, { once: true });
    });
  /** Moves the time forward and fires the due timers. */
  async advance(ms: number): Promise<void> {
    this.t += ms;
    const due = this.timers.filter((x) => x.at <= this.t);
    this.timers = this.timers.filter((x) => x.at > this.t);
    for (const x of due) x.resolve();
    await flush();
  }
  pending(): number {
    return this.timers.length;
  }
}

/** Lets pending promise callbacks run. */
export async function flush(rounds = 20): Promise<void> {
  for (let i = 0; i < rounds; i++) await new Promise<void>((r) => setImmediate(r));
}

/** Makes the real `Bun.spawn`, `Bun.spawnSync` and `fetch` fail when called (AC-043, NFR-002). */
export function blockRealProcesses(): () => void {
  const spawn = spyOn(Bun, "spawn").mockImplementation((() => {
    throw new Error("real Bun.spawn called in a machines test");
  }) as never);
  const spawnSync = spyOn(Bun, "spawnSync").mockImplementation((() => {
    throw new Error("real Bun.spawnSync called in a machines test");
  }) as never);
  const fetchSpy = spyOn(globalThis, "fetch").mockImplementation((() => {
    throw new Error("real fetch called in a machines test");
  }) as never);
  return () => {
    spawn.mockRestore();
    spawnSync.mockRestore();
    fetchSpy.mockRestore();
  };
}

export interface FakeTailscale {
  client: TailscaleApiClient;
  devices: Array<Record<string, unknown>>;
  created: Array<{ id: string; key: string; description: string; expirySeconds: number; tags: string[] }>;
  deleted: string[];
  /** Every body and path the fake received. */
  requests: string[];
}

export const CREDENTIAL_SECRET = "tskey-api-CREDENTIALSECRETVALUE0001";

/** A fake API client: keys get the IDs k1, k2... and the values tskey-auth-k1-SECRET... */
export function fakeTailscale(devices: Array<Record<string, unknown>> = []): FakeTailscale {
  const state: FakeTailscale = { client: undefined as never, devices, created: [], deleted: [], requests: [] };
  let n = 0;
  const client: any = {
    kind: "api-token",
    async request() {
      throw new Error("raw request not expected");
    },
    async getJson(path: string) {
      state.requests.push(`GET ${path}`);
      if (path === "/api/v2/tailnet/-/devices") return { devices: state.devices };
      throw new Error(`unexpected GET ${path}`);
    },
    async sendJson(method: string, path: string, body?: any) {
      state.requests.push(`${method} ${path} ${JSON.stringify(body ?? null)}`);
      if (method === "POST" && path === "/api/v2/tailnet/-/keys") {
        n += 1;
        const key = { id: `k${n}`, key: `tskey-auth-k${n}-SECRETVALUE${n}`, description: body.description, expirySeconds: body.expirySeconds, tags: body.capabilities.devices.create.tags };
        state.created.push(key);
        return { id: key.id, key: key.key, expires: "2026-12-29T13:00:00Z", capabilities: body.capabilities };
      }
      if (method === "DELETE" && path.startsWith("/api/v2/tailnet/-/keys/")) {
        state.deleted.push(decodeURIComponent(path.split("/").at(-1)!));
        return {};
      }
      throw new Error(`unexpected ${method} ${path}`);
    },
    async exchange() {
      return undefined;
    },
    redact(text: string) {
      return text.replaceAll(CREDENTIAL_SECRET, "••••").replace(/tskey-[A-Za-z0-9_-]+/g, "tskey-••••");
    },
  };
  state.client = client as TailscaleApiClient;
  return state;
}

/** One device of the API, as `toDevice` reads it. */
export function apiDevice(id: string, name: string, ip: string): Record<string, unknown> {
  return { id: `legacy-${id}`, nodeId: id, name: `${name}.tail1234.ts.net`, hostname: name, addresses: [ip, "fd7a:115c:a1e0::9"], connectedToControl: true, authorized: true, tags: ["tag:setupvibe"], os: "linux" };
}

/** Collects every string a test can see, to scan for secrets (NFR-001). */
export function everything(...parts: unknown[]): string {
  return parts.map((p) => (typeof p === "string" ? p : JSON.stringify(p))).join("\n");
}
