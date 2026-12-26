/**
 * Proxmox screen (specs 0090, FR-015, and 0091, FR-010), in the editions with
 * the `proxmox` capability.
 *
 *   notice, filter field or what asks for attention
 *   ┌ Summary ───────────────────┐ ┌ c · Servers · 1 ──┐
 *   │ VMs ━━━━ 1/5  Containers … │ │ ▌ home ✓ connected│
 *   │ pve1 CPU ━━ 24% RAM ━━ 63% │ │   https://…:8006  │
 *   └────────────────────────────┘ └───────────────────┘
 *   ┌ g · Guests · 7/7 ┐ ┌ Details · web-01 ──────────────┐
 *   │ pve1 · 2/4       │ │ [s] Shut down  [R] Reboot …    │
 *   │ ▌ web-01 ● on    │ │ State   ● running              │
 *   │                  │ └────────────────────────────────┘
 *   │                  │ ┌ p · Snapshots · 2 ─────────────┐
 *   │                  │ │ ▌ before-upgrade  with memory  │
 *   └──────────────────┘ └────────────────────────────────┘
 *
 * From 130 columns the storage leaves the summary for a panel of its own. The
 * snapshots of the selected guest sit under its detail when the terminal is
 * tall, and take the place of the detail, on `p`, when it is short. Tab
 * moves between guests, snapshots and servers; the detail panel follows the selection
 * and becomes the plan, the progress and the result of an action. The key of
 * an action shows its plan (the `--dry-run` of the command) and the same key
 * runs it; what deletes data or cuts the power (force stop, going back to a
 * snapshot and the removals) asks for the vmid or the name instead. A new
 * snapshot and a clone start in a form.
 *
 * Every server is read on its own, on entry, on `u`, after an action and
 * every 15 s while the screen is open. An action goes on when the person
 * leaves the screen, and its progress or result is there on the way back.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, bold, fg, t, type TextChunk } from "@opentui/core";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { GuestAction, GuestActionPlan, GuestActionResult } from "../proxmox/actions.ts";
import type { CloneResult } from "../proxmox/lifecycle.ts";
import { GUEST_STATUSES, GUEST_TYPES, type GuestStatus, type ProxmoxGuestDetail } from "../proxmox/resources.ts";
import type { ProxmoxSnapshot } from "../proxmox/snapshots.ts";
import { formatDuration } from "../system/info.ts";
import { formatBytes } from "../tailscale/status.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit } from "./model.ts";
import {
  commandText, connectionExists, connectionsOf, connectionState, emptyView, failureOf, failureText, guestActions, guestGroups, guestRequest, guestState, osLabel, percentOf, readGuest, readSnapshots, readView, rowKey,
  runProxmox, storageRows, totalsOf, type CommandRequest, type ConnectionView, type Failure, type GuestFilters, type GuestRow,
} from "./proxmox-data.ts";
import { proxmoxServerDialog, type NewServer, type ServerField } from "./proxmox-dialog.ts";
import { proxmoxForm, type FormValues } from "./proxmox-form.ts";
import {
  aboutText, checkClone, checkSnapshot, cloneFields, cloneValues, LIFECYCLE_KEYS, lifecycleFailure, lifecycleKey, lifecycleRequest, lifecycleTitle, lifecycleTyped, snapshotFields, type LifecycleJob,
} from "./proxmox-lifecycle.ts";
import { meter } from "./style.ts";
import { clean, type Tone } from "./virtual-details.ts";

/** Seconds between two reads while the screen is open. */
const REFRESH_SECONDS = 15;
/** Pause before reading the detail, so running through the list does not ask for every guest on the way. */
const DETAIL_DELAY_MS = 120;
/** From this width the storage has its own panel. */
const WIDE = 130;

/** Height of the lower panels from which the snapshots fit under the detail, and the rows the detail keeps. */
const TALL = 23;
const DETAIL_ROWS = 15;

/** Key of each power action; `x` also removes a server when the servers have the focus. */
const ACTION_KEYS: Record<GuestAction, string> = { start: "S", shutdown: "s", reboot: "R", suspend: "z", resume: "v", stop: "x" };

type Job = { kind: "guest"; action: GuestAction; row: GuestRow } | { kind: "test" | "remove"; name: string } | LifecycleJob;
/** What the screen reads of the plan of any action. */
type Plan = Pick<GuestActionPlan, "node" | "status" | "method" | "path" | "connection"> & {
  noop?: boolean;
  method: string;
  warning?: string | null;
  description?: string | null;
  vmstate?: boolean;
  newid?: number;
  target?: string;
  storage?: string | null;
  disks?: Array<{ id: string; source: string; sizeBytes: number | null }>;
};
type Mode = "browse" | "filter" | "plan" | "type" | "running" | "result";
type Outcome = { ok: true; data: unknown } | { ok: false; failure: Failure };

