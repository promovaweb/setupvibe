/**
 * Shared Inertia wrapper for SetupVibe web screens in the Specsfy mockup (spec 0082, T008).
 *
 * Reads `world` from Inertia page props (`usePage().props`), installs an in-memory
 * interceptor for `/api/v1/*` and `/api/v1/live` (leaving Vite HMR and `/__specsfy/*`
 * untouched), applies the requested theme/language, and mounts the real SetupVibe
 * providers (`I18nProvider`, `AppProvider`, `Router`, and optionally `AppShell`).
 */
import { usePage } from "@inertiajs/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Router } from "wouter";
import { AppProvider, useApp } from "../../../web/src/app/state.tsx";
import { AppShell } from "../../../web/src/components/shell/AppShell.tsx";
import { I18nProvider, useI18n, type Language } from "../../../web/src/lib/i18n.tsx";
import { live } from "../../../web/src/lib/live.ts";
import {
  applyPalette,
  applyTheme,
  DEFAULT_PALETTE,
  isPaletteId,
  THEME_KEY,
  themeFromTui,
} from "../../../web/src/lib/theme.ts";
import type { ItemInfo, ProxmoxNewStorage, ProxmoxNewToken, ProxmoxNewUser, ProxmoxStoragesData, ProxmoxBackupJobsData, ProxmoxBackupsData, ProxmoxBridgesData, ProxmoxCatalogData, ProxmoxCloudInitDump, ProxmoxCloudInitDumpType, ProxmoxImagesData, ProxmoxNetworkData, ProxmoxSnapshotsData, ProxmoxUncoveredData } from "../../../web/src/lib/types.ts";
import { ansibleOutcome, ansiblePlan, ansibleRoute, type AnsibleSample, proxmoxAccessAnswer, proxmoxAccessRead, proxmoxEffective, proxmoxTokenCreated, proxmoxUserCreated, type ProxmoxAccessSample, proxmoxClusterAnswer, proxmoxClusterRead, type ProxmoxClusterSample, proxmoxDisksAnswer, proxmoxDisksRead, type ProxmoxDisksSample, PVE_DISKS_ROUTE, proxmoxMetricsRead, type ProxmoxMetricsSample, PVE_METRICS_ROUTE, proxmoxNodeAnswer, proxmoxNodeRead, type ProxmoxNodeSample, PVE_NODE_ROUTE, proxmoxFilesAnswer, proxmoxFilesRoute, type ProxmoxFilesSample, proxmoxTemplateMade, PVE_FILES_ROUTE, proxmoxFirewallAnswer, proxmoxFirewallRead, type ProxmoxFirewallSample, proxmoxInterface, proxmoxJob, proxmoxJobRun, proxmoxNetworkPlans, proxmoxSettings, proxmoxStorage, proxmoxStorageAnswer, proxmoxStorageCreated } from "../../../web/tests/modules/fixtures.ts";
import { isGroupsCommand, proxmoxGroupsAnswer, proxmoxGroupsRead, type ProxmoxGroupsSample } from "../../../web/tests/modules/proxmox-groups-fixtures.ts";
import type { MockupWorldData } from "../../../mockup/lib/world.ts";

interface Originals {
  fetch: typeof globalThis.fetch;
  XMLHttpRequest: typeof globalThis.XMLHttpRequest;
  WebSocket: typeof globalThis.WebSocket;
}

const ORIGINALS_KEY = Symbol.for("setupvibe.mockup.originals");

function getOriginals(): Originals {
  const g = globalThis as unknown as Record<symbol, Originals | undefined>;
  if (!g[ORIGINALS_KEY]) {
    g[ORIGINALS_KEY] = {
      fetch: globalThis.fetch.bind(globalThis),
      XMLHttpRequest: globalThis.XMLHttpRequest,
      WebSocket: globalThis.WebSocket,
    };
  }
  return g[ORIGINALS_KEY]!;
}

let activeWorld: MockupWorldData | null = null;
/** Snapshots of the guest on the page (spec 0091), from the page props. */
let activeSnapshots: ProxmoxSnapshotsData | null = null;
/** Backups of the server or of the guest on the page (spec 0092), from the page props. */
let activeBackups: ProxmoxBackupsData | null = null;
/** Backup jobs of the server and the machines in none (spec 0093), from the page props. */
let activeJobs: ProxmoxBackupJobsData | null = null;
let activeUncovered: ProxmoxUncoveredData | null = null;
/** Images and bridges the creation of a guest offers (spec 0094), from the page props. */
let activeImages: ProxmoxImagesData | null = null;
let activeBridges: ProxmoxBridgesData | null = null;
/** Network of the nodes of the server (spec 0099), from the page props. */
let activeNetwork: ProxmoxNetworkData | null = null;
/** Defined storages of the server (spec 0100), from the page props. */
let activeStorages: ProxmoxStoragesData | null = null;
/** Access of the server (spec 0101), from the page props. */
let activeAccess: ProxmoxAccessSample | null = null;
/** Firewall of the server (spec 0102), from the page props. */
let activeFirewall: ProxmoxFirewallSample | null = null;
/** Cluster of the server (spec 0103), from the page props. */
let activeCluster: ProxmoxClusterSample | null = null;
/** Pools, tags and actions on a group of the server (spec 0108), from the page props. */
let activeGroups: ProxmoxGroupsSample | null = null;
/** Files of the server (spec 0104), from the page props. */
let activeFiles: ProxmoxFilesSample | null = null;
/** Disks and pools of the server (spec 0105), from the page props. */
let activeDisks: ProxmoxDisksSample | null = null;
/** History of use of the server (spec 0107), from the page props. */
let activeMetrics: ProxmoxMetricsSample | null = null;
/** One node of the server (spec 0106), given by its page; null, it does not answer. */
let activeNode: ProxmoxNodeSample | null = null;
/** Docker Swarm sample data (spec 0114), given by the Docker Swarm mockup pages. */
let activeSwarm: Record<string, unknown> | null = null;
/** Docker local log history sample data (spec 0115), given by the log history mockup pages. */
let activeLogHistory: Record<string, unknown> | null = null;
export function setMockupNode(node: ProxmoxNodeSample | null): void {
  activeNode = node;
}
/** Projects of Ansible (spec 0109), given by its pages; the plans and the results come from the same sample. */
let activeAnsible: AnsibleSample | null = null;
export function setMockupAnsible(sample: AnsibleSample | null): void {
  activeAnsible = sample;
}
/** The last Ansible command that ran, whose result the next read brings. */
let ranAnsible: { command: string[]; args: string[]; options: Record<string, string | true> } | null = null;
/** `?mode=local`: the first server is a local connection, which reads and writes the content of cloud-init. */
export const isLocalMode = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("mode") === "local";
/** The last command that ran, whose result the next read brings. */
let ranCommand = "";
/** Templates of the catalog (spec 0095), from the page props. */
let activeCatalog: ProxmoxCatalogData | null = null;
/** Generated configuration of the cloud-init, by part (spec 0097), from the page props. */
let activeDumps: Record<ProxmoxCloudInitDumpType, ProxmoxCloudInitDump> | null = null;

