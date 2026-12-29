/**
 * Swarm resources of the Docker module of the TUI (spec 0114, FR-011): the
 * collections Nodes, Secrets and Configs, the join panel, the node actions,
 * who uses a network or a volume, and the forms of a new network, volume,
 * secret and config.
 *
 *   ┌  Docker · Nodes ───────────────────────────────────────────────┐
 *   │ … [ Nodes 4 ]  Secrets 1  Configs 1                             │
 *   │   NODE          ROLE              AVAILABILITY    STATE         │
 *   │ ▶ web-1 *       manager (leader)  ● active        ● ready       │
 *   │   Managers ██████████ 2/2 100%  ·  Active ███████░░░ 3/4 75%    │
 *   └─────────────────────────────────────────────────────────────────┘
 *   ┌ Plan · Drain web-2 ─────────────────────────────────────────────┐
 *   │ Availability: active → drained · tasks that leave the node      │
 *   │ Type web-2 and press Enter to confirm; Esc cancels.             │
 *   └─────────────────────────────────────────────────────────────────┘
 *
 * On Nodes, `a` changes the availability, `p` promotes, `D` demotes, `e`
 * puts or takes a label (L stays the language of the TUI), `x` removes and
 * `J` opens the join panel, where `Tab` switches worker and manager and `r`
 * rotates the token. `n` creates on Networks, Volumes, Secrets and Configs,
 * `x` removes a secret or a config and `Enter` opens who uses an object and,
 * on a config, its content. Every change runs the `docker` command with
 * `--dry-run` first; the plan waits for the same key, or for the typed name
 * of the node when draining, demoting or removing, and runs with the version
 * read in the plan. The value of a secret is masked in the form, goes only
 * to the stdin of the command and is dropped when it is sent, cancelled or
 * the screen closes. The join token never reaches the TUI: the panel shows
 * the command of the CLI that reveals it in a terminal.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, StyledText, TextRenderable, fg, type CliRenderer, type ScrollBoxRenderable, type TextChunk } from "@opentui/core";
import { manifest } from "../core/app/manifest.ts";
import type { ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { formatBytes } from "../tailscale/status.ts";
import { parseLastEnvelope } from "./docker-stacks.ts";
import { tr, type TextKey } from "./i18n.ts";
import { fit, plainText } from "./model.ts";
import { proxmoxForm, type FormField, type FormLook, type FormProblem, type FormValues } from "./proxmox-form.ts";

type Row = Record<string, any>;
type Color = Theme["text"];
export type Runner = (args: string[], input?: string) => Promise<{ code: number; out: string }>;

export type SwarmCollection = "nodes" | "secrets" | "configs";
export const SWARM_COLLECTIONS: readonly SwarmCollection[] = ["nodes", "secrets", "configs"];
export const isSwarmCollection = (c: string): c is SwarmCollection => (SWARM_COLLECTIONS as readonly string[]).includes(c);

/** What `docker nodes|secrets|configs --json` says: the rows, or why this machine cannot read them. */
export interface SwarmRead {
  available: boolean;
  state: string;
  managers: string[];
  rows: Row[];
  summary?: Row;
  notice?: string;
}

/** The last read of a collection, as the module keeps it. */
export interface SwarmEntry {
  loading?: boolean;
  read?: SwarmRead;
  error?: string;
}

/** For tests: whether a secret value or a typed config content waits in memory. */
export const swarmTuiProbe = { holdsValue: (): boolean => false };

/** Message of a failed command: `error.message` of its envelope, or its last line. */
export function commandError(out: string): string {
  const env = parseLastEnvelope(out);
  if (env?.error?.message) return String(env.error.message);
  return out.trim().split("\n").filter(Boolean).at(-1) ?? "";
}

export async function readSwarmCollection(run: Runner, collection: SwarmCollection): Promise<SwarmRead> {
  const { code, out } = await run(["docker", collection, "--json"]);
  const env = parseLastEnvelope(out);
  if (code !== 0 || !env?.ok) throw new Error(commandError(out) || tr("dk.failedRead"));
  const data = (env.data ?? {}) as Row;
  return {
    available: data.available !== false,
    state: String(data.swarm_state ?? "manager"),
    managers: Array.isArray(data.managers) ? data.managers.map(String) : [],
    rows: Array.isArray(data[collection]) ? data[collection] : [],
    summary: data.summary,
    notice: typeof data.notice === "string" ? data.notice : undefined,
  };
}

/* --------------------------------------------------------------- Columns */

const h = (key: TextKey) => tr(key).toLocaleUpperCase();
const day = (iso: unknown) => (typeof iso === "string" ? iso.slice(0, 10) : "-");
const dash = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : String(v));

export function swarmColumns(collection: SwarmCollection): Array<[string, number]> {
  if (collection === "nodes") return [[h("dks.col.node"), 22], [h("dks.col.role"), 20], [h("dks.col.availability"), 16], [h("dks.col.state"), 14], [h("dks.col.engine"), 10], [h("dks.col.address"), 18], ["ID", 14]];
  if (collection === "secrets") return [[h("dk.col.name"), 32], [h("dk.col.services"), 10], [h("dk.col.created"), 12], [h("dks.col.updated"), 12], ["ID", 14]];
  return [[h("dk.col.name"), 32], [h("dk.col.size"), 10], [h("dk.col.services"), 10], [h("dk.col.created"), 12], ["ID", 14]];
}

/** The first columns stay on an 80-column terminal. */
export const SWARM_PRIORITY: Record<SwarmCollection, number[]> = { nodes: [0, 1, 2, 3, 4, 6, 5], secrets: [0, 1, 2, 4, 3], configs: [0, 1, 2, 3, 4] };

const availabilityWord = (a: unknown) => tr(a === "drain" ? "dks.av.drain" : a === "pause" ? "dks.av.pause" : "dks.av.active");
const roleWord = (row: Row) => `${dash(row.role)}${row.leader ? ` (${tr("dks.leader")})` : ""}`;

/** Symbol, color and word of the availability and of the state of a node. */
function availabilityMark(theme: Theme, a: unknown): { text: string; color: Color } {
  if (a === "drain") return { text: `! ${availabilityWord(a)}`, color: theme.warn };
  if (a === "pause") return { text: `◐ ${availabilityWord(a)}`, color: theme.warn };
  return { text: `● ${availabilityWord(a)}`, color: theme.ok };
}
function stateMark(theme: Theme, s: unknown): { text: string; color: Color } {
  if (s === "ready") return { text: `● ${tr("dks.st.ready")}`, color: theme.ok };
  if (s === "down") return { text: `✗ ${tr("dks.st.down")}`, color: theme.error };
  return { text: `○ ${tr(s === "disconnected" ? "dks.st.disconnected" : "dks.st.unknown")}`, color: theme.textDim };
}

