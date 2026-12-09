/**
 * `service` command (spec 0029): the SetupVibe service on Linux editions with systemd.
 *
 * - `service run` starts the HTTP server and the collector in the
 *   foreground (the global `--service` option is the same) and stops cleanly
 *   on SIGTERM or Ctrl+C. It is the command the systemd unit runs.
 * - `service install` writes `/etc/systemd/system/setupvibe.service`, runs
 *   `daemon-reload` and `enable --now`; `--dry-run` shows the unit and the
 *   steps without changing anything.
 * - `service uninstall` stops and removes the unit and keeps `service.db`.
 * - `service status` reports the unit, the address (the one the live
 *   service listens on, from service.lock, or the settings one with
 *   `addressSource: "settings"`, spec 0043), the last collection,
 *   each source, the database and, before the account exists, the setup
 *   code (spec 0030); `service url` lists one address per useful
 *   interface, marking Tailscale.
 * - `service reset-pin` sets a new 6-digit account PIN from the
 *   terminal (spec 0039, `service-reset-pin.ts`; it replaced
 *   `reset-password` of spec 0030).
 * - `service api-key create|revoke` and `service settings` manage the API
 *   key and the two permissions from the terminal (spec 0030, FR-012,
 *   `service-settings.ts`); `service status --json` also reports the API
 *   and Docker permissions and whether the API key and the MCP URL exist,
 *   by their 8-character prefix only.
 *
 * Only the Remote, Server, Linux and Omarchy editions have it
 * (`SERVICE_EDITIONS`). `serviceDeps` holds what the tests replace: the
 * runner, the sudo check, the unit folder, the systemd marker, the network
 * interfaces, the binary, the user and `startService`.
 */
import os from "node:os";
import { existsSync } from "node:fs";
import { homedir } from "../system/home.ts";
import { manifest } from "../core/app/manifest.ts";
import { currentEditionId, EDITION_CAPABILITIES, type EditionId } from "../core/app/edition.ts";
import { panelUrl } from "../tailscale/panel.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { confirm } from "../core/cli/input.ts";
import { blocks, color, section, table } from "../core/cli/format.ts";
import type { Command, Context, OptionDefinition, Result } from "../core/cli/registry.ts";
import { planNeedsSudo, realRunner, type Runner } from "../exec/runner.ts";
import { DRY_RUN_OPTION, ensureSudo, executePlan, planText } from "./execute.ts";
import { lastCollection, openServiceDb, serviceDbPath, serviceDbStats, storedSourceStates } from "../service/db.ts";
import { effectiveServiceAddress, serviceAddress, serviceLockOwner, startService, type AddressSource, type ServiceAddress } from "../service/server.ts";
import { hasSystemd, planInstall, planUninstall, SYSTEMD_RUNTIME_DIR, UNIT_DIR, UNIT_NAME, unitPath, unitState } from "../service/systemd.ts";
import { SOURCES } from "../service/types.ts";
import { getCredential, getPermissions, readLoginLock, readSetupState } from "../service/auth/store.ts";
import { mcpUrlStatus } from "../service/mcp-http/token.ts";
import { apiKeyCommand, settingsCommand } from "./service-settings.ts";
import { formatSetupCode } from "../service/auth/tokens.ts";
import { resetPinCommand } from "./service-reset-pin.ts";
import { mcpUrlCommand } from "./service-mcp-url.ts";
import { openapiCommand } from "./service-openapi.ts";
import { defaultProbe, installedState, pidAlive, readServiceRuntime, restartFor, runningAsRoot, type InstalledState, type VersionSource } from "../service/installed.ts";

/** Editions with the `service` command and the `--service` option: the Linux editions with systemd. */
export const SERVICE_EDITIONS: readonly EditionId[] = Object.freeze(["remote", "server", "linux", "omarchy"]);

/** True when the edition has the service. */
export function hasService(id: EditionId = currentEditionId()): boolean {
  return SERVICE_EDITIONS.includes(id);
}

/** Global option that runs `service run`; declared on the root of the service editions. */
export const SERVICE_OPTION: OptionDefinition = {
  name: "--service",
  description: "Run the SetupVibe service in the foreground, the same as service run (Remote, Server, Linux and Omarchy).",
};

