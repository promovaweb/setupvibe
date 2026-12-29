/**
 * Resource pools, guest tags, bulk power actions and node-wide guest actions
 * for the Proxmox TUI (spec 0108, FR-009, AC-021 to AC-023).
 *
 * Provides the groups panel (`#`), job definitions and command builders,
 * forms, plan/progress/result formatters, and per-guest progress tracking.
 * All writes run through the registered `proxmox` commands; nothing here
 * talks to Proxmox directly on write.
 */
import { bold, BoxRenderable, fg, ScrollBoxRenderable, StyledText, type TextChunk } from "@opentui/core";
import type { Options } from "../core/cli/registry.ts";
import type { ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import {
  BULK_PARALLEL_MAX, POOL_NAME_PATTERN, TAG_PATTERN,
  type BulkAction, type GroupSelector, type NodeGuestAction, type PoolDetail, type PoolSummary, type TagDetail, type TagListResult, type TagSummary,
} from "../proxmox/groups.ts";
import type {
  BulkActionPlan, BulkActionResult, NodeGuestsPlan, NodeGuestsResult, PoolAddPlan, PoolDropPlan, PoolRemovePlan, TagChangePlan, TagChangeResult,
} from "../proxmox/groups-write.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import { fit } from "./model.ts";
import type { Line } from "./proxmox-create.ts";
import { failureOf, guestState, readGroupPools, readGroupPoolDetail, readGroupTagDetail, readGroupTags, type CommandRequest, type ConnectionView, type Failure } from "./proxmox-data.ts";
import type { FormField, FormLook, FormProblem, FormValues } from "./proxmox-form.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** Keys for the groups panel and multi-select/tag actions. None collides with existing Proxmox keys. */
export const GROUPS_KEYS = {
  panel: "#",
  create: "n",
  edit: "i",
  remove: "d",
  addMember: "e",
  dropMember: "r",
  tag: "@",
  tagAdd: "t",
  tagRemove: "w",
  selectAll: "*",
  filter: "/",
  start: "S",
  shutdown: "s",
  stop: "x",
  reboot: "R",
  suspend: "z",
} as const;

export const GROUPS_TABS = ["pools", "tags"] as const;
export type GroupsTab = (typeof GROUPS_TABS)[number];

/* ------------------------------------------------------------------- Jobs */

export type GroupsJob =
  | { kind: "groupPoolCreate"; connection: string; poolid: string; comment?: string }
  | { kind: "groupPoolSet"; connection: string; poolid: string; comment: string }
  | { kind: "groupPoolRemove"; connection: string; poolid: string }
  | { kind: "groupPoolAdd"; connection: string; poolid: string; vmids: number[]; storages: string[]; move: boolean }
  | { kind: "groupPoolDrop"; connection: string; poolid: string; vmids: number[]; storages: string[] }
  | { kind: "tagChange"; connection: string; action: "add" | "remove"; tag: string; selector: GroupSelector; targetLabel: string; fromPanel?: boolean }
  | { kind: "bulkAction"; connection: string; action: BulkAction; selector: GroupSelector; targetLabel: string; parallel?: number; stopOnError?: boolean; timeoutSeconds?: number }
  | { kind: "nodeGuests"; connection: string; node: string; action: NodeGuestAction; target?: string; maxWorkers?: number; withLocalDisks?: boolean; force?: boolean };

const GROUP_JOB_KINDS: Record<GroupsJob["kind"], true> = {
  groupPoolCreate: true,
  groupPoolSet: true,
  groupPoolRemove: true,
  groupPoolAdd: true,
  groupPoolDrop: true,
  tagChange: true,
  bulkAction: true,
  nodeGuests: true,
};

export const isGroupsJob = (job: { kind: string }): job is GroupsJob => job.kind in GROUP_JOB_KINDS;

export function groupsKeyOf(job: GroupsJob): string {
  switch (job.kind) {
    case "groupPoolCreate": return GROUPS_KEYS.create;
    case "groupPoolSet": return GROUPS_KEYS.edit;
    case "groupPoolRemove": return GROUPS_KEYS.remove;
    case "groupPoolAdd": return GROUPS_KEYS.addMember;
    case "groupPoolDrop": return GROUPS_KEYS.dropMember;
    case "tagChange": return job.fromPanel ? (job.action === "add" ? GROUPS_KEYS.tagAdd : GROUPS_KEYS.tagRemove) : GROUPS_KEYS.tag;
    case "bulkAction": return GROUPS_KEYS[job.action];
    case "nodeGuests": return job.action === "start" ? "S" : job.action === "stop" ? "x" : "m";
  }
}

export function groupsTitle(job: GroupsJob): string {
  switch (job.kind) {
    case "groupPoolCreate": return tr("px.gr.a.poolCreate");
    case "groupPoolSet": return tr("px.gr.a.poolSet");
    case "groupPoolRemove": return tr("px.gr.a.poolRemove");
    case "groupPoolAdd": return tr("px.gr.a.poolAdd");
    case "groupPoolDrop": return tr("px.gr.a.poolDrop");
    case "tagChange": return tr(job.action === "add" ? "px.gr.a.tagAdd" : "px.gr.a.tagRemove");
    case "bulkAction": return tr(`px.gr.a.bulk.${job.action}` as TextKey);
    case "nodeGuests": return tr(`px.gr.a.nodeGuests.${job.action}` as TextKey);
  }
}

export function groupsTarget(job: GroupsJob): string {
  switch (job.kind) {
    case "tagChange": return `${clean(job.tag)} · ${clean(job.targetLabel)}`;
    case "bulkAction": return clean(job.targetLabel);
    case "nodeGuests": return job.target ? `${clean(job.node)} → ${clean(job.target)}` : clean(job.node);
    default: return clean(job.poolid);
  }
}

/** Whether a plan waits for an extra toggle before confirming (e.g. --move on groupPoolAdd). */
export function groupsWaits(job: { kind: string }, data: unknown): boolean {
  if (job.kind === "groupPoolAdd") return Boolean((data as PoolAddPlan | undefined)?.refusal);
  return false;
}

/** Extra toggle shown in the plan panel (`[Tab]`). */
export function groupsChoice(job: { kind: string }, data: unknown): { text: string; on: boolean } | undefined {
  if (!isGroupsJob(job)) return undefined;
  if (job.kind === "groupPoolAdd") {
    const plan = data as PoolAddPlan | undefined;
    if (job.move || plan?.refusal || (plan?.movingFrom?.length ?? 0) > 0) {
      return { text: tr("px.gr.allowMove"), on: job.move };
    }
  }
  if (job.kind === "nodeGuests" && job.action === "start") {
    return { text: tr("px.gr.forceStart"), on: Boolean(job.force) };
  }
  if (job.kind === "nodeGuests" && job.action === "migrate") {
    return { text: tr("px.gr.localDisks"), on: Boolean(job.withLocalDisks) };
  }
  return undefined;
}

/** Typed confirmation value required for destructive actions. */
export function groupsTyped(job: GroupsJob, data: unknown): string | undefined {
  if (groupsWaits(job, data)) return undefined;
  if (job.kind === "groupPoolRemove") return job.poolid;
  if (job.kind === "nodeGuests" && (job.action === "stop" || job.action === "migrate")) return job.node;
  if (job.kind === "bulkAction" && job.action !== "start") {
    const plan = data as BulkActionPlan | undefined;
    if (!plan || plan.targets.length === 0) return undefined;
    return String(plan.targets.length);
  }
  return undefined;
}

export function groupsTypedText(job: GroupsJob): TextKey {
  if (job.kind === "bulkAction") return "px.gr.typeCount";
  if (job.kind === "nodeGuests") return "px.typeNode";
  return "px.typeName";
}

function selectorOptions(selector: GroupSelector): Options {
  const opts: Options = {};
  if (selector.tags?.length) opts.tag = selector.tags.join("\n");
  if (selector.pool) opts.pool = selector.pool;
  if (selector.node) opts.node = selector.node;
  if (selector.type) opts.type = selector.type;
  if (selector.vmids?.length) opts.vmid = selector.vmids.map(String).join("\n");
  return opts;
}

/** The run acts only on the guests its plan listed: one that joined the pool or the tag later stays out. */
const planned = (selector: GroupSelector, guests?: ReadonlyArray<{ vmid: number }>): GroupSelector =>
  guests?.length ? { ...selector, vmids: guests.map((guest) => guest.vmid) } : selector;

/** Builds the registered CLI command request for any group/bulk/node-guests job. */
export function groupsRequest(job: GroupsJob, planData?: unknown): CommandRequest {
  const base: Options = { connection: job.connection };
  switch (job.kind) {
    case "groupPoolCreate":
      return { path: ["pool", "create"], args: [job.poolid], options: { ...base, ...(job.comment ? { comment: job.comment } : {}), yes: true } };
    case "groupPoolSet":
      return { path: ["pool", "set"], args: [job.poolid], options: { ...base, comment: job.comment, yes: true } };
    case "groupPoolRemove":
      return { path: ["pool", "remove"], args: [job.poolid], options: { ...base, "confirm-name": job.poolid } };
    case "groupPoolAdd":
      return {
        path: ["pool", "add"], args: [job.poolid],
        options: {
          ...base,
          ...(job.vmids.length ? { vmid: job.vmids.map(String).join("\n") } : {}),
          ...(job.storages.length ? { storage: job.storages.join("\n") } : {}),
          ...(job.move ? { move: true } : {}),
          yes: true,
        },
      };
    case "groupPoolDrop":
      return {
        path: ["pool", "drop"], args: [job.poolid],
        options: {
          ...base,
          ...(job.vmids.length ? { vmid: job.vmids.map(String).join("\n") } : {}),
          ...(job.storages.length ? { storage: job.storages.join("\n") } : {}),
          yes: true,
        },
      };
    case "tagChange": {
      const changes = (planData as TagChangePlan | undefined)?.changes;
      return { path: ["tag", job.action], args: [job.tag], options: { ...base, ...selectorOptions(planned(job.selector, changes)), yes: true } };
    }
    case "bulkAction": {
      const plan = planData as BulkActionPlan | undefined;
      const count = plan?.targets?.length;
      const confirm: Options = job.action === "start" ? { yes: true } : (count !== undefined ? { "confirm-count": String(count) } : {});
      return {
        path: ["bulk", job.action], args: [],
        options: {
          ...base,
          ...selectorOptions(planned(job.selector, plan?.targets)),
          ...(job.parallel !== undefined ? { parallel: String(job.parallel) } : {}),
          ...(job.stopOnError ? { "stop-on-error": true } : {}),
          ...(job.timeoutSeconds !== undefined ? { timeout: String(job.timeoutSeconds) } : {}),
          ...confirm,
        },
      };
    }
    case "nodeGuests": {
      const confirm: Options = job.action === "start" ? { yes: true } : { "confirm-name": job.node };
      return {
        path: ["node", "guests", job.action], args: [job.node],
        options: {
          ...base,
          ...(job.target ? { target: job.target } : {}),
          ...(job.maxWorkers !== undefined ? { "max-workers": String(job.maxWorkers) } : {}),
          ...(job.withLocalDisks ? { "with-local-disks": true } : {}),
          ...(job.force ? { force: true } : {}),
          ...confirm,
        },
      };
    }
  }
}

export function groupsNoop(job: GroupsJob, data: unknown): boolean {
  if (!data || typeof data !== "object") return false;
  if (job.kind === "groupPoolAdd" || job.kind === "groupPoolDrop") return Boolean((data as PoolAddPlan | PoolDropPlan).noop);
  if (job.kind === "groupPoolSet") return ((data as { changes?: unknown[] }).changes?.length ?? 1) === 0;
  if (job.kind === "tagChange") return ((data as TagChangePlan).changes?.length ?? 1) === 0;
  if (job.kind === "bulkAction") return ((data as BulkActionPlan).targets?.length ?? 1) === 0;
  return false;
}

export function groupsFailure(failure: Failure): Failure {
  if (failure.kind === "forbidden") {
    const need = failure.message.match(/This needs the privilege (.+?)\.(?= |$)/)?.[1];
    return { ...failure, kind: "forbidden-access", ...(need ? { fix: tr("px.gr.needs", { need }) } : {}) };
  }
  return failure;
}

/* ----------------------------------------------------------- Plan & Result */

export function groupsNotes(job: GroupsJob, data: unknown): string[] {
  const warning = (data as { warning?: string | null } | undefined)?.warning;
  const notes: string[] = [];
  if (job.kind === "groupPoolAdd") {
    const plan = data as PoolAddPlan | undefined;
    if (plan?.refusal) notes.push(`✗ ${clean(plan.refusal)}`);
  }
  if (warning) notes.push(`! ${clean(warning)}`);
  return notes;
}

/** Why a guest stays out of an action, in the language of the screen; the core says it only in English. */
function outWhy(guest: BulkActionPlan["excluded"][number]): string {
  if (guest.reason === "locked") return clean(guest.detail).replace(/^Locked by /, `${tr("px.gr.r.locked")}: `);
  if (guest.reason === "already-in-state" && guest.status === "paused") return tr("px.gr.r.paused");
  return tr(`px.gr.r.${guest.reason}` as TextKey);
}

const tagWhy = (action: "add" | "remove") => tr(action === "add" ? "px.gr.r.hasTag" : "px.gr.r.noTag");

export function groupsPlanLines(job: GroupsJob, data: unknown): Line[] {
  if (!data || typeof data !== "object") return [];
  switch (job.kind) {
    case "groupPoolCreate": {
      const p = data as { poolid: string; comment: string | null };
      return [{ label: "px.gr.pool", value: clean(p.poolid) }, ...(p.comment ? [{ label: "px.gr.comment" as const, value: clean(p.comment) }] : [])];
    }
    case "groupPoolSet": {
      const p = data as { poolid: string; changes: Array<{ field: string; current: string | null; next: string | null }> };
      return [{ label: "px.gr.pool", value: clean(p.poolid) }, ...p.changes.map((c) => ({ label: "px.gr.comment" as const, from: clean(c.current ?? "-"), value: clean(c.next ?? "-") }))];
    }
    case "groupPoolRemove": {
      const p = data as PoolRemovePlan;
      return [{ label: "px.gr.pool", value: clean(p.poolid) }, ...(p.pool.comment ? [{ label: "px.gr.comment" as const, value: clean(p.pool.comment) }] : [])];
    }
    case "groupPoolAdd": {
      const p = data as PoolAddPlan;
      return [
        { label: "px.gr.pool", value: clean(p.poolid) },
        ...(p.addVmids.length ? [{ label: "px.gr.guests" as const, value: p.addVmids.join(", ") }] : []),
        ...(p.addStorages.length ? [{ label: "px.gr.storages" as const, value: p.addStorages.map(clean).join(", ") }] : []),
        ...(p.movingFrom.length ? [{ label: "px.gr.movingFrom" as const, value: p.movingFrom.map((m) => `${m.vmid} (${clean(m.fromPool)})`).join(", "), tone: "warn" as const }] : []),
      ];
    }
    case "groupPoolDrop": {
      const p = data as PoolDropPlan;
      return [
        { label: "px.gr.pool", value: clean(p.poolid) },
        ...(p.dropVmids.length ? [{ label: "px.gr.guests" as const, value: p.dropVmids.join(", ") }] : []),
        ...(p.dropStorages.length ? [{ label: "px.gr.storages" as const, value: p.dropStorages.map(clean).join(", ") }] : []),
      ];
    }
    case "tagChange": {
      const p = data as TagChangePlan;
      const rows: Line[] = [{ label: "px.gr.tag", value: clean(p.tag) }];
      for (const c of p.changes) {
        rows.push({
          label: `${c.vmid}` as TextKey,
          from: c.before.length ? c.before.join(", ") : "-",
          value: `${clean(c.name || "-")} (${clean(c.node)}): ${c.after.length ? c.after.join(", ") : "-"}`,
        });
      }
      for (const s of p.skipped) {
        rows.push({ label: "px.gr.excluded", value: `${s.vmid} ${clean(s.name || "-")} · ${tagWhy(job.action)}`, tone: "dim" });
      }
      return rows;
    }
    case "bulkAction": {
      const p = data as BulkActionPlan;
      const rows: Line[] = [
        { label: "px.gr.action", value: tr(`px.gr.a.bulk.${p.action}` as TextKey) },
        { label: "px.gr.parallel", value: String(p.parallel) },
      ];
      for (const t of p.targets) {
        const note = t.warnings.length ? ` · ! ${t.warnings.join(" ")}` : "";
        rows.push({
          label: `${t.vmid}` as TextKey,
          value: `${clean(t.name || "-")} · ${tr(`px.type.${t.type}`)} · ${clean(t.node)} · ${tr(`px.state.${t.status}` as TextKey)}${note}`,
          ...(t.warnings.length ? { tone: "warn" as const } : {}),
        });
      }
      for (const e of p.excluded) {
        rows.push({
          label: "px.gr.excluded",
          value: `${e.vmid} ${clean(e.name || "-")} (${clean(e.node)}) · ${outWhy(e)}`,
          tone: "dim",
        });
      }
      return rows;
    }
    case "nodeGuests": {
      const p = data as NodeGuestsPlan;
      const rows: Line[] = [
        { label: "px.d.node", value: clean(p.node) },
        ...(p.target ? [{ label: "px.gr.targetNode" as const, value: clean(p.target) }] : []),
        ...(p.maxWorkers !== null ? [{ label: "px.gr.maxWorkers" as const, value: String(p.maxWorkers) }] : []),
      ];
      for (const g of p.guests) {
        rows.push({
          label: `${g.vmid}` as TextKey,
          value: `${clean(g.name || "-")} · ${tr(`px.type.${g.type}`)} · ${g.mode}${g.canMigrate ? "" : ` · ✗ ${clean(g.reason ?? "")}`}`,
          ...(g.canMigrate ? {} : { tone: "error" as const }),
        });
      }
      return rows;
    }
  }
}

export function groupsSteps(job: GroupsJob): TextKey[] {
  if (job.kind === "bulkAction" || job.kind === "nodeGuests") return ["px.step.request", "px.step.task"];
  return ["px.step.request"];
}

export interface BulkProgressEntry {
  vmid: number;
  name: string;
  node: string;
  status: "queued" | "running" | "ok" | "failed";
  error?: string;
}

/** Parses `guest <vmid> (<node>): <status> [- <error>]` lines emitted by `bulkCommand`. */
export function parseBulkProgressLine(line: string): { vmid: number; node: string; status: "running" | "ok" | "failed"; error?: string } | undefined {
  const m = line.match(/guest\s+(\d+)\s+\(([^)]+)\):\s+(running|ok|failed)(?:\s+-\s+(.+))?/);
  if (!m) return undefined;
  return { vmid: Number(m[1]), node: m[2]!, status: m[3]! as "running" | "ok" | "failed", ...(m[4] ? { error: m[4] } : {}) };
}

