/**
 * Module summary and next step of this machine, shared by the TUI Home and
 * the web dashboard (spec 0033, FR-009).
 *
 * `machineSnapshot()` reads the local state once: inventory, init, Doctor
 * findings, the user checklist and the run logs. `nextStep()` is the rule
 * of the next-step banner. `overview()` turns a snapshot into one card per
 * module of the edition, numbered as the TUI keys, with facts whose labels
 * are text keys of shared/tui/i18n.ts, so each interface writes them in its
 * language. The API serves `overview()` at `GET /api/v1/overview`.
 *
 * Nothing here is a secret: counts, the host name, the system and the
 * version only.
 */
import { edition } from "./core/app/edition.ts";
import { manifest } from "./core/app/manifest.ts";
import { screenIds } from "./core/tui/screens/ids.ts";
import { machineFindings } from "./commands/maintenance.ts";
import type { InitRecord } from "./init/plan.ts";
import { missingPrerequisites } from "./init/plan.ts";
import type { Inventory } from "./inventory.ts";
import { detectV1Here } from "./legacy/v1.ts";
import { migrationDeps, migrationStatus } from "./legacy/migration.ts";
import type { Finding } from "./ops/maintenance.ts";
import type { SelectedItem } from "./ops/inventory-ops.ts";
import { agentAliasesEnabled } from "./shell/config.ts";
import { readState } from "./state/store.ts";
import { detectSystem } from "./system/detect.ts";
import { formatDuration, machineInfo } from "./system/info.ts";
import { tuiLanguage } from "./tui/i18n.ts";
import { currentGroups, inventoryModel, logEvents, logFiles, statusCounts, sudoWithoutPassword, userChecklist } from "./tui/model.ts";

export type CardState = "ok" | "warn" | "error" | "off";

/** One line of a card: a translatable label and its value. */
export interface CardFact {
  /** Text key of the label. */
  label: string;
  /** Value as text: a count, a name, a duration. */
  value: string;
  /** Text key of the value, when it is a word or a sentence to translate; `{n}` in it stands for `value`. */
  value_key?: string;
  tone?: CardState;
}

export interface ModuleCard {
  /** Screen id of the module, the same of the TUI and of the web route. */
  module: string;
  /** Key of the module in the TUI: 1 for the first. */
  number: number;
  /** Text key of the title. */
  title_key: string;
  state: CardState;
  summary: CardFact[];
}

export interface NextStep {
  /** Text key of the sentence. */
  key: string;
  /** Screen id of the module that resolves it. */
  target: string;
}

export interface Overview {
  /** When the state was read, ISO 8601. */
  at: string;
  cards: ModuleCard[];
  next: NextStep;
}

export interface NextStepInput {
  /** False on the editions without the Inventory module. */
  hasInventory: boolean;
  /** Virtual-machine module of the edition, when it has one. */
  virtual?: string;
  /** The migration from SetupVibe 1 is possible here (`migrationAvailable`, spec 0048): its screen resolves it. */
  v1Pending: boolean;
  /** Every prerequisite of `init` is in place. */
  initOk: boolean;
  failed: number;
  outdated: number;
  /** Items installed, outdated or failed. */
  done: number;
}

/** The rule of the next-step banner, in order of urgency. */
export function nextStep(input: NextStepInput): NextStep {
  if (!input.hasInventory && input.virtual) return { key: "overview.nextVirtual", target: input.virtual };
  if (input.v1Pending) return { key: "overview.nextMigrate", target: "migrate" };
  if (!input.initOk) return { key: "overview.nextInit", target: "doctor" };
  if (input.failed) return { key: "overview.nextFix", target: "doctor" };
  if (input.outdated) return { key: "overview.nextUpdate", target: "inventory" };
  if (input.done === 0) return { key: "overview.nextInstall", target: "inventory" };
  return { key: "overview.nextNone", target: "inventory" };
}