/** Command line of the unit: the absolute binary, or bun with the entry script when not compiled. */
function defaultBinary(): string {
  const main = Bun.main;
  const quote = (part: string) => (/\s/.test(part) ? `"${part.replaceAll('"', '\\"')}"` : part);
  if (main.startsWith("/$bunfs/") || /^[A-Z]:[\\/]~BUN[\\/]/.test(main)) return quote(process.execPath);
  return `${quote(process.execPath)} run ${quote(main)}`;
}

/** Dependencies replaced in tests. */
export const serviceDeps = {
  /** Runner for the plans and the systemctl queries; undefined uses the real runner with the sudo check. */
  runner: undefined as Runner | undefined,
  sudoCheck: (interactive: boolean): string | undefined => ensureSudo(interactive),
  unitDir: UNIT_DIR,
  systemdRoot: SYSTEMD_RUNTIME_DIR,
  interfaces: (): NodeJS.Dict<os.NetworkInterfaceInfo[]> => os.networkInterfaces(),
  /** URL of the Panel in the tailnet when Tailscale Serve publishes the service (spec 0054). */
  panelUrl: (): Promise<string | undefined> => panelUrl(),
  binary: defaultBinary,
  user: (): string => process.env.SUDO_USER || os.userInfo().username,
  startService,
  /** Version of an executable on disk (spec 0038); tests pass a double. */
  installedProbe: (executable: string): VersionSource => defaultProbe(executable),
};

/**
 * `update.installed` of `service status` (spec 0039, from the probe of spec
 * 0038): the version of the executable on disk against the running service.
 * With a live service (state/service-runtime.json and its PID), the running
 * version is the registry one and restartRequired is true when the disk is
 * newer; without one, the CLI executable is probed and restartRequired is
 * false, since nothing runs an old version. Null when the version on disk is
 * unknown (running from source, or --version failed).
 */
async function statusInstalled(unitInstalled: boolean, edition: string): Promise<InstalledState | null> {
  const runtime = readServiceRuntime();
  const live = runtime && pidAlive(runtime.pid) ? runtime : undefined;
  const executable = live?.executable ?? process.execPath;
  const onDisk = await serviceDeps.installedProbe(executable).read();
  const restart = restartFor({ unitInstalled, root: runningAsRoot(), executable, edition: live?.edition ?? edition });
  return installedState(live?.version ?? onDisk ?? manifest.version, onDisk, restart);
}

const CONTAINER_INTERFACES = /^(lo|veth|br-|docker|virbr|vnet|cni|flannel|cali|kube|tunl|weave|podman|lxc|lxd)/;

/** True for a Tailscale address (100.64.0.0/10) or interface. */
function isTailscale(name: string, address: string): boolean {
  if (/^tailscale/.test(name)) return true;
  const [a, b] = address.split(".").map(Number);
  return a === 100 && b !== undefined && b >= 64 && b <= 127;
}

export interface ServiceUrl {
  url: string;
  interface: string;
  tailscale: boolean;
  /** The address of the Panel in the tailnet (Tailscale Serve, spec 0054). */
  panel?: boolean;
}

/**
 * The URLs with the Panel first when Tailscale Serve publishes the service
 * by the machine name (spec 0054, DEC-005); only in the editions that manage
 * Tailscale, and the list as before when the client is missing or the Panel
 * is off.
 */
export async function withPanelUrl(urls: ServiceUrl[], edition: EditionId = currentEditionId()): Promise<ServiceUrl[]> {
  if (!(EDITION_CAPABILITIES[edition] ?? []).includes("tailscale-serve")) return urls;
  const url = await serviceDeps.panelUrl();
  return url ? [{ url, interface: "tailscale serve", tailscale: true, panel: true }, ...urls] : urls;
}