export function groupsPartial(job: GroupsJob, data: unknown): string | undefined {
  if (job.kind === "bulkAction") {
    const r = data as BulkActionResult | undefined;
    if (r && r.failed > 0) return tr("px.gr.partial", { failed: r.failed, total: r.results.length });
  }
  if (job.kind === "tagChange") {
    const r = data as TagChangeResult | undefined;
    if (r && r.failed > 0) return tr("px.gr.partial", { failed: r.failed, total: r.results.length });
  }
  return undefined;
}

/** `planned` is the plan the person confirmed: the run names only its guests, so the ones left out are read from it. */
export function groupsResultLines(job: GroupsJob, data: unknown, planned?: unknown): Array<{ text: string; tone?: Tone }> {
  if (job.kind === "bulkAction") {
    const r = data as BulkActionResult;
    const listed = new Set(r.plan.excluded.map((guest) => guest.vmid));
    const before = ((planned as BulkActionPlan | undefined)?.excluded ?? []).filter((guest) => !listed.has(guest.vmid));
    const out: Array<{ text: string; tone?: Tone }> = [
      { text: tr("px.gr.summaryResult", { ok: r.succeeded, failed: r.failed, skipped: r.skipped + before.length }), tone: r.failed > 0 ? "error" : "ok" },
    ];
    for (const item of r.results) {
      const symbol = item.status === "ok" ? "✓" : item.status === "failed" ? "✗" : "○";
      const tone: Tone = item.status === "ok" ? "ok" : item.status === "failed" ? "error" : "dim";
      const word = tr(`px.gr.st.${item.status}` as TextKey);
      const detail = item.error ? ` · ${clean(item.error)}` : item.exitStatus ? ` · ${clean(item.exitStatus)}` : "";
      out.push({ text: `${symbol} ${item.vmid} ${clean(item.name || "-")} (${clean(item.node)}) · ${word}${detail}`, tone });
    }
    for (const ex of [...r.plan.excluded, ...before]) {
      out.push({ text: `○ ${ex.vmid} ${clean(ex.name || "-")} (${clean(ex.node)}) · ${tr("px.gr.st.skipped")} · ${outWhy(ex)}`, tone: "dim" });
    }
    return out;
  }
  if (job.kind === "tagChange") {
    const r = data as TagChangeResult;
    const listed = new Set(r.plan.skipped.map((guest) => guest.vmid));
    const before = ((planned as TagChangePlan | undefined)?.skipped ?? []).filter((guest) => !listed.has(guest.vmid));
    const out: Array<{ text: string; tone?: Tone }> = [
      { text: tr(job.action === "add" ? "px.gr.done.tagAdd" : "px.gr.done.tagRemove", { tag: clean(job.tag) }), tone: r.failed > 0 ? "error" : "ok" },
    ];
    for (const item of r.results) {
      const ok = item.status === "ok";
      out.push({
        text: `${ok ? "✓" : "✗"} ${item.vmid} ${clean(item.name || "-")} (${clean(item.node)}) · ${tr(ok ? "px.gr.st.ok" : "px.gr.st.failed")}${item.error ? ` · ${clean(item.error)}` : ""}`,
        tone: ok ? "ok" : "error",
      });
    }
    for (const s of [...r.plan.skipped, ...before]) {
      out.push({ text: `○ ${s.vmid} ${clean(s.name || "-")} (${clean(s.node)}) · ${tr("px.gr.st.skipped")} · ${tagWhy(job.action)}`, tone: "dim" });
    }
    return out;
  }
  if (job.kind === "nodeGuests") {
    const r = data as NodeGuestsResult;
    return [
      { text: tr("px.gr.done.nodeGuests", { node: clean(job.node) }), tone: "ok" },
      ...(r.upid ? [{ text: `UPID: ${clean(r.upid)}`, tone: "dim" as const }] : []),
      ...r.logLines.slice(-6).map((l) => ({ text: clean(l), tone: "dim" as const })),
    ];
  }
  const doneMap: Record<"groupPoolCreate" | "groupPoolSet" | "groupPoolRemove" | "groupPoolAdd" | "groupPoolDrop", TextKey> = {
    groupPoolCreate: "px.gr.done.poolCreate",
    groupPoolSet: "px.gr.done.poolSet",
    groupPoolRemove: "px.gr.done.poolRemove",
    groupPoolAdd: "px.gr.done.poolAdd",
    groupPoolDrop: "px.gr.done.poolDrop",
  };
  return [{ text: tr(doneMap[job.kind], { name: clean(job.poolid) }) }];
}

