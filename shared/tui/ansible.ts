/**
 * Ansible screen of the TUI (specs 0109, 0110 and 0113, FR-011): the projects of
 * this machine and, in the chosen one, machines, secrets, keys, diagnosis,
 * playbooks, history, Galaxy, modules, check and templates.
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
 * closes. What takes long can be cancelled, and the screen waits for the
 * program to end before it says so or closes.
 */
import { BoxRenderable, TextRenderable } from "@opentui/core";
import type { GalaxyList, GalaxyOutcome } from "../ansible/galaxy.ts";
import type { LintResult } from "../ansible/lint.ts";
import type { ModuleDetail, ModulePage } from "../ansible/modules.ts";
import type { TemplateDetail, TemplatePlan, TemplateSummary } from "../ansible/templates.ts";
import type { DoctorCheck, HostFacts, PingResult } from "../ansible/connect.ts";
import type { AnsibleRunRecord, AnsibleRunSummary } from "../ansible/history.ts";
import type { Result } from "../core/cli/registry.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { CommandFailure, failureOf, keyNeed, keyOf, readChecks, readHistory, readMachines, readPlaces, readPlaybookDetail, readPlaybooks, readProjects, readRunDetail, readSecrets, runAnsibleCommand, shortPath, type Failure, type MachinesRead, type PlaybooksRead, type ProjectView, type SecretsRead } from "./ansible-data.ts";
import { adhocForm, groupForm, groupRemoveJob, hostForm, hostRemoveJob, keyConfirmForm, keyExportForm, keyGenerateJob, keyImportForm, keySetForm, playbookRetryForm, playbookRunForm, playbookSyntaxForm, projectAddForm, projectInitForm, projectRemoveJob, protectJob, secretForm, secretRemoval, variableForm, variableRemoveForm, type At, type Form, type Job, type Scope } from "./ansible-forms.ts";
import { BLANK, cut, line, lineWindow, paragraph, span, type Line, type Window } from "./ansible-lines.ts";
import { doctorPart, failureLines, findingItem, groupOf, isNoop, itemsOf, keyCheck, keysPart, machineOf, machinesPart, PARTS, planLines, projectLines, resultLines, secretItem, secretsPart, type Check, type Part, type PartView } from "./ansible-panels.ts";
import { applyStdoutLine, createLiveRun, historyPart, isExecutionDoneData, isSyntaxResultData, liveRunLines, playbookFileOf, playbooksPart, runIdOf, runStatusDisplay, type LiveRun, type PlaybookDetailEntry } from "./ansible-run.ts";
import { asksGalaxy, findGalaxy, galaxyPart, isTemplateJob, lintPart, missingSecrets, moduleOf, modulesPart, needsCollections, pagesOf, removable, templateOf, templatesPart, toolPlanLines, toolResultLines, type Detail, type LintRead } from "./ansible-tools.ts";
import { galaxyJob, galaxyRemoveJob, lintFixForm, lintJob, templateForm } from "./ansible-tools-forms.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { proxmoxForm, type FormValues } from "./proxmox-form.ts";

/** From this width on, the list of projects stays beside the project. */
const WIDE = 110;
/** From this width on, the detail of an item stays beside the list of its part. */
const SPLIT = 100;
/** Time the cursor rests on a project before it is read. */
const REST_MS = 150;
/** Time between two looks at the modules while collections are still being read. */
const POLL_MS = 400;
/** Parts that are read with the environment of the project; the others are of the project itself. */
const OF_ENVIRONMENT: readonly Part[] = ["machines", "secrets", "keys"];
/** Parts where the environment changes what is seen or done. */
const WITH_ENVIRONMENT: readonly Part[] = ["machines", "secrets", "playbooks", "templates"];
/** Parts that open without any environment. */
const WITHOUT_ONE: readonly Part[] = ["doctor", "history", "galaxy", "modules", "lint", "templates"];

/** A program at work: with a controller it can be cancelled, and `donePromise` ends after it did. */
interface Work { job: Job; live?: LiveRun; controller?: AbortController; confirm?: "cancel" | "quit"; cancelling?: boolean; donePromise?: Promise<void>; startedAt: number }
type Phase =
  | { kind: "idle" }
  | ({ kind: "planning" } & Work)
  | ({ kind: "running" } & Work)
  | { kind: "plan" | "done"; job: Job; data: unknown }
  | { kind: "failed"; job: Job; failure: Failure };