/** Addresses to reach the service: one per useful IPv4 interface, or the configured host when it is not 0.0.0.0. */
export function serviceUrls(address: ServiceAddress, interfaces = serviceDeps.interfaces()): ServiceUrl[] {
  if (address.host !== "0.0.0.0" && address.host !== "::") {
    const host = address.host.includes(":") ? `[${address.host}]` : address.host;
    const local = address.host === "127.0.0.1" || address.host === "localhost" || address.host === "::1";
    const owner = local ? "lo" : Object.entries(interfaces).find(([, list]) => list?.some((a) => a.address === address.host))?.[0] ?? "";
    return [{ url: `http://${host}:${address.port}`, interface: owner, tailscale: isTailscale(owner, address.host) }];
  }
  const urls: ServiceUrl[] = [];
  for (const [name, list] of Object.entries(interfaces)) {
    if (CONTAINER_INTERFACES.test(name)) continue;
    for (const a of list ?? []) {
      if (a.internal || a.family !== "IPv4" || a.address.startsWith("169.254.")) continue;
      urls.push({ url: `http://${a.address}:${address.port}`, interface: name, tailscale: isTailscale(name, a.address) });
    }
  }
  return urls;
}

function urlLines(urls: ServiceUrl[]): string {
  if (!urls.length) return color.dim("No network interface with an address; check ip addr.");
  const lines = urls.map((u) => `${u.url}  ${color.dim(u.interface)}${u.panel ? `  ${color.ok("Painel")}` : u.tailscale ? `  ${color.ok("Tailscale")}` : ""}`);
  const api = apiUrls(urls);
  if (api) lines.push("", `${color.dim("API      ")}${api.urls.page}`, `${color.dim("OpenAPI  ")}${api.urls.document}`);
  return lines.join("\n");
}

/** Paths of the API screen and of the OpenAPI document (spec 0050). */
export const API_PATHS = { page: "/api-docs", document: "/api/v1/openapi.json" } as const;

/** The API screen and the OpenAPI document on the first address, or undefined without one (spec 0050, FR-007). */
export function apiUrls(urls: ServiceUrl[]): { page: string; document: string; urls: { page: string; document: string } } | undefined {
  // The Tailscale address first: it is the one the docs recommend to reach the service.
  const base = (urls.find((u) => u.panel) ?? urls.find((u) => u.tailscale) ?? urls[0])?.url;
  return base ? { ...API_PATHS, urls: { page: `${base}${API_PATHS.page}`, document: `${base}${API_PATHS.document}` } } : undefined;
}

/** Said when the address comes from service.host and service.port (spec 0043). */
const SETTINGS_NOTE = "From the settings (service.host, service.port): the service is not running.";
/** A service started by an older version runs but did not record its address in service.lock. */
const UNRECORDED_NOTE = "From the settings (service.host, service.port): the running service did not record its address; restart it to show the one in use.";

/** The note under the URLs when they come from the settings: no service, or one that did not record its address. */
function settingsNote(): string {
  return serviceLockOwner() ? UNRECORDED_NOTE : SETTINGS_NOTE;
}

/** The address line of `service status`: the one in use, or the settings one, said as such (spec 0043, FR-001). */
function addressLine(address: ServiceAddress, source: AddressSource): string {
  const text = `${address.host}:${address.port}`;
  if (source === "running") return `${text} ${color.dim("(in use)")}`;
  return `${text} ${color.dim(serviceLockOwner() ? "(settings; restart the service to record the address in use)" : "(settings; the service is not running)")}`;
}

function requireSystemd(id: EditionId): void {
  if (!hasSystemd(serviceDeps.systemdRoot)) {
    throw new AppError(ExitCode.UNSUPPORTED_SYSTEM, `systemd is not running on this machine, so the unit cannot be installed or removed. Run the service in the foreground with: ${manifest.bin} ${id} service run`, {
      nextAction: `${manifest.bin} ${id} service run`,
    });
  }
}

async function confirmed(ctx: Context, question: string): Promise<Result | undefined> {
  if (ctx.options["dry-run"] || ctx.options.yes) return undefined;
  if (!ctx.interactive) return { code: ExitCode.USAGE, data: {}, text: "✗ This changes the system. Pass --yes in non-interactive runs." };
  return (await confirm(question)) ? undefined : { code: ExitCode.INTERRUPTED, data: {}, text: "Cancelled." };
}

const YES_OPTION: OptionDefinition = { name: "--yes", aliases: ["-y"], description: "Do not ask for confirmation." };