/* ------------------------------------------------------------------ Forms */

export function poolCreateFields(): FormField[] {
  return [
    { id: "poolid", label: "px.gr.pool", help: () => tr("px.gr.f.poolNameHelp"), maxLength: 64 },
    { id: "comment", label: "px.gr.comment", help: () => tr("px.gr.f.commentHelp"), maxLength: 256 },
  ];
}

export function checkPoolCreate(values: FormValues): FormProblem | undefined {
  const name = (values.poolid ?? "").trim();
  if (!POOL_NAME_PATTERN.test(name)) return { field: "poolid", message: tr("px.gr.v.poolName") };
  return undefined;
}

export function poolSetFields(): FormField[] {
  return [{ id: "comment", label: "px.gr.comment", help: () => tr("px.gr.f.commentHelp"), maxLength: 256 }];
}

export function poolMembersFields(): FormField[] {
  return [
    { id: "vmids", label: "px.gr.guests", help: () => tr("px.gr.f.vmidsHelp"), maxLength: 256 },
    { id: "storages", label: "px.gr.storages", help: () => tr("px.gr.f.storagesHelp"), maxLength: 256 },
  ];
}

export function parseMembers(values: FormValues): { vmids: number[]; storages: string[] } | FormProblem {
  const rawVmids = (values.vmids ?? "").split(/[\s,]+/).filter(Boolean);
  const vmids: number[] = [];
  for (const token of rawVmids) {
    if (!/^\d+$/.test(token) || Number(token) < 100) return { field: "vmids", message: tr("px.gr.v.vmidInvalid", { value: token }) };
    vmids.push(Number(token));
  }
  const storages = (values.storages ?? "").split(/[\s,]+/).filter(Boolean);
  if (!vmids.length && !storages.length) return { field: "vmids", message: tr("px.gr.v.memberRequired") };
  return { vmids, storages };
}

