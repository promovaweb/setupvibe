/**
 * Module reads of the API (spec 0031, FR-003 and NFR-004).
 *
 * `GET /api/v1/modules` lists the modules of the running edition (the ids
 * of `screenIds`, the same list `availableScreens()` maps), in the order of the TUI, each with the route that reads
 * it and who can read that route (spec 0043, FR-006): `access` is
 * `session-or-key` when the API key reads it and `session` when only the
 * session of the web does, as for the Service module, read by
 * `/api/v1/settings`. Every module stays listed (spec 0031, AC-025). Each module route uses the same functions as the TUI module:
 * Inventory (`inventoryModel` over the selection), User (Linux accounts and
 * the checklist), Doctor (`doctorFindings`), Logs (`logFiles`, `logEvents`,
 * with `run` limited to the names `logFiles()` returns), Tailscale
 * (`collect`, without the interactive login URL), Machine (`machineInfo` and
 * the last live reading) and, on Omarchy, QEMU (`executeVirtual` reads). A
 * module the edition does not have has no route, so it answers 404. The
 * data functions are exported for the MCP tools of spec 0032.
 *
 * Two reads follow the keys of the TUI modules: `GET
 * /api/v1/tailscale/netcheck` (key `n` of Tailscale, `runNetcheck`; null
 * without a running client) and `GET /api/v1/users/:name` (Enter on an
 * account, `readAccountDetails` plus the account, as `user list <name>
 * --json` answers in `data.account`; 404 for a name outside NSS). Each
 * inventory item carries its `homepage`. `moduleDeps` holds what the tests
 * replace.
 */
import { z } from "zod";
import { EDITION_CAPABILITIES, edition as editionOf, withEdition, type EditionId } from "../../../core/app/edition.ts";
// Ids from ids.ts, not the screens: importing the TUI here closes a cycle through commands.ts and service.ts.
import { screenIds } from "../../../core/tui/screens/ids.ts";
import { tr, type TextKey } from "../../../tui/i18n.ts";
import type { Inventory } from "../../../inventory.ts";
import { doctorFindings } from "../../../commands/maintenance.ts";
import { agentAliasesEnabled } from "../../../shell/config.ts";
import { readState } from "../../../state/store.ts";
import { machineInfo } from "../../../system/info.ts";
import { collect, runNetcheck } from "../../../tailscale/status.ts";
import { managedRead, readPrefs } from "../../../tailscale/manage.ts";
import { panelStatus } from "../../../tailscale/panel.ts";
import { currentGroups, inventoryModel, logEvents, logFiles, statusCounts, sudoWithoutPassword, userChecklist } from "../../../tui/model.ts";
import { listAccounts, readAccountDetails } from "../../../users/accounts.ts";
import { apiError } from "../errors.ts";
import { bundleViews } from "../../../commands/bundle.ts";
import { bundlesFor, hasBundles, resolveBundleId } from "../../../bundles.ts";
import { itemInfo } from "../../../item-info.ts";
import { languageItems, languageRows, lineDepth, miseQuery, miseTool, versionLines } from "../../../languages.ts";
import { miseCmd } from "../../../install/methods.ts";
import { realRunner } from "../../../exec/runner.ts";
import { currentUser } from "../../../system/user.ts";
import type { SelectedItem } from "../../../ops/inventory-ops.ts";
import type { ApiRoute, ApiRuntime } from "../runtime.ts";
import { liveData } from "./stats.ts";
import { detectedSystem } from "./system.ts";

/** Reads replaced in tests: the netcheck of the client, the NSS accounts and the details of one account. */
export const moduleDeps = {
  netcheck: () => runNetcheck(),
  listAccounts: () => listAccounts(),
  accountDetails: (name: string, signal: AbortSignal) => readAccountDetails(name, signal),
  detect: (edition: EditionId) => detectedSystem(edition),
};

/** Shape of a Linux account name accepted by the details route. */
const ACCOUNT_NAME = /^[a-z_][a-z0-9_.-]{0,31}\$?$/;

