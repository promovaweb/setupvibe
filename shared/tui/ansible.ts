/**
 * Ansible screen of the TUI (spec 0109, FR-011): the projects of this machine
 * and, in the chosen one, machines, secrets, keys and diagnosis.
 *
 *   ╭ Projects · 2 ─────────╮╭ infra · Machines ─────────────────────╮
 *   │▌ infra   ✓ opens      ││ ◉ Machines  ○ Secrets  ○ Keys         │
 *   │  ~/infra · production ││ [n] New machine  [t] Test             │
 *   ╰───────────────────────╯╰───────────────────────────────────────╯
 *
 * On a narrow terminal there is one panel at a time: Enter opens the project
 * and Esc goes back to the list. Every change goes through its command in
 * three steps, with the plan and the difference of the files first; the key
 * that opened the plan confirms it and any other leaves it. What is typed in
 * a hidden field stays in the job only until the command takes it, and is
 * wiped when the plan is left, when something fails and when the screen
 * closes.
 */
import { BoxRenderable, TextRenderable } from "@opentui/core";
import type { DoctorCheck, HostFacts, PingResult } from "../ansible/connect.ts";
import type { Result } from "../core/cli/registry.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { failureOf, keyNeed, keyOf, readChecks, readMachines, readProjects, readSecrets, runAnsibleCommand, shortPath, type Failure, type MachinesRead, type ProjectView, type SecretsRead } from "./ansible-data.ts";
import { groupForm, groupRemoveJob, hostForm, hostRemoveJob, keyConfirmForm, keyExportForm, keyGenerateJob, keyImportForm, keySetForm, projectAddForm, projectInitForm, projectRemoveJob, protectJob, secretForm, secretRemoval, variableForm, variableRemoveForm, type At, type Form, type Job, type Scope } from "./ansible-forms.ts";
import { BLANK, cut, line, lineWindow, paragraph, span, type Line, type Window } from "./ansible-lines.ts";
import { doctorPart, failureLines, findingItem, groupOf, isNoop, itemsOf, keyCheck, keysPart, machineOf, machinesPart, PARTS, planLines, projectLines, resultLines, secretItem, secretsPart, type Check, type Part, type PartView } from "./ansible-panels.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { proxmoxForm } from "./proxmox-form.ts";

/** From this width on, the list of projects stays beside the project. */
const WIDE = 110;
/** From this width on, the detail of an item stays beside the list of its part. */
const SPLIT = 100;
/** Time the cursor rests on a project before it is read. */
const REST_MS = 150;

type Phase =
  | { kind: "idle" }
  | { kind: "planning" | "running"; job: Job }
  | { kind: "plan" | "done"; job: Job; data: unknown }
  | { kind: "failed"; job: Job; failure: Failure };

interface Entry { loading: boolean; data?: unknown; failure?: Failure }
interface Tested { checks: Map<string, Check>; facts: Map<string, HostFacts | "reading">; identity: string[] }
interface Action { key: string; label: string; run: () => void }

/** Commands that have no `--yes`: the typed name confirms, or nothing changes. */
const WITHOUT_YES = new Set(["key rotate", "key remove", "key export"]);
const HIDDEN = ["value-stdin", "key-stdin", "passphrase-stdin"];