export function tagFormFields(suggestions: readonly string[]): FormField[] {
  return [
    {
      id: "action",
      label: "px.gr.action",
      help: () => tr("px.gr.f.tagActionHelp"),
      options: () => [{ value: "add", label: tr("px.gr.a.tagAdd") }, { value: "remove", label: tr("px.gr.a.tagRemove") }],
    },
    {
      id: "tag",
      label: "px.gr.tag",
      help: () => tr("px.gr.f.tagNameHelp"),
      maxLength: 64,
      ...(suggestions.length ? { examples: suggestions } : {}),
    },
  ];
}

export function checkTagForm(values: FormValues): FormProblem | undefined {
  const tag = (values.tag ?? "").trim();
  if (!TAG_PATTERN.test(tag)) return { field: "tag", message: tr("px.gr.v.tagName") };
  return undefined;
}

export function nodeMigrateAllFields(targets: string[]): FormField[] {
  return [
    {
      id: "target",
      label: "px.gr.targetNode",
      help: () => tr("px.gr.f.targetHelp"),
      options: () => targets.map((n) => ({ value: n, label: clean(n) })),
    },
    { id: "maxWorkers", label: "px.gr.maxWorkers", help: () => tr("px.gr.f.workersHelp"), maxLength: 4 },
    {
      id: "withLocalDisks",
      label: "px.gr.localDisks",
      help: () => tr("px.gr.f.localDisksHelp"),
      options: () => [{ value: "no", label: tr("px.no") }, { value: "yes", label: tr("px.yes") }],
    },
  ];
}

