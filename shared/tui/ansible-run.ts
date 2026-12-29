/**
 * Playbooks, History and live execution views of the Ansible TUI screen
 * (spec 0110, FR-010, AC-025 to AC-027).
 *
 * Uses only theme tones via `ansible-lines.ts`: no hardcoded colors.
 */
import type { AdhocPlan } from "../ansible/adhoc.ts";
import type { AnsibleDiff, AnsibleEvent, AnsibleHostStatus } from "../ansible/callback.ts";
import type { AnsibleHostSummary, AnsibleRunRecord, AnsibleRunStatus, AnsibleRunSummary } from "../ansible/history.ts";
import type { PlaybookDetail, PlaybookListItem, PlaybookPlan, SyntaxResult } from "../ansible/playbooks.ts";
import { commandText, type Failure, type PlaybooksRead } from "./ansible-data.ts";
import type { Job } from "./ansible-forms.ts";
import { BLANK, cut, cutStart, field, line, pad, paragraph, span, type Line, type Span, type Tone } from "./ansible-lines.ts";
import { tr, type TextKey } from "./i18n.ts";
import { clean } from "./virtual-details.ts";

/* -------------------------------------------------------------- Formatting */

export function formatDurationMs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  if (min < 60) return rem ? `${min}m ${rem}s` : `${min}m`;
  const hr = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${hr}h ${m}m` : `${hr}h`;
}

function durationOf(startedAt: string, finishedAt: string | null): string {
  if (!finishedAt) return tr("ans.t.run.s.running");
  const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
  return Number.isFinite(ms) && ms >= 0 ? formatDurationMs(ms) : "-";
}

/** Symbol, word and tone for an execution status (detecting partial failure). */
export function runStatusDisplay(
  status: AnsibleRunStatus,
  hosts?: Record<string, AnsibleHostSummary>,
): { symbol: string; word: string; tone: Tone } {
  if (status === "running") return { symbol: "…", word: tr("ans.t.run.s.running"), tone: "accent" };
  if (status === "succeeded") return { symbol: "✓", word: tr("ans.t.run.s.succeeded"), tone: "ok" };
  if (status === "cancelled") return { symbol: "!", word: tr("ans.t.run.s.cancelled"), tone: "warn" };
  if (status === "timed_out") return { symbol: "✗", word: tr("ans.t.run.s.timed_out"), tone: "error" };
  if (status === "interrupted") return { symbol: "✗", word: tr("ans.t.run.s.interrupted"), tone: "error" };
  // Partial failure: at least one host succeeded while at least one failed/unreachable.
  if (hosts) {
    const vals = Object.values(hosts);
    const anyGood = vals.some((h) => h.status === "ok" || h.status === "changed");
    const anyBad = vals.some((h) => h.status === "failed" || h.status === "unreachable");
    if (anyGood && anyBad) return { symbol: "!", word: tr("ans.t.run.s.partial"), tone: "warn" };
  }
  return { symbol: "✗", word: tr("ans.t.run.s.failed"), tone: "error" };
}

export type LiveHostPhase = AnsibleHostStatus | "pending" | "running";

/** Symbol, word and tone for a single machine state. */
export function hostStatusDisplay(status: LiveHostPhase): { symbol: string; word: string; tone: Tone } {
  if (status === "ok") return { symbol: "✓", word: tr("ans.t.run.h.ok"), tone: "ok" };
  if (status === "changed") return { symbol: "✓", word: tr("ans.t.run.h.changed"), tone: "warn" };
  if (status === "skipped") return { symbol: "-", word: tr("ans.t.run.h.skipped"), tone: "dim" };
  if (status === "failed") return { symbol: "✗", word: tr("ans.t.run.h.failed"), tone: "error" };
  if (status === "unreachable") return { symbol: "✗", word: tr("ans.t.run.h.unreachable"), tone: "error" };
  if (status === "running") return { symbol: "…", word: tr("ans.t.run.h.running"), tone: "accent" };
  return { symbol: "○", word: tr("ans.t.run.h.pending"), tone: "dim" };
}

/** Thin progress bar with percentage (never rounding 99.6% to 100%). */
export function progressBar(done: number, total: number, width: number): Span[] {
  const safeTotal = Math.max(1, total);
  const clamped = Math.max(0, Math.min(safeTotal, done));
  const rawPct = (clamped / safeTotal) * 100;
  const pct = clamped < safeTotal ? Math.min(99, Math.floor(rawPct)) : 100;
  const barWidth = Math.max(8, Math.min(28, width));
  const filled = Math.round((clamped / safeTotal) * barWidth);
  return [
    span("━".repeat(filled), clamped === safeTotal ? "ok" : "accent"),
    span("─".repeat(Math.max(0, barWidth - filled)), "line"),
    span(` ${clamped}/${total} (${pct}%)`, "dim"),
  ];
}

const stateSpan = (symbol: string, word: string, tone: Tone): Span[] => [span(`${symbol} ${word}`, tone)];
const heading = (text: string, count?: number): Line => line(span(text, "accent", true), ...(count === undefined ? [] : [span(` · ${count}`, "dim")]));
const matches = (filter: string, ...texts: string[]) => !filter || texts.join("\n").toLowerCase().includes(filter.toLowerCase());

/* ----------------------------------------------------------- Live tracking */

export interface LiveHostEntry {
  host: string;
  status: LiveHostPhase;
  ok: number;
  changed: number;
  failed: number;
  unreachable: number;
  skipped: number;
  lastTask: string | null;
  message: string | null;
}

export interface LiveRun {
  title: string;
  startedAt: number;
  play: string | null;
  currentTask: string | null;
  taskIndex: number;
  totalTasks: number;
  hosts: Map<string, LiveHostEntry>;
  recent: Array<{ tone: Tone; text: string }>;
}

export function createLiveRun(title: string, planData: unknown): LiveRun {
  const plan = (planData as { plan?: PlaybookPlan | AdhocPlan } | undefined)?.plan;
  const hostNames = plan?.hosts ?? [];
  const totalTasks = plan && "tasks" in plan ? Math.max(1, plan.tasks.length) : 1;
  const hosts = new Map<string, LiveHostEntry>();
  for (const host of hostNames) {
    hosts.set(host, { host, status: "pending", ok: 0, changed: 0, failed: 0, unreachable: 0, skipped: 0, lastTask: null, message: null });
  }
  return { title, startedAt: Date.now(), play: null, currentTask: null, taskIndex: 0, totalTasks, hosts, recent: [] };
}

const HOST_LINE_RE = /^\s+[✓✗-]\s+(\S+)\s+(ok|changed|failed|unreachable|skipped)(?:\s{2,}(.*))?$/;

/** Applies one masked line emitted by `commands/ansible.ts` (`attachEventStream`). */
export function applyStdoutLine(live: LiveRun, raw: string): void {
  const text = clean(raw).trimEnd();
  if (!text) return;
  if (text.startsWith("Play: ")) {
    live.play = text.slice(6).trim();
    return;
  }
  if (text.startsWith("Task: ")) {
    live.currentTask = text.slice(6).trim();
    live.taskIndex += 1;
    if (live.taskIndex > live.totalTasks) live.totalTasks = live.taskIndex;
    for (const entry of live.hosts.values()) {
      if (entry.status !== "failed" && entry.status !== "unreachable") entry.status = "running";
    }
    live.recent.push({ tone: "accent", text: `→ ${live.currentTask}` });
    if (live.recent.length > 20) live.recent.shift();
    return;
  }
  const m = HOST_LINE_RE.exec(text);
  if (m) {
    const [, host, statusRaw, detail] = m;
    const status = statusRaw as AnsibleHostStatus;
    const prev = live.hosts.get(host!) ?? {
      host: host!, status: "pending" as LiveHostPhase,
      ok: 0, changed: 0, failed: 0, unreachable: 0, skipped: 0, lastTask: null, message: null,
    };
    if (status === "ok") prev.ok += 1;
    else if (status === "changed") { prev.ok += 1; prev.changed += 1; }
    else if (status === "failed") prev.failed += 1;
    else if (status === "unreachable") prev.unreachable += 1;
    else if (status === "skipped") prev.skipped += 1;
    prev.status = status;
    prev.lastTask = live.currentTask;
    if (detail) prev.message = detail.trim();
    live.hosts.set(host!, prev);
    const look = hostStatusDisplay(status);
    live.recent.push({ tone: look.tone, text: `  ${look.symbol} ${host}  ${look.word}${detail ? ` · ${detail.trim()}` : ""}` });
    if (live.recent.length > 20) live.recent.shift();
  }
}

function hostOrder(status: LiveHostPhase): number {
  if (status === "failed" || status === "unreachable") return 0;
  if (status === "running") return 1;
  if (status === "changed") return 2;
  if (status === "ok") return 3;
  if (status === "skipped") return 4;
  return 5;
}

export function liveRunLines(
  live: LiveRun,
  width: number,
  banner?: { tone: Tone; text: string },
): Line[] {
  const elapsed = formatDurationMs(Date.now() - live.startedAt);
  const allHosts = [...live.hosts.values()].sort((a, b) => hostOrder(a.status) - hostOrder(b.status) || a.host.localeCompare(b.host));
  const doneTasks = Math.max(0, live.taskIndex > 0 ? live.taskIndex - 1 : 0);
  const okCount = allHosts.filter((h) => h.status === "ok" || h.status === "changed").length;
  const failCount = allHosts.filter((h) => h.status === "failed" || h.status === "unreachable").length;
  const pendingCount = allHosts.filter((h) => h.status === "pending" || h.status === "running").length;
  const nameCol = Math.min(Math.floor(width * 0.36), Math.max(10, ...allHosts.map((h) => h.host.length)) + 2);

  const lines: Line[] = [
    ...(banner ? [...paragraph(`${banner.tone === "warn" ? "!" : "…"} ${banner.text}`, width, banner.tone), BLANK] : []),
    line(span(`${tr("ans.t.run.task")}: `, "dim"), span(cut(live.currentTask ?? tr("ans.t.run.starting"), width - 16), "strong", true)),
    line(span(`${tr("ans.t.run.progress")}: `, "dim"), ...progressBar(doneTasks, live.totalTasks, Math.min(24, Math.max(10, width - 34))), span(`  ${tr("ans.t.run.elapsed")}: ${elapsed}`, "dim")),
    line(
      span(`✓ ${okCount} ${tr("ans.t.run.h.ok")}`, okCount ? "ok" : "dim"),
      span("  "),
      span(`✗ ${failCount} ${tr("ans.t.run.h.failed")}`, failCount ? "error" : "dim"),
      span("  "),
      span(`… ${pendingCount} ${tr("ans.t.run.h.running")}`, pendingCount ? "accent" : "dim"),
    ),
    BLANK,
    heading(tr("ans.t.hist.machines"), allHosts.length),
    ...allHosts.map((h): Line => {
      const look = hostStatusDisplay(h.status);
      const counts = `ok=${h.ok} changed=${h.changed} failed=${h.failed}`;
      return {
        spans: [span(pad(h.host, nameCol), "strong", true), span(`${look.symbol} ${look.word}`, look.tone), ...(width > 64 ? [span(`  ${counts}`, "dim")] : [])],
        ...(h.message ? { right: [span(cut(h.message, Math.max(10, Math.floor(width * 0.35))), h.status === "failed" || h.status === "unreachable" ? "error" : "dim")] } : {}),
      };
    }),
  ];
  if (live.recent.length) {
    lines.push(BLANK, heading(tr("ans.t.hist.events"), live.recent.length));
    for (const ev of live.recent.slice(-8)) {
      lines.push(line(span(cut(ev.text, width - 2), ev.tone)));
    }
  }
  return lines;
}

/* ----------------------------------------------------------- Diffs & Hosts */

function ansibleDiffLines(diffs: readonly AnsibleDiff[] | null | undefined, width: number): Line[] {
  if (!diffs?.length) return [];
  const out: Line[] = [];
  for (const d of diffs) {
    const header = d.after_header ?? d.before_header;
    if (header) out.push(line(span(cutStart(clean(header), width - 2), "accent", true)));
    if (d.prepared) {
      for (const row of clean(d.prepared).split(/\r?\n/).slice(0, 20)) {
        const tone: Tone = row.startsWith("+") ? "ok" : row.startsWith("-") ? "error" : row.startsWith("@@") ? "accent" : "dim";
        out.push(line(span(cut(row, width - 2), tone)));
      }
      continue;
    }
    if (d.before !== undefined) {
      for (const row of clean(d.before).split(/\r?\n/).filter(Boolean).slice(0, 10)) {
        out.push(line(span("- ", "error"), span(cut(row, width - 4), "error")));
      }
    }
    if (d.after !== undefined) {
      for (const row of clean(d.after).split(/\r?\n/).filter(Boolean).slice(0, 10)) {
        out.push(line(span("+ ", "ok"), span(cut(row, width - 4), "ok")));
      }
    }
  }
  return out;
}

function hostSummaryLines(hosts: Record<string, AnsibleHostSummary>, width: number): Line[] {
  const entries = Object.entries(hosts).sort(([, a], [, b]) => {
    const badA = a.status === "failed" || a.status === "unreachable" ? 0 : 1;
    const badB = b.status === "failed" || b.status === "unreachable" ? 0 : 1;
    return badA - badB;
  });
  if (!entries.length) return [];
  const col = Math.min(Math.floor(width * 0.36), Math.max(10, ...entries.map(([n]) => n.length)) + 2);
  return entries.flatMap(([name, h]): Line[] => {
    const look = hostStatusDisplay(h.status);
    const stats = `ok=${h.ok} changed=${h.changed} failed=${h.failed}${h.unreachable ? ` unreachable=${h.unreachable}` : ""}${h.skipped ? ` skipped=${h.skipped}` : ""}`;
    return [
      { spans: [span(pad(name, col), "strong", true), span(`${look.symbol} ${look.word}`, look.tone)], ...(width > 58 ? { right: [span(cut(stats, Math.floor(width * 0.48)), "dim")] } : {}) },
      ...(h.failedTask ? paragraph(`${tr("ans.t.run.task")}: ${clean(h.failedTask)}`, width, "dim", 2) : []),
      ...(h.message ? paragraph(clean(h.message), width, "error", 2) : []),
    ];
  });
}

/* --------------------------------------------------------- Playbooks part */

export interface PlaybookDetailEntry {
  loading: boolean;
  data?: PlaybookDetail;
  failure?: Failure;
}

export const playbookItem = (file: string) => `pb:${file}`;
export const playbookFileOf = (item: string | undefined) => (item?.startsWith("pb:") ? item.slice(3) : undefined);

export function playbooksPart(
  read: PlaybooksRead,
  details: ReadonlyMap<string, PlaybookDetailEntry>,
  filter: string,
  width: number,
  renderFailure: (failure: Failure, room: number) => Line[],
): { head: Line[]; list: Line[]; detail: (item: string, room: number) => Line[] } {
  const shown = read.playbooks.filter((p) => {
    const targets = p.plays.map((pl) => pl.hosts ?? pl.importPlaybook ?? "").join(" ");
    return matches(filter, p.file, targets);
  });
  const list: Line[] = shown.length
    ? shown.flatMap((p): Line[] => {
      const id = playbookItem(p.file);
      const targets = p.error ? tr("ans.t.pb.error") : p.plays.map((pl) => pl.hosts ?? pl.importPlaybook ?? "-").join(", ") || "-";
      const last = read.lastRuns[p.file];
      const badge = p.error
        ? stateSpan("✗", tr("ans.t.pb.error"), "error")
        : last
          ? (() => { const s = runStatusDisplay(last.status, last.hosts); return stateSpan(s.symbol, s.word, s.tone); })()
          : stateSpan("○", tr("ans.t.pb.never"), "dim");
      return [
        { item: id, spans: [span(cutStart(p.file, Math.max(12, width - 22)), "strong", true)], right: badge },
        { item: id, spans: [span(cut(targets, Math.max(10, width - 4)), "dim")] },
      ];
    })
    : [line(span(filter ? tr("ans.t.noMatch") : tr("ans.t.pb.none"), "dim"))];

  return {
    head: read.playbooks.length
      ? []
      : [...paragraph(`○ ${tr("ans.t.pb.none")}`, width, "strong"), ...paragraph(tr("ans.t.pb.noneBody"), width, "dim"), BLANK],
    list,
    detail: (item, room) => {
      const file = playbookFileOf(item);
      const entry = read.playbooks.find((p) => p.file === file);
      if (!entry) return [];
      const last = read.lastRuns[entry.file];
      const base: Line[] = [
        ...field(tr("ans.t.l.file"), entry.file, room),
        ...field(tr("ans.t.pb.plays"), entry.error ? "-" : entry.plays.map((pl) => pl.name ?? pl.hosts ?? pl.importPlaybook ?? "-").join(", ") || "-", room),
        ...(last ? (() => {
          const look = runStatusDisplay(last.status, last.hosts);
          return field(tr("ans.t.pb.lastRun"), `${look.symbol} ${look.word} · ${last.actor} · ${durationOf(last.startedAt, last.finishedAt)}`, room, look.tone);
        })() : []),
      ];
      if (entry.error) {
        return [...base, BLANK, ...paragraph(`✗ ${clean(entry.error)}`, room, "error")];
      }
      const det = details.get(entry.file);
      if (!det) return [...base, BLANK, ...paragraph(tr("ans.t.pb.loadHint"), room, "dim")];
      if (det.loading) return [...base, BLANK, line(span(tr("ans.t.reading"), "warn"))];
      if (det.failure) return [...base, BLANK, ...renderFailure(det.failure, room)];
      const d = det.data!;
      return [
        ...base,
        BLANK,
        ...field(tr("ans.t.pb.hosts"), d.hosts.length ? `${d.hosts.join(", ")} (${d.hosts.length})` : tr("ans.t.pb.noHosts"), room),
        ...field(tr("ans.t.pb.tags"), d.tags.length ? d.tags.join(", ") : tr("ans.t.pb.noTags"), room),
        ...(d.warnings.length ? [BLANK, ...d.warnings.flatMap((w) => paragraph(`! ${clean(w)}`, room, "warn"))] : []),
        BLANK,
        heading(tr("ans.t.pb.tasks"), d.tasks.length),
        ...(d.tasks.length
          ? d.tasks.map((t, idx): Line => ({
            spans: [span(`${String(idx + 1).padStart(2)}. `, "dim"), span(cut(clean(t.name), Math.max(12, room - 20)), "text")],
            ...(t.tags.length ? { right: [span(cut(t.tags.join(", "), Math.floor(room * 0.32)), "accent")] } : {}),
          }))
          : [line(span(tr("ans.t.pb.noTasks"), "dim"))]),
      ];
    },
  };
}

/* ----------------------------------------------------------- History part */

export const runItem = (id: string) => `run:${id}`;
export const runIdOf = (item: string | undefined) => (item?.startsWith("run:") ? item.slice(4) : undefined);

export function historyPart(
  runs: readonly AnsibleRunSummary[],
  details: ReadonlyMap<string, AnsibleRunRecord>,
  filter: string,
  width: number,
): { head: Line[]; list: Line[]; detail: (item: string, room: number) => Line[] } {
  const shown = runs.filter((r) => matches(filter, r.id, r.target, r.environment, r.actor, r.status, r.kind));
  const list: Line[] = shown.length
    ? shown.flatMap((r): Line[] => {
      const id = runItem(r.id);
      const look = runStatusDisplay(r.status, r.hosts);
      const kind = tr(`ans.t.kind.${r.kind}` as TextKey);
      const meta = `${r.id} · ${kind} · ${r.environment} · ${r.actor} · ${durationOf(r.startedAt, r.finishedAt)}`;
      return [
        { item: id, spans: [span(cutStart(r.target, Math.max(12, width - 22)), "strong", true)], right: stateSpan(look.symbol, look.word, look.tone) },
        { item: id, spans: [span(cut(meta, Math.max(10, width - 4)), "dim")] },
      ];
    })
    : [line(span(filter ? tr("ans.t.noMatch") : tr("ans.t.hist.empty"), "dim"))];

  return {
    head: runs.length
      ? []
      : [...paragraph(`○ ${tr("ans.t.hist.empty")}`, width, "strong"), ...paragraph(tr("ans.t.hist.emptyBody"), width, "dim"), BLANK],
    list,
    detail: (item, room) => {
      const id = runIdOf(item);
      const summary = runs.find((r) => r.id === id);
      if (!summary) return [];
      const full = details.get(summary.id);
      const look = runStatusDisplay(summary.status, summary.hosts);
      const lines: Line[] = [
        ...field(tr("ans.t.hist.id"), `${summary.id} · ${look.symbol} ${look.word}`, room, look.tone),
        ...field(tr("ans.t.hist.kind"), tr(`ans.t.kind.${summary.kind}` as TextKey), room),
        ...field(tr("ans.t.hist.target"), summary.target, room),
        ...field(tr("ans.t.environment"), summary.environment, room),
        ...field(tr("ans.t.hist.actor"), summary.actor, room),
        ...field(tr("ans.t.hist.started"), summary.startedAt.slice(0, 19).replace("T", " "), room),
        ...field(tr("ans.t.hist.duration"), durationOf(summary.startedAt, summary.finishedAt), room),
        ...(summary.parentRunId ? field(tr("ans.t.hist.retryOf"), summary.parentRunId, room, "accent") : []),
      ];
      const hosts = hostSummaryLines(summary.hosts, room);
      if (hosts.length) lines.push(BLANK, heading(tr("ans.t.hist.machines"), Object.keys(summary.hosts).length), ...hosts);
      if (full) {
        if (full.eventsTruncated) lines.push(BLANK, ...paragraph(`! ${tr("ans.t.hist.truncated")}`, room, "warn"));
        lines.push(BLANK, heading(tr("ans.t.hist.events"), full.events.length));
        if (!full.events.length) {
          lines.push(line(span(tr("ans.t.hist.noEvents"), "dim")));
        } else {
          for (const ev of full.events.slice(-40)) {
            lines.push(...eventLines(ev, room));
          }
        }
      }
      return lines;
    },
  };
}

function eventLines(ev: AnsibleEvent, width: number): Line[] {
  if (ev.type === "play_start") return [line(span(`▶ ${cut(clean(ev.play), width - 4)}`, "accent", true))];
  if (ev.type === "task_start") return [line(span(`→ ${cut(clean(ev.task), width - 4)}`, "strong"))];
  if (ev.type === "recap") return [];
  const look = hostStatusDisplay(ev.status);
  const out: Line[] = [
    line(
      span("  "),
      span(`${look.symbol} ${ev.host}`, look.tone, true),
      span(`  ${look.word}`, look.tone),
      ...(ev.message ? [span(`  ${cut(clean(ev.message), Math.max(10, width - ev.host.length - 16))}`, ev.status === "failed" || ev.status === "unreachable" ? "error" : "dim")] : []),
    ),
  ];
  if (ev.stdout) {
    for (const row of clean(ev.stdout).split(/\r?\n/).filter(Boolean).slice(0, 4)) {
      out.push(line(span("    "), span(cut(row, width - 6), "dim")));
    }
  }
  if (ev.diff?.length) out.push(...ansibleDiffLines(ev.diff, width));
  return out;
}

/* ------------------------------------------------------- Plans & Results */

export function isPlaybookPlanData(data: unknown): data is { dryRun: true; plan: PlaybookPlan } {
  const plan = (data as { plan?: Record<string, unknown> } | undefined)?.plan;
  return Boolean(plan && typeof plan === "object" && "playbookHash" in plan && "hosts" in plan);
}

export function isAdhocPlanData(data: unknown): data is { dryRun: true; plan: AdhocPlan } {
  const plan = (data as { plan?: Record<string, unknown> } | undefined)?.plan;
  return Boolean(plan && typeof plan === "object" && "module" in plan && "target" in plan && "hosts" in plan);
}

export function playbookPlanLines(job: Job, plan: PlaybookPlan, width: number): Line[] {
  const warnings = [
    ...(plan.checkModeDisabled.length ? [tr("ans.t.run.checkModeOff", { tasks: plan.checkModeDisabled.join(", ") })] : []),
    ...(plan.playbookChanged ? [tr("ans.t.run.playbookChanged")] : []),
    ...(plan.droppedHosts.length ? [tr("ans.t.run.droppedHosts", { hosts: plan.droppedHosts.join(", ") })] : []),
    // The engine says the same in English; the line above already says it in the language of the TUI.
    ...plan.warnings.filter((w) => !/^Tasks with check_mode disabled/.test(w)).map((w) => clean(w)),
  ];
  return [
    ...paragraph(`${tr("ans.t.planHead")} ${tr("ans.t.planHint", { key: job.key })}`, width, "warn"),
    BLANK,
    ...job.body.flatMap((one) => paragraph(one, width)),
    BLANK,
    ...field(tr("ans.t.l.file"), plan.file, roomOf(width)),
    ...field(tr("ans.t.environment"), plan.environment, roomOf(width)),
    ...field(tr("ans.t.pb.hosts"), `${tr("ans.t.run.machinesCount", { n: plan.hostCount })}: ${plan.hosts.join(", ")}`, roomOf(width)),
    ...(plan.limit ? field(tr("ans.t.f.limit"), plan.limit, roomOf(width)) : []),
    ...(plan.selectedTags.length ? field(tr("ans.t.f.tags"), plan.selectedTags.join(", "), roomOf(width)) : []),
    ...(plan.skipTags.length ? field(tr("ans.t.f.skipTags"), plan.skipTags.join(", "), roomOf(width)) : []),
    ...(plan.startAt ? field(tr("ans.t.f.startAt"), plan.startAt, roomOf(width)) : []),
    ...(Object.keys(plan.vars).length ? field(tr("ans.t.f.vars"), Object.entries(plan.vars).map(([k, v]) => `${k}=${v}`).join(", "), roomOf(width)) : []),
    ...field(tr("ans.t.f.timeout"), `${plan.timeoutSeconds}s`, roomOf(width)),
    ...(warnings.length ? [BLANK, ...warnings.flatMap((w) => paragraph(`! ${w}`, width, "warn"))] : []),
    ...(plan.tasks.length ? [
      BLANK,
      heading(tr("ans.t.pb.tasks"), plan.tasks.length),
      ...plan.tasks.slice(0, 8).map((t, i) => line(span(`${i + 1}. `, "dim"), span(cut(clean(t.name), width - 6)))),
      ...(plan.tasks.length > 8 ? [line(span(`… +${plan.tasks.length - 8}`, "dim"))] : []),
    ] : []),
    BLANK,
    ...paragraph(tr("ans.t.runs"), width, "dim"),
    ...paragraph(commandText(job.request), width, "accent"),
  ];
}

export function adhocPlanLines(job: Job, plan: AdhocPlan, width: number): Line[] {
  return [
    ...paragraph(`${tr("ans.t.planHead")} ${tr("ans.t.planHint", { key: job.key })}`, width, "warn"),
    BLANK,
    ...job.body.flatMap((one) => paragraph(one, width)),
    BLANK,
    ...field(tr("ans.t.environment"), plan.environment, roomOf(width)),
    ...field(tr("ans.t.f.target"), plan.target, roomOf(width)),
    ...field(tr("ans.t.f.module"), plan.module, roomOf(width)),
    ...(plan.args ? field(tr("ans.t.f.args"), plan.args, roomOf(width)) : []),
    ...field(tr("ans.t.pb.hosts"), `${tr("ans.t.run.machinesCount", { n: plan.hostCount })}: ${plan.hosts.join(", ")}`, roomOf(width)),
    ...field(tr("ans.t.f.timeout"), `${plan.timeoutSeconds}s`, roomOf(width)),
    ...(plan.warnings.length ? [BLANK, ...plan.warnings.flatMap((w) => paragraph(`! ${clean(w)}`, width, "warn"))] : []),
    BLANK,
    ...paragraph(tr("ans.t.runs"), width, "dim"),
    ...paragraph(commandText(job.request), width, "accent"),
  ];
}

const roomOf = (width: number) => Math.max(20, width);

export interface ExecutionDoneData {
  id: string;
  kind: "run" | "simulate" | "adhoc";
  status: AnsibleRunStatus;
  project: string;
  environment: string;
  target: string;
  parentRunId?: string | null;
  hosts: Record<string, AnsibleHostSummary>;
  failedHosts: string[];
  events?: AnsibleEvent[];
  eventsTruncated?: boolean;
}

export function isExecutionDoneData(data: unknown): data is ExecutionDoneData {
  return Boolean(data && typeof data === "object" && "id" in data && "status" in data && "hosts" in data);
}

export function isSyntaxResultData(data: unknown): data is SyntaxResult {
  return Boolean(data && typeof data === "object" && "valid" in data && "file" in data);
}

export function executionResultLines(data: ExecutionDoneData, width: number): Line[] {
  const look = runStatusDisplay(data.status, data.hosts);
  const diffs = (data.events ?? []).flatMap((ev) => (ev.type === "host_result" && ev.diff?.length ? ev.diff : []));
  const canRetry = data.kind !== "adhoc" && data.failedHosts.length > 0;
  return [
    ...paragraph(`${look.symbol} ${look.word} · ${data.target} (${data.id})`, width, look.tone),
    BLANK,
    heading(tr("ans.t.hist.machines"), Object.keys(data.hosts).length),
    ...hostSummaryLines(data.hosts, width),
    ...(diffs.length ? [BLANK, heading(tr("ans.t.hist.diffs")), ...ansibleDiffLines(diffs, width)] : []),
    ...(data.eventsTruncated ? [BLANK, ...paragraph(`! ${tr("ans.t.hist.truncated")}`, width, "warn")] : []),
    ...(canRetry ? [BLANK, ...paragraph(tr("ans.t.run.retryHint"), width, "accent")] : []),
    BLANK,
    ...paragraph(tr("ans.t.back"), width, "dim"),
  ];
}

export function syntaxResultLines(data: SyntaxResult, width: number): Line[] {
  if (data.valid) {
    return [
      ...paragraph(`✓ ${tr("ans.t.pb.syntaxOk", { file: data.file })}`, width, "ok"),
      BLANK,
      ...paragraph(tr("ans.t.back"), width, "dim"),
    ];
  }
  const where = data.line !== null ? `${data.file}:${data.line}${data.column !== null ? `:${data.column}` : ""}` : data.file;
  return [
    ...paragraph(`✗ ${tr("ans.t.pb.syntaxFail", { where })}`, width, "error"),
    ...(data.cause ? [BLANK, ...paragraph(clean(data.cause), width)] : []),
    BLANK,
    ...paragraph(tr("ans.t.back"), width, "dim"),
  ];
}