const runCommand: Command = {
  name: "run",
  description: "Run the service in the foreground: HTTP server, statistics collector and database.",
  longDescription:
    "Listens on service.host:service.port (default 0.0.0.0:7373), collects system statistics every minute and Docker ones when the access is on, keeps 7 days in service.db and answers GET /healthz. Stops cleanly on SIGTERM or Ctrl+C. The systemd unit runs this command.",
  options: [
    { name: "--host", argument: { name: "address" }, description: "Address to listen on; overrides service.host." },
    { name: "--port", argument: { name: "number" }, description: "TCP port from 1 to 65535; overrides service.port." },
  ],
  exitCodes: [ExitCode.CONFIG, ExitCode.NETWORK_OR_API, ExitCode.LOCKED],
  examples: [`${manifest.bin} server service run`, `${manifest.bin} linux service run --host 127.0.0.1 --port 8282`, `${manifest.bin} linux --service`],
  run: async (ctx) => {
    const host = typeof ctx.options.host === "string" ? ctx.options.host : undefined;
    const port = typeof ctx.options.port === "string" ? Number(ctx.options.port) : undefined;
    const address = serviceAddress({ host, port });
    // The CLI exits with 130 on SIGINT; the service stops cleanly and exits with 0 instead.
    process.removeAllListeners("SIGINT");
    // The real service keeps the update state of GET /api/v1/system fresh in the background.
    const handle = await serviceDeps.startService({ host: address.host, port: address.port, api: { checkUpdates: true } });
    if (!ctx.json) ctx.stderr(`SetupVibe service listening on ${handle.host}:${handle.port}. Stop it with Ctrl+C.`);
    await handle.done;
    return { data: { stopped: true, host: handle.host, port: handle.port }, text: "Service stopped." };
  },
};

const installCommand: Command = {
  name: "install",
  description: "Install the systemd unit setupvibe.service, enable it at boot and start it.",
  longDescription:
    "Writes /etc/systemd/system/setupvibe.service (User= is the current user, root on the Server edition; Restart=always, RestartSec=5), then runs systemctl daemon-reload and enable --now. Outside the Server edition the steps use sudo -n. --dry-run prints the unit and the steps without changing anything.",
  options: [DRY_RUN_OPTION, YES_OPTION],
  exitCodes: [ExitCode.UNSUPPORTED_SYSTEM, ExitCode.SUDO_PASSWORD, ExitCode.PARTIAL],
  examples: [`${manifest.bin} linux service install --dry-run`, `${manifest.bin} server service install --yes`, `${manifest.bin} linux service install --dry-run --json`],
  run: async (ctx) => {
    const id = currentEditionId();
    const dryRun = Boolean(ctx.options["dry-run"]);
    if (!dryRun) requireSystemd(id);
    const user = id === "server" ? "root" : serviceDeps.user();
    const home = id === "server" ? "/root" : homedir();
    const plan = planInstall({ edition: id, user, home, execStart: `${serviceDeps.binary()} ${id} service run`, unitDir: serviceDeps.unitDir });
    const address = serviceAddress();
    const urls = serviceUrls(address);
    const extra = { unit: plan.unit, user, address, urls };
    if (dryRun) {
      const preview = await executePlan(ctx, "service install", plan.steps, extra);
      return { ...preview, text: () => blocks(section("service install (dry run)"), `${color.dim("Unit:")} ${plan.unit.path}`, plan.unit.content.trimEnd(), section("Steps"), planText(plan.steps)) };
    }
    const refused = await confirmed(ctx, `Install and start ${UNIT_NAME}?`);
    if (refused) return refused;
    const runner = serviceDeps.runner;
    if (!runner && planNeedsSudo(plan.steps)) {
      const blocked = serviceDeps.sudoCheck(ctx.interactive);
      if (blocked) return { code: ExitCode.SUDO_PASSWORD, data: { ...extra, sudo: false }, text: `✗ ${blocked}` };
    }
    const result = await executePlan(ctx, "service install", plan.steps, extra, runner ?? realRunner());
    if (result.code) return result;
    return { ...result, text: () => blocks(`${color.ok("✓")} ${UNIT_NAME} installed and started.`, section("Open the service at"), urlLines(urls)) };
  },
};