export function createAnsibleScreen(): Screen {
  let views: ProjectView[] | undefined;
  let listFailure: Failure | undefined;
  let level: "projects" | "project" = "projects";
  let project: string | undefined;
  let part: Part = "machines";
  let phase: Phase = { kind: "idle" };
  let notice: string | undefined;
  let filter = "";
  let filtering = false;
  let visible = false;
  let context: ScreenContext | undefined;
  let dialog: { close: () => void } | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Order of the job on the screen: an answer of an older one is dropped. */
  let turn = 0;
  let paint = () => {};
  let scroll = (_page: 1 | -1 | "up" | "down") => {};
  const environments = new Map<string, string>();
  const chosen = new Map<Part, string>();
  const reads = new Map<string, Entry>();
  const tests = new Map<string, Tested>();

  const view = () => views?.find((one) => one.project.name === project);
  const environment = (): string | undefined => {
    const names = view()?.environments.map((one) => one.name) ?? [];
    const kept = environments.get(project ?? "");
    return kept !== undefined && names.includes(kept) ? kept : names[0];
  };
  const at = (): At => ({ project: project!, environment: environment()! });
  const here = () => `${project}|${environment()}`;
  const tested = (key = here()): Tested => {
    if (!tests.has(key)) tests.set(key, { checks: new Map(), facts: new Map(), identity: [] });
    return tests.get(key)!;
  };
  const redraw = () => { if (visible) paint(); };

  /* ----------------------------------------------------------------- Reads */

  function readList() {
    try {
      views = readProjects();
      listFailure = undefined;
    } catch (e) {
      listFailure = failureOf(e);
    }
    if (!views?.some((one) => one.project.name === project)) { project = views?.[0]?.project.name; level = "projects"; }
  }

  const readKey = (which = part) => (which === "doctor" ? `${project}||doctor` : `${here()}|${which}`);
  const entry = <T,>(which = part) => reads.get(readKey(which)) as (Omit<Entry, "data"> & { data?: T }) | undefined;

  /** Reads the open part once; `again` reads it even when it is already here. */
  function load(again = false) {
    if (!visible || part === "keys" || !project || !view()?.exists || (part !== "doctor" && !environment())) return;
    const key = readKey();
    const before = reads.get(key);
    if (before?.loading || (before && !again)) return;
    const [name, env, which] = [project, environment()!, part];
    const now: Entry = { loading: true, data: before?.data };
    reads.set(key, now);
    // The first frame says that it is reading before the files are opened.
    void Bun.sleep(0).then((): Promise<unknown> => (which === "machines" ? readMachines(name, env) : which === "secrets" ? readSecrets(name, env) : readChecks(name)))
      .then((data) => { now.data = data; }, (e: unknown) => { now.failure = failureOf(e); now.data = undefined; })
      .finally(() => { now.loading = false; if (reads.get(key) === now) redraw(); });
  }

  /** Forgets what was read, since a change may have touched any of it. */
  function refresh() {
    reads.clear();
    readList();
    load();
    redraw();
  }

  function openProject(name: string, enter: boolean) {
    if (timer) clearTimeout(timer);
    const moved = project !== name;
    project = name;
    if (moved) chosen.clear();
    if (enter) { level = "project"; filter = ""; load(); }
    else timer = setTimeout(() => { load(); redraw(); }, REST_MS);
    paint();
  }
  function show(next: Part) {
    level = "project";
    part = next;
    filter = "";
    load();
    paint();
  }
  function useEnvironment(name: string) {
    environments.set(project!, name);
    if (part !== "keys") chosen.delete(part);
    load();
    paint();
  }

  /* --------------------------------------------------------------- Changes */

  const wipe = (job: Job) => { job.secret = undefined; };
  function setPhase(next: Phase) {
    phase = next;
    redraw();
  }
  function leave(message?: string) {
    if ("job" in phase) wipe(phase.job);
    turn++;
    phase = { kind: "idle" };
    notice = message;
    paint();
  }
  const outcome = (result: Result) => {
    if (result.code) throw Object.assign(new Error(typeof result.text === "string" ? result.text : result.text()));
    return result.data;
  };

  function start(job: Job) {
    const mine = ++turn;
    notice = undefined;
    setPhase({ kind: "planning", job });
    runAnsibleCommand({ ...job.request, options: { ...job.request.options, "dry-run": true } }, job.secret).then(outcome).then(
      (data) => { if (mine === turn) { if (isNoop(job, data)) wipe(job); setPhase({ kind: "plan", job, data }); } },
      (e: unknown) => { wipe(job); if (mine === turn) setPhase({ kind: "failed", job, failure: failureOf(e) }); },
    );
  }

  function confirm(job: Job, data: unknown) {
    if (isNoop(job, data)) return leave();
    const { path, args, options } = job.request;
    const digest = (data as { digest?: unknown } | undefined)?.digest;
    const { secret } = job;
    wipe(job);
    setPhase({ kind: "running", job });
    runAnsibleCommand({ path, args, options: { ...options, ...(typeof digest === "string" ? { expect: digest } : {}), ...(WITHOUT_YES.has(path.join(" ")) ? {} : { yes: true }) } }, secret).then(outcome).then(
      (done) => {
        const { choose } = job;
        if (choose) chosen.set(choose.startsWith("env:") ? "keys" : choose.startsWith("secret:") ? "secrets" : "machines", choose);
        phase = { kind: "done", job, data: done };
        refresh();
      },
      (e: unknown) => { phase = { kind: "failed", job, failure: failureOf(e) }; refresh(); },
    );
  }

  /** Reads the plan again, or goes back to the form when something has to be typed. */
  function again(job: Job, failure: Failure) {
    const hidden = HIDDEN.some((name) => name in job.request.options);
    if (job.again && (hidden || failure.kind !== "changed")) { leave(); job.again(); } else if (job.request.path.length === 1) { leave(); actions().find((one) => one.key === job.key)?.run(); } else start(job);
  }

  function openForm(make: () => Form) {
    if (!context) return;
    dialog?.close();
    notice = undefined;
    const form = make();
    let next: (() => void) | undefined;
    dialog = proxmoxForm(context.renderer, context.theme, form.look, (values, secret) => {
      const answer = form.submit(values, secret);
      if (typeof answer === "function") next = answer;
      else if ("field" in answer) return answer;
      else next = () => start({ ...answer, again: () => openForm(make) });
      return undefined;
    }, () => {
      dialog = undefined;
      next?.();
      redraw();
    });
  }
  const openExport = () => openForm(() => keyExportForm(at(), (form) => openForm(() => form)));

  /** Tests the machines of the chosen item, or reads one of them. Nothing changes in them. */
  function ask(what: "ping" | "facts") {
    const data = entry<MachinesRead>()?.data;
    const item = selected();
    if (!data || !item) return;
    const key = here();
    const now = tested(key);
    const host = machineOf(item);
    const group = groupOf(item)!;
    const under = (name: string): string[] => {
      const from = data.groups.findIndex((one) => one.name === name);
      const inside = data.groups.slice(from + 1).findIndex((one) => one.depth <= data.groups[from]!.depth);
      return [...new Set(data.groups.slice(from, inside < 0 ? undefined : from + 1 + inside).flatMap((one) => one.hosts))];
    };
    const names = host ? [host] : group === "all" ? data.hosts.map((one) => one.name) : under(group);
    const limit = host ?? (group === "all" ? undefined : group);
    if (!names.length || (what === "facts" && !host)) return;
    const job: Job = {
      title: tr(what === "ping" ? "ans.t.k.test" : "ans.t.k.facts"), key: what === "ping" ? "t" : "f", body: [], done: "",
      request: { path: [what], args: what === "facts" ? [host!] : [], options: { ...(what === "ping" && limit ? { limit } : {}), project: at().project, env: at().environment } },
    };
    if (what === "ping") for (const name of names) now.checks.set(name, "testing");
    else now.facts.set(host!, "reading");
    paint();
    runAnsibleCommand(job.request).then((result) => {
      // The command ends with an error code when a machine fails, and still brings all of them.
      if (what === "ping") {
        const { hosts, warnings } = result.data as PingResult;
        for (const one of hosts) now.checks.set(one.host, one);
        now.identity = [...new Set(warnings.map((one) => `${one.file}:${one.line}`))];
      } else now.facts.set(host!, (result.data as { facts: HostFacts }).facts);
    }).catch((e: unknown) => {
      if (phase.kind === "idle") phase = { kind: "failed", job, failure: failureOf(e) };
      if (what === "facts") now.facts.delete(host!);
    }).finally(() => {
      for (const name of names) if (now.checks.get(name) === "testing") now.checks.delete(name);
      redraw();
    });
  }

  /* ----------------------------------------------------------------- Parts */

  /** Why the open part has nothing to show, or its content. */
  function content(width: number): { lines: Line[] } | PartView {
    const now = view();
    if (!now) return { lines: [] };
    if (!now.exists) return { lines: [...paragraph(`✗ ${tr("ans.t.gone")}`, width, "error"), BLANK, ...paragraph(tr("ans.t.goneBody", { path: shortPath(now.project.path) }), width)] };
    if (now.failure) return { lines: failureLines(now.failure, width, tr("ans.t.retry")) };
    if (part !== "doctor" && !now.environments.length) return { lines: [...paragraph(`! ${tr("ans.t.noEnvironment")}`, width, "warn"), BLANK, ...paragraph(tr("ans.t.noEnvironmentBody"), width), ...paragraph("inventory/producao/hosts.yml", width, "accent")] };
    if (part === "keys") return keysPart(now, width);
    const read = entry();
    if (read?.failure) return { lines: failureLines(read.failure, width, tr("ans.t.retry")) };
    if (!read?.data) return { lines: [line(span(tr("ans.t.reading"), "warn"))] };
    if (part === "machines") return machinesPart(read.data as MachinesRead, { ...tested(), sources: now.environments.find((one) => one.name === environment())?.sources ?? [], filter }, width);
    if (part === "secrets") return secretsPart(read.data as SecretsRead, at(), keyOf(now, environment()), filter, width);
    return doctorPart(read.data as DoctorCheck[], width);
  }

  function selected(list: readonly Line[] = lastList): string | undefined {
    const items = itemsOf(list);
    const wanted = part === "keys" ? `env:${environment()}` : chosen.get(part);
    return wanted !== undefined && items.includes(wanted) ? wanted : items[0];
  }
  /** Lines of the part as they were last drawn, which is what the keys walk on. */
  let lastList: Line[] = [];

  function choose(item: string) {
    if (part === "keys") return useEnvironment(item.slice(4));
    chosen.set(part, item);
    paint();
  }
  function move(step: number) {
    if (level === "projects") {
      const names = shownProjects();
      const next = names[Math.max(0, Math.min(names.length - 1, names.indexOf(project ?? "") + step))];
      if (next !== undefined && next !== project) openProject(next, false);
      return;
    }
    const items = itemsOf(lastList);
    const next = items[Math.max(0, Math.min(items.length - 1, items.indexOf(selected() ?? "") + step))];
    if (next === undefined) return scroll(step > 0 ? "down" : "up");
    // At the end of the list the same key goes on through the detail.
    if (next === selected()) return scroll(step > 0 ? "down" : "up");
    choose(next);
  }
  const shownProjects = () => itemsOf(projectLines(views ?? [], level === "projects" ? filter : "", 60));

  /** What can be done now, in the order of the strip. */
  function actions(): Action[] {
    const now = view();
    const act = (key: string, label: TextKey, run: () => void): Action => ({ key, label: tr(label), run });
    if (level === "projects" || !now?.exists) {
      return [
        ...(now && !now.exists ? [act("e", "ans.t.k.point", () => openForm(() => projectAddForm(now.project)))] : []),
        act("n", "ans.t.k.add", () => openForm(() => projectAddForm())),
        act("i", "ans.t.k.init", () => openForm(projectInitForm)),
        ...(now ? [act("d", "ans.t.k.takeOut", () => start(projectRemoveJob(now.project.name)))] : []),
      ];
    }
    const env = environment();
    if (env === undefined) return [];
    const item = selected();
    const row = keyOf(now, env);
    const need = keyNeed(row);
    const other = now.environments.length > 1 && part !== "keys" && part !== "doctor"
      ? [act("o", "ans.t.k.environment", () => { const names = now.environments.map((one) => one.name); useEnvironment(names[(names.indexOf(env) + 1) % names.length]!); })] : [];
    if (part === "machines") {
      const data = entry<MachinesRead>()?.data;
      if (!data) return other;
      const host = data.hosts.find((one) => one.name === machineOf(item));
      const group = groupOf(item);
      const scope: Scope = host ? { kind: "host", name: host.name } : { kind: "group", name: group && group !== "ungrouped" ? group : "all" };
      const own = data.own[`${scope.kind}:${scope.name}`] ?? [];
      return [
        act("n", "ans.t.k.host", () => openForm(() => hostForm(at(), data, undefined, group))),
        act("g", "ans.t.k.group", () => openForm(() => groupForm(at(), data))),
        act("v", "ans.t.k.variable", () => openForm(() => variableForm(at(), data.places, scope))),
        ...(host && !host.readOnly ? [act("e", "ans.t.k.edit", () => openForm(() => hostForm(at(), data, host)))] : []),
        ...(host ? (host.readOnly ? [] : [act("d", "ans.t.k.remove", () => start(hostRemoveJob(at(), host.name)))]) : group && group !== "all" && group !== "ungrouped" ? [act("d", "ans.t.k.remove", () => start(groupRemoveJob(at(), group)))] : []),
        ...(own.length ? [act("x", "ans.t.k.variableRemove", () => openForm(() => variableRemoveForm(at(), scope, own)))] : []),
        ...(data.hosts.length ? [act("t", "ans.t.k.test", () => ask("ping"))] : []),
        ...(host ? [act("f", "ans.t.k.facts", () => ask("facts"))] : []),
        ...other,
      ];
    }
    if (part === "secrets") {
      const data = entry<SecretsRead>()?.data;
      if (!data) return other;
      const secret = data.secrets.find((one) => secretItem(one) === item);
      const finding = data.findings.find((one) => findingItem(one) === item);
      // Without a key nothing can be saved: the same keys open the part that gives one.
      const toKeys = () => show("keys");
      const make = (way: "type" | "generate") => (need === "none" ? openForm(() => secretForm(at(), data.places, data.secrets, way)) : toKeys());
      const protect = () => {
        if (need !== "none") return toKeys();
        if (!finding) { chosen.set("secrets", findingItem(data.findings[0]!)); return paint(); }
        const job = protectJob(at(), finding);
        if (job) return start(job);
        notice = `! ${tr("ans.t.o.byHand")}`;
        paint();
      };
      return [
        act("n", "ans.t.k.secret", () => make("type")), act("g", "ans.t.k.secretGenerate", () => make("generate")),
        ...(secret?.scope && secret.opened && need === "none" ? [act("e", "ans.t.k.secretChange", () => openForm(() => secretForm(at(), data.places, data.secrets, "type", secret))), act("d", "ans.t.k.remove", () => { const next = secretRemoval(at(), secret); if ("look" in next) openForm(() => next); else start(next); })] : []),
        ...(data.findings.length ? [act("p", "ans.t.k.protect", protect)] : []),
        ...other,
      ];
    }
    if (part === "keys") {
      if (!row) return [];
      if (need === "pending") return [act("t", "ans.t.k.finish", () => openForm(() => keyConfirmForm(at(), "rotate", row)))];
      return [
        ...(need === "new" ? [act("g", "ans.t.k.generate", () => start(keyGenerateJob(at())))] : []),
        ...(need === "none" ? [act("s", "ans.t.k.export", openExport), act("t", "ans.t.k.rotate", () => openForm(() => keyConfirmForm(at(), "rotate", row)))] : []),
        act("r", "ans.t.k.register", () => openForm(() => keySetForm(at()))),
        act("i", "ans.t.k.import", () => openForm(() => keyImportForm(at()))),
        ...(row.stored ? [act("d", "ans.t.k.keyRemove", () => openForm(() => keyConfirmForm(at(), "remove", row)))] : []),
      ];
    }
    const check = entry<DoctorCheck[]>()?.data?.find((one) => one.id === item);
    const target = check && keyCheck(check);
    return target ? [act("return", "ans.t.k.solve", () => { environments.set(project!, target); show("keys"); })] : [];
  }

  /** What the keys do while a plan, a run or a result is on the screen. */
  function phaseActions(): Action[] {
    const now = phase;
    if (now.kind === "plan") return isNoop(now.job, now.data) ? [{ key: "return", label: tr("ans.t.k.back"), run: () => leave() }] : [{ key: now.job.key, label: tr("ans.t.confirm"), run: () => confirm(now.job, now.data) }, { key: "escape", label: tr("ans.t.cancel"), run: () => leave(tr("ans.t.cancelled")) }];
    if (now.kind === "done") return [{ key: "return", label: tr("ans.t.k.back"), run: () => leave() }, ...(now.job.copyOf ? [{ key: "s", label: tr("ans.t.k.export"), run: () => { environments.set(project!, now.job.copyOf!); leave(); openExport(); } }] : [])];
    if (now.kind === "failed") return [...(now.failure.kind === "missing" ? [] : [{ key: "r", label: tr("ans.t.again"), run: () => again(now.job, now.failure) }]), { key: "return", label: tr("ans.t.k.back"), run: () => leave() }];
    return [];
  }

  /* ---------------------------------------------------------------- Screen */

  const NAMES: Record<string, string> = { return: "Enter", escape: "Esc" };
  const hint = ({ key, label, run: _run }: Action): ScreenKey => ({ key: NAMES[key] ?? key, action: label, press: key });

  return {
    id: "ansible",
    get title() { return tr("tab.ansible"); },
    description: "Ansible projects: machines, secrets, keys and diagnosis",
    get keys() {
      if (phase.kind !== "idle") return phaseActions().map(hint);
      if (filtering) return [{ key: "Enter", action: tr("ans.t.k.filterKeep"), press: "return" }, { key: "Esc", action: tr("ans.t.k.filterClear"), press: "escape" }];
      return [
        ...actions().map(hint),
        ...(level === "projects" ? (views?.length ? [{ key: "Enter", action: tr("ans.t.k.open"), press: "return" }] : []) : [{ key: "←→", action: tr("ans.t.k.part") }]),
        ...(views?.length && part !== "keys" && part !== "doctor" ? [{ key: "/", action: tr("ans.t.k.filter"), press: "/" }] : []),
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: (ctx) => {
      context = ctx;
      dialog?.close();
      const { renderer, theme } = ctx;
      const root = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, gap: 2, minHeight: 0 });
      const side = panel(renderer, theme, { title: "", width: 40 });
      const main = panel(renderer, theme, { title: "", flexGrow: 1, flexBasis: 0 });
      for (const box of [side, main]) { box.minHeight = 0; box.minWidth = 0; box.overflow = "hidden"; box.paddingRight = 0; }
      root.add(side);
      root.add(main);
      const strip = (parent: BoxRenderable) => { const box = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 }); parent.add(box); return box; };
      let queued = false;
      const resized = () => {
        if (queued) return;
        queued = true;
        queueMicrotask(() => { queued = false; if (paint === draw && !renderer.isDestroyed) draw(); });
      };
      const sideStrip = strip(side);
      const list = lineWindow(renderer, theme, 36, { choose: (name) => openProject(name, true), resized });
      side.add(list.box);
      const mainStrip = strip(main);
      const body = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, minHeight: 0, gap: 1 });
      main.add(body);
      const items: Window = lineWindow(renderer, theme, 70, { choose, resized });
      const detail: Window = lineWindow(renderer, theme, 50, { resized });
      body.add(items.box);
      body.add(detail.box);

      /** Chips in as many rows as they need. */
      function chips(box: BoxRenderable, width: number, rows: Array<Array<{ text: string; tone: Theme["text"]; click?: () => void }>>) {
        for (const child of box.getChildren()) child.destroyRecursively();
        for (const entries of rows) {
          let room = 0;
          let row: BoxRenderable | undefined;
          for (const { text, tone, click } of entries) {
            const size = Bun.stringWidth(text) + 2;
            if (!row || room < size - 2) {
              row = new BoxRenderable(renderer, { flexDirection: "row", height: 1, flexShrink: 0, gap: 2 });
              box.add(row);
              room = width;
            }
            room -= size;
            const node = new TextRenderable(renderer, { content: cut(text, width), fg: tone, selectable: false, flexShrink: 0, wrapMode: "none" });
            if (click) node.onMouseDown = (event) => { event.stopPropagation(); click(); };
            row.add(node);
          }
        }
        if (rows.some((entries) => entries.length)) box.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
      }
      const buttons = (all: Action[]) => all.map((one) => ({ text: `[${NAMES[one.key] ?? one.key}] ${one.label}`, tone: theme.accent, click: one.run }));

      function draw() {
        if (renderer.isDestroyed) return;
        const whole = renderer.width - 2;
        const wide = renderer.width >= WIDE;
        const nothing = !views?.length;
        const busy = phase.kind !== "idle";
        side.visible = wide ? !nothing || !busy : level === "projects" && !busy;
        main.visible = busy || (!nothing && (wide || level === "project"));
        const sideWidth = main.visible ? Math.max(36, Math.min(52, Math.floor(renderer.width * 0.3))) : whole;
        side.width = main.visible ? sideWidth : "100%";
        const onList = level === "projects" && !busy;
        const mark = (box: BoxRenderable, on: boolean, title: string, width: number, tone = theme.borderActive) => {
          box.title = ` ${cut(title, width - 8)} `;
          box.borderColor = on ? tone : theme.border;
          box.titleColor = on ? theme.accent : theme.textDim;
        };
        const say = notice ? [...paragraph(notice, (main.visible ? whole - sideWidth : whole) - 8, notice.startsWith("!") ? "warn" : "dim"), BLANK] : [];
        const searching = filtering || filter ? [line(span("/ ", "accent"), span(filter, "strong"), span(filtering ? "▏" : "", "accent")), BLANK] : [];

        if (side.visible) {
          mark(side, onList, `${icon("ansible")}  ${tr("ans.t.projects")}${views?.length ? ` · ${views.length}` : ""}`, sideWidth);
          const room = sideWidth - 4;
          chips(sideStrip, room, [onList ? buttons(actions()) : []]);
          const width = Math.max(20, sideWidth - 6);
          const rows = listFailure ? failureLines(listFailure, width, tr("ans.t.retry")) : !views ? [line(span(tr("ans.t.reading"), "warn"))]
            : nothing ? [...paragraph(`○ ${tr("ans.t.none")}`, width, "strong"), ...paragraph(tr("ans.t.noneBody"), width, "dim")] : projectLines(views, level === "projects" ? filter : "", width);
          list.set([...(main.visible ? [] : say), ...(onList ? searching : []), ...rows], project);
        }
        lastList = [];
        if (main.visible) {
          const mainWidth = side.visible ? whole - sideWidth - 2 : whole;
          const width = mainWidth - 6;
          if (busy && phase.kind !== "idle") {
            const { job, kind } = phase;
            const tone = kind === "plan" ? theme.warn : kind === "done" ? theme.ok : kind === "failed" ? theme.error : theme.accent;
            const word = tr(kind === "planning" || kind === "plan" ? "ans.t.plan" : kind === "running" ? "ans.t.running" : kind === "done" ? "ans.t.result" : "ans.t.failed");
            mark(main, true, `${icon("ansible")}  ${word} · ${job.title}`, mainWidth, tone);
            chips(mainStrip, mainWidth - 4, [buttons(phaseActions())]);
            detail.box.visible = false;
            items.set(phase.kind === "plan" ? planLines(job, phase.data, width) : phase.kind === "done" ? resultLines(job, phase.data, width) : phase.kind === "failed" ? failureLines(phase.failure, width)
              : [line(span(tr(kind === "planning" ? "ans.t.planning" : "ans.t.working"), "warn"))]);
          } else {
            const names = view()?.environments.map((one) => one.name) ?? [];
            const env = environment();
            mark(main, !onList, `${icon("ansible")}  ${project} · ${tr(`ans.t.part.${part}`)}`, mainWidth);
            const now = content(width);
            const split = "list" in now && width >= SPLIT;
            detail.box.visible = split;
            if ("list" in now) lastList = now.list;
            const item = selected();
            // The keys may have changed with the choice, so the strip comes after the list.
            chips(mainStrip, mainWidth - 4, view()?.exists ? [
              PARTS.map((one) => ({ text: `${one === part ? "◉" : "○"} ${tr(`ans.t.part.${one}`)}`, tone: one === part ? theme.accent : theme.text, click: () => show(one) })),
              names.length && part !== "keys" && part !== "doctor" ? [{ text: tr("ans.t.environment"), tone: theme.textDim }, ...names.map((name) => ({ text: `${name === env ? "◉" : "○"} ${name}`, tone: name === env ? theme.accent : theme.text, click: () => useEnvironment(name) }))] : [],
              onList ? [] : buttons(actions()),
            ] : [onList ? [] : buttons(actions())]);
            if (!("list" in now)) items.set([...say, ...now.lines]);
            else {
              const about = item === undefined ? [] : now.detail(item, split ? Math.floor(width / 2) - 3 : width - 4);
              const last = now.list.findLastIndex((one) => one.item === item);
              const inside = about.map((one): Line => ({ ...one, spans: [span("    "), ...one.spans], about: item }));
              items.set([...say, ...now.head, ...searching, ...(split || last < 0 ? now.list : [...now.list.slice(0, last + 1), ...inside, ...(inside.length ? [{ ...BLANK, about: item }] : []), ...now.list.slice(last + 1)])], item);
              if (split) detail.set(about.length ? [line(span(tr("ans.t.detail"), "accent", true)), BLANK, ...about] : []);
            }
          }
        }
        scroll = (step) => {
          const to = !main.visible ? list : detail.box.visible ? detail : items;
          if (step === "up" || step === "down") to.scroll(step === "up" ? -1 : 1); else to.page(step);
        };
        ctx.refreshKeys?.();
      }
      paint = draw;
      root.onSizeChange = resized;
      draw();
      return root;
    },
    onEnter: () => {
      visible = true;
      refresh();
    },
    onLeave: () => {
      visible = false;
      if (timer) clearTimeout(timer);
      dialog?.close();
      // A change that is running goes on; a plan and what was typed for it do not.
      if (phase.kind !== "running" && "job" in phase) { wipe(phase.job); turn++; }
      if (phase.kind !== "running") phase = { kind: "idle" };
      notice = undefined;
      filter = "";
      filtering = false;
    },
    onKey: (name) => {
      const enter = name === "return" || name === "enter";
      const key = enter ? "return" : name;
      if (key === "pageup" || key === "pagedown") { scroll(key === "pageup" ? -1 : 1); return true; }
      if (phase.kind !== "idle") {
        if (key === "up" || key === "down") { scroll(key); return true; }
        const now = phaseActions();
        const action = now.find((one) => one.key === key) ?? (phase.kind === "plan" ? now.at(-1) : key === "escape" || key === "backspace" ? now.find((one) => one.key === "return") : undefined);
        action?.run();
        return true;
      }
      if (filtering) {
        if (key === "escape") { filter = ""; filtering = false; } else if (enter) filtering = false;
        else if (key === "backspace") filter = [...filter].slice(0, -1).join("");
        else if (key === "space") filter += " ";
        else if ([...key].length === 1) filter += key;
        paint();
        return true;
      }
      const said = notice;
      notice = undefined;
      const handled = (() => {
        if (key === "up" || key === "k") move(-1);
        else if (key === "down" || key === "j") move(1);
        else if ((key === "escape" || key === "backspace") && filter) filter = "";
        else if ((key === "escape" || key === "backspace") && level === "project") level = "projects";
        else if (key === "u") { refresh(); return true; }
        else if (key === "/" && views?.length && (level === "projects" || part === "machines" || part === "secrets")) { filter = ""; filtering = true; }
        else {
          const action = actions().find((one) => one.key === key);
          if (action) { action.run(); return true; }
          if (level === "projects") {
            if (!enter || !project) return false;
            openProject(project, true);
          } else if (["left", "right", "h", "l"].includes(key)) show(PARTS[(PARTS.indexOf(part) + (key === "left" || key === "h" ? -1 : 1) + PARTS.length) % PARTS.length]!);
          else return enter;
        }
        paint();
        return true;
      })();
      if (!handled && said) paint();
      return handled;
    },
  };
}
