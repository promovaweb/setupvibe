/**
 * Panel of one node of the Proxmox screen (spec 0106, FR-008): the summary,
 * the services, the updates, the network and time, the certificates, the log
 * and the tasks, one part at a time.
 *
 * Each part is read when it opens. The services and the tasks follow the pace
 * of the screen, the others wait a minute, and the log is only read again when
 * the person asks. The log is kept as the last read brought it, already masked.
 *
 * The panel draws in the boxes of the screen with the pieces of it, which come
 * in `kit`, and never runs a change: it gives the job to the screen, which has
 * the plan, the confirmation, the progress and the result of every action.
 *
 * After the power of a node that the connection goes through there is no task
 * to follow: the panel waits for the node, and says so, until it answers.
 */
import { bold, BoxRenderable, fg, ScrollBoxRenderable, StyledText, TextRenderable, type TextChunk } from "@opentui/core";
import type { ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { LOG_LINES, type NodeCertificate, type NodeDetail, type NodeService, type NodeTask, type NodeUpdate, type PowerAction, type ServiceAction } from "../proxmox/node.ts";
import { formatDuration } from "../system/info.ts";
import { tr, type TextKey } from "./i18n.ts";
import { fit } from "./model.ts";
import { METRIC_KEYS } from "./proxmox-metrics.ts";
import { CONSOLE_KEY } from "./proxmox-console.ts";
import type { Line } from "./proxmox-create.ts";
import { failureOf, readNodeMore, readNodePart, type ConnectionView, type Failure, type StateLook } from "./proxmox-data.ts";
import type { FormLook, FormProblem, FormValues } from "./proxmox-form.ts";
import { checkDns, checkLog, checkZone, dnsFields, dnsJob, dnsValues, logFields, logFilter, periodText, zoneFields, zoneJob } from "./proxmox-node-forms.ts";
import {
  bootText, certificateState, NODE_KEYS, NODE_PARTS, nodeFailure, noticesOf, PART_NEEDS, serviceActions, servicesMatching, serviceState, spanText, nameOf, stopRefusal, subscriptionText, taskName, taskState, warningNotes,
  type LogFilter, type NodeJob, type NodeMore, type NodePart, type NodeReads,
} from "./proxmox-node.ts";
import { checkNodeMigrateAll, nodeMigrateAllFields, type GroupsJob } from "./proxmox-groups.ts";
import { clean, type Tone } from "./virtual-details.ts";

type Color = Theme["text"];
type Button = [string, () => void];

/** What the panel takes of the screen: its state, its pieces and the way to its plan. */
export interface NodeKit {
  ctx(): ScreenContext;
  box(): ScrollBoxRenderable;
  server(): ConnectionView | undefined;
  /** The panel has the focus, and the screen is alive. */
  open(): boolean;
  browsing(): boolean;
  busy(): boolean;
  /** Leaves a plan or a result on the screen, before something else opens. */
  settle(): void;
  notice(text: string): void;
  paint(): void;
  /** Reads the servers again. */
  load(): void;
  begin(job: NodeJob | GroupsJob, form?: () => void): void;
  form(look: FormLook, submit: (values: FormValues) => FormProblem | undefined): void;
  shell(node: string): void;
  filter(): void;
  color(tone: Tone): Color;
  clear(box: BoxRenderable): void;
  line(box: BoxRenderable, content: string | StyledText, tone?: Color, click?: () => void, selected?: boolean, width?: number): unknown;
  buttons(entries: Button[], panel: BoxRenderable): void;
  chips(entries: Array<{ label: string; on: boolean; click: () => void }>, panel: BoxRenderable): void;
  field(label: TextKey, value: string | TextChunk[], tone: Tone | undefined, panel: BoxRenderable, labelWidth: number): unknown;
  /** Fields in one column, of `least` or more, which it gives back. */
  fields(lines: Line[], panel: BoxRenderable, width: number, least?: number): number;
  title(box: BoxRenderable, width: number, glyph: string, parts: string[]): void;
  look(box: BoxRenderable, tone: Color, active: boolean): void;
  bar(used: number | null, total: number | null, width: number): TextChunk[];
  sizes(used: number | null, total: number | null): string;
  failure(failure: Failure, panel: BoxRenderable, width: number): void;
  command(text: string, panel: BoxRenderable): void;
  hint(key: string, action: TextKey, press?: string): ScreenKey;
}

/** Pause between two reads of what changes little. */
const SLOW_MS = 60_000;
/** Pause before the detail of a line is read, for who walks the list. */
const DETAIL_DELAY_MS = 250;
/** Most lines of the notes of a package on the screen. */
const NOTES_LINES = 200;
const NO_FILTER: LogFilter = { lines: String(LOG_LINES), since: "", service: "" };
const dateText = (iso: string | null) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "-");

type Read<P extends keyof NodeReads> = { value?: NodeReads[P]; failure?: Failure; at: number };
type Item = NodeService | NodeUpdate | NodeCertificate | NodeTask;
const idOf = (item: Item): string => ("upid" in item ? item.upid : "package" in item ? item.package : "file" in item ? item.file : item.name);