/** Details of one account, as `user list <name> --json` returns them in `data.account`. */
export async function accountData(name: string) {
  if (!ACCOUNT_NAME.test(name)) throw apiError("usage", "Invalid account name.", { field: "name" });
  // getent is missing outside Linux: no account, so 404.
  const accounts = await moduleDeps.listAccounts().catch(() => []);
  const user = accounts.find((a) => a.name === name);
  if (!user) throw apiError("not_found", "Account not found in NSS.", { field: "name" });
  const { password: passwordStatus, ...details } = await moduleDeps.accountDetails(user.name, AbortSignal.timeout(10_000));
  return { ...user, ...details, passwordStatus };
}

/** Read route of each TUI module; About is the system read. */
export const MODULE_ROUTES: Readonly<Record<string, string>> = Object.freeze({
  inventory: "/api/v1/inventory",
  user: "/api/v1/users",
  doctor: "/api/v1/doctor",
  logs: "/api/v1/logs",
  tailscale: "/api/v1/tailscale",
  machine: "/api/v1/machine",
  about: "/api/v1/system",
  qemu: "/api/v1/qemu",
  // Ansible module (spec 0109): the list of projects.
  ansible: "/api/v1/ansible/projects",
  // Docker module of the TUI (spec 0034): its collections come from the docker routes.
  docker: "/api/v1/docker/info",
  // Service module of the TUI (spec 0033): the web shows it in Settings, read by the route of the account routes.
  service: "/api/v1/settings",
  wsl: "/api/v1/wsl",
});

/** Who can read the route of a module: the API key too, or only the session of the web. */
export type ModuleAccess = "session-or-key" | "session";

/** Modules whose read route accepts only the session: the account settings of spec 0030 never take the API key. */
const SESSION_ONLY: ReadonlySet<string> = new Set(["service"]);

export interface ModuleEntry {
  id: string;
  title: string;
  route: string;
  access: ModuleAccess;
}

/** Ids of the TUI modules of an edition. */
export function moduleIds(edition: EditionId): string[] {
  return screenIds(edition);
}

/** Modules of the edition in the TUI order, each with its read route. */
export function modulesData(edition: EditionId): ModuleEntry[] {
  return screenIds(edition).map((id) => ({ id, title: tr(`tab.${id}` as TextKey), route: MODULE_ROUTES[id] ?? `/api/v1/${id}`, access: SESSION_ONLY.has(id) ? "session" : "session-or-key" }));
}

const has = (id: string) => (edition: EditionId) => moduleIds(edition).includes(id);

/** Inventory categories with the status of each item, optionally one category. */
export function inventoryData(edition: EditionId, category?: string) {
  return withEdition(edition, () => {
    const inventory = editionOf(edition).inventory as Inventory;
    const detected = detectedSystem(edition);
    const selection = readState<{ items?: Parameters<typeof inventoryModel>[3] }>("selection.json", {}, { readOnly: true }).items ?? [];
    const categories = detected.system ? inventoryModel(inventory, detected.system, detected.headless, selection, "en") : [];
    const shaped = categories.map((c) => ({
      id: c.id,
      title: c.title,
      counts: statusCounts(c.rows),
      items: c.rows.map((r) => ({
        id: r.item.id,
        name: r.item.name,
        description: r.item.description,
        version: r.item.version,
        homepage: r.item.homepage,
        // Spec 0052: the long description and the documentation of the item sheet.
        details: r.item.details,
        ...(r.item.docs ? { docs: r.item.docs } : {}),
        status: r.status,
        method: r.method,
        ...(r.installed ? { installed: r.installed } : {}),
        ...(r.elsewhere ? { elsewhere: r.elsewhere } : {}),
      })),
    }));
    if (category === undefined) return { system: detected.system ?? null, categories: shaped };
    const found = shaped.find((c) => c.id === category);
    if (!found) throw apiError("not_found", `Unknown category: ${category}.`, { field: "category", accepted: shaped.map((c) => c.id) });
    return { system: detected.system ?? null, categories: [found] };
  });
}

/**
 * Sheet of one inventory item (spec 0052), as `show <id>` answers it: the
 * catalog, the status, the install date, the program, the relations and the
 * bundles. 404 for an id the edition inventory does not have.
 */