/** What the plan of a Proxmox command tells the forms: the next free id, the conditions of a node, the present configuration. */
const PROXMOX_PLANS: Record<string, Record<string, unknown>> = {
  "proxmox guest clone": { newid: 104 },
  "proxmox guest set": { config: proxmoxSettings() },
  "proxmox backup restore": { vmid: 104, unique: true, warning: null },
  "proxmox guest migrate": { node: "pve1", target: "pve3", mode: "online", needsLocalDisks: true, localDisks: [{ volid: "local-lvm:vm-100-disk-0", sizeBytes: 34359738368 }], warning: null },
  "proxmox backup job run": { ...proxmoxJobRun() },
  "proxmox guest cloudinit set": { changes: [{ field: "user", from: "debian", to: "admin" }], regenerates: true, warning: null },
  "proxmox guest cloudinit drive": { action: "create", drive: "ide2", storage: "local-lvm", volume: null, warning: null },
  "proxmox guest cloudinit regenerate": { drive: "ide0", pending: [], warning: null },
  ...proxmoxNetworkPlans(),
};
let activeOverrides: { theme?: "night" | "day" | "terminal"; lang?: Language } = {};

const jsonResponse = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });

const ok = (data: unknown, status = 200) => jsonResponse(status, { ok: true, data });

const fail = (status: number, code: string, headers: Record<string, string> = {}, details?: Record<string, unknown>) =>
  jsonResponse(status, { ok: false, error: { code, message: code, ...(details ? { details } : {}) } }, headers);

function deriveItemSheet(w: MockupWorldData, id: string): Response {
  const direct = w.items[id];
  if (direct) return ok({ system: w.inventory?.system ?? "debian", item: direct });
  for (const category of w.inventory?.categories ?? []) {
    const row = category.items.find((entry) => entry.id === id);
    if (!row) continue;
    const description = typeof row.description === "string" ? { en: row.description, "pt-BR": row.description } : row.description;
    const actions = [
      ...(["available", "failed", "other"].includes(row.status) ? ["install"] : []),
      ...(row.status === "outdated" ? ["update"] : []),
      ...(["installed", "outdated", "failed"].includes(row.status) ? ["remove"] : []),
    ];
    const item: ItemInfo = {
      id: row.id,
      name: row.name,
      category: category.id,
      categoryName: { en: category.title, "pt-BR": category.title },
      description,
      details: { en: description.en, "pt-BR": description["pt-BR"] },
      homepage: row.homepage ?? "",
      status: row.status,
      method: row.method,
      version: row.version,
      versionPolicy: "exact",
      ...(row.installed ? { installed: row.installed } : {}),
      ...(row.elsewhere ? { elsewhere: row.elsewhere } : {}),
      installedAt: null,
      installedAtSource: null,
      binary: null,
      requires: [],
      requiredBy: [],
      bundles: [],
      actions,
      command: `setupvibe ${w.edition} ${actions[0] ?? "show"} ${row.id}`,
    };
    return ok({ system: w.inventory?.system ?? "debian", item });
  }
  return fail(404, "not_found");
}