export function createProxmoxScreen(): Screen {
  let ctx: ScreenContext;
  let top: BoxRenderable, body: BoxRenderable, empty: ScrollBoxRenderable;
  let summary: ScrollBoxRenderable, storage: ScrollBoxRenderable, servers: ScrollBoxRenderable, list: ScrollBoxRenderable, right: BoxRenderable, detail: ScrollBoxRenderable, snaps: ScrollBoxRenderable;
  let status: TextRenderable, filterRow: BoxRenderable, filterInput: InputRenderable;
  let progressLine: TextRenderable | undefined;
  let editor: InputRenderable | undefined;
  let mismatch: TextRenderable | undefined;
  let dialog: { close: () => void } | undefined;

  let mode: Mode = "browse";
  let focus: "servers" | "guests" | "snapshots" = "guests";
  let views: ConnectionView[] | undefined;
  let listFailure = "";
  const filters: GuestFilters = { text: "" };
  let guestKey = "";
  let serverName = "";
  let info: ProxmoxGuestDetail | undefined;
  let infoKey = "";
  let infoFailure: Failure | undefined;
  let snapshots: { key: string; list?: ProxmoxSnapshot[]; failure?: Failure } = { key: "" };
  let snapName = "";
  /** Guest to select as soon as it is on the list: the one a clone created. */
  let awaited = "";
  /** Forms that led to a plan and did not end well come back as they were left. */
  const drafts = new Map<string, FormValues>();
  let purgeBox: TextRenderable | undefined;
  let commandLine: TextRenderable | undefined;
  let notice = "";
  let job: Job | undefined;
  let plan: { loading: boolean; data?: Plan; failure?: Failure } = { loading: false };
  let upid = "";
  let outcome: Outcome | undefined;
  let since = 0;
  /** What the detail panel shows; a new subject starts at the top. */
  let subject = "";

  let live = false;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let refresher: ReturnType<typeof setInterval> | undefined;
  let detailTimer: ReturnType<typeof setTimeout> | undefined;
  let detailVersion = 0;
  let planVersion = 0;
  const reading = new Set<string>();

  const usable = () => live && !ctx.renderer.isDestroyed;
  const groups = () => guestGroups(views ?? [], filters);
  const rows = () => groups().flatMap((group) => group.rows);
  const guest = () => rows().find((row) => rowKey(row) === guestKey);
  const server = () => views?.find((view) => view.connection.name === serverName);
  /** Snapshots of the selected guest; undefined until they are read. */
  const snapshotList = () => (snapshots.key === guestKey ? snapshots.list : undefined);
  const snapshot = () => snapshotList()?.find((s) => s.name === snapName);
  /** A template does not change, and a guest without a state cannot be asked. */
  const takesSnapshots = (row: GuestRow | undefined) => Boolean(row && !row.template && row.status !== "unknown");
  const many = () => (views?.length ?? 0) > 1;
  const color = (tone: Tone): Theme["text"] => {
    const { theme } = ctx;
    return tone === "ok" ? theme.ok : tone === "warn" ? theme.warn : tone === "error" ? theme.error : tone === "dim" ? theme.textDim : theme.text;
  };
  const actionTitle = (id: GuestAction | "test" | "remove") => tr(`px.a.${id}` as TextKey);
  const isLifecycle = (current: Job): current is LifecycleJob => current.kind === "snapshot" || current.kind === "clone" || current.kind === "erase";
  const guestLabel = (row: GuestRow) => `${clean(row.name) || "-"} (${row.vmid})`;
  const jobTitle = (current: Job) => isLifecycle(current) ? lifecycleTitle(current) : actionTitle(current.kind === "guest" ? current.action : current.kind);
  const jobTarget = (current: Job) => !("row" in current) ? current.name : `${current.kind === "snapshot" ? `${current.name} · ` : ""}${guestLabel(current.row)}`;
  const jobKey = (current: Job) => isLifecycle(current) ? lifecycleKey(current) : current.kind === "guest" ? ACTION_KEYS[current.action] : "x";
  /** Text the person types to confirm: a vmid or a name, for what deletes data or cuts the power. */
  const typed = (current: Job) => isLifecycle(current) ? lifecycleTyped(current) : current.kind === "remove" ? current.name : current.kind === "guest" && current.action === "stop" ? String(current.row.vmid) : undefined;
  const request = (current: Job): CommandRequest => isLifecycle(current) ? lifecycleRequest(current) : current.kind === "guest" ? guestRequest(current.row.connection, current.row.vmid, current.action)
    : { path: ["connection", current.kind], args: [current.name], options: current.kind === "remove" ? { confirm: current.name } : {} };

  /* ------------------------------------------------------------- Pieces */

  const clear = (box: BoxRenderable) => { for (const child of box.getChildren()) child.destroyRecursively(); };

  /** A symbol and its text, which wraps under itself and not under the symbol. Gives back the symbol. */
  function marked(box: BoxRenderable, mark: string, content: string | StyledText, tone: Theme["text"], click?: () => void) {
    const { theme, renderer } = ctx;
    const row = new BoxRenderable(renderer, { flexDirection: "row", flexShrink: 0, columnGap: 1 });
    if (click) row.onMouseDown = (event) => { event.stopPropagation(); click(); };
    const node = new TextRenderable(renderer, { content: mark, fg: tone, bg: theme.surface, flexShrink: 0, selectable: !click });
    row.add(node);
    row.add(new TextRenderable(renderer, { content, fg: tone, bg: theme.surface, wrapMode: "word", flexShrink: 1, flexGrow: 1, minWidth: 0, selectable: !click }));
    box.add(row);
    return node;
  }

  function line(box: BoxRenderable, content: string | StyledText, tone?: Theme["text"], click?: () => void, selected = false) {
    const symbol = typeof content === "string" && !click ? content.match(/^([✗✓→!○…]) (.+)$/su) : null;
    if (symbol) return marked(box, symbol[1]!, symbol[2]!, tone ?? ctx.theme.text);
    const node = new TextRenderable(ctx.renderer, { content, fg: tone ?? ctx.theme.text, flexShrink: 0, wrapMode: "word", selectable: !click, bg: selected ? ctx.theme.surfaceHigh : ctx.theme.surface });
    if (click) node.onMouseDown = (event) => { event.stopPropagation(); click(); };
    box.add(node);
    return node;
  }

  /** Buttons side by side; they wrap when the panel is narrow. */
  function buttons(entries: Array<[string, () => void]>, panel: BoxRenderable = detail) {
    const box = new BoxRenderable(ctx.renderer, { flexDirection: "row", flexWrap: "wrap", columnGap: 2, flexShrink: 0 });
    for (const [label, click] of entries) {
      const node = new TextRenderable(ctx.renderer, { content: label, fg: ctx.theme.accent, bg: ctx.theme.surface, flexShrink: 0, wrapMode: "none", selectable: false });
      node.onMouseDown = (event) => { event.stopPropagation(); click(); };
      box.add(node);
    }
    panel.add(box);
  }

  /** Detail row: dim label in a fixed column; long values wrap under the value, not under the label. */
  function field(label: TextKey, value: string | TextChunk[], tone?: Tone) {
    const { renderer, theme } = ctx;
    const row = new BoxRenderable(renderer, { flexDirection: "row", flexShrink: 0 });
    row.add(new TextRenderable(renderer, { content: fit(tr(label), 15), fg: theme.textDim, bg: theme.surface, flexShrink: 0, selectable: false }));
    const node = new TextRenderable(renderer, { content: typeof value === "string" ? value : new StyledText(value), fg: color(tone), bg: theme.surface, wrapMode: "word", flexShrink: 1, flexGrow: 1, minWidth: 0 });
    row.add(node);
    detail.add(row);
    return node;
  }

  /** Title of a panel in its border; the border drops a title that does not fit, so it is cut here. */
  function title(box: BoxRenderable, width: number, glyph: string, parts: string[]) {
    const mark = icon(glyph);
    const text = `${mark ? `${mark}  ` : ""}${parts.filter(Boolean).join(" · ")}`;
    const room = width - 6;
    box.title = ` ${text.length > room ? fit(text, room) : text} `;
  }

  const bar = (used: number | null, total: number | null, width: number): TextChunk[] => {
    const { theme } = ctx;
    const percent = percentOf(used, total);
    if (percent === undefined) return [fg(theme.textDim)(fit(tr("px.unmeasured"), width + 5))];
    return [...meter(theme, percent, 100, width), fg(theme.text)(` ${String(percent).padStart(3)}%`)];
  };
  const sizes = (used: number | null, total: number | null) => used === null ? (total === null ? "-" : formatBytes(total)) : tr("px.of", { used: formatBytes(used), total: total === null ? "-" : formatBytes(total) });

  /* ------------------------------------------------------------- Layout */

  /** Widths and heights of the panels for the terminal size, in one place. */
  function layout() {
    const { width, height } = ctx.renderer;
    const total = width - 2;
    const wide = width >= WIDE;
    const serverWidth = width < 100 ? 30 : width < WIDE ? 36 : 40;
    const rest = total - serverWidth - 1;
    const storageWidth = wide ? Math.floor(rest * 0.45) : 0;
    const listWidth = Math.max(28, Math.min(60, Math.floor(total * 0.36)));
    const nodes = views?.reduce((sum, view) => sum + view.nodes.length, 0) ?? 0;
    const stores = storageRows(views ?? []).length;
    const wanted = 2 + Math.max(1 + nodes + (wide ? 0 : stores), 2 * (views?.length ?? 1), wide ? 2 * stores : 0, 3);
    const most = height <= 24 ? 8 : height < 32 ? 9 : Math.floor(height * 0.32);
    const topHeight = Math.min(wanted, most);
    // Header, module bar, notice and key bar take five lines.
    const bodyHeight = height - 5 - topHeight;
    const shown = snapshotList();
    // Borders, buttons, two lines for each snapshot and two more for the selected one, or the text of the other states.
    const snapsHeight = Math.max(8, Math.min(bodyHeight - DETAIL_ROWS, 5 + 2 * (shown?.length ?? 0)));
    return { tall: bodyHeight >= TALL, bodyHeight, snapsHeight, wide, serverWidth, storageWidth, summaryWidth: rest - (wide ? storageWidth + 1 : 0), listWidth, detailWidth: total - listWidth - 1, topHeight };
  }

  function look(box: BoxRenderable, tone: Theme["text"], active: boolean) {
    box.borderColor = active ? tone : ctx.theme.border;
    box.titleColor = active ? tone : ctx.theme.textDim;
  }

  /* -------------------------------------------------------------- Paint */

  function statusText(): StyledText {
    const { theme } = ctx;
    const failed = views?.find((view) => view.failure);
    const text = notice || (listFailure ? `✗ ${listFailure}` : !views || views.every((view) => view.loading) && views.length ? tr("px.reading")
      : failed ? `! ${failed.connection.name}: ${failureText(failed.failure!).cause}` : views.length ? tr("px.live", { s: REFRESH_SECONDS }) : "");
    const tone = text.startsWith("✗") ? theme.error : text.startsWith("!") ? theme.warn : text.startsWith("✓") ? theme.ok : text.startsWith("…") ? theme.accent : theme.textDim;
    return t`${fg(tone)(text)}`;
  }

  function paint() {
    if (!usable()) return;
    const size = layout();
    status.visible = mode !== "filter";
    filterRow.visible = mode === "filter";
    status.content = statusText();
    const none = views !== undefined && !views.length;
    top.visible = body.visible = !none;
    empty.visible = none;
    if (none) paintEmpty();
    else {
      top.height = size.topHeight;
      summary.width = size.summaryWidth;
      servers.width = size.serverWidth;
      storage.visible = size.wide;
      if (size.wide) storage.width = size.storageWidth;
      list.width = size.listWidth;
      right.width = detail.width = snaps.width = size.detailWidth;
      const browsing = mode === "browse" || mode === "filter";
      const alone = !size.tall && browsing && focus === "snapshots";
      snaps.visible = alone || (size.tall && focus !== "servers" && guest() !== undefined);
      detail.visible = !alone;
      // A scroll box does not shrink for its neighbor: both heights are given.
      snaps.height = alone ? "100%" : size.snapsHeight;
      detail.height = snaps.visible ? size.bodyHeight - size.snapsHeight : "100%";
      if (snaps.visible) paintSnapshots(size);
      paintSummary(size);
      paintServers(size);
      paintList(size);
      // A field being typed stays where it is; everything else is drawn again.
      if (!editor && detail.visible) paintDetail(size);
    }
    ctx.refreshKeys?.();
  }

  function paintEmpty() {
    const { theme } = ctx;
    clear(empty);
    title(empty, ctx.renderer.width - 2, "peers", [tr("px.empty")]);
    look(empty, theme.accent, true);
    line(empty, listFailure ? `✗ ${listFailure}` : tr("px.none"), listFailure ? theme.error : theme.textStrong);
    line(empty, tr("px.noneBody"), theme.textDim);
    line(empty, " ");
    line(empty, `[a] ${tr("px.a.add")}`, theme.accent, openDialog);
    line(empty, " ");
    line(empty, tr("px.help.title"), theme.textStrong);
    for (const key of ["px.help.1", "px.help.2", "px.help.3"] as const) line(empty, tr(key), theme.textDim);
  }

  function paintSummary({ summaryWidth, storageWidth, wide }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    const dim = fg(theme.textDim);
    clear(summary);
    title(summary, summaryWidth, "health", [tr("px.summary")]);
    look(summary, theme.accent, false);
    const all = views ?? [];
    const n = totalsOf(all);
    const inner = summaryWidth - 5;
    const lxcs = tr("px.lxcs");
    const vms = tr("px.vms");
    const share = Math.max(4, Math.min(24, Math.floor((inner - vms.length - lxcs.length - 4 - `${n.vmsOn}/${n.vms}${n.lxcsOn}/${n.lxcs}`.length - 2) / 2)));
    const strong = (text: string) => bold(fg(theme.textStrong)(text));
    if (!all.some((view) => view.nodes.length)) {
      line(summary, all.some((view) => view.loading) ? tr("px.reading") : tr("px.noNodes"), all.some((view) => view.loading) ? theme.accent : theme.textDim);
    } else {
      const count = (label: string, on: number, total: number) => [dim(`${label} `), ...meter(theme, on, total, share, theme.ok), strong(` ${on}/${total}`)];
      line(summary, new StyledText([...count(vms, n.vmsOn, n.vms), dim("  "), ...count(lxcs, n.lxcsOn, n.lxcs)]));
      const labels = all.flatMap((view) => view.nodes.map((node) => ({ node, label: many() ? `${view.connection.name}/${node.name}` : node.name })));
      const width = Math.min(Math.floor(inner / 3), Math.max(...labels.map(({ label }) => label.length)));
      const cells = Math.max(4, Math.min(24, Math.floor((inner - width - 21) / 2)));
      for (const { node, label } of labels) {
        const name = fg(theme.textStrong)(fit(clean(label), width));
        if (node.status !== "online") line(summary, new StyledText([name, fg(theme.error)(`  ${node.status === "offline" ? tr("px.offline") : `? ${tr("px.state.unknown")}`}`)]));
        else line(summary, new StyledText([name, dim("  CPU "), ...bar(node.cpu, 1, cells), dim(" RAM "), ...bar(node.memUsedBytes, node.memTotalBytes, cells)]));
      }
    }
    const target = wide ? storage : summary;
    if (wide) {
      clear(storage);
      title(storage, storageWidth, "volumes", [tr("px.storage")]);
      look(storage, theme.accent, false);
    }
    const stores = storageRows(all);
    const room = (wide ? storageWidth : summaryWidth) - 5;
    const names = stores.map((s) => clean(many() ? `${s.connection}/${s.name}` : s.name) + (s.shared ? "" : ` ${clean(s.node)}`));
    const width = Math.min(Math.floor(room * 0.45), Math.max(0, ...names.map((name) => name.length)));
    const cells = Math.max(5, Math.min(24, room - width - 2 - 5));
    stores.forEach((s, i) => {
      const name = fg(theme.textStrong)(fit(names[i]!, width));
      const use = s.active ? bar(s.usedBytes, s.totalBytes, cells) : [fg(theme.error)(tr("px.inactive"))];
      line(target, new StyledText([name, dim("  "), ...use]));
      if (wide) line(target, fit(`  ${[s.active ? sizes(s.usedBytes, s.totalBytes) : "", s.type, s.shared ? tr("px.shared") : "", s.content.join(", ")].filter(Boolean).join(" · ")}`, room), theme.textDim);
    });
    if (wide && !stores.length) line(storage, all.some((view) => view.loading) ? tr("px.reading") : tr("px.noStorage"), theme.textDim);
  }

  function paintServers({ serverWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    clear(servers);
    title(servers, serverWidth, "peers", ["c", tr("px.connections"), String(views?.length ?? "…")]);
    look(servers, theme.accent, focus === "servers" && (mode === "browse" || mode === "filter"));
    const inner = serverWidth - 5;
    for (const view of views ?? []) {
      const { connection } = view;
      const active = connection.name === serverName;
      const lit = active && focus === "servers";
      const state = connectionState(view);
      const label = `${state.symbol} ${state.word}`;
      const under = connection.warning ? fg(theme.warn)(fit(tr("px.c.tls"), inner - 2)) : fg(theme.textDim)(fit(clean(connection.mode === "local" ? tr("px.c.local") : connection.url!.replace("https://", "")), inner - 2));
      const node = line(servers, new StyledText([
        fg(active ? theme.accent : theme.border)(active ? "▌ " : "  "), bold(fg(lit ? theme.accent : theme.textStrong)(fit(connection.name, inner - 3 - label.length))), fg(color(state.tone))(` ${label}`),
        fg(active ? theme.accent : theme.border)(active ? "\n▌ " : "\n  "), under,
      ]), undefined, () => pickServer(connection.name), lit);
      if (active) servers.scrollChildIntoView(node);
    }
    if (listFailure) line(servers, `✗ ${listFailure}`, theme.error);
  }

  function paintList({ listWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    clear(list);
    const shown = groups();
    const total = views?.reduce((sum, view) => sum + view.guests.length, 0) ?? 0;
    const count = shown.reduce((sum, group) => sum + group.rows.length, 0);
    const filterParts = [filters.text ? `/${clean(filters.text)}` : "", filters.type ? tr(`px.type.${filters.type}`) : "", filters.status ? tr(`px.state.${filters.status}`) : ""].filter(Boolean);
    // A filter takes the place of the name of the list, which would not fit beside it.
    title(list, listWidth, "vm", ["g", filterParts.length ? "" : tr("px.guests"), `${count}/${total}`, ...filterParts]);
    look(list, theme.accent, focus === "guests" && (mode === "browse" || mode === "filter"));
    const loading = views === undefined || views.some((view) => view.loading);
    if (!total && loading) line(list, tr("px.reading"), theme.accent);
    else if (!total) line(list, tr("px.noGuests"), theme.textDim);
    else if (!count) line(list, tr("px.noMatch"), theme.textDim);
    const inner = listWidth - 5;
    if (total) for (const group of shown) {
      const name = clean(many() ? `${group.connection} · ${group.node}` : group.node);
      line(list, new StyledText([bold(fg(theme.textStrong)(name)), ...(group.offline ? [fg(theme.textDim)(" · "), fg(theme.error)(tr("px.offline"))] : [fg(theme.textDim)(` · ${group.running}/${group.total}`)])]));
      for (const row of group.rows) {
        const key = rowKey(row);
        const active = key === guestKey;
        const lit = active && focus === "guests";
        const state = guestState(row);
        const label = `${state.symbol} ${state.word}`;
        const use = row.status === "running" ? [row.cpu === null ? "" : `CPU ${percentOf(row.cpu, 1)}%`, row.memUsedBytes === null ? "" : formatBytes(row.memUsedBytes)] : [row.memTotalBytes === null ? "" : formatBytes(row.memTotalBytes)];
        // A narrow list drops the last measures instead of cutting a number in half; the detail has them all.
        const under = use.filter(Boolean).reduce((text, part) => (`${text} · ${part}`.length <= inner - 2 ? `${text} · ${part}` : text), `${tr(`px.type.${row.type}`)} ${row.vmid}`);
        const mark = fg(active ? theme.accent : theme.border)(active ? "▌ " : "  ");
        const node = line(list, new StyledText([
          mark, bold(fg(lit ? theme.accent : theme.textStrong)(fit(clean(row.name) || "-", inner - 3 - label.length))), fg(color(state.tone))(` ${label}`),
          fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(under, inner - 2)),
        ]), undefined, () => pickGuest(key), lit);
        if (active) list.scrollChildIntoView(node);
      }
    }
  }

  /** Text cut in lines of at most `width`, at the spaces. */
  function wrapped(text: string, width: number): string[] {
    const lines = [""];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const last = lines[lines.length - 1]!;
      if (!last) lines[lines.length - 1] = word;
      else if (last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines.flatMap((text) => text.match(new RegExp(`.{1,${width}}`, "gu")) ?? [""]);
  }

  const dateText = (iso: string | null | undefined) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : tr("px.sn.noDate"));

  function paintSnapshots({ detailWidth }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    const row = guest();
    const found = snapshotList();
    const failure = snapshots.key === guestKey ? snapshots.failure : undefined;
    const active = focus === "snapshots" && (mode === "browse" || mode === "filter");
    clear(snaps);
    title(snaps, detailWidth, "images", [LIFECYCLE_KEYS.panel, tr("px.sn.title"), found && !row?.template ? String(found.length) : "", focus === "snapshots" && row ? clean(row.name) : ""]);
    look(snaps, theme.accent, active);
    if (!row) return void line(snaps, tr("px.pick"), theme.textDim);
    if (row.template) return void line(snaps, tr("px.sn.template"), theme.textDim);
    if (row.status === "unknown") return void line(snaps, tr("px.sn.noState"), theme.textDim);
    const chosen = snapshot();
    const { create, rollback, remove, panel } = LIFECYCLE_KEYS;
    buttons([
      [`[${create}] ${tr("px.a.snap.create")}`, openSnapshotForm],
      // Without the focus, b and d belong to nothing or to the guest: the panel only offers to open.
      ...(!chosen ? [] : focus === "snapshots" ? [
        [`[${rollback}] ${tr("px.sn.back")}`, () => beginSnapshot("rollback")], [`[${remove}] ${tr("px.sn.delete")}`, () => beginSnapshot("remove")],
      ] as Array<[string, () => void]> : [[`[${panel}] ${tr("px.sn.open")}`, () => pickSnapshot(snapName)]] as Array<[string, () => void]>),
    ], snaps);
    if (failure) {
      line(snaps, `✗ ${tr("px.c.failed")}`, theme.error);
      return paintFailure(failure, snaps);
    }
    if (!found) return void line(snaps, tr("px.sn.reading"), theme.accent);
    if (!found.length) {
      line(snaps, tr("px.sn.none"), theme.textStrong);
      return void line(snaps, tr("px.sn.noneBody"), theme.textDim);
    }
    const inner = detailWidth - 5;
    for (const item of found) {
      const picked = item.name === snapName;
      const lit = picked && focus === "snapshots";
      const right = item.vmstate ? ` ${tr("px.sn.withMemory")}` : "";
      const mark = fg(picked ? theme.accent : theme.border)(picked ? "▌ " : "  ");
      const about = `${dateText(item.createdAt)}${item.description ? ` · ${clean(item.description).replace(/\s+/g, " ")}` : ""}`;
      // The selected one shows the whole description and where it came from.
      const under = lit ? [...wrapped(about, inner - 2), ...(item.parent ? wrapped(tr("px.sn.parent", { name: clean(item.parent) }), inner - 2) : [])] : [about];
      const node = line(snaps, new StyledText([
        mark, bold(fg(lit ? theme.accent : theme.textStrong)(fit(clean(item.name), inner - 2 - right.length))), fg(theme.text)(right),
        ...under.flatMap((text) => [fg(theme.textDim)("\n"), mark, fg(theme.textDim)(fit(text, inner - 2))]),
      ]), undefined, () => pickSnapshot(item.name), lit);
      if (picked) snaps.scrollChildIntoView(node);
    }
  }

  function paintDetail({ detailWidth, tall }: ReturnType<typeof layout>) {
    const { theme } = ctx;
    clear(detail);
    progressLine = mismatch = purgeBox = commandLine = undefined;
    const working = job && mode !== "browse" && mode !== "filter" ? job : undefined;
    const now = working ? `${mode === "type" ? "plan" : mode}:${jobTitle(working)}:${jobTarget(working)}` : focus === "servers" ? `server:${serverName}` : `guest:${guestKey}`;
    if (now !== subject) detail.scrollTop = 0;
    subject = now;
    if (working) {
      const failed = mode === "result" && outcome?.ok === false;
      const tone = mode === "running" ? theme.accent : mode === "result" ? (failed ? theme.error : theme.ok) : theme.warn;
      const [glyph, name] = mode === "running" ? ["update", "px.progress"] as const : mode === "result" ? [failed ? "error" : "ok", "px.result"] as const : ["plan", "px.plan"] as const;
      title(detail, detailWidth, glyph, [tr(name), jobTitle(working), jobTarget(working)]);
      look(detail, tone, true);
      if (mode === "running") paintProgress(working);
      else if (mode === "result") paintResult(working);
      else paintPlan(working);
      return;
    }
    const row = guest();
    title(detail, detailWidth, "details", [tr("px.details"), focus === "servers" ? serverName : row ? clean(row.name) : ""]);
    look(detail, theme.accent, false);
    if (focus === "servers") paintServerDetail();
    else if (row) paintGuestDetail(row, detailWidth, tall);
    else line(detail, views === undefined || views.some((view) => view.loading) ? tr("px.reading") : tr("px.pick"), theme.textDim);
  }

  function paintServerDetail() {
    const { theme } = ctx;
    const view = server();
    if (!view) return void line(detail, tr("px.reading"), theme.accent);
    const { connection, failure } = view;
    const state = connectionState(view);
    buttons([[`[t] ${tr("px.a.test")}`, () => begin({ kind: "test", name: connection.name })], [`[x] ${tr("px.a.remove")}`, () => begin({ kind: "remove", name: connection.name })], [`[a] ${tr("px.a.add")}`, openDialog]]);
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    if (failure) paintFailure(failure);
    field("px.d.address", connection.url ?? tr("px.c.local"));
    if (connection.tokenId) field("px.d.token", clean(connection.tokenId));
    if (connection.warning) line(detail, `! ${tr("px.c.tlsHint")}`, theme.warn);
    if (connection.version) field("px.d.version", clean(connection.version));
    field("px.d.tested", connection.testedAt ? connection.testedAt.slice(0, 16).replace("T", " ") + " UTC" : tr("px.d.never"), connection.testedAt ? undefined : "dim");
    const n = totalsOf([view]);
    if (view.nodes.length) {
      field("px.d.nodes", `${n.nodesOn}/${n.nodes}`);
      field("px.vms", `${n.vmsOn}/${n.vms}`);
      field("px.lxcs", `${n.lxcsOn}/${n.lxcs}`);
    }
  }

  function paintFailure(failure: Failure, panel: BoxRenderable = detail) {
    const { theme } = ctx;
    const { cause, fix } = failureText(failure);
    line(panel, cause, theme.error);
    if (fix) line(panel, `→ ${fix}`, theme.text);
    // The message of the server says the rest: the UPID, the address, the path.
    if (cause !== failure.message) line(panel, failure.message, theme.textDim);
  }

  function paintGuestDetail(row: GuestRow, width: number, tall: boolean) {
    const { theme } = ctx;
    const more = infoKey === rowKey(row) ? info : undefined;
    const state = guestState(row);
    const actions = guestActions(row);
    if (!actions.length) line(detail, tr(row.template ? "px.noActionsTemplate" : "px.noActions"), row.template ? theme.textDim : theme.warn);
    const count = snapshotList()?.length;
    if (row.status !== "unknown") {
      buttons([
        ...actions.map((action): [string, () => void] => [`[${ACTION_KEYS[action]}] ${actionTitle(action)}`, () => begin({ kind: "guest", action, row })]),
        // In a tall terminal the panel itself is on the screen.
        ...(tall || row.template ? [] : [[`[${LIFECYCLE_KEYS.panel}] ${tr("px.sn.title")}${count === undefined ? "" : ` ${count}`}`, () => pickSnapshot(snapName)] as [string, () => void]]),
        [`[${LIFECYCLE_KEYS.clone}] ${tr("px.a.clone")}`, openCloneForm],
        [`[${LIFECYCLE_KEYS.erase}] ${tr("px.a.erase")}`, () => begin({ kind: "erase", row, purge: false })],
      ]);
    }
    field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
    const cells = Math.max(6, Math.min(24, width - 48));
    const cores = more?.cores ?? row.cores;
    const cpu = percentOf(row.cpu, 1);
    if (row.status === "running" && cpu !== undefined) field("CPU" as TextKey, [...meter(theme, cpu, 100, cells), fg(theme.text)(` ${cores === null ? `${cpu}%` : tr("px.cores", { p: cpu, n: cores })}`)]);
    else if (cores !== null) field("CPU" as TextKey, tr("px.coresOnly", { n: cores }));
    const memory = percentOf(row.memUsedBytes, row.memTotalBytes);
    if (row.status === "running" && memory !== undefined) field("px.d.memory", [...meter(theme, memory, 100, cells), fg(theme.text)(` ${sizes(row.memUsedBytes, row.memTotalBytes)}`)]);
    else field("px.d.memory", sizes(null, row.memTotalBytes));
    if (more) {
      const disks = more.disks.filter((disk) => !disk.cdrom);
      disks.forEach((disk, i) => field(i ? " " as TextKey : "px.d.disks", [disk.id, clean(disk.source), disk.sizeBytes === null ? "" : formatBytes(disk.sizeBytes), disk.mountPoint ?? ""].filter(Boolean).join("  ")));
      more.networks.forEach((net, i) => field(i ? " " as TextKey : "px.d.networks", [net.id, net.bridge ?? "", net.vlan === null ? "" : `VLAN ${net.vlan}`, net.ip ?? net.ip6 ?? "", net.mac ?? ""].filter(Boolean).map(clean).join("  ")));
    } else if (infoFailure && infoKey === rowKey(row)) paintFailure(infoFailure);
    else if (row.status !== "unknown") line(detail, tr("px.readingGuest"), theme.accent);
    // Proxmox measures the use of the disk only in containers.
    if (row.type === "lxc" && row.diskUsedBytes !== null) field("px.d.disk", sizes(row.diskUsedBytes, row.diskTotalBytes));
    field("px.d.type", `${tr(`px.type.${row.type}`)} ${row.vmid}`);
    field("px.d.node", clean(many() ? `${row.connection} · ${row.node}` : row.node));
    if (more && osLabel(more.os)) field("px.d.system", osLabel(more.os)!);
    if (row.uptimeSeconds) field("px.d.uptime", formatDuration(row.uptimeSeconds));
    if (more) field("px.d.boot", tr(more.onBoot ? "px.yes" : "px.no"));
    if (row.tags.length) field("px.d.tags", row.tags.map(clean).join(", "));
    if (more?.description) field("px.d.notes", clean(more.description).trim());
  }

  function paintPlan(current: Job) {
    const { theme } = ctx;
    if (plan.loading) {
      line(detail, tr("px.planning"), theme.accent);
      buttons([[tr("px.b.cancel"), cancel]]);
      return;
    }
    if (plan.failure) {
      line(detail, tr("px.refused"), theme.error);
      paintFailure(plan.failure);
      buttons([[tr("px.b.cancel"), cancel]]);
      return;
    }
    if (plan.data?.noop) {
      line(detail, tr("px.planNoop"), theme.ok);
      buttons([[tr("px.b.back"), cancel]]);
      return;
    }
    const about = isLifecycle(current) ? aboutText(current, plan.data?.warning) : tr(`px.about.${current.kind === "guest" ? current.action : "remove"}` as TextKey);
    line(detail, about, typed(current) === undefined ? theme.text : theme.warn);
    // The confirmation comes first: in a short terminal the details are the part that scrolls.
    const value = typed(current);
    if (value === undefined) {
      line(detail, tr("px.planHint", { key: jobKey(current) }), theme.warn);
      buttons([[tr("px.b.confirm", { key: jobKey(current) }), () => void perform()], [tr("px.b.cancel"), cancel]]);
      return paintPlanDetails(current);
    }
    line(detail, tr(current.kind === "remove" || current.kind === "snapshot" ? "px.typeName" : "px.typeId", { value }), theme.warn);
    const input = new InputRenderable(ctx.renderer, { backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong, maxLength: 64 });
    input.on(InputRenderableEvents.ENTER, confirmTyped);
    // The field has the keyboard: Tab does not reach the screen on its own.
    // The page keys scroll the plan, which can be longer than a short terminal.
    input.onKeyDown = (key) => {
      if (key.name === "tab" && current.kind === "erase") { key.preventDefault(); togglePurge(); }
      if (key.name === "pageup" || key.name === "pagedown") { key.preventDefault(); detail.scrollBy((key.name === "pageup" ? -1 : 1) * Math.max(1, detail.height - 3)); }
    };
    detail.add(input);
    editor = input;
    // The key that opened the field still reaches the focused renderable in the same event.
    queueMicrotask(() => { if (live && editor === input && !input.isDestroyed) input.focus(); });
    mismatch = line(detail, " ", theme.error);
    buttons([[tr("px.b.enter"), confirmTyped], [tr("px.b.cancel"), cancel]]);
    if (current.kind === "erase") purgeBox = marked(detail, purgeMark(current), tr("px.rm.purge"), theme.accent, togglePurge);
    paintPlanDetails(current);
  }

  const purgeMark = (current: LifecycleJob & { kind: "erase" }) => `[Tab] ${current.purge ? "■" : "□"}`;

  /** Changes the option in place: drawing the panel again would lose what was typed. */
  function togglePurge() {
    if (mode !== "type" || job?.kind !== "erase") return;
    job.purge = !job.purge;
    if (purgeBox) purgeBox.content = purgeMark(job);
    if (commandLine) commandLine.content = commandText(request(job));
  }

  /** What the plan is about to do, under its confirmation. */
  function paintPlanDetails(current: Job) {
    const { theme } = ctx;
    line(detail, tr("px.planHead"), theme.textDim);
    if (plan.data) {
      const { node, status: before, method, path, connection } = plan.data;
      const state = guestState({ status: before, template: false });
      if (current.kind === "clone") {
        const { newid, target, storage } = plan.data;
        field("px.d.newGuest", `${tr(`px.type.${current.row.type}`)} ${newid} · ${clean(current.values.name)}`);
        field("px.cl.mode", tr(`px.cl.${current.values.mode}`));
        field("px.d.node", clean(target ?? node));
        field("px.cl.storage", storage ? clean(storage) : tr("px.cl.sameStorage"));
      } else if (current.kind === "snapshot" && current.action === "create") {
        field("px.d.description", clean(plan.data.description ?? "") || "-");
        if (current.row.type === "vm") field("px.d.memory", tr(plan.data.vmstate ? "px.sn.kept" : "px.sn.notKept"));
      }
      plan.data.disks?.forEach((disk, i) => field(i ? " " as TextKey : "px.d.disks", [disk.id, clean(disk.source), disk.sizeBytes === null ? "" : formatBytes(disk.sizeBytes)].filter(Boolean).join("  ")));
      field("px.d.target", `${jobTarget(current)} · ${clean(connection)} · ${clean(node)}`);
      field("px.d.state", `${state.symbol} ${state.word}`, state.tone);
      field("px.d.request", `${method} ${path}`);
    }
    commandLine = field("px.d.command", commandText(request(current)));
  }

  const elapsed = () => tr("px.elapsed", { s: Math.floor((Date.now() - since) / 1000) });
  const steps = (current: Job): TextKey[] => {
    if (current.kind === "test" || current.kind === "remove") return [current.kind === "test" ? "px.step.test" : "px.step.remove"];
    // What is deleted has nothing to be read again.
    if (current.kind === "erase" || (current.kind === "snapshot" && current.action === "remove")) return ["px.step.request", "px.step.task"];
    return ["px.step.request", "px.step.task", current.kind === "clone" ? "px.step.guest" : current.kind === "snapshot" && current.action === "create" ? "px.step.snapshot" : "px.step.state"];
  };

  function tick() {
    if (!usable() || mode !== "running" || !job || !progressLine || progressLine.isDestroyed) return;
    const { theme } = ctx;
    const total = steps(job).length;
    const done = upid ? 1 : 0;
    progressLine.content = new StyledText([...meter(theme, done, total, 18, theme.accent), fg(theme.textStrong)(` ${done}/${total}`), fg(theme.textDim)(`  ${elapsed()}`)]);
  }

  function paintProgress(current: Job) {
    const { theme } = ctx;
    progressLine = line(detail, "");
    tick();
    const done = upid ? 1 : 0;
    steps(current).forEach((step, i) => line(detail, t`${fg(i < done ? theme.ok : i === done ? theme.accent : theme.textDim)(i < done ? "✓" : i === done ? "…" : "○")} ${fg(i <= done ? theme.text : theme.textDim)(tr(step))}`));
    if (upid) field("px.d.task", upid);
    line(detail, tr("px.progressHint"), theme.textDim);
  }

  function paintResult(current: Job) {
    const { theme } = ctx;
    if (!outcome) return;
    const { ok } = outcome;
    marked(detail, ok ? "✓" : "✗", t`${bold(fg(ok ? theme.ok : theme.error)(jobTitle(current)))}${fg(theme.textDim)(` · ${jobTarget(current)} · ${tr(ok ? "px.done" : "px.failed")}`)}`, ok ? theme.ok : theme.error);
    if (!outcome.ok) paintFailure(outcome.failure);
    else if (current.kind !== "test" && current.kind !== "remove") {
      const result = outcome.data as Pick<GuestActionResult, "upid" | "exitStatus"> & { plan: Plan; status?: GuestStatus; snapshot?: ProxmoxSnapshot | null; guest?: CloneResult["guest"]; log?: string };
      if (result.guest) {
        const { vmid, name, type, node, status } = result.guest;
        const state = guestState({ status, template: false });
        field("px.d.newGuest", [fg(theme.textStrong)(`${tr(`px.type.${type}`)} ${vmid} · ${clean(name)} · ${clean(node)}`), fg(color(state.tone))(`  ${state.symbol} ${state.word}`)]);
      }
      if (current.kind === "snapshot") field("px.d.snapshot", clean(current.name));
      if (result.snapshot) field("px.d.date", dateText(result.snapshot.createdAt));
      if (current.kind === "erase") field("px.d.erased", [guestLabel(current.row), ...(result.plan.disks ?? []).map((disk) => clean(disk.source))].join(", "));
      if (result.status) {
        const [before, after] = [guestState({ status: result.plan.status, template: false }), guestState({ status: result.status, template: false })];
        field("px.d.state", [fg(color(before.tone))(`${before.symbol} ${before.word}`), fg(theme.textDim)(" → "), fg(color(after.tone))(`${after.symbol} ${after.word}`)]);
      }
      field("px.d.task", result.exitStatus ? clean(result.exitStatus) : tr("px.unchanged"), result.exitStatus?.startsWith("WARN") ? "warn" : "ok");
      if (result.upid) field("UPID" as TextKey, clean(result.upid));
      if (result.log) field("px.d.log", result.log, "dim");
    } else if (current.kind === "test") {
      const result = outcome.data as { version: string; nodes: number };
      field("px.d.version", clean(result.version));
      field("px.d.nodes", String(result.nodes));
    } else {
      const result = outcome.data as { log?: string };
      if (result.log) field("px.d.log", result.log, "dim");
    }
    buttons([[tr("px.b.back"), back]]);
  }

  /* --------------------------------------------------------------- Data */

  /** Keeps the selection on something that is on the list. */
  function settle() {
    const all = views ?? [];
    if (!all.some((view) => view.connection.name === serverName)) serverName = all[0]?.connection.name ?? "";
    const shown = rows();
    if (awaited && shown.some((row) => rowKey(row) === awaited)) {
      guestKey = awaited;
      awaited = "";
    }
    if (!shown.some((row) => rowKey(row) === guestKey)) guestKey = shown[0] ? rowKey(shown[0]) : "";
  }

  /** Reads the connections and then each server; a server still being read is not asked again. */
  function load() {
    try {
      const previous = views ?? [];
      views = connectionsOf().map((connection) => {
        const old = previous.find((view) => view.connection.name === connection.name && view.connection.createdAt === connection.createdAt);
        return old ? { ...old, connection } : emptyView(connection);
      });
      listFailure = "";
    } catch (e) {
      views ??= [];
      listFailure = failureOf(e).message;
    }
    settle();
    paint();
    for (const { connection } of views) {
      const id = `${connection.name} ${connection.createdAt}`;
      if (reading.has(id)) continue;
      reading.add(id);
      void readView(connection).then((view) => {
        reading.delete(id);
        const index = views?.findIndex((v) => v.connection.name === connection.name && v.connection.createdAt === connection.createdAt) ?? -1;
        if (index < 0) return;
        // The connection of the screen may be newer than the one this read started with (a test in between).
        views![index] = { ...view, connection: views![index]!.connection };
        settle();
        readInfo();
        paint();
      });
    }
  }

  /** Reads disks, networks, system and snapshots of the selected guest, after a short pause. One read does not wait for the other. */
  function readInfo() {
    if (detailTimer) clearTimeout(detailTimer);
    detailTimer = undefined;
    const version = ++detailVersion;
    const row = guest();
    if (!live || !row || row.status === "unknown") return;
    const key = rowKey(row);
    detailTimer = setTimeout(() => {
      if (!row.template) {
        void readSnapshots(row.connection, row.vmid).then((found) => ({ key, list: found }), (e: unknown) => ({ key, failure: failureOf(e) })).then((next) => {
          if (version !== detailVersion) return;
          snapshots = next;
          const names = snapshotList()?.map((s) => s.name) ?? [];
          if (!names.includes(snapName)) snapName = names[0] ?? "";
          paint();
        });
      }
      void readGuest(row.connection, row.vmid).then((value) => {
        if (version !== detailVersion) return;
        info = value;
        infoFailure = undefined;
      }, (e: unknown) => {
        if (version !== detailVersion) return;
        info = undefined;
        infoFailure = failureOf(e);
      }).then(() => {
        if (version !== detailVersion) return;
        infoKey = key;
        if (mode === "browse" || mode === "filter") paint();
      });
    }, DETAIL_DELAY_MS);
    detailTimer.unref?.();
  }

  /* ------------------------------------------------------------ Actions */

  function pickGuest(key: string) {
    if (mode === "running") return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = "guests";
    notice = "";
    const changed = key !== guestKey;
    guestKey = key;
    if (changed) awaited = "";
    if (changed || infoKey !== key) readInfo();
    paint();
  }

  /** Gives the focus to the snapshots of the selected guest. */
  function pickSnapshot(name: string) {
    if (mode === "running" || !guest()) return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = "snapshots";
    notice = "";
    snapName = name;
    paint();
  }

  function pickServer(name: string) {
    if (mode === "running") return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    focus = "servers";
    notice = "";
    serverName = name;
    paint();
  }

  function leaveEditor() {
    editor?.blur();
    editor = undefined;
  }

  const jobFailure = (current: Job, e: unknown) => (isLifecycle(current) ? lifecycleFailure(current, failureOf(e)) : failureOf(e));

  function begin(next: Job) {
    if (mode === "running") return;
    leaveEditor();
    job = next;
    notice = "";
    outcome = undefined;
    // The test only reads the server: it needs no plan.
    if (next.kind === "test") return void perform();
    mode = "plan";
    plan = { loading: true };
    const version = ++planVersion;
    paint();
    const { path, args, options } = request(next);
    void runProxmox({ path, args, options: { ...options, "dry-run": true } }).then((result) => {
      if (version !== planVersion) return;
      const data = (result.data as { plan?: Plan }).plan;
      plan = { loading: false, data };
      // The id on the plan is the one that is used, even if a lower one becomes free.
      if (next.kind === "clone" && data?.newid) next.values.newid = String(data.newid);
    }, (e: unknown) => {
      if (version !== planVersion) return;
      plan = { loading: false, failure: jobFailure(next, e) };
    }).then(() => {
      if (version !== planVersion || mode !== "plan") return;
      if (!plan.failure && !plan.data?.noop && typed(next) !== undefined) mode = "type";
      paint();
    });
  }

  function cancel() {
    ++planVersion;
    leaveEditor();
    // Leaving a refused or empty plan cancels nothing.
    if (!plan.failure && !plan.data?.noop) notice = tr("px.cancelled");
    mode = "browse";
    paint();
  }

  function confirmTyped() {
    if (mode !== "type" || !editor || !job) return;
    const value = typed(job)!;
    if (editor.value.trim() !== value) {
      if (mismatch) mismatch.content = tr("px.mismatch", { value });
      return;
    }
    void perform();
  }

  async function perform() {
    if (!job || mode === "running" || plan.loading) return;
    if (job.kind !== "test" && (plan.failure || plan.data?.noop)) return;
    const current = job;
    leaveEditor();
    mode = "running";
    upid = "";
    since = Date.now();
    paint();
    try {
      const result = await runProxmox(request(current), {
        onProgress: (text) => {
          upid = text.match(/UPID:\S+/)?.[0] ?? upid;
          paint();
        },
      });
      outcome = { ok: true, data: result.data };
      if (current.kind === "clone") {
        const { guest: created } = result.data as CloneResult;
        awaited = rowKey({ connection: current.row.connection, vmid: created.vmid });
        focus = "guests";
      }
      if (current.kind === "snapshot" && current.action === "create") snapName = current.name;
      if (isLifecycle(current)) drafts.delete(draftKey(current.kind, current.row));
    } catch (e) {
      outcome = { ok: false, failure: jobFailure(current, e) };
    }
    mode = "result";
    if (live) load();
  }

  function back() {
    mode = "browse";
    notice = "";
    readInfo();
    paint();
  }

  /** Error of the command as the field that has to change and what is wrong with it. */
  function refusal(failure: Failure, secret: string): { field: ServerField; message: string } {
    if (failure.kind === "exists") return { field: "name", message: tr("px.e.nameTaken") };
    if (failure.kind === "not_found") return { field: "mode", message: tr("px.e.local") };
    switch (failure.field) {
      case "name": return { field: "name", message: tr("px.e.name") };
      case "url": return { field: "url", message: tr("px.e.url") };
      case "token-id": return { field: "tokenId", message: tr("px.e.tokenId") };
      case "secret": return { field: "secret", message: tr(secret ? "px.e.secret" : "px.e.secretMissing") };
      default: return { field: "name", message: failure.message };
    }
  }

  async function addServer(value: NewServer) {
    const options = value.mode === "local" ? { local: true } : {
      url: value.url, "token-id": value.tokenId,
      ...(value.secret ? { "token-stdin": true } : {}), ...(value.insecure ? { insecure: true } : {}),
    };
    try {
      await runProxmox({ path: ["connection", "add"], args: [value.name], options }, value.mode === "api" && value.secret ? { secret: value.secret } : {});
    } catch (e) {
      return refusal(failureOf(e), value.secret);
    }
    if (connectionExists(value.name)) serverName = value.name;
    notice = tr("px.added", { name: value.name });
    load();
    return undefined;
  }

  function openDialog() {
    if (dialog || mode === "running") return;
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    paint();
    dialog = proxmoxServerDialog(ctx.renderer, ctx.theme, addServer, () => { dialog = undefined; });
  }

  const draftKey = (kind: LifecycleJob["kind"], row: GuestRow) => `${kind} ${rowKey(row)}`;

  /** Clears the way for a form over the screen. */
  function beforeForm() {
    leaveEditor();
    closeFilter();
    mode = "browse";
    notice = "";
    paint();
  }

  function openSnapshotForm() {
    const row = guest();
    if (dialog || mode === "running" || !row || !takesSnapshots(row)) return;
    beforeForm();
    const draft = draftKey("snapshot", row);
    dialog = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.createOf", { name: guestLabel(row) }), fields: snapshotFields(row), initial: drafts.get(draft) }, (values) => {
      const problem = checkSnapshot(values, snapshotList()?.map((s) => s.name) ?? []);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "snapshot", action: "create", row, name: values.name!, description: values.description, vmstate: values.vmstate === "yes" });
      return undefined;
    }, () => { dialog = undefined; });
  }

  function openCloneForm() {
    const row = guest();
    if (dialog || mode === "running" || !row || row.status === "unknown") return;
    beforeForm();
    const draft = draftKey("clone", row);
    const initial = drafts.get(draft) ?? { mode: row.template ? "linked" : "full" };
    const view = views?.find((v) => v.connection.name === row.connection);
    let idHelp: TextKey = "px.cl.idReading";
    const form = proxmoxForm(ctx.renderer, ctx.theme, { title: tr("px.f.cloneOf", { name: guestLabel(row) }), fields: cloneFields(row, view, () => tr(idHelp)), initial }, (values) => {
      const problem = checkClone(values, view?.guests.map((g) => g.vmid) ?? []);
      if (problem) return problem;
      drafts.set(draft, values);
      begin({ kind: "clone", row, values: cloneValues(values) });
      return undefined;
    }, () => { dialog = undefined; });
    dialog = form;
    // The next free id comes from the plan of the same command, which asks for a name and writes nothing.
    void runProxmox({ path: ["guest", "clone"], args: [String(row.vmid)], options: { connection: row.connection, name: "clone", "dry-run": true } }).then((result) => {
      idHelp = "px.cl.idHelp";
      form.fill("newid", String((result.data as { plan: Plan }).plan.newid ?? ""));
    }, () => {
      idHelp = "px.cl.idFailed";
      form.fill("newid", "");
    });
  }

  function beginSnapshot(action: "rollback" | "remove") {
    const row = guest();
    const chosen = snapshot();
    if (row && chosen) begin({ kind: "snapshot", action, row, name: chosen.name });
  }

  function openFilter() {
    mode = "filter";
    focus = "guests";
    notice = "";
    filterInput.value = filters.text;
    paint();
    queueMicrotask(() => { if (live && mode === "filter" && !filterInput.isDestroyed) filterInput.focus(); });
  }

  function closeFilter(clearText = false) {
    if (mode !== "filter" && !clearText) return;
    filterInput.blur();
    mode = "browse";
    if (clearText) filters.text = "";
  }

  function filtered() {
    const before = guestKey;
    settle();
    if (guestKey !== before) readInfo();
    paint();
  }

  /** Next value of a filter: none, each one in order, none again. */
  const cycle = <T>(values: readonly T[], current: T | undefined): T | undefined => values[current === undefined ? 0 : values.indexOf(current) + 1];

  function move(delta: number) {
    const keys = focus === "servers" ? (views ?? []).map((view) => view.connection.name) : focus === "snapshots" ? (snapshotList() ?? []).map((s) => s.name) : rows().map(rowKey);
    const at = keys.indexOf(focus === "servers" ? serverName : focus === "snapshots" ? snapName : guestKey);
    const next = keys[Math.max(0, Math.min(keys.length - 1, at + delta))];
    if (next === undefined) return;
    if (focus === "servers") pickServer(next); else if (focus === "snapshots") pickSnapshot(next); else pickGuest(next);
  }

  const hint = (key: string, action: TextKey, press?: string): ScreenKey => ({ key, action: tr(action), ...(press ? { press } : {}) });

  return {
    id: "proxmox",
    get title() { return tr("tab.proxmox"); },
    get description() { return tr("sub.proxmox"); },
    get keys(): ScreenKey[] {
      const esc = hint("Esc", "px.key.cancel", "escape");
      if (mode === "running") return [];
      if (mode === "filter") return [hint("Enter", "px.key.apply", "return"), hint("Esc", "px.key.clear", "escape")];
      if (mode === "type") return [hint("Enter", "px.key.confirm", "return"), ...(job?.kind === "erase" ? [hint("Tab", "px.key.purge", "tab")] : []), esc];
      if (mode === "plan") return plan.loading || plan.failure || plan.data?.noop || !job ? [esc] : [hint(jobKey(job), "px.key.confirm", jobKey(job)), esc];
      if (mode === "result") return [hint("Enter", "vm.key.list", "return"), hint("PgUp/Dn", "px.key.scroll")];
      if (views && !views.length) return [hint("a", "px.key.add", "a"), hint("u", "key.refresh", "u")];
      if (focus === "servers") {
        return [hint("a", "px.key.add", "a"), hint("t", "px.key.test", "t"), hint("x", "px.key.remove", "x"), hint("g", "px.key.guests", "g"), hint("u", "key.refresh", "u"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll")];
      }
      const row = guest();
      const { panel, create, rollback, remove, clone, erase } = LIFECYCLE_KEYS;
      if (focus === "snapshots") {
        return [
          ...(takesSnapshots(row) ? [hint(create, "px.key.create", create)] : []),
          ...(snapshot() ? [hint(rollback, "px.key.rollback", rollback), hint(remove, "px.key.delete", remove)] : []),
          hint("Esc", "px.key.guests", "escape"), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
        ];
      }
      return [
        ...(row ? guestActions(row) : []).map((action): ScreenKey => ({ key: ACTION_KEYS[action], action: actionTitle(action).toLowerCase(), press: ACTION_KEYS[action] })),
        ...(row ? [hint(panel, "px.key.snapshots", panel)] : []),
        ...(takesSnapshots(row) ? [hint(create, "px.a.snap.create", create)] : []).map((entry) => ({ ...entry, action: entry.action.toLowerCase() })),
        ...(row && row.status !== "unknown" ? [hint(clone, "px.key.clone", clone), hint(erase, "px.key.remove", erase)] : []),
        hint("/", "key.filter", "/"), hint("f", "px.key.type", "f"), hint("e", "px.key.state", "e"),
        hint("c", "px.key.servers", "c"), hint("a", "px.key.add", "a"), hint("u", "key.refresh", "u"),
        hint("Tab", "px.key.panel", "tab"), hint("↑↓", "px.key.select"), hint("PgUp/Dn", "px.key.scroll"),
      ];
    },
    mount(context) {
      ctx = context;
      const { renderer, theme } = ctx;
      editor = undefined;
      subject = "";
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0 });
      status = new TextRenderable(renderer, { content: "", height: 1, flexShrink: 0, wrapMode: "none" });
      root.add(status);
      filterRow = new BoxRenderable(renderer, { flexDirection: "row", height: 1, flexShrink: 0, visible: false });
      filterRow.add(new TextRenderable(renderer, { content: ` / ${tr("key.filter")} `, fg: theme.keyText, bg: theme.keyBackground, flexShrink: 0, selectable: false }));
      filterInput = new InputRenderable(renderer, { flexGrow: 1, maxLength: 64, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
      filterInput.on(InputRenderableEvents.INPUT, () => { filters.text = filterInput.value; filtered(); });
      filterInput.on(InputRenderableEvents.ENTER, () => { closeFilter(); paint(); });
      filterRow.add(filterInput);
      root.add(filterRow);
      const box = (extra: { flexGrow?: number } = {}) => new ScrollBoxRenderable(renderer, {
        borderStyle: "rounded", border: true, borderColor: theme.border, titleColor: theme.textDim, paddingX: 1, backgroundColor: theme.surface,
        scrollX: false, scrollY: true, minHeight: 0, minWidth: 0, flexShrink: 0, ...extra,
      });
      top = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, flexShrink: 0 });
      [summary, storage, servers] = [box(), box(), box()];
      for (const node of [summary, storage, servers]) top.add(node);
      body = new BoxRenderable(renderer, { flexDirection: "row", gap: 1, flexGrow: 1, minHeight: 0 });
      [list, detail, snaps] = [box(), box(), box()];
      body.add(list);
      right = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, minHeight: 0 });
      right.add(detail);
      right.add(snaps);
      body.add(right);
      // A click on the panel, not only on a row, gives it the focus.
      servers.onMouseDown = () => { if (mode === "browse" && focus !== "servers") pickServer(serverName); };
      list.onMouseDown = () => { if (mode === "browse" && focus !== "guests") pickGuest(guestKey); };
      snaps.onMouseDown = () => { if (mode === "browse" && focus !== "snapshots") pickSnapshot(snapName); };
      root.add(top);
      root.add(body);
      empty = box({ flexGrow: 1 });
      root.add(empty);
      root.onSizeChange = () => queueMicrotask(() => { if (!root.isDestroyed) paint(); });
      return root;
    },
    onEnter(context) {
      ctx = context;
      live = true;
      load();
      readInfo();
      ticker = setInterval(tick, 1000);
      refresher = setInterval(() => { if (!dialog && (mode === "browse" || mode === "filter")) load(); }, REFRESH_SECONDS * 1000);
      ticker.unref?.();
      refresher.unref?.();
    },
    onLeave() {
      dialog?.close();
      live = false;
      leaveEditor();
      closeFilter();
      for (const timer of [ticker, refresher]) if (timer) clearInterval(timer);
      if (detailTimer) clearTimeout(detailTimer);
      ticker = refresher = detailTimer = undefined;
      ++detailVersion;
      ++planVersion;
      notice = "";
      if (mode === "plan" || mode === "type") mode = "browse";
    },
    onKey(key) {
      const enter = key === "return" || key === "enter";
      const global = ["?", "q", "L", "T", "E", "P"].includes(key) || /^[0-9]$/.test(key);
      if (mode === "filter") {
        if (key === "escape") { closeFilter(true); filtered(); } else if (enter) { closeFilter(); paint(); }
        return true;
      }
      if (mode === "type") {
        // The plan can be longer than a short terminal: the page keys scroll it while the confirmation is typed.
        if (key === "pageup" || key === "pagedown") { detail.scrollBy((key === "pageup" ? -1 : 1) * Math.max(1, detail.height - 3)); return true; }
        if (key === "escape") cancel(); else if (enter) confirmTyped(); else if (key === "tab") togglePurge();
        return true;
      }
      // While an action runs, only the global keys act.
      if (mode === "running") return !global && key !== "escape" && key !== "backspace";
      if (key === "pageup" || key === "pagedown") {
        const panel = mode === "browse" && focus === "snapshots" ? snaps : detail;
        panel.scrollBy((key === "pageup" ? -1 : 1) * Math.max(1, panel.height - 3));
        return true;
      }
      if (mode === "plan") {
        if (global) return false;
        if (job && key === jobKey(job) && !plan.loading && !plan.failure && !plan.data?.noop) void perform(); else cancel();
        return true;
      }
      if (mode === "result") {
        if (!enter && key !== "escape" && key !== "u") return false;
        back();
        return true;
      }
      if (key === "a") openDialog();
      else if (key === "u") { notice = ""; load(); readInfo(); }
      else if (!views?.length) return false;
      else if (key === LIFECYCLE_KEYS.panel || (key === "tab" && focus === "guests" && guest())) pickSnapshot(snapName);
      else if (key === "c" || (key === "tab" && focus !== "servers")) pickServer(serverName);
      else if (key === "g" || key === "tab" || (focus === "snapshots" && (key === "escape" || key === "backspace"))) pickGuest(guestKey);
      else if (key === LIFECYCLE_KEYS.create && focus !== "servers") openSnapshotForm();
      else if (["up", "down", "j", "k"].includes(key)) move(key === "up" || key === "k" ? -1 : 1);
      else if (key === "/") openFilter();
      else if (key === "f") { filters.type = cycle(GUEST_TYPES, filters.type); notice = ""; filtered(); }
      else if (key === "e") { filters.status = cycle(GUEST_STATUSES, filters.status); notice = ""; filtered(); }
      else if (key === "escape" && (filters.text || filters.type || filters.status)) {
        filters.text = "";
        filters.type = filters.status = undefined;
        filtered();
      } else if (focus === "servers") {
        const view = server();
        if (!view || (key !== "t" && key !== "x")) return false;
        begin({ kind: key === "t" ? "test" : "remove", name: view.connection.name });
      } else if (focus === "snapshots") {
        if (key === LIFECYCLE_KEYS.rollback) beginSnapshot("rollback");
        else if (key === LIFECYCLE_KEYS.remove) beginSnapshot("remove");
        else return false;
      } else {
        const row = guest();
        if (row && row.status !== "unknown" && (key === LIFECYCLE_KEYS.clone || key === LIFECYCLE_KEYS.erase)) {
          if (key === LIFECYCLE_KEYS.clone) openCloneForm(); else begin({ kind: "erase", row, purge: false });
          return true;
        }
        const action = row && guestActions(row).find((id) => ACTION_KEYS[id] === key);
        if (!action) return false;
        begin({ kind: "guest", action, row });
      }
      return true;
    },
  };
}