export function swarmCells(collection: SwarmCollection, row: Row): string[] {
  if (collection === "nodes") return [`${row.hostname}${row.local ? " *" : ""}`, roleWord(row), availabilityWord(row.availability), dash(row.state), dash(row.engine_version), dash(row.addr), dash(row.short_id)];
  if (collection === "secrets") return [String(row.name), String(row.services_count ?? 0), day(row.created_at), day(row.updated_at), dash(row.short_id)];
  return [String(row.name), formatBytes(Number(row.size_bytes ?? 0)), String(row.services_count ?? 0), day(row.created_at), dash(row.short_id)];
}

/** A cell with its own symbol and color, or nothing for the plain ones. */
export function swarmCellMark(theme: Theme, collection: string, column: number, row: Row): { text: string; color: Color } | undefined {
  if (collection !== "nodes") return undefined;
  if (column === 2) return availabilityMark(theme, row.availability);
  if (column === 3) return stateMark(theme, row.state);
  return undefined;
}

/** Warnings of the plans, in the language of the TUI; an unknown one keeps the text of the command. */
function warningText(w: string): string {
  const even = w.match(/even number of managers \((\d+)\)/);
  if (even) return tr("dks.w.even", { n: even[1]! });
  const quorum = w.match(/without a manager quorum \((\d+) reachable of (\d+), needs (\d+)\)/);
  if (quorum) return tr("dks.w.quorum", { r: quorum[1]!, m: quorum[2]!, q: quorum[3]! });
  const tasks = w.match(/^(\d+) task\(s\) are still listed/);
  if (tasks) return tr("dks.w.tasks", { n: tasks[1]! });
  if (w.startsWith("This is the only active node")) return tr("dks.w.onlyActive");
  if (w.startsWith("This is the local node")) return tr("dks.w.local");
  if (w.startsWith("Adding a new manager")) return tr("dks.w.newManager");
  if (/join token will stop working/.test(w)) return tr("dks.w.rotate");
  return w;
}

/* ------------------------------------------------------------------- Jobs */

interface Job {
  /** Key that opened the plan and confirms it when no name is typed. */
  key: string;
  action: string;
  name: string;
  /** What the person reads as the command. */
  display: string;
  plan: string[];
  /** Arguments of the run, from the data of the plan and the typed name. */
  run: (data: Row, typed: string) => string[];
  /** Secret value or typed content, for the stdin of the command only. */
  input?: string;
  /** Lines of the plan that come from its data. */
  facts?: (data: Row) => string[];
  done?: (data: Row) => string;
}

type Phase =
  | { kind: "idle" }
  | { kind: "planning"; job: Job }
  | { kind: "plan"; job: Job; data: Row; typed?: string }
  | { kind: "running"; job: Job; started: number }
  | { kind: "done"; job: Job; text: string }
  | { kind: "failed"; job: Job; text: string; refused: boolean };

interface Inspect { collection: string; ref: string; loading: boolean; data?: Row; error?: string }
interface JoinState { role: "worker" | "manager"; reads: Partial<Record<"worker" | "manager", { loading: boolean; data?: Row; error?: string }>> }

/** What the module of the Docker screen gives this part. */
export interface SwarmHost {
  run: Runner;
  context(): { renderer: CliRenderer; theme: Theme } | undefined;
  entry(collection: SwarmCollection): SwarmEntry | undefined;
  refresh(): void;
  reload(): void;
  refreshKeys(): void;
}

/** The parts of the Docker screen that this module paints. */
export interface SwarmParts {
  renderer: CliRenderer;
  theme: Theme;
  list: BoxRenderable;
  tabs: TextRenderable;
  header: TextRenderable;
  body: ScrollBoxRenderable;
  detail: BoxRenderable;
  detailText: TextRenderable;
  slot: BoxRenderable;
}

const cli = (...args: string[]) => [manifest.bin, manifest.edition, ...args].join(" ");
const keyOf = (key: string, action: TextKey, press = key): ScreenKey => ({ key, action: tr(action), press });
const NAVIGATION = new Set(["j", "k", "up", "down", "tab", "u"]);
const labelsArgs = (text: string) => text.split(",").map((one) => one.trim()).filter(Boolean).flatMap((one) => ["--label", one]);
const labelsText = (labels: unknown) => {
  const pairs = Object.entries((labels ?? {}) as Record<string, string>);
  return pairs.length ? pairs.map(([k, v]) => `${k}=${v}`).join(", ") : tr("dks.none");
};
const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const LABELS = /^\s*$|^\s*[^=,\s]+=[^,]*(\s*,\s*[^=,\s]+=[^,]*)*\s*$/;

export interface SwarmPart {
  /** Whether a plan, a run, a form or a panel of this part is on the screen. */
  busy(): boolean;
  joinOpen(): boolean;
  keys(collection: string): ReadonlyArray<ScreenKey> | undefined;
  onKey(name: string, collection: string, item: Row | undefined): boolean;
  /** Body of a Swarm collection that has no rows to show: true when it painted it. */
  paintBody(parts: SwarmParts, collection: SwarmCollection): boolean;
  /** Lines under the rows: the summary of the cluster on Nodes. */
  paintAfterRows(parts: SwarmParts, collection: SwarmCollection): void;
  paintJoin(parts: SwarmParts): void;
  /** Detail panel: true when this part painted it. */
  paintDetail(parts: SwarmParts, collection: string, item: Row | undefined): boolean;
  /** The collections were read again: the detail of the selected node follows. */
  stale(): void;
  /** Drops every plan, value, panel and form. */
  reset(): void;
}