export function itemData(edition: EditionId, id: string) {
  return withEdition(edition, () => {
    const inventory = editionOf(edition).inventory as Inventory;
    const detected = detectedSystem(edition);
    const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}, { readOnly: true }).items ?? [];
    const item = detected.system ? itemInfo(id, { edition, inventory, system: detected.system, headless: detected.headless, selection }) : undefined;
    if (!item) throw apiError("not_found", `Unknown item: ${id}.`, { field: "id", accepted: inventory.items.map((i) => i.id) });
    return { system: detected.system ?? null, item };
  });
}

/**
 * Install bundles of the edition with the state of each item (spec 0051), as
 * `bundle list` and `bundle show` answer them. Name and description come in
 * both languages, like the items of the inventory. With `id`, one bundle
 * with its items; 404 for an id the edition does not offer.
 */
export function bundlesData(edition: EditionId, id?: string) {
  return withEdition(edition, () => {
    const inventory = editionOf(edition).inventory as Inventory;
    const detected = moduleDeps.detect(edition);
    const selection = readState<{ items?: Parameters<typeof inventoryModel>[3] }>("selection.json", {}, { readOnly: true }).items ?? [];
    const views = detected.system ? bundleViews(edition, inventory, detected.system, detected.headless, selection, "en") : [];
    const itemById = new Map(inventory.items.map((item) => [item.id, item]));
    const sources = new Map(bundlesFor(edition, inventory).map((b) => [b.id, b]));
    const localized = views.map((view) => {
      const source = sources.get(view.id)!;
      const items = view.items.map((item) => {
        const meta = itemById.get(item.id);
        return {
          ...item,
          ...(meta?.name ? { name: meta.name } : {}),
          ...(meta?.description ? { description: meta.description } : {}),
        };
      });
      return {
        ...view,
        name: source.name,
        description: source.description,
        ...(source.details ? { details: source.details } : {}),
        items,
      };
    });
    if (id === undefined) return { system: detected.system ?? null, bundles: localized };
    const resolved = resolveBundleId(id);
    const found = localized.find((b) => b.id === resolved);
    if (!found) throw apiError("not_found", `Unknown bundle: ${id}.`, { field: "id", accepted: localized.map((b) => b.id) });
    return { system: detected.system ?? null, bundle: found };
  });
}

/** Findings of the Doctor module. */
export async function doctorData(edition: EditionId) {
  const findings = await withEdition(edition, () => doctorFindings());
  return { ok: findings.every((f) => f.level === "ok"), findings };
}

/** Snapshot of the local Tailscale client, without the interactive login URL, with the services and the Funnel (spec 0049). */
export async function tailscaleData() {
  const [{ authUrl: _interactive, ...snapshot }, managed] = await Promise.all([collect(), managedRead()]);
  return { ...snapshot, ...managed };
}

/** Node settings without secrets, whether writes need sudo and the exit nodes offered (spec 0049). */
export async function tailscalePrefsData() {
  try {
    return await readPrefs();
  } catch (error) {
    throw apiError("config", error instanceof Error ? error.message : String(error));
  }
}

/** Machine facts and the last live reading of the service. */
export function machineData(runtime: ApiRuntime) {
  const reading = runtime.live.latest();
  return { info: machineInfo(), live: reading ? liveData(reading) : null };
}

/** Accounts and checklist of the User module (accounts only on Linux). */
export async function usersData(edition: EditionId) {
  const accounts = process.platform === "linux" ? await listAccounts().catch(() => []) : [];
  return withEdition(edition, () => {
    const config = readState<Record<string, unknown>>("config.json", {}, { readOnly: true });
    const init = config.init as { done?: boolean } | undefined;
    const checklist = userChecklist({ groups: currentGroups(), sudoNoPassword: sudoWithoutPassword(), initDone: Boolean(init?.done), agentAliases: agentAliasesEnabled(config) });
    return { accounts, checklist, pending: checklist.filter((e) => !e.ok).length };
  });
}

/** Run logs, newest first, and the events of one run (the newest by default). */
export function logsData(run?: string) {
  const runs = logFiles();
  if (run !== undefined && (run.includes("/") || run.includes("\\") || run.includes("..") || !runs.includes(run))) {
    throw apiError("usage", "Unknown run; pick a name from runs.", { field: "run" });
  }
  const file = run ?? runs[0];
  const events = file ? logEvents(file) : [];
  return { runs, run: file ?? null, events, failed: events.filter((e) => e.status === "fail").length };
}

