/**
 * Fake `tailscale` client for the tests and the rehearsal of spec 0049.
 *
 * It answers the reads the SetupVibe commands make (`version`, `status
 * --json`, `serve status --json`, `funnel status --json`, `debug prefs`,
 * `debug derp-map`, `netcheck`) from a JSON state file and applies the
 * writes (`serve`, `funnel`, `set`, `up`, `down`, `logout`) to that file, so
 * a test reads back what a real client would show. Every call is appended
 * to the log `<state>.calls`, one JSON line per call. The real tailscale of the machine is never run.
 *
 * Switches in the state: `deny` refuses writes with "access denied" unless
 * `FAKE_TS_ROOT=1` (the elevated retry); `noop` accepts writes without
 * changing anything (a client that diverges); `fail` refuses every write
 * with that message.
 */
import { appendFileSync, readFileSync, renameSync, writeFileSync } from "node:fs";

type Json = Record<string, any>;
const file = process.env.FAKE_TS_STATE!;
const state: Json = JSON.parse(readFileSync(file, "utf8"));
const args = process.argv.slice(2);
// Every call goes to a log of its own, one JSON line each: appends never lose a call to a write running at the same time.
appendFileSync(`${file}.calls`, `${JSON.stringify(args)}\n`);
// Only a write saves the state, written aside and renamed: a read running at the same time never sees half a file.
const persist = () => {
  const aside = `${file}.${process.pid}`;
  writeFileSync(aside, JSON.stringify(state, null, 2));
  renameSync(aside, file);
};
const print = (value: unknown) => process.stdout.write(typeof value === "string" ? value : JSON.stringify(value, null, 2) + "\n");
const fail = (message: string, code = 1) => {
  process.stderr.write(message + "\n");
  process.exit(code);
};
const flag = (name: string) => {
  const found = args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!found) return undefined;
  return found.includes("=") ? found.slice(found.indexOf("=") + 1) : "true";
};
const host = () => String(state.status?.Self?.DNSName ?? "vps-01.tail1234.ts.net.").replace(/\.$/, "");

const reads: Record<string, () => void> = {
  "version": () => print("1.104.6\n  tailscale commit: fake\n"),
  "status --json": () => print(state.status ?? {}),
  "serve status": () => print(state.serve ?? {}),
  "funnel status": () => print(state.serve ?? {}),
  "debug prefs": () => print(state.prefs ?? {}),
  "debug derp-map": () => print({ Regions: {} }),
  "netcheck --format=json": () => print({ UDP: true, IPv4: true }),
};
const key = `${args[0] ?? ""} ${args[1] ?? ""}`.trim();
const read = reads[key] ?? reads[args[0] ?? ""];
if (read && !(args[0] === "serve" && args[1] !== "status") && !(args[0] === "funnel" && args[1] !== "status")) {
  read();
  process.exit(0);
}

const writes = ["serve", "funnel", "set", "up", "down", "logout"];
if (!writes.includes(args[0] ?? "")) fail(`fake tailscale: unknown command ${args.join(" ")}`);
if (args[0] === "up" && args.includes("--json") && state.status?.BackendState === "NeedsLogin") {
  print({ BackendState: "NeedsLogin", AuthURL: state.authUrl ?? "https://login.tailscale.com/a/fake0049" });
  process.exit(0);
}
if (state.fail) fail(String(state.fail));
if (state.deny && process.env.FAKE_TS_ROOT !== "1") fail("Access denied: checkprefs access denied\nUse 'sudo tailscale ...' or 'tailscale set --operator=$USER'.");
if (state.noop) {
  process.exit(0);
}

function serveWrite(funnel: boolean) {
  state.serve ??= {};
  const s = state.serve;
  const https = flag("https");
  const http = flag("http");
  const tcp = flag("tcp");
  const port = https ?? http ?? tcp ?? "443";
  const target = args.filter((a) => !a.startsWith("--")).slice(1).at(-1) ?? "";
  const hp = `${host()}:${port}`;
  if (tcp) {
    s.TCP ??= {};
    if (target === "off") delete s.TCP[port];
    else s.TCP[port] = { TCPForward: target.replace(/^tcp:\/\//, "") };
    return;
  }
  const path = flag("set-path") ?? "/";
  if (target === "off") {
    const handlers = s.Web?.[hp]?.Handlers;
    if (handlers) delete handlers[path];
    if (handlers && !Object.keys(handlers).length) {
      delete s.Web[hp];
      delete s.TCP?.[port];
      if (s.AllowFunnel) delete s.AllowFunnel[hp];
    }
    return;
  }
  s.TCP ??= {};
  s.TCP[port] = http ? { HTTP: true } : { HTTPS: true };
  s.Web ??= {};
  s.Web[hp] ??= { Handlers: {} };
  s.Web[hp].Handlers[path] = { Proxy: target };
  s.AllowFunnel ??= {};
  if (funnel) s.AllowFunnel[hp] = true;
  else delete s.AllowFunnel[hp];
}

const BOOL: Record<string, string> = { "accept-routes": "RouteAll", "accept-dns": "CorpDNS", "exit-node-allow-lan-access": "ExitNodeAllowLANAccess", ssh: "RunSSH", "shields-up": "ShieldsUp" };
switch (args[0]) {
  case "serve":
  case "funnel":
    serveWrite(args[0] === "funnel");
    break;
  case "set": {
    state.prefs ??= {};
    const p = state.prefs;
    for (const [name, pref] of Object.entries(BOOL)) {
      const value = flag(name);
      if (value !== undefined) p[pref] = value === "true";
    }
    const routes = (p.AdvertiseRoutes ?? []).filter((r: string) => r !== "0.0.0.0/0" && r !== "::/0");
    const advertise = flag("advertise-routes");
    const exitOffer = flag("advertise-exit-node");
    const offered = exitOffer !== undefined ? exitOffer === "true" : (p.AdvertiseRoutes ?? []).includes("0.0.0.0/0");
    const own = advertise !== undefined ? advertise.split(",").filter(Boolean) : routes;
    p.AdvertiseRoutes = [...own, ...(offered ? ["0.0.0.0/0", "::/0"] : [])];
    const exit = flag("exit-node");
    if (exit !== undefined) p.ExitNodeIP = exit;
    const hostname = flag("hostname");
    if (hostname !== undefined) p.Hostname = hostname;
    const update = flag("auto-update");
    if (update !== undefined) p.AutoUpdate = { ...(p.AutoUpdate ?? {}), Apply: update === "true" };
    break;
  }
  case "up":
    state.status = { ...(state.status ?? {}), BackendState: "Running" };
    break;
  case "down":
    state.status = { ...(state.status ?? {}), BackendState: "Stopped" };
    break;
  case "logout":
    state.status = { ...(state.status ?? {}), BackendState: "NeedsLogin" };
    break;
}
persist();