/** Local state of the machine, read once for the Home and for the dashboard. */
export function machineSnapshot() {
  const inventory = edition().inventory as Inventory;
  const detected = detectSystem(inventory.systems);
  const config = readState<Record<string, unknown>>("config.json", {});
  const selection = readState<{ items?: SelectedItem[] }>("selection.json", {}).items ?? [];
  const init = config.init as InitRecord | undefined;
  const initOk = missingPrerequisites(inventory, init).length === 0;
  const categories = detected.system ? inventoryModel(inventory, detected.system, detected.headless, selection, tuiLanguage(), () => undefined) : [];
  const rows = categories.flatMap((c) => c.rows);
  const counts = statusCounts(rows);
  const done = counts.installed + counts.outdated + counts.failed;
  let findings: Finding[] = [];
  try {
    findings = machineFindings();
  } catch {
    findings = [];
  }
  const v1 = detectV1Here(migrationDeps.home());
  // The one rule of the Migration screen (spec 0048): capability, SetupVibe 1 found, not migrated yet.
  const migration = migrationStatus({ config });
  const problems = findings.filter((f) => f.level === "fail").length;
  const warnings = findings.filter((f) => f.level === "warn").length;
  const checklist = userChecklist({ groups: currentGroups(), sudoNoPassword: sudoWithoutPassword(), initDone: Boolean(init?.done), agentAliases: agentAliasesEnabled(config) });
  const pending = checklist.filter((e) => !e.ok).length;
  const files = logFiles();
  const lastEvents = files[0] ? logEvents(files[0]) : [];
  const failed = lastEvents.filter((e) => e.status === "fail").length;
  // Last runs, oldest first: true when the run had a failed step.
  const history = files.slice(0, 16).reverse().map((file) => logEvents(file).some((e) => e.status === "fail"));
  return { history, inventory, detected, config, init, initOk, counts, done, findings, v1, migration, problems, warnings, checklist, pending, files, lastEvents, failed, categories, mi: machineInfo() };
}

export type MachineSnapshot = ReturnType<typeof machineSnapshot>;

const fact = (label: string, value: string | number, tone?: CardState): CardFact => ({ label, value: String(value), ...(tone ? { tone } : {}) });

/** Facts and state of one module. A module without local facts stays `off` with an empty summary. */
function cardOf(id: string, s: MachineSnapshot): Pick<ModuleCard, "state" | "summary"> {
  switch (id) {
    case "inventory":
      return {
        state: s.counts.failed ? "error" : s.counts.outdated ? "warn" : "ok",
        summary: [fact("summary.installed", s.counts.installed), fact("summary.outdated", s.counts.outdated, s.counts.outdated ? "warn" : undefined), fact("status.failed", s.counts.failed, s.counts.failed ? "error" : undefined)],
      };
    case "user":
      return {
        state: s.pending ? "warn" : "ok",
        summary: [
          ...(s.pending ? [{ label: "overview.state", value: String(s.pending), value_key: "user.pending", tone: "warn" as const }] : []),
          { label: "overview.init", value: s.init?.done ? "done" : "pending", value_key: s.init?.done ? "overview.initDone" : "overview.initPending", ...(s.init?.done ? {} : { tone: "warn" as const }) },
        ],
      };
    case "doctor":
      return {
        state: s.problems ? "error" : s.warnings ? "warn" : "ok",
        summary: [fact("doctor.problems", s.problems, s.problems ? "error" : undefined), fact("doctor.warnings", s.warnings, s.warnings ? "warn" : undefined)],
      };
    case "logs":
      return {
        state: !s.files.length ? "off" : s.failed ? "error" : "ok",
        summary: [fact("logs.runs", s.files.length), fact("status.failed", s.failed, s.failed ? "error" : undefined)],
      };
    case "machine":
      return { state: "ok", summary: [fact("mc.host", s.mi.hostname), fact("about.system", `${s.mi.platform} ${s.mi.arch}`), fact("mc.uptime", formatDuration(s.mi.uptimeSec))] };
    case "about":
      return { state: "ok", summary: [fact("ts.version", manifest.version), fact("user.edition", edition().id)] };
    default:
      return { state: "off", summary: [] };
  }
}

/** One card per module of the edition and the next step, from a snapshot read now. */
export function overview(snapshot: MachineSnapshot = machineSnapshot()): Overview {
  // Ids only: the overview does not import the TUI (the Home screen imports this module).
  const ids = screenIds(edition().id);
  const virtual = ids.find((id) => id === "wsl" || id === "qemu");
  return {
    at: new Date().toISOString(),
    cards: ids.map((id, index) => ({ module: id, number: index + 1, title_key: `tab.${id}`, ...cardOf(id, snapshot) })),
    next: nextStep({
      hasInventory: ids.includes("inventory"),
      virtual,
      v1Pending: snapshot.migration.available,
      initOk: snapshot.initOk,
      failed: snapshot.counts.failed,
      outdated: snapshot.counts.outdated,
      done: snapshot.done,
    }),
  };
}