export function createNodePanel(kit: NodeKit) {
  let node = "";
  let part: NodePart = "summary";
  /** Answers by `server/node/part`. */
  const reads = new Map<string, Read<keyof NodeReads>>();
  const versions = new Map<string, number>();
  const picks: Partial<Record<NodePart, string>> = {};
  let text = "";
  let errors = false;
  let log = NO_FILTER;
  /** The guide of the updates is over their list. */
  let guide = false;
  /** Line the list last scrolled to: a new read of the same one leaves the scroll where the person put it. */
  let at = "";
  let more: { key: string; found?: NodeMore; failure?: Failure } = { key: "" };
  let moreVersion = 0;
  let moreTimer: ReturnType<typeof setTimeout> | undefined;
  /** The node that a power action took away with the connection. `seen` is whether it was already out of reach, and `still` whether the last try failed. */
  let gone: { key: string; action: PowerAction; seen: boolean; still: boolean; hidden: boolean } | undefined;
  let trying = false;
  /** The lines of the log, which scroll under the parts. They stay between two paints, so that the place where the person reads is kept. */
  let tail: { box: ScrollBoxRenderable; of: unknown } | undefined;

  const server = () => kit.server();
  const connection = () => server()?.connection.name ?? "";
  const here = () => `${connection()}/${node}`;
  const keyOf = (of: keyof NodeReads) => `${here()}/${of}${of === "tasks" && errors ? "/errors" : ""}`;
  const read = <P extends keyof NodeReads>(of: P) => reads.get(keyOf(of)) as Read<P> | undefined;
  const value = <P extends keyof NodeReads>(of: P) => read(of)?.value;
  const own = () => server()?.nodes.find((item) => item.name === node);
  const names = () => (server()?.nodes ?? []).map((item) => item.name);
  const lost = () => (gone?.key === here() && !gone.hidden ? gone : undefined);
  const offline = () => own()?.status === "offline";
  /** Why the part is not on the screen, when it is not only a matter of waiting. */
  const broken = (): Failure | undefined => (own() ? read(part)?.failure : server()?.failure);
  /** Without a detail to show beside it, the panel takes the whole width. */
  const wide = () => kit.open() && (Boolean(lost()) || offline() || broken() !== undefined || part === "network" || part === "log");
  const usable = () => !lost() && !offline() && !broken();

  const items = (): Item[] => {
    if (part === "services") return servicesMatching(value("services") ?? [], text);
    if (part === "updates") return value("updates")?.updates ?? [];
    if (part === "certificates") return value("certificates") ?? [];
    return part === "tasks" ? value("tasks") ?? [] : [];
  };
  const picked = () => (usable() && !guide ? items().find((item) => idOf(item) === picks[part]) : undefined);
  const service = () => (part === "services" ? (picked() as NodeService | undefined) : undefined);

  /* --------------------------------------------------------------- Reads */

  function fetchPart<P extends keyof NodeReads>(of: P) {
    const [name, on, key] = [connection(), node, keyOf(of)];
    if (!name || !on) return;
    const version = (versions.get(key) ?? 0) + 1;
    versions.set(key, version);
    const need = of === "notices" || of === "guide" ? "Sys.Audit" : PART_NEEDS[of as NodePart];
    const before = reads.get(key);
    reads.set(key, { ...before, at: Date.now() });
    void readNodePart(name, on, of, { log, errors }).then(
      (found): Read<P> => ({ value: of === "network" ? withCauses(found as NodeReads["network"], on) as NodeReads[P] : found, at: Date.now() }),
      (e: unknown): Read<P> => ({ failure: nodeFailure(failureOf(e), need, on), at: Date.now() }),
    ).then((next) => {
      if (versions.get(key) !== version) return;
      reads.set(key, next);
      if (!next.failure && gone?.key === `${name}/${on}` && gone.seen) gone = undefined;
      if (next.failure && gone?.key === `${name}/${on}` && /^(?:unreachable|timeout)$/.test(next.failure.kind)) gone = { ...gone, seen: true, hidden: false };
      if (!kit.open() || key !== keyOf(of)) return;
      // What the summary says of the other parts comes after it, so that a slow one does not hold the meters.
      if (of === "summary" && !next.failure) fetchPart("notices");
      settle();
      kit.paint();
    });
  }
  const withCauses = (found: NodeReads["network"], on: string): NodeReads["network"] => ({
    ...found, ...(found.dnsFailure ? { dnsFailure: nodeFailure(found.dnsFailure, PART_NEEDS.network, on) } : {}), ...(found.timeFailure ? { timeFailure: nodeFailure(found.timeFailure, PART_NEEDS.network, on) } : {}),
  });

  /** Reads the open part when it is time. An offline node is not asked, and one that is on its way back is tried again. */
  function refresh(now = false) {
    if (!kit.open()) return;
    if (!names().includes(node) && !lost() && server()?.nodes.length) node = (server()!.nodes.find((item) => item.status === "online") ?? server()!.nodes[0]!).name;
    if (lost()) return retry(false);
    if (offline() || !own()) return;
    const last = read(part)?.at;
    const due = last === undefined || now || (part === "services" || part === "tasks" ? true : part === "log" ? false : Date.now() - last >= SLOW_MS);
    if (due) fetchPart(part);
    if (guide && part === "updates" && (now || !read("guide")?.at)) fetchPart("guide");
    const chosen = picked();
    // A task that runs has more lines each time.
    if (chosen && "upid" in chosen && chosen.state === "running") readMore();
  }

  /** Asks a node that went down whether it is back. Asked by the person, an answer is enough: it may not have gone down yet. */
  function retry(asked: boolean) {
    if (!gone || trying) return;
    const { key } = gone;
    const [name, on] = [connection(), node];
    trying = true;
    void readNodePart(name, on, "summary", { log, errors }).then((found) => {
      if (gone?.key !== key) return;
      if (gone.seen) gone = undefined;
      else if (asked) gone.hidden = true;
      else return;
      reads.set(`${key}/summary`, { value: found, at: Date.now() });
      kit.load();
    }, () => { if (gone?.key === key) gone = { ...gone, seen: true, still: gone.still || asked }; }).then(() => {
      trying = false;
      if (kit.open()) kit.paint();
    });
  }

  const moreKey = () => `${here()}/${part}/${picks[part] ?? ""}`;
  /** Keeps the selection on a line that is there, and reads what its detail needs. */
  function settle() {
    // A line chosen before its list comes, as the one of a notice, waits for it.
    if (value(part) === undefined) return;
    const ids = items().map(idOf);
    if (!ids.includes(picks[part] ?? "")) picks[part] = ids[0] ?? "";
    if (more.key !== moreKey()) readMore();
  }
  function readMore() {
    if (moreTimer) clearTimeout(moreTimer);
    moreTimer = undefined;
    const version = ++moreVersion;
    const chosen = picked();
    if (!kit.open() || !chosen || !("package" in chosen || "upid" in chosen)) return;
    const [name, on, key] = [connection(), node, moreKey()];
    const need = "package" in chosen ? "Sys.Modify" : "Sys.Audit";
    moreTimer = setTimeout(() => {
      void readNodeMore(name, on, chosen).then((found) => ({ key, found }), (e: unknown) => ({ key, failure: nodeFailure(failureOf(e), need, on) })).then((next) => {
        if (version !== moreVersion) return;
        more = next;
        if (kit.open() && kit.browsing()) kit.paint();
      });
    }, DETAIL_DELAY_MS);
    moreTimer.unref?.();
  }

  /* ------------------------------------------------------------- Actions */

  const top = () => { at = ""; kit.box().scrollTop = 0; };
  function show(next: NodePart, item?: string) {
    if (kit.busy()) return;
    kit.settle();
    if (next !== part) { text = ""; guide = false; }
    part = next;
    if (item) picks[part] = item;
    top();
    settle();
    refresh();
    kit.paint();
  }
  const step = (by: number) => show(NODE_PARTS[(NODE_PARTS.indexOf(part) + by + NODE_PARTS.length) % NODE_PARTS.length]!);
  function pick(id: string) {
    if (kit.busy()) return;
    kit.settle();
    picks[part] = id;
    settle();
    kit.paint();
  }
  function nextNode() {
    const all = names();
    if (kit.busy() || all.length < 2) return;
    kit.settle();
    node = all[(all.indexOf(node) + 1) % all.length]!;
    text = "";
    guide = false;
    top();
    settle();
    refresh();
    kit.paint();
  }
  function search(words: string) {
    text = words;
    at = "";
    settle();
    kit.paint();
  }
  function toggleErrors() {
    if (kit.busy()) return;
    kit.settle();
    errors = !errors;
    top();
    settle();
    refresh();
    kit.paint();
  }
  function showGuide(on: boolean) {
    if (kit.busy() || (on && !value("updates")?.updates.length)) return;
    kit.settle();
    guide = on;
    top();
    if (on) fetchPart("guide");
    kit.paint();
  }

  const target = (name = node) => ({ connection: connection(), node, name });
  /** The plan of an action over the selected service. One that is off says why, and asks the server for nothing. */
  function act(action: ServiceAction) {
    const chosen = service();
    if (!chosen || kit.busy() || !serviceActions(chosen).includes(action)) return;
    const why = action === "stop" ? stopRefusal(chosen) : undefined;
    if (!why) return kit.begin({ kind: "nodeService", ...target(chosen.name), action, allow: false });
    kit.notice(`! ${clean(chosen.name)}: ${why}`);
    kit.paint();
  }
  const power = (action: PowerAction) => { if (!kit.busy() && value("summary")) kit.begin({ kind: "nodePower", ...target(), action, allow: false }); };
  const guestsPower = (action: "start" | "stop") => {
    if (!kit.busy() && value("summary")) kit.begin({ kind: "nodeGuests", connection: connection(), node, action });
  };
  function openMigrateAll(filled?: FormValues) {
    if (kit.busy() || !value("summary")) return;
    const targets = (server()?.nodes ?? []).filter((n) => n.name !== node && n.status === "online").map((n) => n.name);
    if (!targets.length) {
      kit.notice(`! ${tr("px.gr.v.noTarget")}`);
      kit.paint();
      return;
    }
    const [conn, on] = [connection(), node];
    kit.settle();
    kit.form({
      title: tr("px.gr.f.migrateAll", { name: clean(on) }),
      fields: nodeMigrateAllFields(targets),
      initial: filled ?? { target: targets[0]!, maxWorkers: "2", withLocalDisks: "no" },
    }, (values) => {
      const problem = checkNodeMigrateAll(targets, values);
      if (problem) return problem;
      const maxWorkers = (values.maxWorkers ?? "").trim() ? Number(values.maxWorkers!.trim()) : undefined;
      kit.begin({
        kind: "nodeGuests",
        connection: conn,
        node: on,
        action: "migrate",
        target: values.target!,
        ...(maxWorkers !== undefined ? { maxWorkers } : {}),
        withLocalDisks: values.withLocalDisks === "yes",
      }, () => openMigrateAll(values));
      return undefined;
    });
  }
  const refreshList = () => { if (!kit.busy() && value("updates")) kit.begin({ kind: "nodeRefresh", ...target() }); };

  /** `filled` is what the form had when its plan was refused or its change failed. */
  function openDns(filled?: FormValues) {
    const dns = value("network")?.dns;
    if (kit.busy() || !dns) return;
    const [name, on] = [connection(), node];
    kit.settle();
    kit.form({ title: tr("px.nd.f.dns", { name: clean(on) }), fields: dnsFields(), initial: filled ?? dnsValues(dns) }, (values) => {
      const problem = checkDns(dns, values);
      if (problem) return problem;
      kit.begin(dnsJob(name, on, dns, values), () => openDns(values));
      return undefined;
    });
  }
  function openZone(filled?: FormValues) {
    const time = value("network")?.time;
    if (kit.busy() || !time) return;
    const [name, on] = [connection(), node];
    kit.settle();
    kit.form({ title: tr("px.nd.f.time", { name: clean(on) }), fields: zoneFields(time.timezone), initial: filled ?? { timezone: time.timezone ?? "UTC" } }, (values) => {
      const problem = checkZone(time.timezone, values);
      if (problem) return problem;
      kit.begin(zoneJob(name, on, values), () => openZone(values));
      return undefined;
    });
  }
  function openLogFilter() {
    if (kit.busy()) return;
    kit.settle();
    kit.form({ title: tr("px.nd.f.log", { name: clean(node) }), fields: logFields(), initial: { ...log }, action: () => ({ label: tr("px.nd.f.see"), keys: tr("px.nd.f.keys") }) }, (values) => {
      const problem = checkLog(values);
      if (problem) return problem;
      askLog(logFilter(values));
      return undefined;
    });
  }
  function askLog(next: LogFilter) {
    log = next;
    reads.delete(keyOf("log"));
    top();
    refresh(true);
    kit.paint();
  }
  const filtering = () => log.lines !== NO_FILTER.lines || log.since !== "" || log.service !== "";

  /* --------------------------------------------------------------- Paint */

  const theme = () => kit.ctx().theme;
  const button = (key: string, label: TextKey, click: () => void): Button => [`[${key}] ${tr(label)}`, click];
  const plain = (words: string, panel: BoxRenderable, of: Color = theme().text) => panel.add(new TextRenderable(kit.ctx().renderer, { content: words, fg: of, bg: theme().surface, wrapMode: "char", flexShrink: 0 }));
  const say = (panel: BoxRenderable, words: string, width: number, of: Color = theme().text) => kit.line(panel, words, of, undefined, false, width);
  /** A heading inside a panel, with a line of air over it. */
  const heading = (panel: BoxRenderable, label: TextKey) => { kit.line(panel, " "); kit.line(panel, tr(label), theme().textDim); };

  function actionsOf(): Button[] {
    const chosen = service();
    switch (part) {
      case "summary": return value("summary") ? [
        button(NODE_KEYS.reboot, "px.nd.a.reboot", () => power("reboot")),
        button(NODE_KEYS.shutdown, "px.nd.a.shutdown", () => power("shutdown")),
        button(NODE_KEYS.guestsStart, "px.gr.a.nodeGuests.start", () => guestsPower("start")),
        button(NODE_KEYS.guestsStop, "px.gr.a.nodeGuests.stop", () => guestsPower("stop")),
        ...(names().length > 1 ? [button(NODE_KEYS.guestsMigrate, "px.gr.a.nodeGuests.migrate", () => openMigrateAll())] : []),
      ] : [];
      case "services": return chosen ? serviceActions(chosen).filter((action) => action !== "stop" || !stopRefusal(chosen)).map((action) => button(NODE_KEYS[action], `px.nd.a.${action}`, () => act(action))) : [];
      case "updates": return !value("updates") ? [] : [button(NODE_KEYS.refresh, "px.nd.a.refresh", refreshList), ...(value("updates")!.updates.length ? [guide ? button("Esc", "px.nd.toList", () => showGuide(false)) : button(NODE_KEYS.guide, "px.nd.install", () => showGuide(true))] : [])];
      case "network": return [...(value("network")?.dns ? [button(NODE_KEYS.dns, "px.nd.a.dns", () => openDns())] : []), ...(value("network")?.time ? [button(NODE_KEYS.timezone, "px.nd.a.time", () => openZone())] : [])];
      case "log": return [button(NODE_KEYS.only, "px.nd.filterLog", openLogFilter)];
      case "tasks": return [button(NODE_KEYS.only, errors ? "px.nd.showAll" : "px.nd.onlyErrors", toggleErrors)];
      default: return [];
    }
  }

  function paint(listWidth: number, alone: boolean, height: number) {
    const box = kit.box();
    const width = listWidth - 7;
    const found = usable() ? value(part) : undefined;
    const total = part === "updates" ? value("updates")?.updates.length : part === "services" || part === "certificates" || part === "tasks" ? value(part)?.length : undefined;
    if (tail?.box.parent) tail.box.parent.remove(tail.box);
    kit.clear(box);
    kit.look(box, theme().accent, kit.browsing());
    const count = found === undefined || total === undefined ? "" : text.trim() && part === "services" ? `${items().length}/${total}` : String(total);
    const parts = [NODE_KEYS.panel, clean(node), tr(`px.nd.tab.${part}`), count];
    // The server is also marked in its own panel: it only comes along where there is room.
    const whole = [...parts, clean(connection())];
    kit.title(box, listWidth, "details", whole.filter(Boolean).join(" · ").length <= listWidth - 9 ? whole : parts);
    const waiting = lost();
    if (waiting) return paintLost(waiting, box, width);
    kit.chips(NODE_PARTS.map((name) => ({ label: tr(`px.nd.tab.${name}`), on: name === part, click: () => show(name) })), box);
    const other: Button[] = names().length > 1 ? [button(NODE_KEYS.node, "px.fw.otherNode", nextNode)] : [];
    const buttons = [...(usable() ? actionsOf() : []), ...other];
    if (buttons.length) kit.buttons(buttons, box);
    if (offline()) {
      say(box, `✗ ${tr("px.nd.offline", { name: clean(node) })}`, width, theme().error);
      return void say(box, tr("px.nd.offlineFix"), width, theme().textDim);
    }
    const failure = broken();
    if (failure) {
      kit.line(box, `✗ ${tr("px.c.failed")}`, theme().error);
      return kit.failure(failure, box, width);
    }
    if (found === undefined) return void kit.line(box, tr("px.nd.reading"), theme().accent);
    if (part === "summary") return paintSummary(value("summary")!, box, listWidth, alone, height);
    if (part === "network") return paintNetwork(value("network")!, box, width);
    if (part === "log") return paintLog(value("log")!, box, width, height - 2 - rowsOf(NODE_PARTS.map((name) => tr(`px.nd.tab.${name}`).length + 2), listWidth - 5) - rowsOf(buttons.map(([label]) => label.length), listWidth - 5));
    if (part === "updates" && guide) return paintGuide(box, width);
    paintItems(box, listWidth, alone, total ?? 0);
  }

  function paintLost({ action, still }: NonNullable<typeof gone>, box: BoxRenderable, width: number) {
    say(box, `✗ ${tr("px.nd.lost", { name: clean(node) })}`, width, theme().error);
    say(box, tr(`px.nd.lost.${action}`), width);
    if (still) say(box, `○ ${tr("px.nd.lostStill")}`, width, theme().textDim);
    kit.buttons([button("u", "px.nd.again", () => again())], box);
  }

  function paintSummary(found: NodeDetail, box: BoxRenderable, listWidth: number, alone: boolean, height: number) {
    const notices = value("notices");
    const width = listWidth - 7;
    const label = Math.max(...(["px.nd.swap", "px.nd.root", "px.d.memory"] as const).map((key) => tr(key).length)) + 2;
    const uses: Array<[TextKey, number | null, number | null, string]> = [
      ["CPU" as TextKey, found.cpu.used, 1, found.cpu.threads === null ? "" : `${found.cpu.threads} threads`],
      ["px.d.memory", found.memory.usedBytes, found.memory.totalBytes, kit.sizes(found.memory.usedBytes, found.memory.totalBytes)],
      ["px.nd.swap", found.swap.usedBytes, found.swap.totalBytes, kit.sizes(found.swap.usedBytes, found.swap.totalBytes)],
      ["px.nd.root", found.rootDisk.usedBytes, found.rootDisk.totalBytes, kit.sizes(found.rootDisk.usedBytes, found.rootDisk.totalBytes)],
    ];
    // Beside it, the detail says the same.
    if (alone) say(box, [`Proxmox VE ${clean(found.version ?? "-")}`, found.uptimeSeconds === null ? "" : formatDuration(found.uptimeSeconds)].filter(Boolean).join(" · "), width, theme().textDim);
    const sized = width - label - 9 - Math.max(...uses.map(([, , , size]) => size.length));
    // Without room for both, the sizes are only in the detail beside it.
    const cells = Math.max(6, Math.min(32, sized >= 8 ? sized : width - label - 7));
    for (const [name, used, total, size] of uses) kit.field(name, [...kit.bar(used, total, cells), fg(theme().textDim)(sized >= 8 ? `  ${size}` : "")], undefined, box, label);
    // In a short terminal the notices take the lines of their heading.
    if (!alone || height >= 16) heading(box, "px.nd.notices");
    const said = noticesOf(found, notices);
    for (const { text: words, tone, part: to, item } of said) {
      const mark = tone === "error" ? "✗" : "!";
      if (to) {
        const row = new BoxRenderable(kit.ctx().renderer, { flexDirection: "column", flexShrink: 0 });
        row.onMouseDown = (event) => { event.stopPropagation(); show(to, item); };
        box.add(row);
        say(row, `${mark} ${words} →`, width, kit.color(tone));
      } else say(box, `${mark} ${words}`, width, kit.color(tone));
    }
    if (!notices) say(box, `… ${tr("px.nd.checking")}`, width, theme().accent);
    else if (notices.unread.length) say(box, `? ${tr("px.nd.notChecked", { names: notices.unread.map((name) => tr(`px.nd.tab.${name}`)).join(", ") })}`, width, theme().textDim);
    else if (!said.length) {
      say(box, `✓ ${tr("px.nd.calm")}`, width, theme().ok);
      say(box, tr("px.nd.calmBody"), width, theme().textDim);
    }
    for (const note of found.notes) say(box, `! ${clean(note)}`, width, theme().warn);
    if (!alone) return;
    kit.line(box, " ");
    paintSystem(found, box, width);
  }

  /** What the machine is and runs. `beside` the meters, it has the sizes that they may have no room for. */
  function paintSystem(found: NodeDetail, panel: BoxRenderable, width: number, beside = false) {
    const { cpu } = found;
    const subscription = subscriptionText(found);
    kit.fields([
      { label: "px.nd.version", value: clean(found.version ?? "-") },
      { label: "px.nd.kernel", value: clean(found.kernel ?? "-") },
      ...(found.rebootPending ? [{ label: "px.nd.newest" as const, value: clean(found.newestKernel ?? "-"), tone: "warn" as const }] : []),
      { label: "px.nd.uptime", value: found.uptimeSeconds === null ? "-" : formatDuration(found.uptimeSeconds) },
      { label: "px.nd.cpu", value: clean(cpu.model ?? "-") },
      ...(cpu.cores === null || cpu.threads === null ? [] : [{ label: "px.nd.threads" as const, value: tr("px.nd.threadsOf", { cores: cpu.cores * (cpu.sockets ?? 1), threads: cpu.threads }) }]),
      { label: "px.nd.load", value: found.load.map((n) => n.toFixed(2)).join("  ") || "-" },
      ...(beside ? ([["px.d.memory", found.memory], ["px.nd.swap", found.swap], ["px.nd.root", found.rootDisk]] as const).map(([label, { usedBytes, totalBytes }]) => ({ label, value: kit.sizes(usedBytes, totalBytes) })) : []),
      ...(found.bootMode ? [{ label: "px.nd.bootMode" as const, value: tr(found.bootMode === "efi" ? (found.secureBoot ? "px.nd.boot.efiSecure" : "px.nd.boot.efi") : "px.nd.boot.legacy-bios") }] : []),
      { label: "px.nd.subscription", value: subscription.text, ...(subscription.tone ? { tone: subscription.tone } : {}) },
    ], panel, width);
    heading(panel, "px.nd.repositories");
    if (!found.repositories) say(panel, `? ${tr("px.nd.repositoriesUnread")}`, width, theme().textDim);
    else if (!found.repositories.length) say(panel, `○ ${tr("px.nd.repositoriesNone")}`, width, theme().textDim);
    for (const { enabled, uris, suites, components, enterprise } of found.repositories ?? []) {
      const pays = enterprise && found.subscription?.status !== "active";
      say(panel, `${enabled ? (pays ? "!" : "✓") : "○"} ${clean([components.join(" "), suites.join(" ")].filter(Boolean).join(" · "))} · ${tr(enabled ? "px.nd.on" : "px.nd.off")}${pays ? ` · ${tr("px.nd.needsSubscription")}` : ""}`, width, enabled ? (pays ? theme().warn : theme().text) : theme().textDim);
      for (const uri of uris) kit.line(panel, `  ${clean(uri)}`, theme().textDim);
    }
    for (const note of warningNotes(found.warning)) { kit.line(panel, " "); say(panel, `! ${note}`, width, theme().warn); }
  }

  function paintNetwork({ dns, dnsFailure, time, timeFailure }: NodeReads["network"], box: BoxRenderable, width: number) {
    kit.line(box, " ");
    if (dnsFailure) kit.failure(dnsFailure, box, width);
    let column = 0;
    if (dns) {
      column = kit.fields([
        ...(dns.servers.length ? dns.servers.map((address, i): Line => ({ label: `px.nd.server${(i + 1) as 1 | 2 | 3}`, value: clean(address) })) : [{ label: "px.nd.servers" as const, value: `! ${tr("px.nd.noServer")}`, tone: "warn" as const }]),
        { label: "px.nd.search", value: clean(dns.search ?? "-") },
      ], box, width);
    }
    kit.line(box, " ");
    if (timeFailure) kit.failure(timeFailure, box, width);
    if (time) kit.fields([{ label: "px.nd.timezone", value: clean(time.timezone ?? "-") }, { label: "px.nd.local", value: time.local?.slice(0, 16) ?? "-" }, { label: "px.nd.utc", value: dateText(time.utc) }], box, width, column || undefined);
  }

  /** Lines that pieces side by side take, with two columns between them. */
  const rowsOf = (widths: number[], width: number) => widths.reduce(({ rows, used }, size) => (used && used + 2 + size > width ? { rows: rows + 1, used: size } : { rows, used: used + (used ? 2 : 0) + size }), { rows: 1, used: 0 }).rows;

  function paintLog(found: NodeReads["log"], box: BoxRenderable, width: number, room: number) {
    const said = [log.service, periodText(log.since), tr("px.nd.linesOf", { n: found.lines.length })].filter(Boolean).join(" · ");
    say(box, clean(said), width, theme().textDim);
    if (!found.lines.length) {
      say(box, tr("px.nd.logEmpty"), width, theme().textStrong);
      return void say(box, tr("px.nd.logEmptyBody"), width, theme().textDim);
    }
    const notes: Array<[string, Color]> = [];
    if (found.note) notes.push([`! ${log.service ? tr("px.nd.logPartial", { name: clean(log.service), n: found.note.match(/\d+/)?.[0] ?? "?" }) : clean(found.note)}`, theme().warn]);
    if (found.truncated) notes.push([`○ ${tr("px.nd.truncated")}`, theme().textDim]);
    if (!tail || tail.box.isDestroyed || tail.of !== found) {
      if (tail && !tail.box.isDestroyed) tail.box.destroyRecursively();
      // It starts at its end, and stays there while the person does not scroll it.
      const lines = new ScrollBoxRenderable(kit.ctx().renderer, { backgroundColor: theme().surface, scrollX: false, scrollY: true, minHeight: 0, flexShrink: 0, stickyScroll: true, stickyStart: "bottom" });
      for (const [words, of] of notes) say(lines, words, width - 2, of);
      plain(found.lines.map(clean).join("\n"), lines);
      tail = { box: lines, of: found };
    }
    tail.box.height = Math.max(3, room - 1);
    box.add(tail.box);
  }

  function paintGuide(box: BoxRenderable, width: number) {
    const { value: found, failure } = read("guide") ?? {};
    if (failure) return kit.failure(failure, box, width);
    if (!found) return void kit.line(box, tr("px.nd.reading"), theme().accent);
    say(box, tr("px.nd.installAbout"), width);
    kit.buttons([button(CONSOLE_KEY, "px.nd.openShell", () => kit.shell(node))], box);
    say(box, tr("px.nd.runThere"), width, theme().textDim);
    kit.command(found.command, box);
    kit.line(box, " ");
    for (const note of warningNotes(found.warning)) say(box, `! ${note}`, width, theme().warn);
    if (found.guests.length) say(box, `! ${found.guests.length === 1 ? tr("px.nd.installGuest") : tr("px.nd.installGuests", { n: found.guests.length })}`, width, theme().warn);
    if (found.reboot) say(box, `! ${found.kernel ? tr("px.nd.installKernel", { version: clean(found.kernel) }) : tr("px.nd.installReboot")}`, width, theme().warn);
  }

  function rowOf(item: Item): { name: string; states: StateLook[]; under: string } {
    if ("upid" in item) return { name: taskName(item), states: [taskState(item)], under: [dateText(item.startedAt), item.durationSeconds === null ? "" : spanText(item.durationSeconds), clean(item.user ?? "")].filter(Boolean).join(" · ") };
    if ("package" in item) return { name: clean(item.package), states: item.reboot ? [{ symbol: "!", word: tr("px.nd.needsReboot"), tone: "warn" }] : [], under: [item.installed ? `${clean(item.installed)} → ${clean(item.version)}` : `${tr("px.nd.fresh")} ${clean(item.version)}`, clean(item.origin ?? "")].filter(Boolean).join(" · ") };
    if ("file" in item) return { name: clean(item.file), states: [certificateState(item)], under: [nameOf(item.issuer), item.notAfter?.slice(0, 10) ?? ""].filter(Boolean).join(" · ") };
    return { name: clean(item.name), states: [...(item.essential ? [{ symbol: "◆", word: tr("px.nd.essential"), tone: "warn" as const }] : []), serviceState(item)], under: clean(item.description) };
  }

  function paintItems(box: ScrollBoxRenderable, listWidth: number, alone: boolean, total: number) {
    const { renderer } = kit.ctx();
    const [inner, width] = [listWidth - 5, listWidth - 7];
    if (part === "updates") say(box, value("updates")!.refreshedAt ? tr("px.nd.refreshed", { date: dateText(value("updates")!.refreshedAt) }) : tr("px.nd.neverRefreshed"), width, theme().textDim);
    if (part === "services" && text.trim()) kit.line(box, `/${clean(text)}`, theme().textDim);
    const all = items();
    if (!all.length) {
      if (total) return void say(box, tr("px.noMatch"), width, theme().textDim);
      const none = ({ services: ["px.nd.noServices"], updates: ["px.nd.upToDate", "px.nd.upToDateBody"], certificates: ["px.nd.noCertificates"], tasks: errors ? ["px.nd.noErrors", "px.nd.noErrorsBody"] : ["px.nd.noTasks", "px.nd.noTasksBody"] } as Partial<Record<NodePart, TextKey[]>>)[part]!;
      const good = part === "updates" || (part === "tasks" && errors);
      say(box, `${good ? "✓ " : "○ "}${tr(none[0]!, { name: clean(node) })}`, width, good ? theme().ok : theme().textStrong);
      return void (none[1] && say(box, tr(none[1]), width, theme().textDim));
    }
    for (const item of all) {
      const id = idOf(item);
      const on = id === picks[part];
      const { name, states, under } = rowOf(item);
      const mark = fg(on ? theme().accent : theme().border)(on ? "▌ " : "  ");
      const room = inner - 2 - states.reduce((sum, { symbol, word }) => sum + symbol.length + word.length + 3, 0);
      const row = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
      box.add(row);
      kit.line(row, new StyledText([
        mark, bold(fg(on ? theme().accent : theme().textStrong)(fit(name, Math.max(6, room)))), ...states.map(({ symbol, word, tone }) => fg(kit.color(tone))(`  ${symbol} ${word}`)),
        fg(theme().textDim)("\n"), mark, fg(theme().textDim)(fit(under, inner - 2)),
      ]), undefined, () => pick(id), on);
      const off = "essential" in item && serviceActions(item).includes("stop") ? stopRefusal(item) : undefined;
      // The reason goes with the line, and not with the buttons: in a long list they may be out of sight.
      if (on && (alone || off)) {
        const beneath = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0, paddingLeft: 2 });
        row.add(beneath);
        if (off) say(beneath, `○ [${NODE_KEYS.stop}] ${tr("px.nd.a.stop")} · ${off}`, width - 2, theme().textDim);
        if (alone) paintItem(beneath, width - 2, true);
      }
      const now = `${moreKey()}/${alone}`;
      if (!on || !box.visible || now === at) continue;
      at = now;
      if (item === all[0]) box.scrollTop = 0;
      else box.scrollChildIntoView(row, { align: alone ? "start" : "nearest" });
    }
  }

  /** The selected line, whole; or, in the summary, what the machine is. `under` the line, its description is already there. */
  function paintItem(panel: BoxRenderable, width: number, under = false) {
    if (part === "summary") {
      const found = value("summary");
      return found ? paintSystem(found, panel, width, true) : void kit.line(panel, tr("px.nd.reading"), theme().accent);
    }
    const item = part === "updates" && guide ? items().find((one) => idOf(one) === picks.updates) : picked();
    if (!item) return void kit.line(panel, value(part) ? "-" : tr("px.nd.reading"), theme().textDim);
    const found = more.key === moreKey() ? more : undefined;
    if ("upid" in item) return paintTask(item, found, panel, width);
    if ("package" in item) return paintUpdate(item, found, panel, width);
    if ("file" in item) return paintCertificate(item, panel, width);
    const { symbol, word, tone } = serviceState(item);
    kit.fields([
      ...(under ? [] : [{ label: "px.nd.description" as const, value: clean(item.description) || "-" }]),
      { label: "px.nd.state", value: `${symbol} ${word}${item.detail && item.state !== "running" ? ` (${clean(item.detail)})` : ""}`, ...(tone ? { tone } : {}) },
      { label: "px.nd.boot", value: bootText(item) },
    ], panel, width);
    if (item.essential) say(panel, `◆ ${tr("px.nd.essentialNote")}`, width, theme().warn);
  }

  function paintUpdate(item: NodeUpdate, found: typeof more | undefined, panel: BoxRenderable, width: number) {
    if (item.title) say(panel, clean(item.title), width);
    kit.fields([
      { label: "px.nd.installed", value: item.installed ? clean(item.installed) : tr("px.nd.fresh") }, { label: "px.nd.newVersion", value: clean(item.version) }, { label: "px.nd.origin", value: clean(item.origin ?? "-") },
      ...(item.reboot ? [{ label: "px.nd.restart" as const, value: `! ${tr("px.nd.needsReboot")}`, tone: "warn" as const }] : []),
    ], panel, width);
    heading(panel, "px.nd.changelog");
    if (found?.failure) return kit.failure(found.failure, panel, width);
    const changelog = found?.found?.changelog;
    if (!changelog) return void kit.line(panel, tr("px.nd.readingMore"), theme().accent);
    const lines = changelog.changelog.trimEnd().split("\n").map(clean);
    if (!lines.join("").trim()) return void say(panel, `○ ${tr("px.nd.changelogEmpty")}`, width, theme().textDim);
    plain(lines.slice(0, NOTES_LINES).join("\n"), panel);
    if (lines.length > NOTES_LINES) say(panel, tr("px.nd.moreLines", { n: lines.length - NOTES_LINES }), width, theme().textDim);
  }

  function paintCertificate(item: NodeCertificate, panel: BoxRenderable, width: number) {
    const { symbol, word, tone } = certificateState(item);
    kit.fields([
      { label: "px.nd.state", value: `${symbol} ${word}`, ...(tone ? { tone } : {}) },
      { label: "px.nd.issuer", value: nameOf(item.issuer) }, { label: "px.nd.subject", value: nameOf(item.subject) }, { label: "px.nd.names", value: item.names.map(clean).join(", ") || "-" },
      { label: "px.nd.validFrom", value: dateText(item.notBefore) }, { label: "px.nd.validTo", value: dateText(item.notAfter) }, ...(item.daysLeft === null ? [] : [{ label: "px.nd.daysLeft" as const, value: String(Math.max(0, item.daysLeft)) }]),
      { label: "px.nd.fingerprint", value: clean(item.fingerprint ?? "-") },
    ], panel, width);
  }

  function paintTask(item: NodeTask, found: typeof more | undefined, panel: BoxRenderable, width: number) {
    const { symbol, word, tone } = taskState(item);
    kit.fields([
      { label: "px.nd.state", value: `${symbol} ${word}`, ...(tone ? { tone } : {}) },
      ...(item.status && item.state !== "ok" && item.state !== "running" ? [{ label: "px.nd.exit" as const, value: clean(item.status) }] : []),
      { label: "px.nd.kind", value: clean(item.type) }, { label: "px.nd.target", value: clean(item.target ?? "-") }, { label: "px.nd.user", value: clean(item.user ?? "-") },
      { label: "px.nd.start", value: dateText(item.startedAt) }, ...(item.endedAt ? [{ label: "px.nd.end" as const, value: dateText(item.endedAt) }] : []), { label: "px.nd.duration", value: spanText(item.durationSeconds) },
      { label: "px.nd.fullId", value: clean(item.upid) },
    ], panel, width);
    heading(panel, "px.nd.taskLog");
    if (found?.failure) return kit.failure(found.failure, panel, width);
    const task = found?.found?.task;
    if (!task) return void kit.line(panel, tr("px.nd.readingMore"), theme().accent);
    const { lines, total } = task.log;
    if (!lines.length) return void say(panel, `○ ${tr("px.nd.taskLogEmpty")}`, width, theme().textDim);
    if (lines.length < total) say(panel, tr("px.nd.taskLogCut", { n: lines.length, total }), width, theme().textDim);
    plain(lines.map(clean).join("\n"), panel);
  }

  /* ---------------------------------------------------------------- Keys */

  function again() {
    if (lost()) return retry(true);
    kit.notice("");
    refresh(true);
    kit.load();
  }

  /** Keys of the bar, the ones that change something first. */
  function keys(): ScreenKey[] {
    const { hint } = kit;
    const back = hint("Esc", guide ? "px.nd.key.list" : text || (part === "tasks" && errors) || (part === "log" && filtering()) ? "px.key.clear" : "px.key.guests", "escape");
    const rest = [back, hint(METRIC_KEYS.panel, "px.mt.key.panel", METRIC_KEYS.panel), hint("u", "key.refresh", "u"), hint("Tab", "px.key.panel", "tab")];
    if (lost()) return [hint("u", "px.key.again", "u"), ...rest.filter(({ key }) => key !== "u")];
    const other = names().length > 1 ? [hint(NODE_KEYS.node, "px.key.otherNode", NODE_KEYS.node)] : [];
    const moves = [hint("←→", "px.nd.key.part", "right"), ...other];
    const scroll = hint("PgUp/Dn", "px.key.scroll");
    if (!usable() || value(part) === undefined) return [...moves, ...rest];
    const chosen = service();
    const own: ScreenKey[] = part === "summary" ? [
      hint(NODE_KEYS.reboot, "px.nd.key.reboot", NODE_KEYS.reboot),
      hint(NODE_KEYS.shutdown, "px.nd.key.shutdown", NODE_KEYS.shutdown),
      hint(NODE_KEYS.guestsStart, "px.gr.key.guestsStart", NODE_KEYS.guestsStart),
      hint(NODE_KEYS.guestsStop, "px.gr.key.guestsStop", NODE_KEYS.guestsStop),
      ...(names().length > 1 ? [hint(NODE_KEYS.guestsMigrate, "px.gr.key.guestsMigrate", NODE_KEYS.guestsMigrate)] : []),
    ]
      : part === "services" ? [...(chosen ? serviceActions(chosen).filter((action) => action !== "stop" || !stopRefusal(chosen)).map((action) => hint(NODE_KEYS[action], `px.nd.key.${action}`, NODE_KEYS[action])) : []), hint(NODE_KEYS.filter, "key.filter", NODE_KEYS.filter)]
      : part === "updates" ? [hint(NODE_KEYS.refresh, "px.nd.key.refresh", NODE_KEYS.refresh), ...(guide ? [hint(CONSOLE_KEY, "px.key.shell", CONSOLE_KEY)] : value("updates")!.updates.length ? [hint(NODE_KEYS.guide, "px.nd.key.guide", NODE_KEYS.guide)] : [])]
      : part === "network" ? [...(value("network")!.dns ? [hint(NODE_KEYS.dns, "px.nd.key.dns", NODE_KEYS.dns)] : []), ...(value("network")!.time ? [hint(NODE_KEYS.timezone, "px.nd.key.time", NODE_KEYS.timezone)] : [])]
      : part === "log" ? [hint(NODE_KEYS.only, "px.nd.key.filter", NODE_KEYS.only)]
      : part === "tasks" ? [hint(NODE_KEYS.only, errors ? "px.nd.key.all" : "px.nd.key.errors", NODE_KEYS.only)] : [];
    const walks = items().length && !guide ? [hint("↑↓", "px.key.select")] : [hint("↑↓", "px.key.scroll")];
    return [...own, ...moves, ...rest, ...walks, scroll];
  }

  /** What the scroll keys move: the lines of the log, or the whole panel. */
  const scroller = () => (part === "log" && tail && !tail.box.isDestroyed && tail.box.parent ? tail.box : kit.box());

  /** Whether the key is of the panel. The ones that go to another panel are of the screen. */
  function press(key: string): boolean {
    if (key === "u") again();
    else if (key === "left" || key === "right") { if (lost()) return false; step(key === "right" ? 1 : -1); }
    else if (key === NODE_KEYS.node) nextNode();
    else if (key === CONSOLE_KEY) { if (!usable()) return false; kit.shell(node); }
    else if (["up", "down", "j", "k"].includes(key)) {
      const by = key === "up" || key === "k" ? -1 : 1;
      const ids = usable() && !guide ? items().map(idOf) : [];
      const next = ids[Math.max(0, Math.min(ids.length - 1, ids.indexOf(picks[part] ?? "") + by))];
      if (next === undefined) scroller().scrollBy(by); else pick(next);
    }
    else if (!usable() || value(part) === undefined) return false;
    else if (part === "summary" && (key === NODE_KEYS.reboot || key === NODE_KEYS.shutdown)) power(key === NODE_KEYS.reboot ? "reboot" : "shutdown");
    else if (part === "summary" && key === NODE_KEYS.guestsStart) guestsPower("start");
    else if (part === "summary" && key === NODE_KEYS.guestsStop) guestsPower("stop");
    else if (part === "summary" && key === NODE_KEYS.guestsMigrate) openMigrateAll();
    else if (part === "services" && key === NODE_KEYS.filter) kit.filter();
    else if (part === "services") {
      const action = (["start", "stop", "restart", "reload"] as const).find((name) => NODE_KEYS[name] === key);
      if (!action) return false;
      act(action);
    }
    else if (part === "updates" && key === NODE_KEYS.refresh) refreshList();
    else if (part === "updates" && key === NODE_KEYS.guide) showGuide(true);
    else if (part === "network" && key === NODE_KEYS.dns) openDns();
    else if (part === "network" && key === NODE_KEYS.timezone) openZone();
    else if (part === "log" && key === NODE_KEYS.only) openLogFilter();
    else if (part === "tasks" && key === NODE_KEYS.only) toggleErrors();
    else return false;
    return true;
  }

  return {
    wide, refresh, paint, paintItem, keys, press, scroller,
    get text() { return text; },
    /** The node on the screen, for what opens from it. */
    get node() { return node; },
    search,
    /** What the detail is about: another subject starts at its top. */
    subject: () => `node:${here()}/${part}/${picks[part] ?? ""}`,
    detailTitle: () => { const item = picked(); return item ? rowOf(item).name : part === "summary" ? clean(node) : ""; },
    /** Opens on a node, at its summary. A node that the person waits for stays, since its connection is the one that dropped. */
    enter(name: string) {
      if (gone?.key !== here() || gone.hidden) node = name;
      part = "summary";
      text = "";
      errors = guide = false;
      log = NO_FILTER;
      reads.delete(keyOf("log"));
      top();
      settle();
      refresh(true);
    },
    /** The server answered: a part that waited for it is read. */
    arrived: () => { if (kit.open() && read(part) === undefined) refresh(); },
    /** Esc takes back one thing at a time; false when there is nothing left and the guests come back. */
    back(): boolean {
      if (guide) showGuide(false);
      else if (text) search("");
      else if (part === "tasks" && errors) toggleErrors();
      else if (part === "log" && filtering()) askLog(NO_FILTER);
      else return false;
      return true;
    },
    /** An action ended: what it may have changed is read again, and a node that takes the connection with it is waited for. */
    ended(job: NodeJob, data: unknown) {
      for (const key of reads.keys()) if (key.startsWith(`${job.connection}/${job.node}/`) && !key.endsWith("/log")) reads.set(key, { ...reads.get(key)!, at: 0 });
      if (job.kind === "nodePower" && (data as { plan?: { throughNode?: boolean } } | undefined)?.plan?.throughNode) gone = { key: `${job.connection}/${job.node}`, action: job.action, seen: false, still: false, hidden: false };
    },
    leave() {
      if (moreTimer) clearTimeout(moreTimer);
      moreTimer = undefined;
      ++moreVersion;
    },
  };
}