function answerApi(w: MockupWorldData, method: string, pathname: string, query: URLSearchParams, body: Record<string, unknown>): Response {
  if (w.errorEndpoints.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return fail(503, "generic_error");
  }

  const route = `${method} ${pathname}`;
  switch (route) {
    case "GET /api/v1/auth/session":
      return ok(w.session);
    case "POST /api/v1/setup":
      if (w.setupErrorKey) return fail(403, "invalid_setup_code");
      return ok(w.settings, 201);
    case "POST /api/v1/auth/login":
      return ok({ expiresAt: "2026-12-19T12:00:00.000Z" });
    case "POST /api/v1/auth/logout":
      return new Response(null, { status: 204 });
    case "GET /api/v1/system":
      return ok({
        ...w.system,
        tui: {
          ...w.system.tui,
          ...(activeOverrides.theme ? { theme: activeOverrides.theme } : {}),
          ...(activeOverrides.lang ? { language: activeOverrides.lang } : {}),
        },
      });
    case "GET /api/v1/modules":
      return ok(w.modules);
    case "GET /api/v1/settings":
      return ok(w.settings);
    case "PATCH /api/v1/settings": {
      if (typeof body.apiEnabled === "boolean") w.settings.apiEnabled = body.apiEnabled;
      if (typeof body.dockerEnabled === "boolean") w.settings.dockerEnabled = body.dockerEnabled;
      if (typeof body.palette === "string" && isPaletteId(body.palette)) w.settings.palette = body.palette;
      return ok(w.settings);
    }
    case "POST /api/v1/settings/pin":
      return ok({ sessionsRevoked: 0 });
    case "POST /api/v1/settings/api-key":
      w.settings.apiKey = { exists: true, prefix: "svk_mockup01", createdAt: "2026-12-18T12:00:00.000Z" };
      return ok({ key: "svk_mockup01_simulated_key_only", prefix: "svk_mockup01", createdAt: "2026-12-18T12:00:00.000Z" }, 201);
    case "DELETE /api/v1/settings/api-key":
      w.settings.apiKey = { exists: false };
      return new Response(null, { status: 204 });
    case "POST /api/v1/settings/mcp-url":
      w.settings.mcpUrl = { exists: true, prefix: "svm_mockup01", createdAt: "2026-12-18T12:00:00.000Z" };
      return ok({ url: "/mcp/svm_mockup01", prefix: "svm_mockup01", createdAt: "2026-12-18T12:00:00.000Z" }, 201);
    case "DELETE /api/v1/settings/mcp-url":
      w.settings.mcpUrl = { exists: false };
      return new Response(null, { status: 204 });
    case "GET /api/v1/stats/live":
      return w.stats ? ok(w.stats) : fail(503, "no_reading", { "Retry-After": "2" });
    case "GET /api/v1/disks":
      return w.disks ? ok(w.disks) : fail(503, "no_reading");
    case "GET /api/v1/stats/history":
      return ok({ metric: query.get("metric") ?? "cpu", step: 1800, points: w.history });
    case "GET /api/v1/stats/forecast":
      return w.forecast
        ? ok({ ...w.forecast, metric: query.get("metric") ?? w.forecast.metric })
        : fail(503, "no_reading");
    case "GET /api/v1/stats/items":
      return w.statsItems ? ok(w.statsItems) : fail(503, "no_reading");
    case "GET /api/v1/overview":
      return w.overview ? ok(w.overview) : fail(503, "no_reading");
    case "GET /api/v1/inventory":
      return w.inventory ? ok(w.inventory) : fail(500, "generic_error");
    case "GET /api/v1/bundles":
      return w.bundles ? ok(w.bundles) : fail(404, "not_found");
    case "GET /api/v1/users":
      return w.users ? ok(w.users) : fail(500, "generic_error");
    case "GET /api/v1/migration":
      return w.migration ? ok(w.migration) : fail(500, "generic_error");
    case "GET /api/v1/doctor":
      return w.doctor ? ok(w.doctor) : fail(500, "generic_error");
    case "GET /api/v1/logs": {
      if (!w.logs) return fail(500, "generic_error");
      const run = query.get("run") ?? w.logs.runs[0] ?? null;
      const events = run ? (w.logs.events[run] ?? []) : [];
      return ok({ runs: w.logs.runs, run, events, failed: events.filter((e) => e.status === "fail").length });
    }
    case "GET /api/v1/tailscale":
      return w.tailscale ? ok(w.tailscale) : fail(500, "generic_error");
    case "GET /api/v1/tailscale/prefs":
      return w.tailscalePrefs ? ok(w.tailscalePrefs) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/panel":
      return w.tailscalePanel ? ok(w.tailscalePanel) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/credential":
      return w.tailscaleCredential !== undefined ? (w.tailscaleCredential ? ok(w.tailscaleCredential) : fail(503, "generic_error")) : ok({ configured: false });
    case "POST /api/v1/tailscale/credential":
      return ok({ kind: body.kind ?? "oauth", tailnet: "exemplo.ts.net", tailnetKnown: true, scopes: [], devices: 2, warnings: [], saved: !body.dryRun, dryRun: Boolean(body.dryRun) }, body.dryRun ? 200 : 201);
    case "GET /api/v1/tailscale/network":
      return w.tailscaleNetwork ? ok(w.tailscaleNetwork) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/network/policy":
      return w.tailscaleNetworkPolicy ? ok(w.tailscaleNetworkPolicy) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/network/key":
      return w.tailscaleNetworkKey ? ok(w.tailscaleNetworkKey) : fail(503, "generic_error");
    case "GET /api/v1/tailscale/enroll":
      return w.tailscaleEnrollRecord ? ok(w.tailscaleEnrollRecord) : ok({ available: false });
    case "GET /api/v1/tailscale/netcheck":
      return w.netcheck ? ok(w.netcheck) : fail(503, "generic_error");
    case "GET /api/v1/machine":
      return w.machine ? ok(w.machine) : fail(500, "generic_error");
    case "GET /api/v1/proxmox":
      // The Home card of spec 0090 reads it; the Proxmox pages take their sample through `load`.
      return ok({ connections: [] });
    case "GET /api/v1/qemu":
      return w.qemu ? ok(w.qemu) : fail(500, "generic_error");
    case "POST /api/v1/operations": {
      const command = Array.isArray(body.command) ? body.command.join(" ") : "action";
      const args = Array.isArray(body.args) ? body.args.join(" ") : "";
      const summary = `${command} ${args}`.trim();
      // Spec 0109: the plans of Ansible carry the difference of the files, flat in the data.
      ranAnsible = null;
      if (activeAnsible && command.startsWith("ansible ")) {
        const ask = { command: body.command as string[], args: (body.args ?? []) as string[], options: (body.options ?? {}) as Record<string, string | true> };
        if (body.dry_run) return ok({ id: "op-mockup-1", status: "planned", plan: ansiblePlan(activeAnsible, ask.command, ask.args, ask.options), expires_at: "2026-12-18T12:10:00.000Z" }, 201);
        ranAnsible = ask;
        return ok({ id: "op-mockup-1", mode: "run", status: "running", events: [] }, 202);
      }
      // Specs 0091, 0092 and 0094 to 0096: the forms of Proxmox read what they offer from the plan.
      // Spec 0100: the plan of a storage comes from what was asked, and one with disks of machines is refused.
      const storage = command.startsWith("proxmox storage ") ? proxmoxStorageAnswer(command.slice("proxmox storage ".length), args, body.options as Record<string, string | true>) : undefined;
      // Spec 0101: so do the plans of the access.
      const access = command.startsWith("proxmox access ") && activeAccess ? proxmoxAccessAnswer(activeAccess, command.split(" "), body.args as string[], body.options as Record<string, string | true>) : undefined;
      // Spec 0102: and the ones of the firewall.
      const firewall = command.startsWith("proxmox firewall ") && activeFirewall ? proxmoxFirewallAnswer(activeFirewall, command.split(" "), body.args as string[], body.options as Record<string, string | true>) : undefined;
      // Spec 0103: and the ones of the cluster and of the high availability.
      const cluster = /^proxmox (cluster|ha) /.test(command) && activeCluster ? proxmoxClusterAnswer(activeCluster, command.split(" "), body.args as string[], body.options as Record<string, string | true>) : undefined;
      // Spec 0104: and the ones of the files.
      const files = /^proxmox (image template|image remove|snippet remove)$/.test(command) && activeFiles ? proxmoxFilesAnswer(activeFiles, command.split(" "), body.args as string[], body.options as Record<string, unknown>) : undefined;
      // Spec 0105: and the ones of the disks.
      const disks = command.startsWith("proxmox disk ") && activeDisks ? proxmoxDisksAnswer({ ...activeDisks, local: isLocalMode() }, command.split(" "), body.args as string[], body.options as Record<string, string | true>) : undefined;
      // Spec 0106: and the ones of a node.
      const node = /^proxmox node (service|update|dns|time|power) /.test(command) && activeNode ? proxmoxNodeAnswer(activeNode, command.split(" "), body.args as string[], body.options as Record<string, string | true>) : undefined;
      // Spec 0108: and the ones of the pools, the tags and the actions on a group.
      const groups = activeGroups && isGroupsCommand(body.command as string[]) ? proxmoxGroupsAnswer(activeGroups, body.command as string[], body.args as string[], body.options as Record<string, string | true>) : undefined;
      if (body.dry_run && command === "machines trust" && w.machinesTrustPlan) {
        return ok({ id: "op-mockup-1", status: "planned", plan: { preview: true, data: w.machinesTrustPlan }, expires_at: "2026-12-18T12:10:00.000Z" }, 201);
      }
      if (body.dry_run && command === "machines tailscale install" && w.machinesInstallPlan) {
        return ok({ id: "op-mockup-1", status: "planned", plan: { preview: true, data: { applied: false, plan: w.machinesInstallPlan } }, expires_at: "2026-12-18T12:10:00.000Z" }, 201);
      }
      if (body.dry_run && command === "machines update" && w.machinesUpdatePlan) {
        return ok({ id: "op-mockup-1", status: "planned", plan: { preview: true, data: { applied: false, plan: w.machinesUpdatePlan } }, expires_at: "2026-12-18T12:10:00.000Z" }, 201);
      }
      if (body.dry_run && command === "machines reboot" && w.machinesRebootPlan) {
        return ok({ id: "op-mockup-1", status: "planned", plan: { preview: true, data: { applied: false, dryRun: true, plan: w.machinesRebootPlan } }, expires_at: "2026-12-18T12:10:00.000Z" }, 201);
      }
      if (body.dry_run && command === "machines remote-init" && w.machinesRemoteInitPlan) {
        return ok({ id: "op-mockup-1", status: "planned", plan: { preview: true, data: { applied: false, plan: w.machinesRemoteInitPlan } }, expires_at: "2026-12-18T12:10:00.000Z" }, 201);
      }
      if (body.dry_run && command === "machines ansible-inventory" && w.machinesInventoryPlan) {
        return ok({ id: "op-mockup-1", status: "planned", plan: { preview: true, data: { applied: false, plan: w.machinesInventoryPlan } }, expires_at: "2026-12-18T12:10:00.000Z" }, 201);
      }
      const plan = groups?.plan ?? files ?? node?.plan ?? disks?.plan ?? storage?.plan ?? access?.plan ?? firewall?.plan ?? cluster?.plan ?? PROXMOX_PLANS[command];
      const refused = groups?.refused ?? node?.refused ?? disks?.refused ?? storage?.refused ?? access?.refused ?? firewall?.refused ?? cluster?.refused;
      if (body.dry_run && refused) return ok({ id: "op-mockup-1", status: "failed", plan: null, result: { ok: false, error: { code: 2, message: refused } }, expires_at: null }, 201);
      if (body.dry_run) {
        return ok(
          {
            id: "op-mockup-1",
            status: "planned",
            plan: {
              preview: true,
              data: {
                dryRun: true,
                ...(plan ? { plan } : {}),
                steps: [
                  { id: "check", description: `Check prerequisites for ${summary}` },
                  { id: "apply", description: `Apply ${summary} (simulated)` },
                ],
              },
            },
            expires_at: "2026-12-18T12:10:00.000Z",
          },
          201,
        );
      }
      ranCommand = command;
      return ok({ id: "op-mockup-1", mode: "run", status: "succeeded", exit_code: 0, events: [], ...(ranCommand === "proxmox image template" ? { result: { ok: true, data: proxmoxTemplateMade() } } : {}) }, 202);
    }
  }

  const ansible = activeAnsible ? ansibleRoute(activeAnsible, method, pathname, query, body) : undefined;
  if (ansible) return ansible.status < 400 ? ok(ansible.data, ansible.status) : jsonResponse(ansible.status, { ok: false, error: { code: ansible.code, message: ansible.message, details: ansible.details } });
  if (method === "GET" && /^\/api\/v1\/proxmox\/[^/]+\/backups$/.test(pathname)) {
    if (!activeBackups) return fail(404, "connection_not_found");
    const vmid = query.get("vmid");
    return ok({ ...activeBackups, backups: activeBackups.backups.filter((backup) => vmid === null || String(backup.vmid) === vmid) });
  }
  const creation = method === "GET" ? /^\/api\/v1\/proxmox\/[^/]+\/(images|image-catalog|bridges)$/.exec(pathname) : null;
  if (creation) {
    const node = query.get("node");
    if (creation[1] === "image-catalog") return activeCatalog ? ok({ ...activeCatalog, node: node ?? activeCatalog.node }) : fail(404, "connection_not_found");
    const kind = query.get("kind");
    const here = (entry: { node: string }) => node === null || entry.node === node;
    if (creation[1] === "bridges") return activeBridges ? ok({ ...activeBridges, bridges: activeBridges.bridges.filter(here) }) : fail(404, "connection_not_found");
    if (!activeImages) return fail(404, "connection_not_found");
    return ok({ ...activeImages, images: activeImages.images.filter((image) => here(image) && (kind === null || image.kind === kind)) });
  }
  const history = method === "GET" ? PVE_METRICS_ROUTE.exec(pathname) : null;
  if (history) {
    if (!activeMetrics) return fail(502, "proxmox_error", {}, { kind: "unreachable" });
    const found = proxmoxMetricsRead(activeMetrics, history[2]!, query, decodeURIComponent(history[1]!));
    return found ? ok(found) : fail(404, "not_found");
  }
  const ofNode = method === "GET" ? PVE_NODE_ROUTE.exec(pathname) : null;
  if (ofNode) {
    if (!activeNode) return fail(502, "proxmox_error", {}, { kind: "unreachable" });
    const found = proxmoxNodeRead(activeNode, ofNode[3]!, query, decodeURIComponent(ofNode[1]!));
    return found ? ok(found) : fail(404, "not_found");
  }
  const disks = method === "GET" ? PVE_DISKS_ROUTE.exec(pathname) : null;
  if (disks) {
    if (!activeDisks) return fail(404, "connection_not_found");
    const found = proxmoxDisksRead(activeDisks, disks[2]!, query, decodeURIComponent(disks[1]!));
    return found ? ok(found) : fail(404, "not_found");
  }
  const files = PVE_FILES_ROUTE.exec(pathname);
  if (files) {
    if (!activeFiles) return fail(404, "connection_not_found");
    const answer = proxmoxFilesRoute({ ...activeFiles, token: !isLocalMode() }, method, files[2]!, query, body, decodeURIComponent(files[1]!));
    return answer.code ? fail(answer.status, answer.code, {}, answer.details) : ok(answer.data, answer.status);
  }
  const access = /^\/api\/v1\/proxmox\/([^/]+)\/access\/([a-z]+)(?:\/([^/]+))?$/.exec(pathname);
  if (access) {
    if (!activeAccess) return fail(404, "connection_not_found");
    if (method === "POST") return ok(access[2] === "users" ? proxmoxUserCreated(body as unknown as ProxmoxNewUser) : proxmoxTokenCreated(body as unknown as ProxmoxNewToken), body.dry_run ? 200 : 201);
    if (access[2] === "permissions") {
      const held = proxmoxEffective(activeAccess, query.get("subject") ?? "", query.get("path"), decodeURIComponent(access[1]!));
      return held ? ok(held) : fail(404, "not_found");
    }
    const found = proxmoxAccessRead(activeAccess, access[2]!, access[3] === undefined ? undefined : decodeURIComponent(access[3]), decodeURIComponent(access[1]!));
    return found ? ok(found) : fail(404, "not_found");
  }
  const firewall = method === "GET" ? /^\/api\/v1\/proxmox\/([^/]+)\/firewall\/([a-z]+)(?:\/([^/]+))?$/.exec(pathname) : null;
  if (firewall) {
    if (!activeFirewall) return fail(404, "connection_not_found");
    const found = proxmoxFirewallRead(activeFirewall, firewall[2]!, firewall[3] === undefined ? undefined : decodeURIComponent(firewall[3]), query, decodeURIComponent(firewall[1]!));
    return found ? ok(found) : fail(404, "not_found");
  }
  const grouped = method === "GET" ? /^\/api\/v1\/proxmox\/([^/]+)\/(pools|pools\/detail|tags|tags\/detail|bulk\/selection)$/.exec(pathname) : null;
  if (grouped) {
    if (!activeGroups) return fail(502, "proxmox_error", {}, { kind: "unreachable" });
    const found = proxmoxGroupsRead(activeGroups, grouped[2]!, query, decodeURIComponent(grouped[1]!));
    if (typeof found === "string") return fail(400, "invalid_argument", {}, { field: "tag" });
    return found === undefined ? fail(404, "not_found") : ok(found);
  }
  const clustered = method === "GET" ? /^\/api\/v1\/proxmox\/([^/]+)\/((?:cluster|ha)\/[a-z-]+)$/.exec(pathname) : null;
  if (clustered) {
    if (!activeCluster) return fail(404, "connection_not_found");
    const found = proxmoxClusterRead(activeCluster, clustered[2]!, decodeURIComponent(clustered[1]!));
    return found ? ok(found) : fail(404, "not_found");
  }
  const storages = /^\/api\/v1\/proxmox\/[^/]+\/storages(?:\/([^/]+?)(\/secret)?)?$/.exec(pathname);
  if (storages) {
    if (!activeStorages) return fail(404, "connection_not_found");
    const name = storages[1] === undefined ? undefined : decodeURIComponent(storages[1]);
    if (method === "POST" && name === undefined) return ok(proxmoxStorageCreated(body as unknown as ProxmoxNewStorage), body.dry_run ? 200 : 201);
    if (method === "PUT" && storages[2]) return ok({ connection: activeStorages.connection, storage: name, changed: true, password: "changed" });
    if (method !== "GET") return fail(404, "not_found");
    if (name === undefined) return ok(activeStorages);
    const row = activeStorages.storages.find((entry) => entry.name === name);
    return row ? ok(proxmoxStorage(row)) : fail(404, "not_found");
  }
  const network = method === "GET" ? /^\/api\/v1\/proxmox\/[^/]+\/network(?:\/([^/]+))?$/.exec(pathname) : null;
  if (network) {
    if (!activeNetwork) return fail(404, "connection_not_found");
    if (network[1] === undefined) return ok(activeNetwork);
    const name = decodeURIComponent(network[1]);
    const row = activeNetwork.interfaces.find((entry) => entry.name === name && entry.node === query.get("node"));
    return row ? ok(proxmoxInterface(row, {}, activeNetwork.interfaces)) : fail(404, "not_found");
  }
  const jobs = method === "GET" ? /^\/api\/v1\/proxmox\/[^/]+\/backup-jobs(?:\/([^/]+))?$/.exec(pathname) : null;
  if (jobs) {
    if (!activeJobs) return fail(404, "connection_not_found");
    if (jobs[1] === undefined) return ok(activeJobs);
    if (jobs[1] === "uncovered") return ok(activeUncovered ?? { connection: activeJobs.connection, guests: [] });
    const id = decodeURIComponent(jobs[1]);
    const job = activeJobs.jobs.find((entry) => entry.id === id);
    return job ? ok(proxmoxJob(job)) : fail(404, "not_found");
  }
  if (method === "GET" && /^\/api\/v1\/proxmox\/[^/]+\/guests\/[^/]+\/snapshots$/.test(pathname)) {
    return activeSnapshots ? ok(activeSnapshots) : fail(404, "guest_not_found");
  }
  if (method === "GET" && /^\/api\/v1\/proxmox\/[^/]+\/guests\/\d+\/cloudinit-dump$/.test(pathname)) {
    const dump = activeDumps?.[(query.get("type") ?? "user") as ProxmoxCloudInitDumpType];
    return dump ? ok(dump) : fail(404, "guest_not_found");
  }

  if (method === "GET" && pathname.startsWith("/api/v1/operations/") && activeAnsible && ranAnsible) {
    return ok({ id: "op-mockup-1", events: [], ...ansibleOutcome(activeAnsible, ranAnsible.command, ranAnsible.args, ranAnsible.options) });
  }
  if (method === "GET" && pathname === "/api/v1/machines") {
    return w.machines ? ok(w.machines) : fail(503, "generic_error");
  }
  if (method === "GET" && pathname === "/api/v1/machines/keys") {
    return w.machinesKeys ? ok(w.machinesKeys) : fail(503, "generic_error");
  }
  if (method === "GET" && pathname === "/api/v1/machines/runs") {
    if (!w.machinesRuns) return fail(503, "generic_error");
    const machine = query.get("machine");
    const action = query.get("action");
    let list = w.machinesRuns.runs;
    if (machine) list = list.filter((r) => r.machine === machine);
    if (action) list = list.filter((r) => r.action === action);
    return ok({ runs: list });
  }
  if (method === "GET" && pathname.startsWith("/api/v1/machines/import/")) {
    const source = decodeURIComponent(pathname.slice("/api/v1/machines/import/".length));
    const preview = w.machinesImport?.[source];
    return preview ? ok(preview) : fail(503, "generic_error");
  }
  if (method === "GET" && pathname.startsWith("/api/v1/machines/")) {
    const rest = pathname.slice("/api/v1/machines/".length);
    const isStatus = rest.endsWith("/status");
    const isRuns = rest.endsWith("/runs");
    const name = decodeURIComponent(
      isStatus ? rest.slice(0, -"/status".length) : isRuns ? rest.slice(0, -"/runs".length) : rest,
    );
    if (!w.machines) return fail(503, "generic_error");
    const found = w.machines.machines.find((m) => m.name === name);
    if (!found) return fail(404, "not_found");
    if (isStatus) {
      return ok({
        machine: found.name,
        lastState: found.lastState,
        lastCheckedAt: found.lastCheckedAt,
        hostFingerprint: found.hostFingerprint,
      });
    }
    if (isRuns) {
      if (!w.machinesRuns) return fail(503, "generic_error");
      const action = query.get("action");
      let list = w.machinesRuns.runs.filter((r) => r.machine === found.name);
      if (action) list = list.filter((r) => r.action === action);
      return ok({ runs: list });
    }
    return ok({ machine: found, terminal: `setupvibe ${w.system.edition} machines ssh ${found.name}` });
  }
  if (method === "GET" && pathname.startsWith("/api/v1/tailscale/network/devices/")) {
    const id = decodeURIComponent(pathname.slice("/api/v1/tailscale/network/devices/".length));
    const net = w.tailscaleNetwork;
    if (!net) return fail(503, "generic_error");
    if (!net.available) return ok({ available: false, reason: net.reason, scope: net.scope });
    const device = (net.devices ?? []).find((d) => d.id === id || d.name === id);
    return device ? ok({ available: true, tailnet: net.tailnet, device }) : fail(404, "not_found");
  }

  if (method === "GET" && pathname.startsWith("/api/v1/operations/")) {
    return ok({
      id: decodeURIComponent(pathname.slice("/api/v1/operations/".length)),
      status: "succeeded",
      exit_code: 0,
      events: [{ seq: 1, at: "2026-12-18T12:00:01.000Z", event: { item: "apply", action: "run", status: "ok" } }],
      result: { ok: true, data: { results: [{ id: "apply", status: "ok" }] } },
    });
  }

  if (method === "GET" && pathname.startsWith("/api/v1/docker/")) {
    if (!w.settings.dockerEnabled) return fail(403, "docker_disabled");
    if (w.dockerCause) return fail(503, "docker_unavailable", {}, { cause: w.dockerCause });
    const rest = pathname.slice("/api/v1/docker/".length);
    if (rest === "logs/history" || rest.startsWith("logs/history/")) {
      if (!activeLogHistory) return fail(404, "not_found");
      if (activeLogHistory.error) return fail(500, "history_unreadable");
      if (rest === "logs/history") return ok(activeLogHistory.sources);
      // The entries and the download answer the same filtered slice, as the service does.
      const data = activeLogHistory.entries as { entries: Array<{ ts?: string | null; line: string; task?: string | null; stream: string }> } & Record<string, unknown>;
      const q = (query.get("query") ?? "").trim().toLowerCase();
      const stream = query.get("stream") ?? "";
      const filtered = data.entries.filter(
        (entry) => (!stream || entry.stream === stream) && (!q || entry.line.toLowerCase().includes(q) || (entry.task ?? "").toLowerCase().includes(q)),
      );
      if (rest.endsWith("/entries")) return ok({ ...data, entries: filtered });
      if (rest.endsWith("/download")) {
        const text = filtered.map((entry) => `${entry.ts ?? "-"} [${entry.stream}] ${entry.line}\n`).join("");
        return new Response(text, {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": 'attachment; filename="setupvibe-logs-service-app_web-2026-12-28.log"',
          },
        });
      }
      return ok(activeLogHistory.sourceDetail);
    }
    if (activeSwarm) {
      if (activeSwarm.error) return fail(502, "docker_error");
      if (rest === "nodes") return ok(activeSwarm.nodes);
      if (rest.startsWith("nodes/")) return ok(activeSwarm.nodeDetail);
      if (rest.startsWith("swarm/join/")) {
        const fn = activeSwarm.join as ((role: string) => unknown) | undefined;
        return fn ? ok(fn(rest.slice("swarm/join/".length))) : fail(404, "not_found");
      }
      if (rest.startsWith("secrets/")) return ok(activeSwarm.secretDetail);
      if (rest.startsWith("configs/")) {
        const cfg = activeSwarm.configDetail as Record<string, unknown> | undefined;
        if (!cfg) return fail(404, "not_found");
        const omit = query.get("content") === "false";
        return ok(omit && cfg.available ? { ...cfg, content: null, content_omitted: true } : cfg);
      }
    }
    const kind = rest as keyof NonNullable<MockupWorldData["docker"]>;
    const collection = w.docker?.[kind];
    return collection ? ok(collection) : fail(404, "not_found");
  }

  if (method === "GET" && pathname.startsWith("/api/v1/inventory/")) {
    return deriveItemSheet(w, decodeURIComponent(pathname.slice("/api/v1/inventory/".length)));
  }

  if (method === "GET" && pathname.startsWith("/api/v1/bundles/")) {
    const id = decodeURIComponent(pathname.slice("/api/v1/bundles/".length));
    const found = w.bundles?.bundles.find((b) => b.id === id);
    return found ? ok({ system: w.bundles?.system ?? "debian", bundle: found }) : fail(404, "not_found");
  }

  if (method === "GET" && pathname.startsWith("/api/v1/users/")) {
    const login = decodeURIComponent(pathname.slice("/api/v1/users/".length));
    const details = w.accountDetails[login];
    return details ? ok(details) : fail(404, "not_found");
  }

  return fail(404, "not_found");
}