const uninstallCommand: Command = {
  name: "uninstall",
  description: "Stop and remove the systemd unit; service.db and the account data stay.",
  longDescription:
    "Runs systemctl disable --now setupvibe.service, removes the unit and runs daemon-reload. Without a unit it exits with 0 and changes nothing. service.db, the account and the keys stay in the data directory; delete service.db by hand to clear the history.",
  options: [DRY_RUN_OPTION, YES_OPTION],
  exitCodes: [ExitCode.UNSUPPORTED_SYSTEM, ExitCode.SUDO_PASSWORD, ExitCode.PARTIAL],
  examples: [`${manifest.bin} server service uninstall --yes`, `${manifest.bin} linux service uninstall --dry-run`],
  run: async (ctx) => {
    const id = currentEditionId();
    requireSystemd(id);
    const steps = planUninstall({ edition: id, unitDir: serviceDeps.unitDir });
    const database = serviceDbPath();
    const extra = { unit: unitPath(serviceDeps.unitDir), installed: steps.length > 0, database };
    if (!steps.length) return { data: { ...extra, dryRun: Boolean(ctx.options["dry-run"]) }, text: `No unit ${UNIT_NAME} is installed; nothing to remove.` };
    if (ctx.options["dry-run"]) return executePlan(ctx, "service uninstall", steps, extra);
    const refused = await confirmed(ctx, `Stop and remove ${UNIT_NAME}?`);
    if (refused) return refused;
    const runner = serviceDeps.runner;
    if (!runner && planNeedsSudo(steps)) {
      const blocked = serviceDeps.sudoCheck(ctx.interactive);
      if (blocked) return { code: ExitCode.SUDO_PASSWORD, data: { ...extra, sudo: false }, text: `✗ ${blocked}` };
    }
    const result = await executePlan(ctx, "service uninstall", steps, extra, runner ?? realRunner());
    if (result.code) return result;
    return { ...result, text: () => `${color.ok("✓")} ${UNIT_NAME} removed. The history stays in ${database}${existsSync(database) ? "" : " (not created yet)"}.` };
  },
};

const STATUS_MARK: Record<string, string> = { ok: "✓", unavailable: "!", disabled: "-", error: "✗", unknown: "?" };

