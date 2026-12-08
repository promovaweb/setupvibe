/**
 * Installs the fake `tailscale` of ./fixtures/tailscale/fake-cli.ts in a
 * temporary folder at the front of PATH (spec 0049, NFR-002). The fixtures
 * use example names only: no real machine or tailnet appears here.
 */
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const HOST = "vps-01.tail1234.ts.net";

/** `tailscale status --json` of a connected machine. */
export function statusFixture(over: Record<string, unknown> = {}, funnel = true) {
  return {
    Version: "1.104.6-tfake",
    BackendState: "Running",
    AuthURL: "",
    CurrentTailnet: { Name: "example.com", MagicDNSSuffix: "tail1234.ts.net", MagicDNSEnabled: true },
    CertDomains: [HOST],
    Health: [],
    User: { "1": { LoginName: "ana@example.com" } },
    Self: {
      ID: "n1", HostName: "vps-01", DNSName: HOST + ".", TailscaleIPs: ["100.64.0.1", "fd7a:115c:a1e0::1"], OS: "linux", UserID: 1, Online: true, Active: true,
      Capabilities: ["https", ...(funnel ? ["https://tailscale.com/cap/funnel"] : []), "https://tailscale.com/cap/ssh"],
      CapMap: { https: null, ...(funnel ? { "https://tailscale.com/cap/funnel": null } : {}) },
      PrimaryRoutes: [], Tags: ["tag:server"], KeyExpiry: "2027-06-01T00:00:00Z",
    },
    Peer: {
      a: { ID: "n2", HostName: "relay-01", DNSName: "relay-01.tail1234.ts.net.", TailscaleIPs: ["100.64.0.2"], OS: "linux", Online: true, Active: true, CurAddr: "203.0.113.7:41641", ExitNodeOption: true, UserID: 1 },
      b: { ID: "n3", HostName: "notebook", DNSName: "notebook.tail1234.ts.net.", TailscaleIPs: ["100.64.0.3"], OS: "macOS", Online: false, UserID: 1 },
    },
    ...over,
  };
}

/** `tailscale serve status --json`: HTTPS 443 with / and /app, HTTP 80, TCP 5432, Funnel on 8443 and one svc: service. */
export function serveFixture() {
  return {
    TCP: { "443": { HTTPS: true }, "80": { HTTP: true }, "5432": { TCPForward: "127.0.0.1:5432" }, "8443": { HTTPS: true } },
    Web: {
      [`${HOST}:443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:7373" }, "/app": { Proxy: "http://127.0.0.1:3000" } } },
      [`${HOST}:80`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:8080" } } },
      [`${HOST}:8443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:4000" } } },
    },
    AllowFunnel: { [`${HOST}:8443`]: true },
    Services: { "svc:grafana": { TCP: { "443": { HTTPS: true } }, Web: { [`${HOST}:443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:3001" } } } } } },
  };
}

/** `tailscale debug prefs`, with the Config block a real client prints (zeroed keys). */
export function prefsFixture(over: Record<string, unknown> = {}) {
  return {
    ControlURL: "https://controlplane.tailscale.com", RouteAll: false, ExitNodeID: "", ExitNodeIP: "", ExitNodeAllowLANAccess: false, CorpDNS: true,
    RunSSH: false, RunWebClient: false, WantRunning: true, LoggedOut: false, ShieldsUp: false, Hostname: "", AdvertiseRoutes: null,
    OperatorUser: "", AutoUpdate: { Check: true, Apply: false }, NetfilterMode: 2,
    Config: { PrivateNodeKey: "privkey:0000000000000000000000000000000000000000000000000000000000000000", NetworkLockKey: "nlpriv:0000", UserProfile: { ID: 1, LoginName: "ana@example.com" }, NodeID: "nFAKE0049CNTRL" },
    ...over,
  };
}

export interface FakeTailscale {
  dir: string;
  /** Current state of the fake client. */
  state(): Record<string, any>;
  /** Merges into the state (status, serve, prefs, deny, noop, fail). */
  set(patch: Record<string, unknown>): void;
  /** Every argv the fake received, in order. */
  calls(): string[][];
  /** Calls that change something (not a read). */
  writes(): string[][];
  restore(): void;
}

const READS = new Set(["version", "status", "debug", "netcheck"]);

/** Puts the fake at the front of PATH; `restore` puts PATH back and removes the folder. */
export function installFakeTailscale(initial: Record<string, unknown> = {}): FakeTailscale {
  const dir = mkdtempSync(join(tmpdir(), "sv-fake-ts-"));
  const stateFile = join(dir, "state.json");
  writeFileSync(stateFile, JSON.stringify({ status: statusFixture(), serve: {}, prefs: prefsFixture(), ...initial }));
  const cli = join(import.meta.dir, "fixtures", "tailscale", "fake-cli.ts");
  writeFileSync(join(dir, "tailscale"), `#!/bin/sh\nFAKE_TS_STATE='${stateFile}' exec '${process.execPath}' '${cli}' "$@"\n`);
  chmodSync(join(dir, "tailscale"), 0o755);
  const previous = process.env.PATH;
  process.env.PATH = `${dir}:${previous ?? ""}`;
  const state = () => JSON.parse(readFileSync(stateFile, "utf8"));
  const log = () => (existsSync(`${stateFile}.calls`) ? readFileSync(`${stateFile}.calls`, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as string[]) : []);
  return {
    dir,
    state,
    set: (patch) => writeFileSync(stateFile, JSON.stringify({ ...state(), ...patch })),
    calls: log,
    writes: () => log().filter((c: string[]) => !READS.has(c[0]!) && !(c[1] === "status") && !(c[0] === "up" && c.includes("--json"))),
    restore: () => {
      process.env.PATH = previous;
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