/**
 * Version choices of the languages installed by mise (spec 0077), as
 * `languages list` answers them. Without an id, every language row; with an
 * id, also the stable lines mise knows (`languages versions`), newest first.
 * 404 for an id that is not a language installed by mise here.
 */
export async function languagesData(edition: EditionId, id?: string) {
  const { inventory, system, selection } = withEdition(edition, () => {
    const inventory = editionOf(edition).inventory as Inventory;
    const detected = detectedSystem(edition);
    const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}, { readOnly: true }).items ?? [];
    return { inventory, system: detected.system, selection };
  });
  if (!system) return { system: null, languages: [] };
  const languages = languageRows(inventory, edition, system, selection);
  if (id === undefined) return { system, languages };
  const item = languageItems(inventory, system).find((i) => i.id === id);
  if (!item) throw apiError("not_found", `Not a language item installed by mise here: ${id}.`, { field: "id", accepted: languages.map((l) => l.id) });
  const tool = miseTool(item, system)!;
  try {
    const all = await miseQuery(realRunner(), miseCmd(currentUser().homedir, system)).lsRemote(tool);
    return { system, language: languages.find((l) => l.id === id), tool, lines: versionLines(all, lineDepth(id)).slice(0, 12) };
  } catch (e) {
    throw apiError("network_or_api", (e as Error).message);
  }
}