const statusCommand: Command = {
  name: "status",
  description: "Show the unit, the address, the last collection, each source and the database.",
  exitCodes: [ExitCode.CONFIG],
  examples: [`${manifest.bin} server service status`, `${manifest.bin} server service status --json`],
  run: async () => {
    const unit = await unitState(serviceDeps.runner ?? realRunner(), serviceDeps.unitDir, serviceDeps.systemdRoot);
    const { address, source: addressSource } = effectiveServiceAddress();
    const path = serviceDbPath();
    let stats = serviceDbStats(undefined, path);
    let last: number | undefined;
    let stored: ReturnType<typeof storedSourceStates> = {};
    let setup: { setupRequired: boolean; setupCode?: string } = { setupRequired: true };
    let access = { apiEnabled: false, dockerEnabled: false };
    let apiKey: { exists: false } | { exists: true; prefix: string } = { exists: false };
    let mcpUrl: { enabled: false } | { enabled: true; prefix: string } = { enabled: false };
    let loginLock: ReturnType<typeof readLoginLock> = { locked: false };
    if (existsSync(path)) {
      const db = openServiceDb({ readonly: true, path });
      try {
        stats = serviceDbStats(db, path);
        if (stats.schemaVersion > 0) {
          last = lastCollection(db);
          stored = storedSourceStates(db);
          setup = readSetupState(db);
          if (!setup.setupRequired) {
            access = getPermissions(db);
            const key = getCredential(db, "api_key");
            if (key) apiKey = { exists: true, prefix: key.prefix };
            const mcp = mcpUrlStatus(db);
            if (mcp.enabled && mcp.prefix) mcpUrl = { enabled: true, prefix: mcp.prefix };
            loginLock = readLoginLock(db, Math.floor(Date.now() / 1000));
          }
        }
      } finally {
        db.close();
      }
    }
    const sources = Object.fromEntries(SOURCES.map((s) => [s, stored[s] ? { status: stored[s].status, message: stored[s].message, since: new Date(stored[s].since * 1000).toISOString() } : { status: s === "docker" ? "disabled" : "unknown" }]));
    const pid = serviceLockOwner();
    const installed = await statusInstalled(unit.installed, currentEditionId());
    const data = {
      unit,
      running: pid ? { pid } : null,
      address,
      addressSource,
      lastCollectionAt: last ? new Date(last * 1000).toISOString() : null,
      schemaVersion: stats.schemaVersion,
      setupRequired: setup.setupRequired,
      ...(setup.setupCode ? { setupCode: formatSetupCode(setup.setupCode) } : {}),
      loginLock,
      api: { enabled: access.apiEnabled },
      docker: { enabled: access.dockerEnabled },
      apiKey,
      mcpUrl,
      sources,
      database: { path: stats.path, exists: stats.exists, sizeBytes: stats.sizeBytes, tables: stats.tables },
      update: { installed },
    };
    const yes = (b: boolean) => (b ? color.ok("yes") : "no");
    return {
      data,
      text: () =>
        blocks(
          section("Service"),
          table([
            ["Unit", unit.installed ? `${unit.path} (${unit.active ? color.ok("✓ active") : "inactive"}, ${unit.enabled ? "enabled" : "disabled"}${unit.pid ? `, PID ${unit.pid}` : ""})` : "not installed"],
            ["Process", pid ? `running (PID ${pid})` : "not running"],
            ["Address", addressLine(address, addressSource)],
            ["Last collection", data.lastCollectionAt ?? "never"],
            ["Account", setup.setupRequired ? (data.setupCode ? `not created; setup code ${data.setupCode}` : "not created; start the service to get the setup code") : color.ok("created")],
            ["Entry", loginLock.locked ? color.warn(`locked until ${loginLock.until} (too many wrong PINs); unlock with ${manifest.bin} ${currentEditionId()} service reset-pin`) : color.ok("open")],
            ["API", access.apiEnabled ? color.ok("on") : "off"],
            ["Docker access", access.dockerEnabled ? color.ok("on") : "off"],
            ["API key", apiKey.exists ? `${apiKey.prefix}...` : "none"],
            ["MCP URL", mcpUrl.enabled ? `/mcp/${mcpUrl.prefix}...` : "off"],
            ["Executable", installed ? (installed.restartRequired ? color.warn(`${installed.version} on disk; restart with ${installed.restartCommand}`) : installed.version) : "version unknown"],
          ]),
          section("Sources"),
          table(SOURCES.map((s) => [s, `${STATUS_MARK[sources[s]!.status] ?? "?"} ${sources[s]!.status}${"message" in sources[s]! && sources[s]!.status !== "ok" ? `  ${color.dim(String(sources[s]!.message))}` : ""}`])),
          section("Database"),
          table([
            ["File", stats.exists ? stats.path : `${stats.path} (not created yet)`],
            ["Size", `${stats.sizeBytes} bytes`],
            ["Schema", String(stats.schemaVersion)],
            ...Object.entries(stats.tables).map(([name, rows]) => [name, `${rows} rows`] as [string, string]),
          ]),
          `${color.dim("Installed at boot:")} ${yes(unit.enabled)}`,
        ),
    };
  },
};

const urlCommand: Command = {
  name: "url",
  description: "List the addresses to open the service: the Panel in the tailnet when Tailscale Serve publishes it, one per useful interface, marking Tailscale, plus the API screen and the OpenAPI document.",
  exitCodes: [ExitCode.CONFIG],
  examples: [`${manifest.bin} server service url`, `${manifest.bin} server service url --json`],
  run: async () => {
    const { address, source: addressSource } = effectiveServiceAddress();
    const urls = await withPanelUrl(serviceUrls(address));
    const api = apiUrls(urls);
    return { data: { address, addressSource, urls, ...(api ? { api } : {}) }, text: () => (addressSource === "settings" ? blocks(urlLines(urls), color.dim(settingsNote())) : urlLines(urls)) };
  },
};

/** The `service` command tree. */
export const serviceCommand: Command = {
  name: "service",
  description: "Run, install and inspect the SetupVibe service (HTTP, statistics and web interface).",
  longDescription:
    "The service keeps an HTTP server on service.host:service.port, collects system statistics every minute (and Docker ones when the access is on), keeps 7 days in service.db and serves the web interface. It has no TLS of its own: reach it through Tailscale or a proxy.",
  subcommands: [runCommand, installCommand, uninstallCommand, statusCommand, urlCommand, openapiCommand, resetPinCommand, mcpUrlCommand, apiKeyCommand, settingsCommand],
  examples: [`${manifest.bin} linux service install --dry-run`, `${manifest.bin} server service status`, `${manifest.bin} server service url`],
};