export function createSwarmPart(host: SwarmHost): SwarmPart {
  let phase: Phase = { kind: "idle" };
  let inspect: Inspect | undefined;
  let join: JoinState | undefined;
  let form: { close: () => void } | undefined;
  let editor: InputRenderable | undefined;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let notice: { text: string; tone: "warn" | "error" } | undefined;
  const nodeDetails = new Map<string, { loading: boolean; stale: boolean; data?: Row; error?: string }>();

  const jobOf = () => ("job" in phase ? phase.job : undefined);
  swarmTuiProbe.holdsValue = () => jobOf()?.input !== undefined;
  const wipe = () => {
    const job = jobOf();
    if (job) job.input = undefined;
  };
  const closeEditor = () => {
    if (!editor) return;
    editor.blur();
    editor.parent?.remove(editor);
    editor = undefined;
  };
  const stopTicker = () => {
    if (ticker) clearInterval(ticker);
    ticker = undefined;
  };
  const toIdle = () => {
    wipe();
    closeEditor();
    stopTicker();
    phase = { kind: "idle" };
    host.refreshKeys();
  };
  /** The value of a secret never reaches a line of the screen, not even inside an error. */
  const scrub = (text: string, job: Job) => (job.input && job.input.length >= 3 ? text.split(job.input).join("•••") : text);

  const available = (collection: SwarmCollection) => host.entry(collection)?.read?.available === true;

  function plan(job: Job) {
    closeEditor();
    notice = undefined;
    phase = { kind: "planning", job };
    host.refresh();
    void host.run([...job.plan, "--dry-run", "--json"], job.input).then(({ code, out }) => {
      if (phase.kind !== "planning" || phase.job !== job) return;
      const env = parseLastEnvelope(out);
      if (code !== 0 || !env?.ok) {
        const text = scrub(commandError(out), job);
        wipe();
        phase = { kind: "failed", job, text, refused: true };
      } else {
        const data = (env.data ?? {}) as Row;
        if (data.changed === false) {
          wipe();
          phase = { kind: "done", job, text: tr("dks.plan.noop", { name: job.name }) };
        } else phase = { kind: "plan", job, data, typed: data.requires_confirm_name ? String(data.hostname ?? job.name) : undefined };
      }
      host.refreshKeys();
      host.refresh();
    });
  }

  function execute(job: Job, data: Row, typed = "") {
    closeEditor();
    const args = [...job.run(data, typed), "--json"];
    phase = { kind: "running", job, started: Date.now() };
    stopTicker();
    ticker = setInterval(() => host.refresh(), 1000);
    ticker.unref?.();
    host.refreshKeys();
    host.refresh();
    void host.run(args, job.input).then(({ code, out }) => {
      // The screen closed meanwhile: only the lists follow, and what is open now stays.
      if (phase.kind !== "running" || phase.job !== job) {
        nodeDetails.clear();
        return host.reload();
      }
      stopTicker();
      const env = parseLastEnvelope(out);
      const result = (env?.data ?? {}) as Row;
      const text = code === 0 && env?.ok ? (job.done?.(result) ?? tr("dks.done", { action: job.action, name: job.name })) : scrub(commandError(out), job);
      wipe();
      phase = code === 0 && env?.ok ? { kind: "done", job, text } : { kind: "failed", job, text, refused: false };
      nodeDetails.clear();
      host.refreshKeys();
      host.reload();
      host.refresh();
    });
  }

  /* --------------------------------------------------------- Node jobs */

  const version = (data: Row, option: string) => (data.version === undefined ? [] : [option, String(data.version)]);
  const confirmed = (data: Row, typed: string) => (data.requires_confirm_name ? ["--confirm-name", typed] : ["--yes"]);

  function availabilityJob(node: Row, to: string): Job {
    const action = tr(to === "drain" ? "dks.a.drain" : to === "pause" ? "dks.a.pause" : "dks.a.active");
    const base = ["docker", "node", "availability", String(node.id), to];
    return {
      key: "a", action, name: String(node.hostname), display: cli("docker", "node", "availability", String(node.hostname), to),
      plan: base,
      run: (data, typed) => [...base, ...confirmed(data, typed), ...version(data, "--node-version")],
      facts: (data) => [
        tr("dks.plan.availability", { from: availabilityWord(data.from), to: availabilityWord(data.to) }),
        Array.isArray(data.tasks_to_evict) && data.tasks_to_evict.length
          ? tr("dks.plan.evict", { n: data.tasks_to_evict.length, list: data.tasks_to_evict.map((t: Row) => t.replica).join(", ") })
          : tr("dks.plan.noEvict"),
      ],
    };
  }

  function roleJob(node: Row, action: "promote" | "demote"): Job {
    const base = ["docker", "node", action, String(node.id)];
    return {
      key: action === "promote" ? "p" : "D", action: tr(action === "promote" ? "dks.a.promote" : "dks.a.demote"), name: String(node.hostname),
      display: cli("docker", "node", action, String(node.hostname)), plan: base,
      run: (data, typed) => [...base, ...confirmed(data, typed), ...version(data, "--node-version")],
      facts: (data) => [
        tr("dks.plan.role", { from: dash(data.from), to: dash(data.to) }),
        ...(data.quorum_before && data.quorum_after
          ? [tr("dks.plan.quorum", { before: `${data.quorum_before.reachable_managers}/${data.quorum_before.managers}`, after: `${data.quorum_after.reachable_managers}/${data.quorum_after.managers}`, need: data.quorum_after.quorum_needed })]
          : []),
      ],
    };
  }

  function labelJob(node: Row, add: boolean, key: string, value: string): Job {
    const base = ["docker", "node", "label", add ? "add" : "remove", String(node.id), add ? `${key}=${value}` : key];
    return {
      key: "e", action: tr(add ? "dks.a.labelAdd" : "dks.a.labelRemove"), name: String(node.hostname),
      display: cli("docker", "node", "label", add ? "add" : "remove", String(node.hostname), add ? `${key}=${value}` : key), plan: base,
      run: (data) => [...base, "--yes", ...version(data, "--node-version")],
      facts: (data) => [tr("dks.plan.label", { key, before: data.before ?? tr("dks.none"), after: data.after ?? tr("dks.none") })],
    };
  }

  function removeNodeJob(node: Row): Job {
    const base = ["docker", "node", "remove", String(node.id)];
    return { key: "x", action: tr("dks.a.removeNode"), name: String(node.hostname), display: cli("docker", "node", "remove", String(node.hostname)), plan: base, run: (_data, typed) => [...base, "--confirm-name", typed] };
  }

  function rotateJob(role: "worker" | "manager"): Job {
    const base = ["docker", "swarm", "rotate", role];
    const reveal = cli("docker", "swarm", "join", role, "--reveal");
    return {
      key: "r", action: tr("dks.a.rotate", { role }), name: role, display: cli(...base), plan: base,
      run: (data) => [...base, "--yes", ...version(data, "--swarm-version")],
      done: () => `${tr("dks.join.rotated", { role })} ${reveal}`,
    };
  }

  const createJob = (kind: "network" | "volume" | "secret" | "config", name: string, args: string[], input?: string): Job => {
    const base = ["docker", kind, "create", name, ...args];
    return {
      key: "n", action: tr(`dks.a.${kind}` as TextKey), name, display: cli(...base), plan: base, input,
      run: () => [...base, "--yes"],
      facts: (data) => (kind === "secret" || kind === "config"
        ? [tr("dks.plan.size", { name, n: Number(data.size_bytes ?? 0) }), tr("dks.plan.labels", { labels: labelsText(data.labels) }), ...(kind === "secret" ? [tr("dks.plan.hidden")] : [])]
        : []),
    };
  };

  const removeObjectJob = (kind: "secret" | "config", row: Row): Job => {
    const base = ["docker", kind, "remove", String(row.id)];
    return { key: "x", action: tr(kind === "secret" ? "dks.a.removeSecret" : "dks.a.removeConfig"), name: String(row.name), display: cli("docker", kind, "remove", String(row.name)), plan: base, run: () => [...base, "--yes"] };
  };

  /* -------------------------------------------------------------- Forms */

  function openForm(look: FormLook, submit: (values: FormValues, secret: string) => FormProblem | Job | undefined) {
    const ctx = host.context();
    if (!ctx || form) return;
    notice = undefined;
    form = proxmoxForm(ctx.renderer, ctx.theme, look, (values, secret) => {
      const answer = submit(values, secret);
      if (answer && "field" in answer) return answer;
      // The form closes first; the plan runs with what it gave.
      if (answer) queueMicrotask(() => plan(answer));
      return undefined;
    }, () => {
      form = undefined;
      host.refreshKeys();
      host.refresh();
    });
  }

  const yesNo = () => [{ value: "no", label: tr("dks.o.no") }, { value: "yes", label: tr("dks.o.yes") }];
  const nameField: FormField = { id: "name", label: "dks.f.name", help: () => tr("dks.h.name"), maxLength: 63 };
  const labelsField: FormField = { id: "labels", label: "dks.f.labels", help: () => tr("dks.h.labels"), maxLength: 512 };
  const problem = (field: string, key: TextKey): FormProblem => ({ field, message: tr(key) });
  const named = (values: FormValues) => (NAME.test(values.name ?? "") ? undefined : problem("name", "dks.v.name"));
  const labeled = (values: FormValues) => (LABELS.test(values.labels ?? "") ? undefined : problem("labels", "dks.v.labels"));

  function networkForm() {
    openForm({
      title: tr("dks.f.network"),
      fields: [
        nameField,
        { id: "driver", label: "dks.f.driver", help: () => tr("dks.h.driver"), options: () => [{ value: "overlay", label: "overlay" }, { value: "bridge", label: "bridge" }] },
        { id: "attachable", label: "dks.f.attachable", help: () => tr("dks.h.attachable"), options: yesNo, when: (v) => v.driver !== "bridge" },
        { id: "internal", label: "dks.f.internal", help: () => tr("dks.h.internal"), options: yesNo },
        { id: "subnet", label: "dks.f.subnet", help: () => tr("dks.h.subnet"), maxLength: 43 },
        labelsField,
      ],
      initial: { driver: "overlay", attachable: "no", internal: "no" },
    }, (v) => named(v) ?? labeled(v) ?? createJob("network", v.name!, [
      "--driver", v.driver!, ...(v.driver !== "bridge" && v.attachable === "yes" ? ["--attachable"] : []), ...(v.internal === "yes" ? ["--internal"] : []),
      ...(v.subnet ? ["--subnet", v.subnet] : []), ...labelsArgs(v.labels ?? ""),
    ]));
  }

  function volumeForm() {
    openForm({
      title: tr("dks.f.volume"),
      fields: [nameField, { id: "driver", label: "dks.f.driver", help: () => tr("dks.h.volDriver"), maxLength: 63 }, labelsField],
      initial: { driver: "local" },
    }, (v) => named(v) ?? labeled(v) ?? createJob("volume", v.name!, ["--driver", v.driver || "local", ...labelsArgs(v.labels ?? "")]));
  }

  function secretForm() {
    openForm({
      title: tr("dks.f.secret"),
      fields: [nameField, { id: "value", label: "dks.f.value", help: () => tr("dks.h.value"), secret: true }, labelsField],
    }, (v, secret) => named(v) ?? (secret ? undefined : problem("value", "dks.v.value")) ?? labeled(v) ?? createJob("secret", v.name!, ["--file=-", ...labelsArgs(v.labels ?? "")], secret));
  }

  function configForm() {
    openForm({
      title: tr("dks.f.config"),
      fields: [
        nameField,
        { id: "source", label: "dks.f.source", help: () => tr("dks.h.source"), options: () => [{ value: "typed", label: tr("dks.o.typed") }, { value: "file", label: tr("dks.o.file") }] },
        { id: "content", label: "dks.f.content", help: () => tr("dks.h.content"), maxLength: 4096, when: (v) => v.source !== "file" },
        { id: "path", label: "dks.f.path", help: () => tr("dks.h.path"), maxLength: 512, when: (v) => v.source === "file" },
        labelsField,
      ],
      initial: { source: "typed" },
    }, (v) => {
      const refused = named(v) ?? labeled(v);
      if (refused) return refused;
      if (v.source === "file") return v.path ? createJob("config", v.name!, ["--file", v.path, ...labelsArgs(v.labels ?? "")]) : problem("path", "dks.v.content");
      return v.content ? createJob("config", v.name!, ["--file=-", ...labelsArgs(v.labels ?? "")], v.content) : problem("content", "dks.v.content");
    });
  }

  function availabilityForm(node: Row) {
    openForm({
      title: tr("dks.f.availability", { name: String(node.hostname) }),
      fields: [{ id: "to", label: "dks.f.target", help: (v) => tr(v.to === "drain" ? "dks.h.drain" : v.to === "pause" ? "dks.h.pause" : "dks.h.active"), options: () => ["active", "pause", "drain"].map((value) => ({ value, label: availabilityWord(value) })) }],
      initial: { to: String(node.availability ?? "active") },
    }, (v) => (v.to === node.availability ? problem("to", "dks.v.same") : availabilityJob(node, v.to!)));
  }

  function labelForm(node: Row) {
    openForm({
      title: tr("dks.f.nodeLabels", { name: String(node.hostname) }),
      fields: [
        { id: "action", label: "dks.f.action", help: () => tr("dks.h.labelNow", { labels: labelsText(node.labels) }), options: () => [{ value: "add", label: tr("dks.o.add") }, { value: "remove", label: tr("dks.o.remove") }] },
        { id: "key", label: "dks.f.key", help: () => tr("dks.h.key"), maxLength: 128 },
        { id: "value", label: "dks.f.labelValue", help: () => tr("dks.h.labelValue"), maxLength: 256, when: (v) => v.action !== "remove" },
      ],
      initial: { action: "add" },
    }, (v) => (v.key ? labelJob(node, v.action !== "remove", v.key, v.value ?? "") : problem("key", "dks.v.key")));
  }

  /* ----------------------------------------------------------- Readings */

  function readInspect(collection: string, item: Row) {
    const kind = collection === "networks" ? "network" : collection === "volumes" ? "volume" : collection === "secrets" ? "secret" : "config";
    const ref = String(kind === "volume" ? item.name : item.id);
    const state: Inspect = { collection, ref, loading: true };
    inspect = state;
    host.refreshKeys();
    host.refresh();
    void host.run(["docker", kind, "show", ref, "--json"]).then(({ code, out }) => {
      if (inspect !== state) return;
      const env = parseLastEnvelope(out);
      state.loading = false;
      if (code === 0 && env?.ok) state.data = env.data as Row;
      else state.error = commandError(out) || tr("dk.failedRead");
      host.refresh();
    });
  }

  function readJoin(role: "worker" | "manager") {
    if (!join) return;
    const state = { loading: true } as { loading: boolean; data?: Row; error?: string };
    join.reads[role] = state;
    void host.run(["docker", "swarm", "join", role, "--json"]).then(({ code, out }) => {
      const env = parseLastEnvelope(out);
      state.loading = false;
      if (code === 0 && env?.ok) state.data = env.data as Row;
      else state.error = commandError(out) || tr("dk.failedRead");
      host.refresh();
    });
  }

  function readNode(id: string) {
    const entry = nodeDetails.get(id) ?? { loading: false, stale: true };
    entry.loading = true;
    entry.stale = false;
    nodeDetails.set(id, entry);
    void host.run(["docker", "node", "show", id, "--json"]).then(({ code, out }) => {
      const env = parseLastEnvelope(out);
      entry.loading = false;
      if (code === 0 && env?.ok) {
        entry.data = env.data as Row;
        entry.error = undefined;
      } else entry.error = commandError(out) || tr("dk.failedRead");
      host.refresh();
    });
  }

  /* -------------------------------------------------------------- Paint */

  type Seg = [string, Color];
  // A line break takes the color of the line it opens; every line has at least one segment.
  const styled = (lines: Seg[][]) => new StyledText(lines.filter((line) => line.length).flatMap((line, i): TextChunk[] => [...(i ? [fg(line[0]![1])("\n")] : []), ...line.map(([text, color]) => fg(color)(text))]));
  const addLine = (parts: SwarmParts, segs: Seg[]) => {
    const l = new TextRenderable(parts.renderer, { content: styled([segs]), fg: parts.theme.text, wrapMode: "word", flexShrink: 0 });
    parts.body.add(l);
  };
  /** Rows the lines take in the detail, with the wrap of the long ones. */
  const rowsOf = (parts: SwarmParts, lines: Seg[][]) => {
    const room = Math.max(20, parts.renderer.width - 6);
    return lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.reduce((n, [text]) => n + text.length, 0) / room)), 0);
  };
  const grow = (parts: SwarmParts, lines: number) => {
    // The list keeps at least its header and four rows; a plan takes what is left.
    const most = Math.max(9, Math.min(Math.floor(parts.renderer.height * 0.6), parts.renderer.height - 12));
    parts.detail.height = Math.max(9, Math.min(most, lines + 4));
  };
  const meter = (done: number, total: number, width: number) => {
    const fill = total ? Math.round((done / total) * width) : 0;
    return "█".repeat(fill) + "░".repeat(width - fill);
  };

  function unavailableLines(theme: Theme, read: SwarmRead): Seg[][] {
    if (read.state === "worker") {
      return [
        [[`! ${tr("dks.worker.title")}`, theme.warn]],
        [[tr("dks.worker.body"), theme.textDim]],
        [[`${tr("dks.worker.managers")} `, theme.textDim], [read.managers.length ? read.managers.join(", ") : tr("dks.none"), theme.accent]],
      ];
    }
    return [
      [[`! ${tr("dks.inactive.title")}`, theme.warn]],
      [[tr("dks.inactive.body"), theme.textDim]],
      [[cli("install", "docker"), theme.accent]],
    ];
  }

  function paintBody(parts: SwarmParts, collection: SwarmCollection): boolean {
    const { theme } = parts;
    const entry = host.entry(collection);
    if (!entry || (entry.loading && !entry.read)) {
      addLine(parts, [[`  ${tr("dks.loading")}`, theme.textDim]]);
      return true;
    }
    if (entry.error) {
      addLine(parts, [[`✗ ${tr("dks.readFailed", { message: entry.error })}`, theme.error]]);
      addLine(parts, [[tr("dks.retry"), theme.textDim]]);
      return true;
    }
    const read = entry.read!;
    if (!read.available) {
      for (const line of unavailableLines(theme, read)) addLine(parts, line);
      return true;
    }
    if (!read.rows.length) {
      addLine(parts, [[`  ${tr(`dks.empty.${collection}` as TextKey)}`, theme.textDim]]);
      return true;
    }
    return false;
  }

  function paintAfterRows(parts: SwarmParts, collection: SwarmCollection) {
    const { theme } = parts;
    const read = host.entry(collection)?.read;
    if (collection !== "nodes" || !read?.summary) {
      if (collection === "secrets" && read?.notice) {
        parts.body.add(new BoxRenderable(parts.renderer, { height: 1, flexShrink: 0 }));
        addLine(parts, [[`  ${tr("dks.secret.notice")}`, theme.textDim]]);
      }
      return;
    }
    const s = read.summary;
    const pct = (a: number, b: number) => (b ? `${Math.floor((a / b) * 100)}%` : "0%");
    parts.body.add(new BoxRenderable(parts.renderer, { height: 1, flexShrink: 0 }));
    addLine(parts, [
      [`  ${tr("dks.sum.managers")} `, theme.textDim],
      [meter(s.reachable_managers, s.managers, 10), s.has_quorum ? theme.ok : theme.error],
      [` ${s.reachable_managers}/${s.managers} ${pct(s.reachable_managers, s.managers)}`, theme.textStrong],
      ["  ·  ", theme.textDim],
      [`${tr("dks.sum.active")} `, theme.textDim],
      [meter(s.active_nodes, s.total_nodes, 10), s.active_nodes ? theme.ok : theme.warn],
      [` ${s.active_nodes}/${s.total_nodes} ${pct(s.active_nodes, s.total_nodes)}`, theme.textStrong],
      ["  ·  ", theme.textDim],
      [s.has_quorum ? `✓ ${tr("dks.sum.quorum")}` : `✗ ${tr("dks.sum.noQuorum")}`, s.has_quorum ? theme.ok : theme.error],
    ]);
  }

  function paintJoin(parts: SwarmParts) {
    const { theme } = parts;
    const state = join!;
    parts.list.title = ` ${tr("dks.join.title")} `;
    const chip = (role: "worker" | "manager") => (role === state.role ? fg(theme.keyText)(`[ ${role} ]`) : fg(theme.textDim)(`  ${role}  `));
    parts.tabs.content = new StyledText([chip("worker"), fg(theme.textDim)("  "), chip("manager")]);
    parts.header.content = "";
    const read = state.reads[state.role];
    if (!read || read.loading) return addLine(parts, [[`  ${tr("dks.loading")}`, theme.textDim]]);
    if (read.error) return addLine(parts, [[`✗ ${read.error}`, theme.error]]);
    const d = read.data!;
    if (d.available === false) {
      for (const line of unavailableLines(theme, { available: false, state: String(d.swarm_state), managers: d.managers ?? [], rows: [] })) addLine(parts, line);
      return;
    }
    const port = String(d.port ?? 2377);
    const command = String(d.reveal_command ?? cli("docker", "swarm", "join", state.role, "--reveal"));
    addLine(parts, [[`${tr("dks.join.manager")} `, theme.textDim], [`${dash(d.manager_addr)}`, theme.textStrong], [`  ·  ${tr("dks.join.port", { port })}`, theme.textDim]]);
    for (const w of (d.warnings ?? []) as string[]) addLine(parts, [[`! ${warningText(w)}`, theme.warn]]);
    addLine(parts, [[`1. ${tr("dks.join.step1", { port })}`, theme.text]]);
    addLine(parts, [[`2. ${tr("dks.join.step2")}`, theme.text]]);
    addLine(parts, [["   ", theme.text], [command, theme.accent]]);
    addLine(parts, [[`3. ${tr("dks.join.step3")}`, theme.text]]);
    addLine(parts, [[tr("dks.join.noToken"), theme.textDim]]);
  }

  /** Lines of a plan, a run or a result, and the tone of the border. */
  function phaseLines(theme: Theme): { title: string; lines: Seg[][]; tone: Color; typed?: string } | undefined {
    if (phase.kind === "idle") return undefined;
    const { job } = phase;
    const title = ` ${tr("dk.plan")} · ${job.action} · ${job.name} `;
    if (phase.kind === "planning") return { title, tone: theme.warn, lines: [[[tr("dk.planning"), theme.textDim]]] };
    if (phase.kind === "running") {
      const seconds = Math.floor((Date.now() - phase.started) / 1000);
      return { title: ` ${job.action} · ${job.name} `, tone: theme.accent, lines: [[[`… ${tr("dks.running", { action: job.action, name: job.name })}`, theme.accent], [`  ${seconds} s`, theme.textDim]], [[job.display, theme.textDim]]] };
    }
    if (phase.kind === "done") return { title: ` ${job.action} · ${job.name} `, tone: theme.ok, lines: [[[`✓ ${phase.text}`, theme.ok]]] };
    if (phase.kind === "failed") return { title: ` ${phase.refused ? tr("dks.plan.refused") : job.action} · ${job.name} `, tone: theme.error, lines: [[[`✗ ${phase.text}`, theme.error]], [[tr("dks.plan.leave"), theme.textDim]]] };
    const { data, typed } = phase;
    // What to do comes first, so a short terminal still shows it; then the warnings, the facts and the command.
    const lines: Seg[][] = [
      [[typed ? tr("dks.plan.typed", { name: typed }) : tr("dks.plan.again", { key: job.key }), theme.textStrong]],
      ...((data.warnings ?? []) as string[]).map((w): Seg[] => [[`! ${warningText(w)}`, theme.warn]]),
      ...(job.facts?.(data) ?? []).map((text): Seg[] => [[text, theme.text]]),
      [[`${tr("dks.plan.command")} `, theme.textDim], [`${job.display}${typed ? ` --confirm-name ${typed}` : ""}`, theme.accent]],
    ];
    return { title, tone: theme.warn, lines, typed };
  }

  function mountEditor(parts: SwarmParts, expected: string) {
    if (editor) return;
    const input = new InputRenderable(parts.renderer, { value: "", maxLength: 128, backgroundColor: parts.theme.surfaceHigh, textColor: parts.theme.textStrong, focusedBackgroundColor: parts.theme.surfaceHigh, focusedTextColor: parts.theme.textStrong });
    input.on(InputRenderableEvents.ENTER, () => {
      if (phase.kind !== "plan") return;
      if (input.value.trim() !== expected) {
        notice = { text: tr("dks.plan.mismatch", { name: expected }), tone: "error" };
        return host.refresh();
      }
      notice = undefined;
      execute(phase.job, phase.data, expected);
    });
    for (const child of parts.slot.getChildren()) parts.slot.remove(child);
    editor = input;
    parts.slot.add(input);
    input.focus();
  }

  function itemLines(theme: Theme, collection: string, item: Row | undefined): Seg[][] | undefined {
    if (!isSwarmCollection(collection)) return undefined;
    // Outside a Swarm, or on a worker, the list already explains why; the detail stays quiet.
    const entry = host.entry(collection);
    if (!entry?.read?.available && !item) return [];
    if (!item) return [[[tr(collection === "nodes" ? "dks.select.nodes" : "dks.select.other"), theme.textDim]]];
    if (collection === "nodes") {
      const av = availabilityMark(theme, item.availability);
      const st = stateMark(theme, item.state);
      const entry = nodeDetails.get(String(item.id));
      if (!entry || (entry.stale && !entry.loading)) readNode(String(item.id));
      const tasks = (entry?.data?.tasks ?? []) as Row[];
      const lines: Seg[][] = [
        [[String(item.hostname), theme.textStrong], [item.local ? `  · ${tr("dks.node.local")}` : "", theme.textDim]],
        [[`${roleWord(item)}  ·  `, theme.text], [av.text, av.color], ["  ·  ", theme.textDim], [st.text, st.color], [`  ·  ${dash(item.addr)}  ·  Engine ${dash(item.engine_version)}`, theme.textDim]],
        [[`${tr("dks.node.labels")} `, theme.textDim], [labelsText(entry?.data?.node?.labels ?? item.labels), theme.text]],
      ];
      if (!entry?.data && entry?.error) lines.push([[`✗ ${entry.error}`, theme.error]]);
      else if (!entry?.data) lines.push([[tr("dks.node.reading"), theme.textDim]]);
      else if (!tasks.length) lines.push([[tr("dks.node.noTasks"), theme.textDim]]);
      else {
        lines.push([[tr("dks.node.tasks", { n: tasks.length }), theme.textDim]]);
        for (const t of tasks) lines.push([[`  ${fit(String(t.replica), 26)}`, theme.text], [`${fit(String(t.state), 10)}`, t.state === "running" ? theme.ok : theme.warn], [dash(t.image), theme.textDim]]);
      }
      return lines;
    }
    if (collection === "secrets") {
      return [
        [[String(item.name), theme.textStrong]],
        [[`${tr("dks.node.labels")} `, theme.textDim], [labelsText(item.labels), theme.text], [`  ·  ${tr("dks.used", { n: item.services_count ?? 0 })}`, theme.textDim]],
        [[tr("dks.secret.notice"), theme.textDim]],
        [[tr("dks.inspect.hint"), theme.textDim]],
      ];
    }
    return [
      [[String(item.name), theme.textStrong], [`  ·  ${formatBytes(Number(item.size_bytes ?? 0))}`, theme.textDim]],
      [[`${tr("dks.node.labels")} `, theme.textDim], [labelsText(item.labels), theme.text], [`  ·  ${tr("dks.used", { n: item.services_count ?? 0 })}`, theme.textDim]],
      [[tr("dks.config.hint"), theme.textDim]],
    ];
  }

  /** The first lines of a config, each cut at the width; the CLI shows the rest. */
  function contentLines(theme: Theme, all: string[]): Seg[][] {
    const { renderer } = host.context() ?? { renderer: undefined };
    const width = Math.max(20, (renderer?.width ?? 80) - 8);
    const room = Math.max(3, Math.floor((renderer?.height ?? 24) * 0.6) - 9);
    const shown = all.slice(0, all.length > room ? room : undefined).map((text): Seg[] => [[`  ${text.length > width ? fit(text, width) : text}`, theme.text]]);
    if (all.length > shown.length) shown.push([[tr("dks.config.more", { n: all.length - shown.length }), theme.textDim]]);
    return shown;
  }

  function inspectLines(theme: Theme, state: Inspect): Seg[][] {
    if (state.loading) return [[[tr("dks.who.reading"), theme.textDim]]];
    if (state.error) return [[[`✗ ${state.error}`, theme.error]]];
    const d = state.data!;
    const list = (values: string[]) => (values.length ? values.join(", ") : tr("dks.who.none"));
    const users = (d.services ?? []) as Row[];
    const named = (u: Row) => (u.stack ? `${u.name} (${u.stack})` : String(u.name));
    if (state.collection === "networks") {
      return [
        [[String(d.name), theme.textStrong], [d.system ? `  · ${tr("dks.system")}` : "", theme.warn]],
        [[`${dash(d.driver)} · ${dash(d.scope)} · ${tr("dks.who.subnets")} ${list((d.subnets ?? []) as string[])}`, theme.textDim]],
        [[`${tr("dks.who.title")}`, theme.textStrong]],
        [[`  ${tr("dks.who.containers")} `, theme.textDim], [list(((d.containers ?? []) as Row[]).map((c) => String(c.name))), theme.text]],
        [[`  ${tr("dks.who.services")} `, theme.textDim], [list(users.map(named)), theme.text]],
      ];
    }
    if (state.collection === "volumes") {
      return [
        [[String(d.name), theme.textStrong], [`  · ${dash(d.driver)} · ${typeof d.size_bytes === "number" ? formatBytes(d.size_bytes) : tr("dk.measuring")}`, theme.textDim]],
        [[dash(d.mountpoint), theme.textDim]],
        [[`${tr("dks.who.title")}`, theme.textStrong]],
        [[`  ${tr("dks.who.containers")} `, theme.textDim], [list(((d.containers ?? []) as Row[]).map((c) => `${c.name}${c.destination ? ` → ${c.destination}` : ""}`)), theme.text]],
      ];
    }
    const target = (u: Row) => `${named(u)} → ${dash(u.target)}`;
    if (state.collection === "secrets") {
      return [
        [[String(d.secret?.name ?? ""), theme.textStrong]],
        [[`${tr("dks.who.title")} `, theme.textStrong], [list(users.map(target)), theme.text]],
        [[tr("dks.secret.notice"), theme.textDim]],
      ];
    }
    const content: Seg[][] = d.is_binary
      ? [[[tr("dks.config.binary", { n: Number(d.config?.size_bytes ?? 0) }), theme.textDim]]]
      : contentLines(theme, plainText(String(d.content ?? "")).replace(/\n+$/, "").split("\n"));
    return [
      [[String(d.config?.name ?? ""), theme.textStrong], [`  ·  ${tr("dks.who.title")} `, theme.textDim], [list(users.map(target)), theme.text]],
      [[tr("dks.config.warning"), theme.warn]],
      ...content,
    ];
  }

  function paintDetail(parts: SwarmParts, collection: string, item: Row | undefined): boolean {
    const { theme, detail, detailText } = parts;
    const shown = phaseLines(theme);
    if (shown) {
      detail.title = shown.title;
      detail.borderColor = shown.tone;
      const lines = [...shown.lines, ...(notice ? [[[notice.text, notice.tone === "error" ? theme.error : theme.warn]] as Seg[]] : [])];
      grow(parts, rowsOf(parts, lines) + (shown.typed ? 1 : 0));
      detailText.content = styled(lines);
      if (shown.typed) mountEditor(parts, shown.typed);
      else closeEditor();
      return true;
    }
    closeEditor();
    if (join) {
      detail.title = ` ${tr("dks.join.title")} `;
      // The join panel takes the list; the detail keeps one line of keys.
      detail.height = notice ? 6 : 5;
      detailText.content = styled([[[tr("dks.join.keys"), theme.textDim]], ...(notice ? [[[notice.text, theme.warn]] as Seg[]] : [])]);
      return true;
    }
    if (inspect && inspect.collection === collection) {
      const lines = inspectLines(theme, inspect);
      detail.title = ` ${tr(collection === "configs" ? "dks.k.content" : "dks.who.title")} `;
      grow(parts, rowsOf(parts, lines));
      detailText.content = styled(lines);
      return true;
    }
    const lines = itemLines(theme, collection, item);
    if (!lines) {
      if (!notice) return false;
      detail.title = ` ${tr("dk.details")} `;
      detailText.content = styled([[[notice.text, notice.tone === "error" ? theme.error : theme.warn]]]);
      return true;
    }
    if (notice) lines.push([[notice.text, notice.tone === "error" ? theme.error : theme.warn]]);
    detail.title = ` ${tr("dk.details")} `;
    if (parts.renderer.height >= 30) grow(parts, rowsOf(parts, lines));
    detailText.content = styled(lines);
    return true;
  }

  /* --------------------------------------------------------------- Keys */

  const refuse = (key: TextKey) => {
    notice = { text: tr(key), tone: "warn" };
    host.refresh();
    return true;
  };

  function onKey(name: string, collection: string, item: Row | undefined): boolean {
    if (form) return true;
    if (phase.kind === "planning" || phase.kind === "running") return name !== "q";
    if (phase.kind === "plan") {
      const { job, data, typed } = phase;
      if (!typed && name === job.key) {
        execute(job, data);
        return true;
      }
      toIdle();
      notice = undefined;
      host.refresh();
      if (name === "escape" || !NAVIGATION.has(name)) return true;
      return false;
    }
    if (phase.kind === "done" || phase.kind === "failed") {
      toIdle();
      host.refresh();
      if (name === "escape") return true;
    }
    if (notice && name !== "escape") notice = undefined;

    if (join) {
      if (name === "escape") {
        join = undefined;
        notice = undefined;
        host.refreshKeys();
        host.refresh();
        return true;
      }
      if (name === "tab") {
        join.role = join.role === "worker" ? "manager" : "worker";
        if (!join.reads[join.role]) readJoin(join.role);
        host.refresh();
        return true;
      }
      if (name === "r") {
        if (join.reads[join.role]?.data?.available === false) return refuse("dks.notManager");
        plan(rotateJob(join.role));
        return true;
      }
      return !["?", "q", "L", "T", "P", "E"].includes(name) && !/^[0-9]$/.test(name);
    }

    if (inspect) {
      if (name === "escape") {
        inspect = undefined;
        host.refreshKeys();
        host.refresh();
        return true;
      }
      inspect = undefined;
      host.refreshKeys();
    }

    const enter = name === "return" || name === "enter";
    if (collection === "networks" || collection === "volumes") {
      if (enter) {
        if (item) readInspect(collection, item);
        return true;
      }
      if (name === "n") {
        if (collection === "networks") networkForm();
        else volumeForm();
        return true;
      }
      return false;
    }
    if (!isSwarmCollection(collection)) return false;
    const ready = available(collection);
    if (collection === "nodes") {
      if (name === "J") {
        join = { role: "worker", reads: {} };
        readJoin("worker");
        host.refreshKeys();
        host.refresh();
        return true;
      }
      if (enter) {
        // Enter reads the node again: its tasks and labels, as `docker node show`.
        if (item) readNode(String(item.id));
        host.refresh();
        return true;
      }
      if (!["a", "p", "D", "e", "x"].includes(name)) return false;
      if (!ready) return refuse("dks.notManager");
      if (!item) return refuse("dks.select.nodes");
      if (name === "a") availabilityForm(item);
      else if (name === "p") plan(roleJob(item, "promote"));
      else if (name === "D") plan(roleJob(item, "demote"));
      else if (name === "e") labelForm(item);
      else plan(removeNodeJob(item));
      return true;
    }
    if (!enter && name !== "n" && name !== "x") return false;
    if (!ready) return refuse("dks.notManager");
    if (name === "n") {
      if (collection === "secrets") secretForm();
      else configForm();
      return true;
    }
    if (!item) return refuse("dks.select.other");
    if (enter) readInspect(collection, item);
    else plan(removeObjectJob(collection === "secrets" ? "secret" : "config", item));
    return true;
  }

  function keys(collection: string): ReadonlyArray<ScreenKey> | undefined {
    if (phase.kind === "plan") {
      return phase.typed
        ? [{ key: "Enter", action: tr("dks.k.confirm"), press: "return" }, { key: "Esc", action: tr("dks.k.cancel"), press: "escape" }]
        : [keyOf(phase.job.key, "dks.k.confirm"), { key: "Esc", action: tr("dks.k.cancel"), press: "escape" }];
    }
    if (join) return [keyOf("Tab", "dks.k.role", "tab"), keyOf("r", "dks.k.rotate"), { key: "Esc", action: tr("dk.logs.key.back"), press: "escape" }];
    if (inspect && inspect.collection === collection) return [{ key: "Esc", action: tr("dk.logs.key.back"), press: "escape" }, keyOf("j/k", "key.item", "j")];
    // Actions come first: on a narrow bar the navigation leaves, and the help lists every key.
    const tail = [keyOf("Tab", "dk.collection", "tab"), keyOf("j/k", "key.item", "j"), keyOf("u", "key.refresh")];
    if (collection === "nodes") return [keyOf("a", "dks.k.availability"), keyOf("p", "dks.k.promote"), keyOf("D", "dks.k.demote"), keyOf("e", "dks.k.labels"), keyOf("x", "dks.k.removeNode"), keyOf("J", "dks.k.join"), keyOf("Enter", "dks.k.detail", "return"), ...tail];
    const own = (enter: TextKey) => [keyOf("Enter", enter, "return"), keyOf("n", "dks.k.new"), keyOf("x", "dk.verb.remove"), ...tail];
    if (collection === "networks" || collection === "volumes") return own("dks.k.who");
    if (collection === "secrets") return own("dks.k.detail");
    if (collection === "configs") return own("dks.k.content");
    return undefined;
  }

  return {
    busy: () => phase.kind !== "idle" || Boolean(form || join || inspect),
    joinOpen: () => Boolean(join),
    keys,
    onKey,
    paintBody,
    paintAfterRows,
    paintJoin,
    paintDetail,
    stale: () => {
      for (const entry of nodeDetails.values()) entry.stale = true;
    },
    reset: () => {
      form?.close();
      form = undefined;
      toIdle();
      inspect = undefined;
      join = undefined;
      notice = undefined;
      nodeDetails.clear();
    },
  };
}