/** QEMU reads of Omarchy: definitions, cached media and the host check. */
export async function qemuData(edition: EditionId) {
  const { executeVirtual } = await import("../../../commands/virtualization.ts");
  const read = async (path: string[]) => {
    try {
      const result = await withEdition(edition, () => executeVirtual("qemu", path, [], {}, { interactive: false }));
      return result.code ? { ok: false, error: typeof result.text === "string" ? result.text : result.text() } : { ok: true, data: result.data };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  };
  const [vms, isos, doctor] = await Promise.all([read(["vm", "list"]), read(["iso", "list"]), read(["doctor"])]);
  return { vms, isos, doctor };
}

const moduleSchema = z.object({
  id: z.string(),
  title: z.string(),
  route: z.string(),
  access: z.enum(["session-or-key", "session"]).describe("session-or-key: the API key reads the route; session: only the session of the web (spec 0043)."),
});
const any = z.record(z.string(), z.unknown());

export const moduleRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/api/v1/modules",
    summary: "Modules of the TUI of this edition, in order, each with its read route and who can read it (access).",
    tag: "modules",
    data: z.array(moduleSchema),
    handler: ({ runtime }) => modulesData(runtime.edition),
  },
  {
    method: "GET",
    path: "/api/v1/inventory",
    summary: "Inventory categories and items with status and versions, as the Inventory module shows them.",
    tag: "modules",
    available: has("inventory"),
    query: z.object({ category: z.string().optional().describe("Category id; every category when left out.") }),
    data: any,
    errors: [404],
    handler: ({ runtime, query }) => inventoryData(runtime.edition, query.category as string | undefined),
  },
  {
    method: "GET",
    path: "/api/v1/inventory/:id",
    summary: "Sheet of one inventory item: long description, embedded bilingual usage guide (guide: purpose, whatItDoes, howToUse, quickStart, tips, links), versions, install date, program, verify command, documentation, what it requires, what requires it and its bundles, as the web item page and the item screen of the TUI show it.",
    tag: "modules",
    available: has("inventory"),
    data: any,
    errors: [404],
    handler: ({ runtime, params }) => itemData(runtime.edition, params.id ?? ""),
  },
  {
    method: "GET",
    path: "/api/v1/languages",
    summary: "Version choice of each language installed by mise (spec 0077): choice, recommended version, version this machine has or will get and whether it is pinned, as languages list answers it.",
    tag: "modules",
    available: has("inventory"),
    data: any,
    handler: ({ runtime }) => languagesData(runtime.edition),
  },
  {
    method: "GET",
    path: "/api/v1/languages/:id",
    summary: "One language with the stable lines mise knows for it, newest first (languages versions); asks mise, so it needs the network.",
    tag: "modules",
    available: has("inventory"),
    data: any,
    errors: [404, 503],
    handler: ({ runtime, params }) => languagesData(runtime.edition, params.id ?? ""),
  },
  {
    method: "GET",
    path: "/api/v1/bundles",
    summary: "Install bundles of this edition with the installed/total of each one and its state, as the Bundles view of the Inventory shows them.",
    tag: "modules",
    available: (edition: EditionId) => has("inventory")(edition) && hasBundles(edition),
    data: any,
    handler: ({ runtime }) => bundlesData(runtime.edition),
  },
  {
    method: "GET",
    path: "/api/v1/bundles/:id",
    summary: "One install bundle with its full bilingual details (purpose, whatItDoes, audience, included, configures, firstSteps) and its items in order, with status and version of each one (the bundle screen of the Inventory).",
    tag: "modules",
    available: (edition: EditionId) => has("inventory")(edition) && hasBundles(edition),
    data: any,
    errors: [404],
    handler: ({ runtime, params }) => bundlesData(runtime.edition, params.id ?? ""),
  },
  {
    method: "GET",
    path: "/api/v1/doctor",
    summary: "Findings of the Doctor module.",
    tag: "modules",
    available: has("doctor"),
    data: any,
    handler: ({ runtime }) => doctorData(runtime.edition),
  },
  {
    method: "GET",
    path: "/api/v1/tailscale",
    summary: "Local Tailscale client: this machine, tailnet, peers, published services and Funnel.",
    tag: "modules",
    available: has("tailscale"),
    data: any,
    handler: () => tailscaleData(),
  },
  {
    method: "GET",
    path: "/api/v1/tailscale/netcheck",
    summary: "Network check of the Tailscale client (UDP, IPv4, IPv6, NAT, relays and latencies), as the key n of the TUI; null without a running client.",
    tag: "modules",
    available: has("tailscale"),
    data: any.nullable(),
    handler: async () => (await moduleDeps.netcheck()) ?? null,
  },
  {
    method: "GET",
    path: "/api/v1/tailscale/prefs",
    summary: "Node settings of tailscale set (accept routes, DNS, exit node, SSH, shields up, name, routes, auto update), without keys, with sudoRequired and the exit nodes offered (spec 0049).",
    tag: "modules",
    available: has("tailscale"),
    data: any,
    handler: () => tailscalePrefsData(),
  },
  {
    method: "GET",
    path: "/api/v1/tailscale/panel",
    summary: "Panel of the SetupVibe in the tailnet (spec 0054): whether Tailscale Serve publishes the service by the machine name, the address, the local target and port, whether the target follows the service port, and what blocks turning it on (impediments with code, message and next step).",
    tag: "modules",
    available: (edition: EditionId) => has("tailscale")(edition) && (EDITION_CAPABILITIES[edition] ?? []).includes("tailscale-serve"),
    data: any,
    handler: () => panelStatus(),
  },
  {
    method: "GET",
    path: "/api/v1/machine",
    summary: "Machine facts and the last live reading.",
    tag: "modules",
    available: has("machine"),
    data: any,
    handler: ({ runtime }) => machineData(runtime),
  },
  {
    method: "GET",
    path: "/api/v1/users",
    summary: "Accounts and checklist of the User module.",
    tag: "modules",
    available: has("user"),
    data: any,
    handler: ({ runtime }) => usersData(runtime.edition),
  },
  {
    method: "GET",
    path: "/api/v1/users/:name",
    summary: "Details of one account: groups, home, shell, sudo rules and password dates (Enter on an account in the TUI).",
    tag: "modules",
    available: has("user"),
    data: any,
    errors: [400, 404],
    handler: ({ params }) => accountData(params.name ?? ""),
  },
  {
    method: "GET",
    path: "/api/v1/logs",
    summary: "Run logs, newest first, and the events of one run.",
    tag: "modules",
    available: has("logs"),
    query: z.object({ run: z.string().optional().describe("Log file name from runs; the newest when left out.") }),
    data: any,
    errors: [400],
    handler: ({ query }) => logsData(query.run as string | undefined),
  },
  {
    method: "GET",
    path: "/api/v1/qemu",
    summary: "QEMU virtual machines, cached media and host check (Omarchy).",
    tag: "modules",
    available: has("qemu"),
    data: any,
    handler: ({ runtime }) => qemuData(runtime.edition),
  },
];