export function checkNodeMigrateAll(targets: string[], values: FormValues): FormProblem | undefined {
  if (!targets.length || !values.target) return { field: "target", message: tr("px.gr.v.noTarget") };
  const raw = (values.maxWorkers ?? "").trim();
  if (raw && (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > BULK_PARALLEL_MAX)) {
    return { field: "maxWorkers", message: tr("px.gr.v.workers") };
  }
  return undefined;
}

/* ----------------------------------------------------------- Groups Panel */

type Color = Theme["text"];
type Button = [string, () => void];

export interface GroupsKit {
  ctx(): ScreenContext;
  box(): ScrollBoxRenderable;
  server(): ConnectionView | undefined;
  open(): boolean;
  browsing(): boolean;
  busy(): boolean;
  settle(): void;
  notice(text: string): void;
  paint(): void;
  load(): void;
  begin(job: GroupsJob, form?: () => void): void;
  form(look: FormLook, submit: (values: FormValues) => FormProblem | undefined): void;
  filter(): void;
  filterGuestsByTag(tag: string): void;
  color(tone: Tone): Color;
  clear(box: BoxRenderable): void;
  line(box: BoxRenderable, content: string | StyledText, tone?: Color, click?: () => void, selected?: boolean, width?: number): unknown;
  buttons(entries: Button[], panel: BoxRenderable): void;
  chips(entries: Array<{ label: string; on: boolean; click: () => void }>, panel: BoxRenderable): void;
  fields(lines: Line[], panel: BoxRenderable, width: number, least?: number): number;
  title(box: BoxRenderable, width: number, glyph: string, parts: string[]): void;
  look(box: BoxRenderable, tone: Color, active: boolean): void;
  failure(failure: Failure, panel: BoxRenderable, width: number): void;
  hint(key: string, action: TextKey, press?: string): ScreenKey;
}