/** `asked` is the search and the page of a reading of the modules. */
interface Entry { loading: boolean; data?: unknown; failure?: Failure; asked?: string }
interface Tested { checks: Map<string, Check>; facts: Map<string, HostFacts | "reading">; identity: string[] }
interface Action { key: string; label: string; run: () => void }

/** Commands that have no `--yes`: the typed name confirms, or nothing changes. */
const WITHOUT_YES = new Set(["key rotate", "key remove", "key export", "playbook syntax", "playbook cancel"]);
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
  let liveTimer: ReturnType<typeof setInterval> | undefined;
  /** Order of the job on the screen: an answer of an older one is dropped. */
  let turn = 0;
  let paint = () => {};
  let scroll = (_page: 1 | -1 | "up" | "down") => {};
  const environments = new Map<string, string>();
  const chosen = new Map<Part, string>();
  const reads = new Map<string, Entry>();
  const playbookDetails = new Map<string, PlaybookDetailEntry>();
  const runDetails = new Map<string, AnsibleRunRecord>();
  const tests = new Map<string, Tested>();
  const details = new Map<string, Detail<unknown>>();
  /** Details that were read and closed again, which leaves the list whole on a narrow screen. */
  const folded = new Set<string>();
  /** Last check of each project. */
  const checks = new Map<string, LintRead>();
  let modulePage = 1;
  let pollTimer: ReturnType<typeof setTimeout> | undefined;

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

  const readKey = (which = part) => (!OF_ENVIRONMENT.includes(which) ? `${project}||${which}` : `${here()}|${which}`);
  const entry = <T,>(which = part) => reads.get(readKey(which)) as (Omit<Entry, "data"> & { data?: T }) | undefined;

  /** Reads the open part once; `again` reads it even when it is already here. */
  function load(again = false) {
    if (!visible || part === "keys" || part === "lint" || !project || !view()?.exists || (OF_ENVIRONMENT.includes(part) && !environment())) return;
    const key = readKey();
    const before = reads.get(key);
    const asked = part === "modules" ? JSON.stringify([filter, modulePage]) : undefined;
    if (before && before.asked === asked && (before.loading || !again)) return;
    if (pollTimer) clearTimeout(pollTimer);
    const [name, env, which] = [project, environment()!, part];
    const now: Entry = { loading: true, data: before?.data, asked };
    const [search, page] = [filter, String(modulePage)];
    const answer = (path: string[], options: Record<string, string | boolean> = {}) => runAnsibleCommand({ path, args: [], options }).then((result) => result.data);
    reads.set(key, now);
    // The first frame says that it is reading before the files are opened.
    void Bun.sleep(0).then((): Promise<unknown> => (
      which === "machines" ? readMachines(name, env)
        : which === "secrets" ? readSecrets(name, env)
          : which === "playbooks" ? Promise.resolve(readPlaybooks(name))
            : which === "history" ? Promise.resolve(readHistory(name))
              : which === "galaxy" ? answer(["galaxy", "list"], { project: name })
                // With what was already read: the rest comes in the next looks, and the screen never waits for all of it.
                : which === "modules" ? answer(["module", "list"], { project: name, page, partial: true, ...(search ? { search } : {}) })
                  : which === "templates" ? answer(["template", "list"])
                    : readChecks(name)
    ))
      .then((data) => { now.data = data; }, (e: unknown) => { now.failure = failureOf(e); now.data = undefined; })
      .finally(() => {
        now.loading = false;
        if (reads.get(key) !== now) return;
        if (which === "modules" && (now.data as ModulePage | undefined)?.loading) pollTimer = setTimeout(() => { if (part === "modules" && reads.get(key) === now) load(true); }, POLL_MS);
        redraw();
      });
  }

  /** Details of the modules or of the templates, by their names. */
  const detailsOf = <T,>(kind: "module" | "template") => new Map([...details].filter(([key]) => !folded.has(key) && key.startsWith(`${project}|${kind}|`)).map(([key, value]) => [key.slice(`${project}|${kind}|`.length), value as Detail<T>]));
  /** Enter opens the detail, and closes it when it is open. */
  function toggleDetail(kind: "module" | "template", name: string) {
    const key = `${project}|${kind}|${name}`;
    if (details.get(key)?.data && !folded.delete(key)) folded.add(key);
    void loadDetail(kind, name);
    redraw();
  }
  /** Reads the documentation of a module, or a template, once. */
  function loadDetail(kind: "module" | "template", name: string): Promise<unknown> {
    const key = `${project}|${kind}|${name}`;
    const before = details.get(key);
    if (before?.loading || before?.data) return Promise.resolve(before.data);
    const now: Detail<unknown> = { loading: true };
    details.set(key, now);
    redraw();
    return runAnsibleCommand({ path: [kind, "show"], args: [name], options: kind === "module" ? { project: project! } : {} })
      .then(({ data }) => { now.data = kind === "template" ? (data as { template: TemplateDetail }).template : data; }, (err: unknown) => { now.failure = failureOf(err); })
      .finally(() => { now.loading = false; if (details.get(key) === now) redraw(); })
      .then(() => now.data);
  }

  const detailKey = (file: string) => `${project}|${environment() ?? ""}|${file}`;

  function loadPlaybookDetail(file: string, force = false) {
    const env = environment();
    if (!project || !env) return;
    const key = detailKey(file);
    const prev = playbookDetails.get(key);
    if (prev?.loading || (prev && !force)) return;
    const now: PlaybookDetailEntry = { loading: true, data: prev?.data };
    playbookDetails.set(key, now);
    redraw();
    const [p, e] = [project, env];
    void readPlaybookDetail(p, e, file)
      .then((data) => { now.data = data; now.failure = undefined; }, (err: unknown) => { now.failure = failureOf(err); now.data = undefined; })
      .finally(() => { now.loading = false; if (playbookDetails.get(key) === now) redraw(); });
  }

  function loadRunDetail(id: string) {
    try {
      const full = readRunDetail(id);
      if (full) runDetails.set(id, full);
    } catch {
      // Summary stays visible even if detail could not be read.
    }
    redraw();
  }

  /** Forgets what was read, since a change may have touched any of it. */
  function refresh() {
    reads.clear();
    playbookDetails.clear();
    runDetails.clear();
    details.clear();
    folded.clear();
    readList();
    load();
    redraw();
  }

  function openProject(name: string, enter: boolean) {
    if (timer) clearTimeout(timer);
    const moved = project !== name;
    project = name;
    if (moved) chosen.clear();
    if (enter) { level = "project"; filter = ""; modulePage = 1; load(); }
    else timer = setTimeout(() => { load(); redraw(); }, REST_MS);
    paint();
  }
  function show(next: Part) {
    level = "project";
    part = next;
    filter = "";
    modulePage = 1;
    load();
    paint();
  }
  /** The search of the modules runs in the command, over all the pages. */
  function searched() {
    if (part !== "modules" || level !== "project") return;
    modulePage = 1;
    load();
  }
  function useEnvironment(name: string) {
    environments.set(project!, name);
    if (part !== "keys") chosen.delete(part);
    load();
    paint();
  }

  /* --------------------------------------------------------------- Changes */

  const stopLiveTimer = () => { if (liveTimer) { clearInterval(liveTimer); liveTimer = undefined; } };
  const tick = () => { stopLiveTimer(); liveTimer = setInterval(() => redraw(), 1000); liveTimer.unref?.(); };
  const wipe = (job: Job) => { job.secret = undefined; };
  function setPhase(next: Phase) {
    stopLiveTimer();
    phase = next;
    if ((next.kind === "planning" || next.kind === "running") && next.controller) tick();
    redraw();
  }
  function leave(message?: string) {
    if ("job" in phase) wipe(phase.job);
    stopLiveTimer();
    turn++;
    phase = { kind: "idle" };
    notice = message;
    paint();
  }
  const outcome = (result: Result, structured = false) => {
    if (structured && (isExecutionDoneData(result.data) || isSyntaxResultData(result.data))) return result.data;
    const { failure, added, missing } = (result.data ?? {}) as Partial<GalaxyOutcome>;
    if (result.code && failure) throw new CommandFailure({ kind: failure.reason, message: failure.message, added: added?.map((one) => `${one.name}${one.version ? ` ${one.version}` : ""}`), missing });
    if (result.code) throw Object.assign(new Error(typeof result.text === "string" ? result.text : result.text()));
    return result.data;
  };

  const failed = (job: Job, e: unknown): Phase => {
    const failure = failureOf(e);
    return { kind: "failed", job, failure: { ...failure, message: job.explain?.(failure) ?? failure.message } };
  };

  /** A check: nothing changes, so it has no plan, and what it found stays in its part. */
  function run(job: Job) {
    const name = project!;
    const controller = new AbortController();
    const now: Extract<Phase, { kind: "running" }> = { kind: "running", job, controller, startedAt: Date.now() };
    setPhase(now);
    now.donePromise = runAnsibleCommand(job.request, undefined, { signal: controller.signal }).then(outcome).then(
      (data) => { checks.set(name, { data: data as LintResult }); chosen.delete("lint"); },
      (e: unknown) => { if (controller.signal.aborted) notice = job.cancel; else checks.set(name, { failure: failureOf(e) }); },
    ).then(() => setPhase({ kind: "idle" }));
  }

  function start(job: Job) {
    const mine = ++turn;
    notice = undefined;
    if (job.direct) return run(job);
    if (job.localPlan) {
      setPhase({ kind: "plan", job, data: {} });
      return;
    }
    const controller = job.cancel ? new AbortController() : undefined;
    const now: Extract<Phase, { kind: "planning" }> = { kind: "planning", job, controller, startedAt: Date.now() };
    setPhase(now);
    now.donePromise = runAnsibleCommand({ ...job.request, options: { ...job.request.options, "dry-run": true } }, job.secret, controller && { signal: controller.signal }).then((r) => outcome(r)).then(
      (data) => {
        if (mine !== turn) return;
        if (controller?.signal.aborted) return leave(tr("ans.t.cancelled"));
        if (isNoop(job, data)) wipe(job);
        setPhase({ kind: "plan", job, data });
      },
      (e: unknown) => {
        wipe(job);
        if (mine !== turn) return;
        if (controller?.signal.aborted) leave(tr("ans.t.cancelled")); else setPhase(failed(job, e));
      },
    );
  }

  function confirm(job: Job, data: unknown) {
    if (isNoop(job, data)) return leave();
    const { path, args, options } = job.request;
    const digest = (data as { digest?: unknown } | undefined)?.digest;
    const { secret } = job;
    wipe(job);
    const streaming = Boolean(job.streaming);
    const live = streaming ? createLiveRun(job.title, data) : undefined;
    const controller = streaming || job.cancel ? new AbortController() : undefined;
    const runningPhase: Extract<Phase, { kind: "running" }> = { kind: "running", job, live, controller, startedAt: Date.now() };
    setPhase(runningPhase);
    const donePromise = runAnsibleCommand(
      { path, args, options: { ...options, ...(typeof digest === "string" ? { expect: digest } : {}), ...(WITHOUT_YES.has(path.join(" ")) ? {} : { yes: true }) } },
      secret,
      streaming ? {
        signal: controller?.signal,
        onStdout: (lineText) => {
          if (live) {
            applyStdoutLine(live, lineText);
            redraw();
          }
        },
      } : controller && { signal: controller.signal },
    ).then((r) => outcome(r, streaming || job.localPlan)).then(
      (done) => {
        const { choose } = job;
        if (choose) chosen.set(choose.startsWith("env:") ? "keys" : choose.startsWith("secret:") ? "secrets" : "machines", choose);
        stopLiveTimer();
        // The files changed: what the last check found may not be there any more.
        if (!streaming) checks.delete(project!);
        phase = { kind: "done", job, data: done };
        refresh();
      },
      (e: unknown) => {
        stopLiveTimer();
        phase = failed(job, e);
        refresh();
      },
    );
    runningPhase.donePromise = donePromise;
  }

  /** Ends the program and waits for it: the answer of the command brings the screen back, or closes it. */
  function stop(now: Work, quit = false) {
    now.confirm = undefined;
    now.cancelling = true;
    redraw();
    now.controller?.abort();
    if (quit) void now.donePromise?.finally(() => context?.quit());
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
  /** Opens the form of a template, which needs its variables and the groups of the environment. */
  function openTemplate(id: string) {
    const where = at();
    const kept: FormValues = {};
    const mine = turn;
    const job: Job = { title: tr("ans.t.te.a.apply", { name: id }), key: "a", body: [], done: "", request: { path: ["template", "apply"], args: [id], options: {} }, again: () => openTemplate(id) };
    void Promise.all([loadDetail("template", id), readPlaces(where.project, where.environment)]).then(
      ([template, places]) => { if (template && visible && mine === turn && phase.kind === "idle" && part === "templates") openForm(() => templateForm(where, template as TemplateDetail, places, kept)); },
      (e: unknown) => { if (visible && mine === turn && phase.kind === "idle") setPhase(failed(job, e)); },
    );
  }
  /** Goes from a plan or a result to another part. */
  const goTo = (next: Part) => { leave(); show(next); };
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
    if (OF_ENVIRONMENT.includes(part) && !now.environments.length) return { lines: [...paragraph(`! ${tr("ans.t.noEnvironment")}`, width, "warn"), BLANK, ...paragraph(tr("ans.t.noEnvironmentBody"), width), ...paragraph("inventory/producao/hosts.yml", width, "accent")] };
    if (part === "keys") return keysPart(now, width);
    if (part === "lint") return lintPart(checks.get(project!), filter, width);
    const read = entry();
    if (read?.failure) return { lines: failureLines(read.failure, width, tr("ans.t.retry")) };
    if (!read?.data) return { lines: [line(span(tr("ans.t.reading"), "warn"))] };
    if (part === "machines") return machinesPart(read.data as MachinesRead, { ...tested(), sources: now.environments.find((one) => one.name === environment())?.sources ?? [], filter }, width);
    if (part === "secrets") return secretsPart(read.data as SecretsRead, at(), keyOf(now, environment()), filter, width);
    if (part === "playbooks") {
      const envDetails = new Map<string, PlaybookDetailEntry>();
      for (const pb of (read.data as PlaybooksRead).playbooks) {
        const det = playbookDetails.get(detailKey(pb.file));
        if (det) envDetails.set(pb.file, det);
      }
      return playbooksPart(read.data as PlaybooksRead, envDetails, filter, width, (f, room) => failureLines(f, room));
    }
    if (part === "history") return historyPart(read.data as AnsibleRunSummary[], runDetails, filter, width);
    if (part === "galaxy") return galaxyPart(read.data as GalaxyList, filter, width);
    if (part === "modules") return modulesPart(read.data as ModulePage, detailsOf<ModuleDetail>("module"), filter, width);
    if (part === "templates") return templatesPart((read.data as { templates: TemplateSummary[] }).templates, detailsOf<TemplateDetail>("template"), filter, width);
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
    if (env === undefined && !WITHOUT_ONE.includes(part)) return [];
    const item = selected();
    const row = env !== undefined ? keyOf(now, env) : undefined;
    const need = keyNeed(row);
    const envNames = now.environments.map((one) => one.name);
    const other = now.environments.length > 1 && WITH_ENVIRONMENT.includes(part) && env !== undefined
      ? [act("o", "ans.t.k.environment", () => { useEnvironment(envNames[(envNames.indexOf(env) + 1) % envNames.length]!); })] : [];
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
    if (part === "playbooks") {
      const data = entry<PlaybooksRead>()?.data;
      if (!data || env === undefined) return other;
      const file = playbookFileOf(item);
      const selectedPb = data.playbooks.find((p) => p.file === file);
      return [
        ...(selectedPb && !selectedPb.error ? [
          act("return", "ans.t.k.details", () => loadPlaybookDetail(selectedPb.file, true)),
          act("v", "ans.t.k.syntax", () => openForm(() => playbookSyntaxForm(project!, envNames, env, selectedPb.file))),
          act("s", "ans.t.k.simulate", () => openForm(() => playbookRunForm(project!, envNames, env, selectedPb.file, "simulate"))),
          act("r", "ans.t.k.run", () => openForm(() => playbookRunForm(project!, envNames, env, selectedPb.file, "run"))),
        ] : []),
        act("a", "ans.t.k.adhoc", () => openForm(() => adhocForm(project!, envNames, env))),
        ...other,
      ];
    }
    if (part === "history") {
      const runs = entry<AnsibleRunSummary[]>()?.data;
      if (!runs) return [];
      const id = runIdOf(item);
      const selectedRun = runs.find((r) => r.id === id);
      const hasFailed = selectedRun && selectedRun.kind !== "adhoc" && Object.values(selectedRun.hosts).some((h) => h.status === "failed" || h.status === "unreachable");
      return [
        ...(selectedRun ? [act("return", "ans.t.k.details", () => loadRunDetail(selectedRun.id))] : []),
        ...(hasFailed ? [act("r", "ans.t.k.retry", () => openForm(() => playbookRetryForm(selectedRun)))] : []),
        ...(selectedRun?.status === "running" ? [act("c", "ans.t.k.cancelRun", () => start({
          title: `${tr("ans.t.k.cancelRun")}: ${selectedRun.id}`,
          key: "c",
          localPlan: true,
          request: { path: ["playbook", "cancel"], args: [selectedRun.id], options: {} },
          body: [tr("ans.t.run.cancelConfirm")],
          done: tr("ans.t.run.s.cancelled"),
        }))] : []),
      ];
    }
    if (part === "galaxy") {
      const data = entry<GalaxyList>()?.data;
      if (!data) return [];
      const one = findGalaxy(data, item);
      return [
        ...(asksGalaxy(data) ? [act("i", "ans.t.g.k.install", () => start(galaxyJob(project!, "install"))), act("a", "ans.t.g.k.upgrade", () => start(galaxyJob(project!, "upgrade")))] : []),
        ...(removable(one) ? [act("d", "ans.t.k.remove", () => start(galaxyRemoveJob(project!, one)))] : []),
      ];
    }
    if (part === "modules") {
      const data = entry<ModulePage>()?.data;
      if (!data) return [];
      const name = moduleOf(item);
      const turnTo = (step: number) => { modulePage = data.page + step; chosen.delete("modules"); load(); redraw(); };
      return [
        ...(name ? [act("return", "ans.t.mo.k.show", () => toggleDetail("module", name))] : []),
        ...(data.page < pagesOf(data) ? [act("n", "ans.t.mo.k.next", () => turnTo(1))] : []),
        ...(data.page > 1 ? [act("p", "ans.t.mo.k.previous", () => turnTo(-1))] : []),
      ];
    }
    if (part === "lint") {
      const report = checks.get(project!)?.data;
      return [
        act("v", report ? "ans.t.li.k.again" : "ans.t.li.k.run", () => start(lintJob(project!))),
        ...(report?.totals.fixable ? [act("f", "ans.t.li.k.fix", () => openForm(() => lintFixForm(project!, report)))] : []),
        ...(report?.missingCollections.length ? [act("g", "ans.t.te.k.galaxy", () => show("galaxy"))] : []),
      ];
    }
    if (part === "templates") {
      const id = templateOf(item);
      return [
        ...(id ? [act("return", "ans.t.k.details", () => toggleDetail("template", id))] : []),
        ...(id && env !== undefined ? [act("a", "ans.t.te.k.apply", () => openTemplate(id))] : []),
        ...other,
      ];
    }
    const check = entry<DoctorCheck[]>()?.data?.find((one) => one.id === item);
    const target = check && keyCheck(check);
    return target ? [act("return", "ans.t.k.solve", () => { environments.set(project!, target); show("keys"); })] : [];
  }

  /** What the keys do while a plan, a run or a result is on the screen. */
  function phaseActions(): Action[] {
    const now = phase;
    if (now.kind === "plan") return isNoop(now.job, now.data) ? [{ key: "return", label: tr("ans.t.k.back"), run: () => leave() }] : [{ key: now.job.key, label: tr("ans.t.confirm"), run: () => confirm(now.job, now.data) }, ...(isTemplateJob(now.job) && missingSecrets(now.data as TemplatePlan).length ? [{ key: "x", label: tr("ans.t.te.k.secrets"), run: () => goTo("secrets") }] : []), { key: "escape", label: tr("ans.t.cancel"), run: () => leave(tr("ans.t.cancelled")) }];
    if ((now.kind === "planning" || now.kind === "running") && now.controller) {
      if (now.cancelling) return [];
      // Nothing changed yet, so there is nothing to ask.
      if (now.kind === "planning" || now.job.direct) return [{ key: "escape", label: tr("ans.t.cancel"), run: () => stop(now) }];
      if (now.confirm === "cancel") {
        return [
          { key: "c", label: tr("ans.t.k.cancelConfirm"), run: () => stop(now) },
          { key: "escape", label: tr("ans.t.k.keepRunning"), run: () => { now.confirm = undefined; redraw(); } },
        ];
      }
      if (now.confirm === "quit") {
        return [
          { key: "q", label: tr("ans.t.k.quitConfirm"), run: () => stop(now, true) },
          { key: "escape", label: tr("ans.t.k.stay"), run: () => { now.confirm = undefined; redraw(); } },
        ];
      }
      return [{ key: "c", label: tr("ans.t.k.cancelRun"), run: () => { now.confirm = "cancel"; redraw(); } }];
    }
    if (now.kind === "done") {
      const retryRun = isExecutionDoneData(now.data) && now.data.kind !== "adhoc" && now.data.failedHosts.length > 0
        ? readRunDetail(now.data.id) : null;
      const applied = isTemplateJob(now.job) ? (now.data as TemplatePlan) : undefined;
      const simulate = (plan: TemplatePlan) => {
        environments.set(project!, plan.environment);
        chosen.set("playbooks", `pb:${plan.file}`);
        goTo("playbooks");
        openForm(() => playbookRunForm(project!, view()?.environments.map((one) => one.name) ?? [], plan.environment, plan.file, "simulate"));
      };
      return [
        ...(applied ? [{ key: "s", label: tr("ans.t.k.simulate"), run: () => simulate(applied) }] : []),
        ...(applied && missingSecrets(applied).length ? [{ key: "x", label: tr("ans.t.te.k.secrets"), run: () => goTo("secrets") }] : []),
        ...(applied && needsCollections(applied) ? [{ key: "g", label: tr("ans.t.te.k.galaxy"), run: () => goTo("galaxy") }] : []),
        { key: "return", label: tr("ans.t.k.back"), run: () => leave() },
        ...(retryRun ? [{ key: "r", label: tr("ans.t.k.retry"), run: () => { leave(); openForm(() => playbookRetryForm(retryRun)); } }] : []),
        ...(now.job.copyOf ? [{ key: "s", label: tr("ans.t.k.export"), run: () => { environments.set(project!, now.job.copyOf!); leave(); openExport(); } }] : []),
      ];
    }
    if (now.kind === "failed") return [...(now.failure.kind === "missing" ? [] : [{ key: "r", label: tr("ans.t.again"), run: () => again(now.job, now.failure) }]), { key: "return", label: tr("ans.t.k.back"), run: () => leave() }];
    return [];
  }

  /* ---------------------------------------------------------------- Screen */

  /** Whether the open part has a list to filter. */
  const searches = () => part !== "keys" && part !== "doctor" && (part !== "lint" || Boolean(checks.get(project ?? "")?.data));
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
        ...(views?.length && (level === "projects" || searches()) ? [{ key: "/", action: tr("ans.t.k.filter"), press: "/" }] : []),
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
            const doneTone = kind === "done" && isExecutionDoneData(phase.data)
              ? (() => { const s = runStatusDisplay(phase.data.status, phase.data.hosts).tone; return s === "ok" ? theme.ok : s === "warn" ? theme.warn : theme.error; })()
              : kind === "done" && isSyntaxResultData(phase.data) && !phase.data.valid ? theme.error : theme.ok;
            const tone = kind === "plan" || (kind === "running" && phase.confirm) ? theme.warn : kind === "done" ? doneTone : kind === "failed" ? theme.error : theme.accent;
            const word = tr(kind === "planning" || kind === "plan" ? "ans.t.plan" : kind === "running" ? "ans.t.running" : kind === "done" ? "ans.t.result" : "ans.t.failed");
            mark(main, true, `${icon("ansible")}  ${word} · ${job.title}`, mainWidth, tone);
            chips(mainStrip, mainWidth - 4, [buttons(phaseActions())]);
            detail.box.visible = false;
            const work = phase.kind === "planning" || phase.kind === "running" ? phase : undefined;
            const said = work?.cancelling ? tr(work.live ? "ans.t.run.cancelling" : "ans.t.cancelling")
              : work?.confirm === "cancel" ? (work.live ? tr("ans.t.run.cancelConfirm") : `${job.cancel} ${tr("ans.t.cancelKeys")}`)
                : work?.confirm === "quit" ? tr(work.live ? "ans.t.run.quitConfirm" : "ans.t.quitConfirm") : undefined;
            const liveBanner = said === undefined ? undefined : { tone: "warn" as const, text: said };
            const wait = (one: Work): Line[] => [
              ...(said === undefined ? [] : [...paragraph(`! ${said}`, width, "warn"), BLANK]),
              ...paragraph((kind === "planning" ? job.planning : job.working) ?? tr(kind === "planning" ? "ans.t.planning" : "ans.t.working"), width, "warn"),
              ...(one.controller ? [line(span(tr("ans.t.elapsed", { n: Math.max(0, Math.floor((Date.now() - one.startedAt) / 1000)) }), "dim"))] : []),
            ];
            items.set(
              phase.kind === "plan" ? toolPlanLines(job, phase.data, width) ?? planLines(job, phase.data, width)
                : phase.kind === "done" ? toolResultLines(job, phase.data, width) ?? resultLines(job, phase.data, width)
                  : phase.kind === "failed" ? failureLines(phase.failure, width)
                    : phase.kind === "running" && phase.live ? liveRunLines(phase.live, width, liveBanner)
                      : wait(phase as Work),
            );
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
              names.length && WITH_ENVIRONMENT.includes(part) ? [{ text: tr("ans.t.environment"), tone: theme.textDim }, ...names.map((name) => ({ text: `${name === env ? "◉" : "○"} ${name}`, tone: name === env ? theme.accent : theme.text, click: () => useEnvironment(name) }))] : [],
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
      if (phase.kind === "running" && phase.controller) tick();
      refresh();
    },
    onLeave: () => {
      visible = false;
      if (timer) clearTimeout(timer);
      if (pollTimer) clearTimeout(pollTimer);
      stopLiveTimer();
      dialog?.close();
      // A plan is left with the screen. What is running is cancelled only when the TUI itself closes, so no Ansible stays orphan.
      if ((phase.kind === "planning" || (phase.kind === "running" && context?.renderer.isDestroyed)) && phase.controller) {
        phase.cancelling = true;
        phase.controller.abort();
      }
      // A change that is running goes on when switching tabs; a plan and what was typed for it do not.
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
        // Quitting waits for the program, and warns first when something may already have changed.
        if ((phase.kind === "planning" || phase.kind === "running") && phase.controller && key === "q" && phase.confirm !== "quit") {
          if (phase.cancelling) return true;
          if (phase.kind === "planning" || phase.job.direct) stop(phase, true); else { phase.confirm = "quit"; redraw(); }
          return true;
        }
        const now = phaseActions();
        const action = now.find((one) => one.key === key) ?? (phase.kind === "plan" ? now.at(-1) : key === "escape" || key === "backspace" ? now.find((one) => one.key === "return" || one.key === "escape") : undefined);
        action?.run();
        return true;
      }
      if (filtering) {
        if (key === "escape") { filter = ""; filtering = false; } else if (enter) filtering = false;
        else if (key === "backspace") filter = [...filter].slice(0, -1).join("");
        else if (key === "space") filter += " ";
        else if ([...key].length === 1) filter += key;
        searched();
        paint();
        return true;
      }
      const said = notice;
      notice = undefined;
      const handled = (() => {
        if (key === "up" || key === "k") move(-1);
        else if (key === "down" || key === "j") move(1);
        else if ((key === "escape" || key === "backspace") && filter) { filter = ""; searched(); }
        else if ((key === "escape" || key === "backspace") && level === "project") level = "projects";
        else if (key === "u") { checks.delete(project ?? ""); refresh(); return true; }
        else if (key === "/" && views?.length && (level === "projects" || searches())) { filter = ""; filtering = true; searched(); }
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