/** The sending of an image (spec 0104): it advances by itself for about eight seconds, reads nothing of the file and stops when it is cancelled. */
class MockUpload {
  status = 0;
  responseText = "";
  upload: { onprogress: ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null; onload: (() => void) | null } = { onprogress: null, onload: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private name = "";
  open(_method: string, url: string): void {
    this.name = new URL(url, "http://mockup.local").searchParams.get("filename") ?? "";
  }
  setRequestHeader(): void {}
  getResponseHeader(): string | null {
    return null;
  }
  send(file: File): void {
    let sent = 0;
    const step = () => {
      sent = Math.min(file.size, sent + Math.max(1, Math.ceil(file.size / 32)));
      this.upload.onprogress?.({ lengthComputable: true, loaded: sent, total: file.size });
      if (sent < file.size) {
        this.timer = setTimeout(step, 200);
        return;
      }
      this.upload.onload?.();
      this.timer = setTimeout(() => {
        this.status = 201;
        this.responseText = JSON.stringify({ ok: true, data: { id: "op-mockup-1", status: "succeeded", result: { ok: true, data: { changed: true, volume: this.name } } } });
        this.onload?.();
      }, 1500);
    };
    this.timer = setTimeout(step, 200);
  }
  abort(): void {
    clearTimeout(this.timer);
    this.onabort?.();
  }
}

function installInterceptors(): void {
  const originals = getOriginals();

  // Only the upload of an image uses it; anything else of the page keeps the real one.
  globalThis.XMLHttpRequest = new Proxy(originals.XMLHttpRequest ?? class {}, { construct: (Original, args) => (activeWorld ? new MockUpload() : Reflect.construct(Original as new () => object, args)) }) as typeof globalThis.XMLHttpRequest;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const base = typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null" ? window.location.origin : "http://mockup.local";
    const parsed = new URL(rawUrl, base);

    if (parsed.pathname.startsWith("/api/v1/") && activeWorld) {
      const method = (init?.method ?? (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")).toUpperCase();
      let parsedBody: Record<string, unknown> = {};
      if (init?.body && typeof init.body === "string") {
        try {
          parsedBody = JSON.parse(init.body) as Record<string, unknown>;
        } catch {
          parsedBody = {};
        }
      }
      return answerApi(activeWorld, method, parsed.pathname, parsed.searchParams, parsedBody);
    }

    return originals.fetch(input, init);
  }) as typeof globalThis.fetch;

  const MockWebSocket = class {
    readyState = 0;
    onopen: ((event: Event) => void) | null = null;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onclose: ((event: CloseEvent) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;

    constructor(url: string | URL, protocols?: string | string[]) {
      const href = String(url);
      if (!href.includes("/api/v1/live")) {
        return new originals.WebSocket(url, protocols) as unknown as typeof this;
      }
      queueMicrotask(() => {
        if (this.readyState !== 0) return;
        this.readyState = 1;
        this.onopen?.({} as Event);
        if (activeWorld?.stats) {
          this.onmessage?.({
            data: JSON.stringify({
              topic: "stats",
              at: activeWorld.stats.measured_at,
              data: activeWorld.stats,
            }),
          } as MessageEvent);
        }
      });
    }

    send(_data: string): void {
      // Subscriptions are handled passively in the mockup.
    }

    close(): void {
      this.readyState = 3;
    }
  };

  globalThis.WebSocket = MockWebSocket as unknown as typeof globalThis.WebSocket;
}

function readQueryOverrides(): { theme?: "night" | "day" | "terminal"; lang?: Language } {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const rawTheme = params.get("theme");
  const theme =
    rawTheme === "day" || rawTheme === "light"
      ? "day"
      : rawTheme === "terminal" || rawTheme === "system"
        ? "terminal"
        : rawTheme === "night" || rawTheme === "dark"
          ? "night"
          : undefined;
  const rawLang = params.get("lang");
  const lang: Language | undefined = rawLang === "en" ? "en" : rawLang === "pt-BR" ? "pt-BR" : undefined;
  return { theme, lang };
}

function AppearanceSync({ noticeKey }: { noticeKey?: string }) {
  const { setLanguage } = useI18n();
  const { setTheme, setNotice } = useApp();

  useEffect(() => {
    const overrides = readQueryOverrides();
    if (overrides.theme) {
      const resolved = themeFromTui(overrides.theme);
      setTheme(resolved);
      applyTheme(resolved);
    } else {
      applyTheme(themeFromTui("night"));
    }
    applyPalette(DEFAULT_PALETTE);
    if (overrides.lang) {
      setLanguage(overrides.lang);
    }
  }, [setLanguage, setTheme]);

  useEffect(() => {
    if (noticeKey) setNotice(noticeKey);
  }, [noticeKey, setNotice]);

  return null;
}

/**
 * Mounts a real SetupVibe screen inside the Inertia mockup with simulated API data
 * driven by `usePage().props.world`.
 */
export function MockupScreen({
  chrome = "shell",
  children,
}: {
  chrome?: "shell" | "auth";
  children: ReactNode;
}) {
  const page = usePage<{ world?: MockupWorldData; swarm?: Record<string, unknown> | null; logHistory?: Record<string, unknown> | null; snapshots?: ProxmoxSnapshotsData | null; backups?: ProxmoxBackupsData | null; jobs?: ProxmoxBackupJobsData | null; uncovered?: ProxmoxUncoveredData | null; images?: ProxmoxImagesData | null; catalog?: ProxmoxCatalogData | null; bridges?: ProxmoxBridgesData | null; network?: ProxmoxNetworkData | null; storages?: ProxmoxStoragesData | null; access?: ProxmoxAccessSample | null; firewall?: ProxmoxFirewallSample | null; cluster?: ProxmoxClusterSample | null; groups?: ProxmoxGroupsSample | null; files?: ProxmoxFilesSample | null; disks?: ProxmoxDisksSample | null; metrics?: ProxmoxMetricsSample | null; dumps?: Record<ProxmoxCloudInitDumpType, ProxmoxCloudInitDump> | null }>();
  const world = page.props.world;

  if (!world) {
    throw new Error("MockupScreen expects `world` in Inertia page props.");
  }

  // Update interceptor world synchronously before child effects run.
  const overrides = readQueryOverrides();
  activeOverrides = overrides;
  activeWorld = world;
  activeSwarm = page.props.swarm ?? null;
  activeLogHistory = page.props.logHistory ?? null;
  activeSnapshots = page.props.snapshots ?? null;
  activeBackups = page.props.backups ?? null;
  activeJobs = page.props.jobs ?? null;
  activeUncovered = page.props.uncovered ?? null;
  activeImages = page.props.images ?? null;
  activeBridges = page.props.bridges ?? null;
  activeNetwork = page.props.network ?? null;
  activeStorages = page.props.storages ?? null;
  activeAccess = page.props.access ?? null;
  activeFirewall = page.props.firewall ?? null;
  activeCluster = page.props.cluster ?? null;
  activeGroups = page.props.groups ?? null;
  activeFiles = page.props.files ?? null;
  activeDisks = page.props.disks ?? null;
  activeMetrics = page.props.metrics ?? null;
  activeCatalog = page.props.catalog ?? null;
  activeDumps = page.props.dumps ?? null;
  if (typeof window !== "undefined" && overrides.theme) {
    try {
      window.localStorage.setItem(THEME_KEY, themeFromTui(overrides.theme));
    } catch {
      // ignore storage errors
    }
  }
  installInterceptors();

  const [location, setLocation] = useState(world.route);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setLocation(world.route);
    setSearch("");
    return () => {
      live.disconnect();
    };
  }, [world.route, world.variant, world.screen]);

  const useMemoryLocation = useMemo(
    () => () =>
      [
        location,
        (next: string) => {
          const [nextPath, nextSearch = ""] = next.split("?");
          setLocation(nextPath || "/");
          setSearch(nextSearch);
        },
      ] as [string, (to: string, options?: { replace?: boolean }) => void],
    [location],
  );

  const useMemorySearch = useMemo(() => () => search, [search]);

  const content = chrome === "shell" ? <AppShell>{children}</AppShell> : children;

  return (
    <I18nProvider>
      <AppProvider key={`${world.screen}:${world.variant}:${world.edition}`}>
        <AppearanceSync noticeKey={world.noticeKey} />
        <Router hook={useMemoryLocation} searchHook={useMemorySearch}>
          {content}
        </Router>
      </AppProvider>
    </I18nProvider>
  );
}