export function createGroupsPanel(kit: GroupsKit) {
  let tab: GroupsTab = "pools";
  let text = "";
  let poolPick = "";
  let tagPick = "";

  let poolsState: { key: string; items?: PoolSummary[]; failure?: Failure; loading: boolean } = { key: "", loading: false };
  let tagsState: { key: string; data?: TagListResult; failure?: Failure; loading: boolean } = { key: "", loading: false };
  let poolDetail: { key: string; data?: PoolDetail; failure?: Failure; loading: boolean } = { key: "", loading: false };
  let tagDetail: { key: string; data?: TagDetail; failure?: Failure; loading: boolean } = { key: "", loading: false };

  let poolsVersion = 0;
  let tagsVersion = 0;
  let detailVersion = 0;

  const server = () => kit.server();
  const connection = () => server()?.connection.name ?? "";
  const theme = () => kit.ctx().theme;
  const button = (key: string, label: TextKey, click: () => void): Button => [`[${key}] ${tr(label)}`, click];
  const say = (panel: BoxRenderable, words: string, width: number, of: Color = theme().text) => kit.line(panel, words, of, undefined, false, width);

  const visiblePools = (): PoolSummary[] => {
    const all = poolsState.key === connection() ? (poolsState.items ?? []) : [];
    const q = text.trim().toLowerCase();
    return q ? all.filter((p) => `${p.poolid} ${p.comment ?? ""}`.toLowerCase().includes(q)) : all;
  };
  const visibleTags = (): TagSummary[] => {
    const all = tagsState.key === connection() ? (tagsState.data?.tags ?? []) : [];
    const q = text.trim().toLowerCase();
    return q ? all.filter((t) => t.tag.toLowerCase().includes(q)) : all;
  };
  const selectedPool = () => visiblePools().find((p) => p.poolid === poolPick);
  const selectedTag = () => visibleTags().find((t) => t.tag === tagPick);

  function fetchPools() {
    const name = connection();
    if (!name) return;
    const v = ++poolsVersion;
    poolsState = { key: name, items: poolsState.key === name ? poolsState.items : undefined, loading: true };
    void readGroupPools(name).then(
      (items) => {
        if (v !== poolsVersion) return;
        poolsState = { key: name, items, loading: false };
        settleSelection();
        if (kit.open()) kit.paint();
      },
      (e: unknown) => {
        if (v !== poolsVersion) return;
        poolsState = { key: name, failure: groupsFailure(failureOf(e)), loading: false };
        if (kit.open()) kit.paint();
      },
    );
  }

  function fetchTags() {
    const name = connection();
    if (!name) return;
    const v = ++tagsVersion;
    tagsState = { key: name, data: tagsState.key === name ? tagsState.data : undefined, loading: true };
    void readGroupTags(name).then(
      (data) => {
        if (v !== tagsVersion) return;
        tagsState = { key: name, data, loading: false };
        settleSelection();
        if (kit.open()) kit.paint();
      },
      (e: unknown) => {
        if (v !== tagsVersion) return;
        tagsState = { key: name, failure: groupsFailure(failureOf(e)), loading: false };
        if (kit.open()) kit.paint();
      },
    );
  }

  function fetchDetail() {
    const name = connection();
    if (!name) return;
    if (tab === "pools") {
      const p = selectedPool();
      if (!p) return;
      const key = `${name}/${p.poolid}`;
      if (poolDetail.key === key && (poolDetail.loading || poolDetail.data)) return;
      const v = ++detailVersion;
      poolDetail = { key, loading: true };
      void readGroupPoolDetail(name, p.poolid).then(
        (data) => {
          if (v !== detailVersion) return;
          poolDetail = { key, data, loading: false };
          if (kit.open()) kit.paint();
        },
        (e: unknown) => {
          if (v !== detailVersion) return;
          poolDetail = { key, failure: groupsFailure(failureOf(e)), loading: false };
          if (kit.open()) kit.paint();
        },
      );
    } else {
      const t = selectedTag();
      if (!t) return;
      const key = `${name}/${t.tag}`;
      if (tagDetail.key === key && (tagDetail.loading || tagDetail.data)) return;
      const v = ++detailVersion;
      tagDetail = { key, loading: true };
      void readGroupTagDetail(name, t.tag).then(
        (data) => {
          if (v !== detailVersion) return;
          tagDetail = { key, data, loading: false };
          if (kit.open()) kit.paint();
        },
        (e: unknown) => {
          if (v !== detailVersion) return;
          tagDetail = { key, failure: groupsFailure(failureOf(e)), loading: false };
          if (kit.open()) kit.paint();
        },
      );
    }
  }

  function settleSelection() {
    const pools = visiblePools();
    if (!pools.some((p) => p.poolid === poolPick)) poolPick = pools[0]?.poolid ?? "";
    const tags = visibleTags();
    if (!tags.some((t) => t.tag === tagPick)) tagPick = tags[0]?.tag ?? "";
    fetchDetail();
  }

  function refresh(force = false) {
    if (!kit.open()) return;
    const name = connection();
    if (!name) return;
    if (force) {
      poolDetail = { key: "", loading: false };
      tagDetail = { key: "", loading: false };
    }
    if (force || poolsState.key !== name || (!poolsState.items && !poolsState.loading)) fetchPools();
    if (force || tagsState.key !== name || (!tagsState.data && !tagsState.loading)) fetchTags();
  }

  /* --------------------------------------------------------------- Actions */

  function showTab(next: GroupsTab) {
    if (kit.busy()) return;
    kit.settle();
    if (next !== tab) text = "";
    tab = next;
    settleSelection();
    kit.paint();
  }

  function openCreatePool(filled?: FormValues) {
    if (kit.busy() || !connection()) return;
    const conn = connection();
    kit.settle();
    kit.form({ title: tr("px.gr.f.createPool"), fields: poolCreateFields(), initial: filled ?? { poolid: "", comment: "" } }, (values) => {
      const problem = checkPoolCreate(values);
      if (problem) return problem;
      kit.begin({ kind: "groupPoolCreate", connection: conn, poolid: values.poolid!.trim(), comment: (values.comment ?? "").trim() || undefined }, () => openCreatePool(values));
      return undefined;
    });
  }

  function openEditPool(filled?: FormValues) {
    const p = selectedPool();
    if (kit.busy() || !p || !connection()) return;
    const conn = connection();
    kit.settle();
    kit.form({ title: tr("px.gr.f.editPool", { name: clean(p.poolid) }), fields: poolSetFields(), initial: filled ?? { comment: p.comment ?? "" } }, (values) => {
      kit.begin({ kind: "groupPoolSet", connection: conn, poolid: p.poolid, comment: (values.comment ?? "").trim() }, () => openEditPool(values));
      return undefined;
    });
  }

  function openMembersForm(kind: "groupPoolAdd" | "groupPoolDrop", filled?: FormValues) {
    const p = selectedPool();
    if (kit.busy() || !p || !connection()) return;
    const conn = connection();
    kit.settle();
    const titleKey = kind === "groupPoolAdd" ? "px.gr.f.addMembers" : "px.gr.f.dropMembers";
    kit.form({ title: tr(titleKey, { name: clean(p.poolid) }), fields: poolMembersFields(), initial: filled ?? { vmids: "", storages: "" } }, (values) => {
      const parsed = parseMembers(values);
      if ("field" in parsed) return parsed;
      kit.begin(
        kind === "groupPoolAdd"
          ? { kind: "groupPoolAdd", connection: conn, poolid: p.poolid, vmids: parsed.vmids, storages: parsed.storages, move: false }
          : { kind: "groupPoolDrop", connection: conn, poolid: p.poolid, vmids: parsed.vmids, storages: parsed.storages },
        () => openMembersForm(kind, values),
      );
      return undefined;
    });
  }

  function beginPoolRemove() {
    const p = selectedPool();
    if (kit.busy() || !p || !connection()) return;
    kit.begin({ kind: "groupPoolRemove", connection: connection(), poolid: p.poolid });
  }

  function openTagForm(defaultAction: "add" | "remove", filled?: FormValues) {
    if (kit.busy() || !connection()) return;
    const conn = connection();
    const selector: GroupSelector = tab === "pools" && selectedPool()
      ? { pool: selectedPool()!.poolid }
      : tab === "tags" && selectedTag()
        ? { tags: [selectedTag()!.tag] }
        : {};
    if (!selector.pool && !selector.tags?.length) {
      kit.notice(tr("px.gr.noneSelected"));
      kit.paint();
      return;
    }
    const targetLabel = selector.pool ? `pool ${selector.pool}` : `tag ${selector.tags![0]!}`;
    const suggestions = [...new Set([...(tagsState.data?.tags.map((t) => t.tag) ?? []), ...(tagsState.data?.rules.registeredTags ?? [])])];
    kit.settle();
    kit.form({
      title: tr("px.gr.f.tag"),
      fields: tagFormFields(suggestions),
      initial: filled ?? { action: defaultAction, tag: selector.tags?.[0] ?? "" },
    }, (values) => {
      const problem = checkTagForm(values);
      if (problem) return problem;
      kit.begin({
        kind: "tagChange",
        connection: conn,
        action: values.action === "remove" ? "remove" : "add",
        tag: values.tag!.trim(),
        selector,
        targetLabel,
        fromPanel: true,
      }, () => openTagForm(defaultAction, values));
      return undefined;
    });
  }

  function beginBulk(action: BulkAction) {
    if (kit.busy() || !connection()) return;
    const selector: GroupSelector = tab === "pools" && selectedPool()
      ? { pool: selectedPool()!.poolid }
      : tab === "tags" && selectedTag()
        ? { tags: [selectedTag()!.tag] }
        : {};
    if (!selector.pool && !selector.tags?.length) {
      kit.notice(tr("px.gr.noneSelected"));
      kit.paint();
      return;
    }
    const targetLabel = selector.pool ? `pool ${selector.pool}` : `tag ${selector.tags![0]!}`;
    kit.begin({ kind: "bulkAction", connection: connection(), action, selector, targetLabel });
  }

  /* ----------------------------------------------------------------- Paint */

  function paint(listWidth: number, alone: boolean) {
    const box = kit.box();
    const width = listWidth - 7;
    const inner = listWidth - 5;
    kit.clear(box);
    kit.look(box, theme().accent, kit.browsing());

    const activeState = tab === "pools" ? poolsState : tagsState;
    const count = tab === "pools"
      ? (poolsState.items ? String(visiblePools().length) : "")
      : (tagsState.data ? String(visibleTags().length) : "");
    kit.title(box, listWidth, "details", [GROUPS_KEYS.panel, tr("px.gr.title"), tr(`px.gr.tab.${tab}`), count, clean(connection())]);

    kit.chips(GROUPS_TABS.map((id) => ({ label: tr(`px.gr.tab.${id}`), on: id === tab, click: () => showTab(id) })), box);

    if (tab === "pools") {
      const p = selectedPool();
      const btns: Button[] = [button(GROUPS_KEYS.create, "px.gr.a.poolCreate", () => openCreatePool())];
      if (p) {
        btns.push(button(GROUPS_KEYS.edit, "px.gr.a.poolSet", () => openEditPool()));
        btns.push(button(GROUPS_KEYS.addMember, "px.gr.a.poolAdd", () => openMembersForm("groupPoolAdd")));
        btns.push(button(GROUPS_KEYS.dropMember, "px.gr.a.poolDrop", () => openMembersForm("groupPoolDrop")));
        btns.push(button(GROUPS_KEYS.remove, "px.gr.a.poolRemove", beginPoolRemove));
      }
      kit.buttons(btns, box);
    } else {
      const t = selectedTag();
      const btns: Button[] = [];
      if (t) {
        btns.push(button(GROUPS_KEYS.tagAdd, "px.gr.a.tagAdd", () => openTagForm("add")));
        btns.push(button(GROUPS_KEYS.tagRemove, "px.gr.a.tagRemove", () => openTagForm("remove")));
      }
      if (btns.length) kit.buttons(btns, box);
    }

    if (text.trim()) kit.line(box, `/${clean(text)}`, theme().textDim);

    if (server()?.failure) {
      kit.line(box, `✗ ${tr("px.c.failed")}`, theme().error);
      return kit.failure(server()!.failure!, box, width);
    }
    if (activeState.failure) {
      kit.line(box, `✗ ${tr("px.c.failed")}`, theme().error);
      return kit.failure(activeState.failure, box, width);
    }
    if (activeState.loading && ((tab === "pools" && !poolsState.items) || (tab === "tags" && !tagsState.data))) {
      return void kit.line(box, tr("px.gr.reading"), theme().accent);
    }

    if (tab === "pools") {
      const items = visiblePools();
      if (!items.length) {
        say(box, `○ ${tr(text.trim() ? "px.noMatch" : "px.gr.noPools")}`, width, theme().textStrong);
        if (!text.trim()) say(box, tr("px.gr.noPoolsBody"), width, theme().textDim);
        return;
      }
      for (const p of items) {
        const on = p.poolid === poolPick;
        const mark = fg(on ? theme().accent : theme().border)(on ? "▌ " : "  ");
        const counts = tr("px.gr.poolCounts", { vms: p.vms, containers: p.containers, storages: p.storages });
        const under = [p.comment ? clean(p.comment) : "", counts].filter(Boolean).join(" · ");
        kit.line(box, new StyledText([
          mark, bold(fg(on ? theme().accent : theme().textStrong)(fit(clean(p.poolid), inner - 3))),
          fg(theme().textDim)("\n"), mark, fg(theme().textDim)(fit(under, inner - 2)),
        ]), undefined, () => { poolPick = p.poolid; fetchDetail(); kit.paint(); }, on);
        if (on && alone) paintItem(box, width);
      }
      return;
    }

    // Tags tab
    const items = visibleTags();
    if (!items.length) {
      say(box, `○ ${tr(text.trim() ? "px.noMatch" : "px.gr.noTags")}`, width, theme().textStrong);
      if (!text.trim()) say(box, tr("px.gr.noTagsBody"), width, theme().textDim);
    } else {
      for (const item of items) {
        const on = item.tag === tagPick;
        const mark = fg(on ? theme().accent : theme().border)(on ? "▌ " : "  ");
        const countWord = tr(item.count === 1 ? "px.gr.tagCountOne" : "px.gr.tagCount", { n: item.count });
        const colorText = item.color ? item.color.background : tr("px.gr.noColor");
        const regText = tr(item.registered ? "px.gr.registered" : "px.gr.freeTag");
        kit.line(box, new StyledText([
          mark, bold(fg(on ? theme().accent : theme().textStrong)(fit(clean(item.tag), Math.max(6, inner - 4 - countWord.length)))),
          fg(theme().textDim)(`  ${countWord}`),
          fg(theme().textDim)("\n"), mark, fg(theme().textDim)(fit(`${colorText} · ${regText}`, inner - 2)),
        ]), undefined, () => { tagPick = item.tag; fetchDetail(); kit.paint(); }, on);
        if (on && alone) paintItem(box, width);
      }
    }

    // Datacenter tag rules summary
    const rules = tagsState.data?.rules;
    if (rules) {
      kit.line(box, " ");
      say(box, tr("px.gr.rules"), width, theme().textDim);
      kit.fields([
        { label: "px.gr.userAllow", value: clean(rules.userAllow) },
        { label: "px.gr.ordering", value: clean(rules.ordering) },
        { label: "px.gr.registeredList", value: rules.registeredTags.length ? rules.registeredTags.join(", ") : tr("px.gr.none") },
      ], box, width);
    }
    if (tagsState.data?.warning) say(box, `! ${clean(tagsState.data.warning)}`, width, theme().warn);
  }

  function paintItem(panel: BoxRenderable, width: number) {
    if (tab === "pools") {
      const p = selectedPool();
      if (!p) return void say(panel, tr("px.gr.noneSelected"), width, theme().textDim);
      const key = `${connection()}/${p.poolid}`;
      if (poolDetail.key !== key || poolDetail.loading) return void say(panel, tr("px.gr.readingMore"), width, theme().accent);
      if (poolDetail.failure) return kit.failure(poolDetail.failure, panel, width);
      const d = poolDetail.data;
      if (!d) return void say(panel, "-", width, theme().textDim);

      kit.fields([
        { label: "px.gr.pool", value: clean(d.poolid) },
        { label: "px.gr.comment", value: clean(d.comment ?? "-") },
        {
          label: "px.gr.usage",
          value: `${tr("px.gr.cores", { n: d.usage.cores })} · RAM ${formatBytes(d.usage.memUsedBytes)} / ${formatBytes(d.usage.memTotalBytes)} · ${formatBytes(d.usage.diskUsedBytes)} / ${formatBytes(d.usage.diskTotalBytes)}`,
        },
      ], panel, width);

      kit.line(panel, " ");
      say(panel, tr("px.gr.members"), width, theme().textDim);
      if (!d.guests.length && !d.storages.length) {
        say(panel, `○ ${tr("px.gr.noMembers")}`, width, theme().textDim);
        return;
      }
      for (const g of d.guests) {
        const st = guestState(g);
        say(panel, `${st.symbol} ${g.vmid} ${clean(g.name || "-")} · ${tr(`px.type.${g.type}`)} · ${clean(g.node)} · ${st.word}`, width, kit.color(st.tone));
      }
      for (const s of d.storages) {
        say(panel, `◆ ${clean(s.storage)} · ${clean(s.node)}${s.type ? ` · ${clean(s.type)}` : ""}`, width, theme().textDim);
      }
      return;
    }

    // Tag detail
    const t = selectedTag();
    if (!t) return void say(panel, tr("px.gr.noneSelected"), width, theme().textDim);
    const key = `${connection()}/${t.tag}`;
    if (tagDetail.key !== key || tagDetail.loading) return void say(panel, tr("px.gr.readingMore"), width, theme().accent);
    if (tagDetail.failure) return kit.failure(tagDetail.failure, panel, width);
    const d = tagDetail.data;
    if (!d) return void say(panel, "-", width, theme().textDim);

    kit.fields([
      { label: "px.gr.tag", value: clean(d.tag) },
      { label: "px.gr.color", value: d.color ? `${d.color.background}${d.color.text ? ` / ${d.color.text}` : ""}` : tr("px.gr.noColor") },
      { label: "px.gr.registered", value: tr(d.registered ? "px.yes" : "px.no") },
    ], panel, width);
    kit.line(panel, " ");
    say(panel, tr("px.gr.guests"), width, theme().textDim);
    for (const g of d.guests) {
      const st = guestState(g);
      say(panel, `${st.symbol} ${g.vmid} ${clean(g.name || "-")} · ${tr(`px.type.${g.type}`)} · ${clean(g.node)} · ${st.word}`, width, kit.color(st.tone));
    }
  }

  function keys(): ScreenKey[] {
    const { hint } = kit;
    const own: ScreenKey[] = tab === "pools"
      ? [
          hint(GROUPS_KEYS.create, "px.gr.key.create", GROUPS_KEYS.create),
          ...(selectedPool() ? [
            hint(GROUPS_KEYS.edit, "px.gr.key.edit", GROUPS_KEYS.edit),
            hint(GROUPS_KEYS.addMember, "px.gr.key.addMember", GROUPS_KEYS.addMember),
            hint(GROUPS_KEYS.dropMember, "px.gr.key.dropMember", GROUPS_KEYS.dropMember),
            hint(GROUPS_KEYS.remove, "px.gr.key.remove", GROUPS_KEYS.remove),
            hint(GROUPS_KEYS.start, "px.a.start", GROUPS_KEYS.start),
            hint(GROUPS_KEYS.shutdown, "px.a.shutdown", GROUPS_KEYS.shutdown),
          ] : []),
        ]
      : [
          ...(selectedTag() ? [
            hint("Enter", "px.gr.key.filterByTag", "return"),
            hint(GROUPS_KEYS.tagAdd, "px.gr.key.tagAdd", GROUPS_KEYS.tagAdd),
            hint(GROUPS_KEYS.tagRemove, "px.gr.key.tagRemove", GROUPS_KEYS.tagRemove),
            hint(GROUPS_KEYS.start, "px.a.start", GROUPS_KEYS.start),
            hint(GROUPS_KEYS.shutdown, "px.a.shutdown", GROUPS_KEYS.shutdown),
          ] : []),
        ];
    return [
      ...own,
      hint("←→", "px.gr.key.tab", "right"),
      hint(GROUPS_KEYS.filter, "key.filter", GROUPS_KEYS.filter),
      hint("Esc", text ? "px.key.clear" : "px.key.guests", "escape"),
      hint("u", "key.refresh", "u"),
    ];
  }

  function press(key: string): boolean {
    if (key === "u") { kit.notice(""); refresh(true); kit.load(); return true; }
    if (key === "left" || key === "right") { showTab(tab === "pools" ? "tags" : "pools"); return true; }
    if (["up", "down", "j", "k"].includes(key)) {
      const by = key === "up" || key === "k" ? -1 : 1;
      if (tab === "pools") {
        const list = visiblePools();
        if (!list.length) return true;
        const i = Math.max(0, list.findIndex((p) => p.poolid === poolPick));
        poolPick = list[Math.max(0, Math.min(list.length - 1, i + by))]!.poolid;
      } else {
        const list = visibleTags();
        if (!list.length) return true;
        const i = Math.max(0, list.findIndex((t) => t.tag === tagPick));
        tagPick = list[Math.max(0, Math.min(list.length - 1, i + by))]!.tag;
      }
      fetchDetail();
      kit.paint();
      return true;
    }
    if (key === GROUPS_KEYS.filter) { kit.filter(); return true; }
    if (tab === "pools") {
      if (key === GROUPS_KEYS.create) { openCreatePool(); return true; }
      if (key === GROUPS_KEYS.edit) { openEditPool(); return true; }
      if (key === GROUPS_KEYS.addMember) { openMembersForm("groupPoolAdd"); return true; }
      if (key === GROUPS_KEYS.dropMember) { openMembersForm("groupPoolDrop"); return true; }
      if (key === GROUPS_KEYS.remove) { beginPoolRemove(); return true; }
    } else if (key === "return" || key === "enter") {
      const t = selectedTag();
      if (t) { kit.filterGuestsByTag(t.tag); return true; }
    }
    if (key === GROUPS_KEYS.tagAdd) { openTagForm("add"); return true; }
    if (key === GROUPS_KEYS.tagRemove) { openTagForm("remove"); return true; }
    if (key === GROUPS_KEYS.start) { beginBulk("start"); return true; }
    if (key === GROUPS_KEYS.shutdown) { beginBulk("shutdown"); return true; }
    if (key === GROUPS_KEYS.stop) { beginBulk("stop"); return true; }
    if (key === GROUPS_KEYS.reboot) { beginBulk("reboot"); return true; }
    if (key === GROUPS_KEYS.suspend) { beginBulk("suspend"); return true; }
    return false;
  }

  return {
    refresh, paint, paintItem, keys, press,
    get text() { return text; },
    get tab() { return tab; },
    search(words: string) { text = words; settleSelection(); kit.paint(); },
    back(): boolean {
      if (text) { text = ""; settleSelection(); kit.paint(); return true; }
      return false;
    },
    subject: () => `groups:${connection()}/${tab}/${tab === "pools" ? poolPick : tagPick}`,
    detailTitle: () => (tab === "pools" ? clean(selectedPool()?.poolid ?? "") : clean(selectedTag()?.tag ?? "")),
    enter() {
      text = "";
      refresh(true);
    },
    ended() {
      refresh(true);
    },
  };
}
