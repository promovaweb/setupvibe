/**
 * Machines screen of the TUI (spec 0118, T060, FR-019): the machines this
 * machine administers over SSH, in two views switched by Tab.
 *
 *   [ List ]  Keys
 *   Answering ━━━━━━──── 2/4 · ✗ No answer 1 · ○ No identity 2 · ● With Tailscale 1
 *   ╭ Machines · 4 · 1 marked ────────────╮╭ web-1 ───────────────────────╮
 *   │   NAME      ADDRESS       STATE      ││ Address  203.0.113.10:22     │
 *   │ ▌ ■ web-1   203.0.113.10  ● answers  ││ Links    ▸ Swarm nodeAbc123  │
 *   ╰─────────────────────────────────────╯╰──────────────────────────────╯
 *
 * Keys (DEC-010). On List: `n` adds, `i` imports, `e` edits, `R` removes
 * with the name typed, `c` confirms the host identity, `u` reads the state,
 * `space` and `a` mark, `t` installs Tailscale, `w` switches to the tailnet
 * address, `k` installs a key and `enter` opens the detail, where `j` walks
 * the links and `g` opens the module of the chosen one. On Keys: `n` creates
 * a key and `X` takes one out of a machine. The arrows walk the lists (`j`
 * too: `k` is the key of DEC-010). The screen has no digit: it opens from its
 * card on the Home.
 *
 * Every change shows its plan first (the `--dry-run` of the command, or the
 * command itself when it has none), the same key confirms and any other key
 * cancels; removing a machine or a key waits for the typed name. A batch
 * shows the progress of each machine and the result of each one, the
 * partial one (code 10) too. A changed host identity only explains: there is
 * no way around it here. Creating a key and installing one on a machine that
 * takes only a password suspend the screen and hand the terminal to
 * `ssh-keygen` or to `ssh`, which ask for the passphrase or the password
 * themselves; the screen comes back whatever the end. The sudo password is a
 * hidden field, goes only to the run that needs it and is dropped when it is
 * sent, when it fails, when it is cancelled and when the screen closes.
 *
 * Spec 0119 adds the daily actions of `machines-actions.ts` on the List: `s`
 * terminal, `x` command, `U` update, `B` reboot, `I` SetupVibe remote,
 * `G` Ansible inventory and `h` the history panel (arrows walk it, `esc`
 * or `h` close it). The output of a command scrolls with the arrows, the
 * page keys, Home and End.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, bg, bold, fg, type CliRenderer, type KeyEvent, type TextChunk } from "@opentui/core";
import { manifest } from "../core/app/manifest.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Result } from "../core/cli/registry.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { Machine } from "../machines/store.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { createMachineActions, isFixed, isIndented, type HistoryRead, type Job, type Seg, type Tone } from "./machines-actions.ts";
import { failureOf, LINK_MODULE, linkText, MACHINES_KEYS as K, machinesTuiDeps, machinesTuiProbe, nextStepKeyLabel, nextStepOf, NEXT_STEP_LOOK, progressOf, safe, STATE_LOOK, stateOf, summaryOf, type Failure, type ListRead, type MachinesRequest, type TuiMachine } from "./machines-data.ts";
import { parseSshPaste } from "../machines/ssh-paste.ts";
import type { NextStepId } from "../machines/next-step.ts";
import { fit } from "./model.ts";
import { proxmoxForm, type FormValues } from "./proxmox-form.ts";
import { meter } from "./style.ts";

type Row = Record<string, any>;
type View = "list" | "keys";

/** From this width on, the detail and the plan stay beside the list. */
const SPLIT = 100;

type Phase =
  | { kind: "idle" }
  | { kind: "planning"; job: Job }
  | { kind: "plan"; job: Job; data: Row }
  | { kind: "secret"; job: Job; data: Row; queue: string[] }
  | { kind: "running"; job: Job; data: Row; started: number; progress: Map<string, { mark: string; word: string }> }
  | { kind: "done"; job: Job; lines: Seg[][] }
  | { kind: "failed"; job: Job; lines: Seg[][] };

const keyOf = (key: string, action: TextKey, press = key): ScreenKey => ({ key, action: tr(action), press });
/** A path under the home folder, with ~ in its place. */
const home = (path: string) => {
  const root = process.env.HOME;
  return root && path.startsWith(`${root}/`) ? `~${path.slice(root.length)}` : path;
};
const cli = (...words: string[]) => [manifest.bin, manifest.edition, "machines", ...words].join(" ");
const quoted = (v: string) => (/^[\w@%+:,./~=-]+$/.test(v) ? v : `'${v.replaceAll("'", "'\\''")}'`);
/** The command of a request, as the plan shows it. */
const commandText = (r: MachinesRequest) => cli(...r.path, ...r.args.map(quoted), ...Object.entries(r.options).flatMap(([k, v]) => (v === true ? [`--${k}`] : typeof v === "string" ? v.split("\n").flatMap((one) => [`--${k}`, quoted(one)]) : [])));
const req = (path: string[], args: string[] = [], options: Record<string, string | boolean> = {}): MachinesRequest => ({ path, args, options });
const STATE_WORD: Record<ReturnType<typeof stateOf>, TextKey> = { up: "mq.st.up", down: "mq.st.down", changed: "mq.st.changed", unknown: "mq.st.unknown", access: "mq.st.access", error: "mq.st.error", never: "mq.st.never" };
/** Short word of each next step on the line of the list, and the sentence of the detail (spec 0122, FR-011). */
const NEXT_SHORT: Record<NextStepId, TextKey> = {
  "identity-changed": "mq.ns.identity-changed.short", "identity-unknown": "mq.ns.identity-unknown.short", "needs-key": "mq.ns.needs-key.short", "never-read": "mq.ns.never-read.short", unreachable: "mq.ns.unreachable.short", "access-failed": "mq.ns.access-failed.short", "disk-full": "mq.ns.disk-full.short", updates: "mq.ns.updates.short", tailscale: "mq.ns.tailscale.short", ok: "mq.ns.ok.short",
};
const NEXT_LONG: Record<NextStepId, TextKey> = {
  "identity-changed": "mq.ns.identity-changed.long", "identity-unknown": "mq.ns.identity-unknown.long", "needs-key": "mq.ns.needs-key.long", "never-read": "mq.ns.never-read.long", unreachable: "mq.ns.unreachable.long", "access-failed": "mq.ns.access-failed.long", "disk-full": "mq.ns.disk-full.long", updates: "mq.ns.updates.long", tailscale: "mq.ns.tailscale.long", ok: "mq.ns.ok.long",
};

export function createMachinesScreen(): Screen {
  let context: ScreenContext | undefined;
  let visible = false;
  let view: View = "list";
  let list: ListRead | undefined;
  let keys: { loading: boolean; keys?: Row[]; failure?: Failure } | undefined;
  let row = 0;
  let keyRow = 0;
  const marked = new Set<string>();
  let detail: { name: string; link: number; loading: boolean; machine?: TuiMachine; failure?: Failure } | undefined;
  let phase: Phase = { kind: "idle" };
  let form: { close(): void; fill?: (id: string, value: string) => void } | undefined;
  let secretOpen = false;
  let notice: { text: string; tone: "warn" | "error" | "dim" } | undefined;
  let typed = "";
  let ticker: ReturnType<typeof setInterval> | undefined;
  let turn = 0;
  let root: BoxRenderable | undefined;
  /** The history panel of spec 0119, when it is open. */
  let history: HistoryRead | undefined;
  /** Lines the output of a result scrolled. */
  let outScroll = 0;

  const jobOf = () => ("job" in phase ? phase.job : undefined);
  const actions = createMachineActions({
    context: () => context,
    keys: () => (keys?.keys ?? []).filter((k) => !k.privateOnly),
    start: (job) => start(job),
    form: () => form,
    setForm: (f) => {
      form = f;
    },
    releaseForm: () => releaseForm(),
    paint: () => paint(),
    cancelled: () => {
      toIdle();
      notice = { text: tr("mq.cancelled"), tone: "dim" };
      paint();
    },
  });
  machinesTuiProbe.holdsValue = () => secretOpen || actions.holds() || Boolean(jobOf()?.sudo?.size) || Boolean(jobOf()?.account);
  const wipe = () => {
    const job = jobOf();
    job?.sudo?.clear();
    if (job) {
      job.sudo = undefined;
      job.account = undefined;
    }
  };
  const stop = () => {
    if (ticker) clearInterval(ticker);
    ticker = undefined;
  };
  const machines = (): TuiMachine[] => list?.machines ?? [];
  const selected = (): TuiMachine | undefined => machines()[Math.min(row, machines().length - 1)];
  const targets = (): string[] => (marked.size ? machines().filter((m) => marked.has(m.name)).map((m) => m.name) : selected() ? [selected()!.name] : []);
  const paint = () => {
    if (visible && root && context && !context.renderer.isDestroyed) draw(context.renderer, context.theme, root);
  };
  const refreshKeys = () => context?.refreshKeys?.();
  const toIdle = () => {
    wipe();
    stop();
    typed = "";
    phase = { kind: "idle" };
    refreshKeys();
  };
  /** The key that closed a form reaches the screen too: the form stays until it has passed. */
  const releaseForm = () => queueMicrotask(() => {
    form = undefined;
  });
  const closeForm = () => {
    form?.close();
    form = undefined;
    secretOpen = false;
    actions.reset();
  };

  /* ----------------------------------------------------------- Reads */

  async function call(request: MachinesRequest, hooks?: Parameters<typeof machinesTuiDeps.run>[1]): Promise<{ result?: Result; failure?: Failure }> {
    try {
      const result = await machinesTuiDeps.run(request, hooks);
      if (result.code && result.code !== ExitCode.PARTIAL) {
        const d = (result.data ?? {}) as Row;
        return { result, failure: { reason: String(d.reason ?? "failed"), message: safe(typeof result.text === "string" ? result.text : result.text()) || tr("mq.failed", { code: result.code }), code: result.code } };
      }
      return { result };
    } catch (e) {
      return { failure: failureOf(e) };
    }
  }

  function reload() {
    list = { loading: true, ...(list?.machines ? { machines: list.machines } : {}) };
    keys = { loading: true, ...(keys?.keys ? { keys: keys.keys } : {}) };
    const mine = ++turn;
    // The selection stays on the same machine, as after the terminal.
    const keep = selected()?.name;
    void call(req(["list"])).then(({ result, failure }) => {
      if (mine !== turn && list?.machines) return;
      list = failure ? { loading: false, failure, ...(list?.machines ? { machines: list.machines } : {}) } : { loading: false, machines: ((result!.data as Row)?.machines ?? []) as TuiMachine[] };
      for (const name of [...marked]) if (!machines().some((m) => m.name === name)) marked.delete(name);
      const again = keep ? machines().findIndex((m) => m.name === keep) : -1;
      if (again >= 0) row = again;
      row = Math.max(0, Math.min(row, machines().length - 1));
      if (detail) readDetail(detail.name, detail.link);
      paint();
    });
    void call(req(["keys", "list"])).then(({ result, failure }) => {
      keys = failure ? { loading: false, failure } : { loading: false, keys: ((result!.data as Row)?.keys ?? []) as Row[] };
      keyRow = Math.max(0, Math.min(keyRow, (keys.keys?.length ?? 1) - 1));
      paint();
    });
    paint();
  }

  function readDetail(name: string, link = 0) {
    detail = { name, link, loading: true, machine: machines().find((m) => m.name === name) };
    void call(req(["show"], [name])).then(({ result, failure }) => {
      if (detail?.name !== name) return;
      detail = { name, link, loading: false, machine: ((result?.data as Row)?.machine as TuiMachine | undefined) ?? detail.machine, failure };
      paint();
    });
    refreshKeys();
    paint();
  }

  /* ------------------------------------------------------- Plan, run */

  function failedLines(f: Failure): Seg[][] {
    const lines: Seg[][] = [[["✗ ", "error"], [f.reason === "start" ? tr("mq.notStarted", { message: f.message }) : f.message, "error"]]];
    if (f.reason === "identity-changed") lines.push([[tr("mq.changed.how"), "text"]]);
    if (f.reason === "identity-unknown") lines.push([[tr("mq.unknown.how"), "text"]]);
    if (f.reason === "access" || f.reason === "needs-key") lines.push([[tr("mq.access.how"), "text"]]);
    return lines;
  }

  function start(job: Job) {
    notice = undefined;
    typed = "";
    outScroll = 0;
    stop();
    if (job.blocked) {
      phase = { kind: "failed", job, lines: job.blocked };
      refreshKeys();
      return paint();
    }
    if (job.direct) return execute(job, {});
    if (!job.plan) {
      phase = { kind: "plan", job, data: {} };
      refreshKeys();
      return paint();
    }
    phase = { kind: "planning", job };
    refreshKeys();
    paint();
    void call(job.plan, job.prompts ? { prompts: true } : undefined).then(({ result, failure }) => {
      if (phase.kind !== "planning" || phase.job !== job) return;
      if (failure) phase = { kind: "failed", job, lines: failedLines(failure) };
      else {
        const data = (result!.data ?? {}) as Row;
        const nothing = job.noop?.(data);
        // A plan that left every machine out stays on the screen with the reason of each one.
        const refused = nothing ? undefined : job.refused?.(data);
        phase = nothing ? { kind: "done", job, lines: [[["✓ ", "ok"], [nothing, "strong"]]] }
          : refused ? { kind: "failed", job, lines: [[["! ", "warn"], [refused, "warn"]], [["", "text"]], ...job.facts(data)] }
          : { kind: "plan", job, data };
        if (refused) wipe();
      }
      refreshKeys();
      paint();
    });
  }

  /** The plan was confirmed: ask the sudo passwords the plan needs, then run. */
  function confirm(job: Job, data: Row) {
    if (job.namesOf) job.names = job.namesOf(data);
    if (job.gate) {
      const gate = job.gate;
      // The form of the gate answers once; the run goes on without it.
      job.gate = undefined;
      return gate(data, (more) => {
        if (phase.kind !== "plan" || phase.job !== job) return;
        phase = { kind: "plan", job, data: more };
        confirm(job, more);
      }, () => {
        if (phase.kind !== "plan" || phase.job !== job) return;
        toIdle();
        notice = { text: tr("mq.cancelled"), tone: "dim" };
        paint();
      });
    }
    const asks = job.asks?.(data) ?? [];
    if (asks.length) {
      job.sudo = new Map();
      phase = { kind: "secret", job, data, queue: asks };
      return askSecret();
    }
    execute(job, data);
  }

  function askSecret() {
    if (phase.kind !== "secret" || !context) return;
    const { job, data, queue } = phase;
    const name = queue[0]!;
    const who = machines().find((m) => m.name === name);
    secretOpen = true;
    // The form also calls closed() after a send: only a close without a send cancels.
    let sent = false;
    form = proxmoxForm(context.renderer, context.theme, {
      title: tr("mq.sudo.title", { who: `${safe(who?.user ?? "", 32)}@${name}` }),
      fields: [{ id: "sudo", label: "mq.f.sudo", help: () => tr("mq.h.sudo", { name }), secret: true }],
    }, (_values, secret) => {
      if (!secret) return { field: "sudo", message: tr("mq.v.sudo") };
      if (/[\r\n\0]/.test(secret)) return { field: "sudo", message: tr("mq.v.oneLine") };
      sent = true;
      releaseForm();
      secretOpen = false;
      if (phase.kind !== "secret" || phase.job !== job) return undefined;
      job.sudo?.set(name, secret);
      const rest = queue.slice(1);
      queueMicrotask(() => {
        if (phase.kind !== "secret" || phase.job !== job) return;
        if (rest.length) {
          phase = { kind: "secret", job, data, queue: rest };
          askSecret();
        } else execute(job, data);
      });
      return undefined;
    }, () => {
      // Closed without sending: the values typed so far leave memory.
      releaseForm();
      secretOpen = false;
      if (phase.kind === "secret" && !sent) {
        toIdle();
        notice = { text: tr("mq.cancelled"), tone: "dim" };
      }
      paint();
    });
    paint();
  }

  function execute(job: Job, data: Row) {
    const started = Date.now();
    const progress = new Map<string, { mark: string; word: string }>();
    phase = { kind: "running", job, data, started, progress };
    // The values go to this run only and leave the job at once.
    const sudo = job.sudo?.size ? new Map(job.sudo) : undefined;
    let account = job.account;
    job.sudo?.clear();
    job.sudo = undefined;
    job.account = undefined;
    ticker = setInterval(() => paint(), 1000);
    ticker.unref?.();
    refreshKeys();
    paint();
    const renderer = context?.renderer;
    const work = async () => {
      let away = false;
      try {
        if (job.terminal && renderer) {
          await renderer.suspend();
          away = true;
        }
        return await call(job.run(data), {
          onProgress: (line) => {
            const p = progressOf(line);
            if (p) progress.set(p.machine, { mark: p.mark, word: p.word });
            paint();
          },
          ...(sudo ? { sudo } : {}),
          ...(account ? { account } : {}),
          ...(job.prompts ? { prompts: true } : {}),
          ...(job.terminal ? { terminal: true } : {}),
        });
      } finally {
        sudo?.clear();
        account = undefined;
        if (away && renderer && !renderer.isDestroyed) await renderer.resume().catch(() => undefined);
      }
    };
    void work().then(({ result, failure }) => {
      if (phase.kind !== "running" || phase.job !== job) return;
      stop();
      if (failure) {
        const next = job.retry?.(failure, data);
        phase = next ? { kind: "plan", job: next, data } : { kind: "failed", job, lines: failedLines(failure) };
        if (next) notice = { text: failure.message, tone: "warn" };
      } else phase = { kind: "done", job, lines: job.done(data, result!) };
      refreshKeys();
      reload();
    }, (e: unknown) => {
      if (phase.kind !== "running" || phase.job !== job) return;
      stop();
      phase = { kind: "failed", job, lines: failedLines(failureOf(e)) };
      refreshKeys();
      paint();
    });
  }

  /* ------------------------------------------------------------ Jobs */

  function statusJob(names: string[]): Job {
    return {
      key: K.status, title: tr("mq.a.status", { n: names.length }), direct: true, names,
      run: () => req(["status"], names),
      facts: () => [],
      done: (_d, result) => {
        const out = (((result.data as Row)?.machines ?? []) as Row[]);
        const up = out.filter((s) => s.status === "up").length;
        return [
          [[up === out.length ? "✓ " : "! ", up === out.length ? "ok" : "warn"] as Seg, [tr("mq.done.status", { up, n: out.length }), "strong"] as Seg],
          ...out.map((s): Seg[] => {
            const look = s.status === "up" ? ["✓", "ok", "mq.st.up"] : s.reason === "identity-changed" ? ["!", "error", "mq.st.changed"] : s.status === "down" ? ["✗", "error", "mq.st.down"] : ["!", "warn", "mq.st.error"];
            return [[`${look[0]} `, look[1] as Tone], [fit(safe(s.machine, 24), 14), "strong"], [` ${tr(look[2] as TextKey)}`, look[1] as Tone], ...(s.status !== "up" && s.message ? [[` · ${safe(s.message, 120)}`, "dim"] as Seg] : [])];
          }),
        ];
      },
    };
  }

  function tailscaleJob(names: string[]): Job {
    const plan = req(["tailscale", "install"], names, { "dry-run": true });
    return {
      key: K.tailscale, title: tr("mq.a.tailscale"), names, plan,
      run: () => req(["tailscale", "install"], names, { yes: true }),
      asks: (d) => ((d.plan?.machines ?? []) as Row[]).filter((m) => (m.action === "install" || m.action === "enter") && m.sudo === "password").map((m) => String(m.machine)),
      facts: (d) => {
        const p = (d.plan ?? {}) as Row;
        if (p.credential?.available === false) return [[["! ", "warn"], [tr("mq.ts.noCredential", { reason: safe(p.credential.reason ?? "") }), "warn"]], [[safe(p.credential.next ?? cli()), "accent"]]];
        const out: Seg[][] = [[[tr("mq.ts.tailnet", { tailnet: safe(p.credential?.tailnet ?? "-", 64) }), "dim"]]];
        for (const m of (p.machines ?? []) as Row[]) {
          const act = m.action === "install" || m.action === "enter";
          const mark: Seg = act ? ["• ", "accent"] : m.action === "skip" ? ["↷ ", "dim"] : ["! ", "warn"];
          out.push([mark, [fit(safe(m.machine, 24), 14), "strong"], [` ${tr(`mq.ts.${m.action}` as TextKey)}`, act ? "text" : m.action === "skip" ? "dim" : "warn"], [` · ${safe(m.message, 120)}`, "dim"]]);
          if (act) out.push([["    ", "text"], [tr("mq.ts.how", { method: safe(m.method ?? "-", 48), sudo: tr(m.sudo === "password" ? "mq.ts.sudoAsk" : "mq.ts.sudoOk") }), "dim"]]);
        }
        for (const u of (p.untouched ?? []) as unknown[]) out.push([[safe(u, 160), "dim"]]);
        return out;
      },
      done: (_d, result) => {
        const out = (((result.data as Row)?.results ?? []) as Row[]);
        const ok = out.filter((r) => r.status === "connected").length;
        const bad = out.filter((r) => r.status === "failed" || r.status === "refused").length;
        const head: Seg = result.code === ExitCode.PARTIAL ? ["! ", "warn"] : ["✓ ", "ok"];
        return [
          [head, [tr(result.code === ExitCode.PARTIAL ? "mq.done.partial" : "mq.done.tailscale", { ok, bad, rest: out.length - ok - bad }), "strong"]],
          ...out.map((r): Seg[] => {
            const look = r.status === "connected" ? ["✓", "ok"] : r.status === "skipped" ? ["↷", "dim"] : r.status === "refused" ? ["!", "warn"] : ["✗", "error"];
            return [[`${look[0]} `, look[1] as Tone], [fit(safe(r.machine, 24), 14), "strong"], [` ${tr(`mq.ts.r.${r.status}` as TextKey)}`, look[1] as Tone], ...(r.message ? [[` · ${safe(r.message, 120)}`, "dim"] as Seg] : [])];
          }),
        ];
      },
    };
  }

  function trustJob(m: Machine): Job {
    return {
      key: K.trust, title: tr("mq.a.trust", { name: m.name }),
      plan: req(["trust"], [m.name]),
      noop: (d) => (d.alreadyTrusted ? tr("mq.done.alreadyTrusted", { name: m.name, fp: safe(d.fingerprint, 80) }) : undefined),
      run: (d) => req(["trust"], [m.name], { fingerprint: String(((d.keys ?? []) as Row[])[0]?.fingerprint ?? "") }),
      facts: (d) => [
        [[tr("mq.trust.presented", { name: m.name, address: `${safe(m.address, 64)}:${m.port}` }), "text"]],
        // Each fingerprint whole on its own line: a cut one cannot be checked.
        ...((d.keys ?? []) as Row[]).flatMap((k): Seg[][] => [[["  ", "text"], [safe(k.type, 24), "dim"]], [["  ", "text"], [safe(k.fingerprint, 120), "strong"]]]),
        [["", "text"]],
        [[tr("mq.trust.check"), "warn"]],
      ],
      done: (d) => [[["✓ ", "ok"], [tr("mq.done.trust", { name: m.name, fp: safe((d.keys ?? [])[0]?.fingerprint, 80) }), "strong"]]],
    };
  }

  function removeJob(m: Machine): Job {
    const run = req(["remove"], [m.name], { "confirm-name": m.name });
    return {
      key: K.remove, title: tr("mq.a.remove", { name: m.name }), confirmName: m.name,
      run: () => run,
      facts: () => [[[tr("mq.remove.effect", { name: m.name }), "text"]], [[commandText(run), "accent"]]],
      done: () => [[["✓ ", "ok"], [tr("mq.done.remove", { name: m.name }), "strong"]]],
    };
  }

  function addressJob(m: Machine): Job {
    return {
      key: K.address, title: tr("mq.a.address", { name: m.name }),
      plan: req(["tailscale", "use-address"], [m.name], { "dry-run": true }),
      run: () => req(["tailscale", "use-address"], [m.name], { yes: true }),
      facts: () => [[[tr("mq.address.how", { name: m.name, address: safe(m.address, 64) }), "text"]]],
      done: (_d, result) => {
        const r = (result.data ?? {}) as Row;
        return [[["✓ ", "ok"], [tr("mq.done.address", { name: m.name, address: safe(r.address, 64), before: safe(r.previousAddress, 64) }), "strong"]]];
      },
    };
  }

  function keyInstallJob(m: Machine, key: Row, terminal = false): Job {
    const path = String(key.publicPath ?? key.privatePath ?? "");
    const run = req(["keys", "install"], [m.name], { key: path, yes: true });
    const job: Job = {
      key: K.installKey, title: tr("mq.a.installKey", { key: safe(key.name, 40), name: m.name }), terminal,
      ...(terminal ? {} : { plan: req(["keys", "install"], [m.name], { key: path, "dry-run": true }) }),
      run: () => run,
      facts: () => [
        [[tr(terminal ? "mq.key.terminal" : "mq.key.how", { key: safe(key.name, 40), name: m.name }), "text"]],
        [[commandText(run), "accent"]],
      ],
      done: () => [[["✓ ", "ok"], [tr("mq.done.installKey", { key: safe(key.name, 40), name: m.name }), "strong"]]],
      // A machine that takes only a password gets a second plan: the terminal goes to ssh, which asks for it.
      retry: (f) => (!terminal && (f.reason === "needs-key" || f.reason === "access") ? keyInstallJob(m, key, true) : undefined),
    };
    return job;
  }

  function keyRemoveJob(key: Row, machine: string): Job {
    const path = String(key.publicPath ?? "");
    const run = req(["keys", "remove"], [machine], { key: path, "confirm-name": machine });
    return {
      key: K.removeKey, title: tr("mq.a.removeKey", { key: safe(key.name, 40), name: machine }), confirmName: machine,
      plan: req(["keys", "remove"], [machine], { key: path, "dry-run": true }),
      run: () => run,
      facts: () => [[[tr("mq.key.removeHow", { key: safe(key.name, 40), name: machine }), "text"]], [[commandText(run), "accent"]]],
      done: () => [[["✓ ", "ok"], [tr("mq.done.removeKey", { key: safe(key.name, 40), name: machine }), "strong"]]],
    };
  }

  function importJob(source: string, options: Record<string, string>): Job {
    return {
      key: K.import, title: tr("mq.a.import", { source }),
      plan: req(["import"], [source], options),
      run: () => req(["import"], [source], { ...options, all: true, yes: true }),
      noop: (d) => (d.available === false ? undefined : ((d.candidates ?? []) as Row[]).some((c) => c.status === "new") ? undefined : tr("mq.import.none", { source })),
      facts: (d) => {
        if (d.available === false) return [[["! ", "warn"], [safe(d.reason ?? tr("mq.import.off")), "warn"]]];
        return [
          ...((d.warnings ?? []) as unknown[]).map((w): Seg[] => [[`! ${safe(w, 160)}`, "warn"]]),
          ...((d.candidates ?? []) as Row[]).map((c): Seg[] => [[c.status === "new" ? "• " : "↷ ", c.status === "new" ? "accent" : "dim"], [fit(safe(c.name, 24), 16), "strong"], [fit(safe(c.address ?? tr("mq.import.noAddress"), 40), 18), "text"], [tr(c.status === "new" ? "mq.import.new" : c.status === "existing" ? "mq.import.existing" : "mq.import.other"), c.status === "new" ? "ok" : "dim"]]),
          [["", "text"]],
          [[tr("mq.import.how"), "dim"]],
        ];
      },
      done: (_d, result) => {
        const r = (result.data ?? {}) as Row;
        return [[["✓ ", "ok"], [tr("mq.done.import", { added: (r.added ?? []).length, existing: (r.existing ?? []).length }), "strong"]], ...((r.added ?? []) as unknown[]).map((n): Seg[] => [["  ", "text"], [safe(n, 64), "text"]])];
      },
    };
  }

  /** Add and edit: the command is the plan, since it has no dry run. */
  function saveJob(kind: "add" | "edit", name: string, options: Record<string, string>): Job {
    const run = req([kind], [name], options);
    return {
      key: kind === "add" ? K.add : K.edit, title: tr(kind === "add" ? "mq.a.add" : "mq.a.edit", { name }),
      run: () => run,
      facts: () => [[[tr(kind === "add" ? "mq.add.how" : "mq.edit.how", { name }), "text"]], [[commandText(run), "accent"]]],
      done: () => [[["✓ ", "ok"], [tr(kind === "add" ? "mq.done.add" : "mq.done.edit", { name }), "strong"]]],
    };
  }

  /* ----------------------------------------------------------- Forms */

  /** Validation and saving shared by the add form below and the edit form. The fields are what is saved: the paste already filled them, and a value corrected by hand afterwards stays. */
  function submitMachine(kind: "add" | "edit", m: Machine | undefined, v: FormValues): { field: string; message: string } | undefined {
    const name = kind === "add" ? (v.name ?? "").trim() : m!.name;
    if (kind === "add" && !/^[a-z0-9][a-z0-9-]{0,62}$/.test(name)) return { field: "name", message: tr("mq.v.name") };
    if (!(v.address ?? "").trim() || (v.address ?? "").trim().startsWith("-")) return { field: "address", message: tr("mq.v.address") };
    if (!(v.user ?? "").trim() || (v.user ?? "").trim().startsWith("-")) return { field: "user", message: tr("mq.v.user") };
    if (v.port && !/^\d{1,5}$/.test(v.port.trim())) return { field: "port", message: tr("mq.v.port") };
    const tags = (v.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const options: Record<string, string> = {};
    const put = (k: string, value: string | undefined, was?: string) => {
      const now = (value ?? "").trim();
      if (now && now !== (was ?? "")) options[k] = now;
    };
    put("address", v.address, m?.address);
    put("user", v.user, m?.user);
    put("port", v.port, m ? String(m.port) : kind === "add" ? "22" : undefined);
    put("key", v.key, m?.keyPath ?? "");
    const added = tags.filter((t) => !m?.tags.includes(t));
    if (added.length) options.tag = added.join("\n");
    const gone = (m?.tags ?? []).filter((t) => !tags.includes(t));
    if (gone.length) options.untag = gone.join("\n");
    releaseForm();
    if (kind === "edit" && !Object.keys(options).length) {
      notice = { text: tr("mq.edit.same"), tone: "dim" };
      queueMicrotask(paint);
      return undefined;
    }
    queueMicrotask(() => start(saveJob(kind, name, options)));
    return undefined;
  }

  function machineForm(kind: "add" | "edit", m?: Machine) {
    if (!context || form) return;
    notice = undefined;
    if (kind === "add") return addMachineForm();
    form = proxmoxForm(context.renderer, context.theme, {
      title: tr("mq.f.editTitle", { name: m!.name }),
      fields: [
        { id: "address", label: "mq.f.address", help: () => tr("mq.h.address"), maxLength: 253 },
        { id: "user", label: "mq.f.user", help: () => tr("mq.h.user"), maxLength: 32 },
        { id: "port", label: "mq.f.port", help: () => tr("mq.h.port"), maxLength: 5 },
        { id: "key", label: "mq.f.key", help: () => tr("mq.h.key"), maxLength: 255 },
        { id: "tags", label: "mq.f.tags", help: () => tr("mq.h.tags"), maxLength: 255 },
      ],
      initial: { address: m!.address, user: m!.user, port: String(m!.port), key: m!.keyPath ?? "", tags: m!.tags.join(", ") },
    }, (values: FormValues) => submitMachine("edit", m, values), () => {
      releaseForm();
      refreshKeys();
      paint();
    });
  }

  /**
   * Add form (spec 0122, FR-006, FR-011): the first field reads the pasted
   * ssh command with `parseSshPaste` and fills the fields it understood,
   * without running anything; the help under the fields follows the focus.
   * It is drawn here because filling must replace a value an earlier paste
   * filled, which the shared form only does for empty fields.
   */
  function addMachineForm() {
    if (!context || form) return;
    const renderer = context.renderer;
    const theme = context.theme;
    const fields: Array<{ id: string; label: TextKey; help: TextKey; maxLength: number }> = [
      { id: "paste", label: "mq.f.paste", help: "mq.h.paste", maxLength: 255 },
      { id: "name", label: "mq.f.name", help: "mq.h.name", maxLength: 63 },
      { id: "address", label: "mq.f.address", help: "mq.h.address", maxLength: 253 },
      { id: "user", label: "mq.f.user", help: "mq.h.user", maxLength: 32 },
      { id: "port", label: "mq.f.port", help: "mq.h.port", maxLength: 5 },
      { id: "key", label: "mq.f.key", help: "mq.h.key", maxLength: 255 },
      { id: "tags", label: "mq.f.tags", help: "mq.h.tags", maxLength: 255 },
    ];
    let open = true;
    let current = "paste";
    const inputs: Record<string, InputRenderable> = {};
    const labels: Record<string, TextRenderable> = {};
    const overlay = new BoxRenderable(renderer, { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", zIndex: 20, alignItems: "center", justifyContent: "center" });
    overlay.onMouseDown = (event) => event.stopPropagation();
    const modal = new BoxRenderable(renderer, {
      width: "94%", maxWidth: 84, flexDirection: "column", paddingX: 2, paddingY: renderer.height >= 28 ? 1 : 0,
      borderStyle: "rounded", borderColor: theme.borderActive, title: ` ${tr("mq.f.addTitle")} `, titleColor: theme.accent, backgroundColor: theme.surface,
    });
    overlay.add(modal);
    const note = (content: string, fg = theme.textDim, height?: number) => {
      const node = new TextRenderable(renderer, { content, fg, selectable: false, wrapMode: "word", flexShrink: 0, ...(height ? { height } : {}) });
      modal.add(node);
      return node;
    };
    for (const field of fields) {
      const line = new BoxRenderable(renderer, { flexDirection: "row", height: 1, flexShrink: 0 });
      line.onMouseDown = (event) => {
        event.stopPropagation();
        focus(field.id);
      };
      labels[field.id] = new TextRenderable(renderer, { content: tr(field.label), fg: theme.textStrong, selectable: false, wrapMode: "none", width: 28, flexShrink: 0 });
      line.add(labels[field.id]!);
      const input = new InputRenderable(renderer, { flexGrow: 1, flexBasis: 0, minWidth: 0, maxLength: field.maxLength, value: "", backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong });
      inputs[field.id] = input;
      line.add(input);
      modal.add(line);
    }
    const feedback = note(" ");
    const help = note(" ", theme.textDim, 3);
    const error = note(" ", theme.error);
    const buttons = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, height: 1, flexShrink: 0 });
    modal.add(buttons);
    const okButton = new TextRenderable(renderer, { content: ` ${tr("px.f.plan")} `, fg: theme.keyText, bg: theme.keyBackground, selectable: false, wrapMode: "none" });
    okButton.onMouseDown = (event) => {
      event.stopPropagation();
      send();
    };
    buttons.add(okButton);
    const cancelButton = new TextRenderable(renderer, { content: ` ${tr("px.f.cancel")} `, fg: theme.text, bg: theme.surfaceHigh, selectable: false, wrapMode: "none" });
    cancelButton.onMouseDown = (event) => {
      event.stopPropagation();
      close();
    };
    buttons.add(cancelButton);
    note(tr("px.f.keysPlan"));
    const values = (): FormValues => Object.fromEntries(Object.entries(inputs).map(([id, input]) => [id, input.value.trim()]));
    function focus(id: string) {
      current = id;
      for (const field of fields) {
        labels[field.id]!.fg = field.id === id ? theme.accent : theme.textStrong;
        if (field.id === id) inputs[field.id]!.focus();
        else inputs[field.id]!.blur();
      }
      const field = fields.find((one) => one.id === id)!;
      help.content = tr(field.help);
      help.fg = theme.textDim;
    }
    // Values the paste itself put in the fields: a later invalid paste takes them back, a manual value stays.
    let managed: Record<string, string> = {};
    function applyPaste() {
      const raw = (inputs.paste?.value ?? "").trim();
      if (!raw) {
        feedback.content = " ";
        return;
      }
      const parsed = parseSshPaste(raw);
      if (!parsed.ok) {
        for (const [id, value] of Object.entries(managed)) if (inputs[id]!.value === value) inputs[id]!.value = "";
        managed = {};
        feedback.content = tr("mq.paste.bad", { reason: tr(`mq.paste.r.${parsed.reason}` as TextKey) });
        feedback.fg = theme.warn;
        return;
      }
      const filled: Array<[string, string]> = [["address", parsed.value.address], ["user", parsed.value.user ?? ""], ["port", parsed.value.port ? String(parsed.value.port) : ""], ["key", parsed.value.keyPath ?? ""]];
      for (const [id, value] of filled) {
        if (!inputs[id]!.value || inputs[id]!.value === managed[id]) {
          inputs[id]!.value = value;
          if (value) managed[id] = value;
          else delete managed[id];
        }
      }
      const target = `${parsed.value.user ? `${parsed.value.user}@` : ""}${parsed.value.address}${parsed.value.port ? `:${parsed.value.port}` : ""}`;
      let text = tr("mq.paste.ok", { target });
      if (parsed.value.keyPath) text += tr("mq.paste.key", { key: parsed.value.keyPath });
      if (parsed.value.ignored.length) text += ` · ${tr("mq.paste.ignored", { list: parsed.value.ignored.join(", ") })}`;
      feedback.content = text;
      feedback.fg = theme.accent;
    }
    inputs.paste!.on(InputRenderableEvents.INPUT, () => {
      error.content = " ";
      applyPaste();
    });
    for (const field of fields) {
      if (field.id === "paste") continue;
      inputs[field.id]!.on(InputRenderableEvents.INPUT, () => {
        error.content = " ";
      });
    }
    function close() {
      if (!open) return;
      open = false;
      renderer.keyInput.off("keypress", onKey);
      for (const input of Object.values(inputs)) input.blur();
      if (!renderer.isDestroyed) overlay.destroyRecursively();
      releaseForm();
      refreshKeys();
      paint();
    }
    function send() {
      const problem = submitMachine("add", undefined, values());
      if (!problem) return close();
      error.content = `✗ ${problem.message}`;
      focus(problem.field);
    }
    function onKey(key: KeyEvent) {
      const enter = key.name === "return" || key.name === "enter";
      const leave = key.name === "escape" || (key.ctrl && key.name === "c");
      if (!enter && !leave && key.name !== "tab") return;
      key.preventDefault();
      key.stopPropagation();
      if (leave) return close();
      if (key.name === "tab") {
        const ids = fields.map((field) => field.id);
        return focus(ids[(ids.indexOf(current) + (key.shift ? -1 : 1) + ids.length) % ids.length]!);
      }
      return send();
    }
    form = { close };
    renderer.root.add(overlay);
    renderer.keyInput.prependListener("keypress", onKey);
    focus(current);
  }

  function importForm() {
    if (!context || form) return;
    notice = undefined;
    const sources = ["ssh-config", "tailscale", "swarm", "ansible", "proxmox"];
    form = proxmoxForm(context.renderer, context.theme, {
      title: tr("mq.f.importTitle"),
      fields: [
        { id: "source", label: "mq.f.source", help: (v) => tr(`mq.h.src.${v.source ?? "ssh-config"}` as TextKey), options: () => sources.map((s) => ({ value: s, label: tr(`mq.src.${s}` as TextKey) })) },
        { id: "project", label: "mq.f.project", help: () => tr("mq.h.project"), maxLength: 64, when: (v) => v.source === "ansible" },
        { id: "environment", label: "mq.f.environment", help: () => tr("mq.h.environment"), maxLength: 64, when: (v) => v.source === "ansible" },
        { id: "connection", label: "mq.f.connection", help: () => tr("mq.h.connection"), maxLength: 64, when: (v) => v.source === "proxmox" },
      ],
      initial: { source: "ssh-config" },
    }, (v) => {
      const source = v.source ?? "ssh-config";
      const options: Record<string, string> = {};
      for (const k of ["project", "environment", "connection"]) if ((v[k] ?? "").trim()) options[k] = v[k]!.trim();
      releaseForm();
      queueMicrotask(() => start(importJob(source, options)));
      return undefined;
    }, () => {
      releaseForm();
      paint();
    });
  }

  function keyPickForm(m: Machine) {
    if (!context || form) return;
    const local = (keys?.keys ?? []).filter((k) => !k.publicOnly);
    if (!local.length) {
      notice = { text: tr(keys?.loading ? "mq.keys.loading" : "mq.keys.none"), tone: "warn" };
      return paint();
    }
    form = proxmoxForm(context.renderer, context.theme, {
      title: tr("mq.f.keyTitle", { name: m.name }),
      fields: [{ id: "key", label: "mq.f.pickKey", help: () => tr("mq.h.pickKey", { name: m.name }), list: () => local.map((k) => ({ value: String(k.name), label: safe(k.name, 40), note: `${safe(k.type, 12)} ${safe(k.fingerprint, 60)}` })) }],
      initial: { key: String(local[0]!.name) },
    }, (v) => {
      const key = local.find((k) => k.name === v.key) ?? local[0]!;
      releaseForm();
      queueMicrotask(() => start(keyInstallJob(m, key)));
      return undefined;
    }, () => {
      releaseForm();
      paint();
    });
  }

  function newKeyForm() {
    if (!context || form) return;
    form = proxmoxForm(context.renderer, context.theme, {
      title: tr("mq.f.newKeyTitle"),
      fields: [
        { id: "name", label: "mq.f.keyName", help: () => tr("mq.h.keyName"), maxLength: 64 },
        { id: "comment", label: "mq.f.comment", help: () => tr("mq.h.comment"), maxLength: 128 },
      ],
    }, (v) => {
      const name = (v.name ?? "").trim();
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name)) return { field: "name", message: tr("mq.v.keyName") };
      releaseForm();
      const comment = (v.comment ?? "").trim();
      const job: Job = {
        key: K.newKey, title: tr("mq.a.newKey", { name }), terminal: true, direct: true,
        run: () => req(["keys", "create"], [name], comment ? { comment } : {}),
        facts: () => [],
        done: (_d, result) => [[["✓ ", "ok"], [tr("mq.done.newKey", { path: home(safe((result.data as Row)?.key?.publicPath ?? name, 200)) }), "strong"]]],
      };
      queueMicrotask(() => start(job));
      return undefined;
    }, () => {
      releaseForm();
      paint();
    });
  }

  function keyRemoveForm(key: Row) {
    if (!context || form) return;
    const users = ((key.machines ?? []) as unknown[]).map((n) => String(n));
    const names = users.length ? users : machines().map((m) => m.name);
    if (!names.length) {
      notice = { text: tr("mq.empty"), tone: "warn" };
      return paint();
    }
    form = proxmoxForm(context.renderer, context.theme, {
      title: tr("mq.f.removeKeyTitle", { key: safe(key.name, 40) }),
      fields: [{ id: "machine", label: "mq.f.machine", help: () => tr("mq.h.removeKey"), list: () => names.map((n) => ({ value: n, label: safe(n, 40) })) }],
      initial: { machine: names[0]! },
    }, (v) => {
      releaseForm();
      queueMicrotask(() => start(keyRemoveJob(key, v.machine ?? names[0]!)));
      return undefined;
    }, () => {
      releaseForm();
      paint();
    });
  }

  /* ----------------------------------------------------------- Paint */

  function colorOf(theme: Theme, tone: Tone) {
    return tone === "strong" ? theme.textStrong : tone === "dim" ? theme.textDim : tone === "ok" ? theme.ok : tone === "warn" ? theme.warn : tone === "error" ? theme.error : tone === "accent" ? theme.accent : theme.text;
  }
  function lineOf(renderer: CliRenderer, theme: Theme, segs: Seg[], wrap = true) {
    return new TextRenderable(renderer, { content: new StyledText(segs.map(([text, tone]) => fg(colorOf(theme, tone))(text)) as TextChunk[]), fg: theme.text, wrapMode: wrap ? "word" : "none", flexShrink: 0 });
  }
  const area = (renderer: CliRenderer, theme: Theme) => new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });

  /** The panel of a plan, a run or a result; false when idle. */
  function phasePanel(renderer: CliRenderer, theme: Theme, parent: BoxRenderable): boolean {
    if (phase.kind === "idle") return false;
    const tone = phase.kind === "planning" || phase.kind === "plan" || phase.kind === "secret" ? theme.warn : phase.kind === "running" ? theme.accent : phase.kind === "done" ? theme.ok : theme.error;
    const box = panel(renderer, theme, { title: `${icon("plan")}  ${phase.job.title}`, flexGrow: 3, flexBasis: 0, active: true });
    box.borderColor = tone;
    const body = area(renderer, theme);
    box.add(body);
    // Lines of a plan are short; a fingerprint or a command never breaks in the middle.
    // Output and the difference of a file stay on one line, cut at the width of the panel.
    const room = panelWidth(renderer);
    const add = (segs: Seg[], wrap = !segs.some(([text]) => /^SHA256:|^setupvibe /.test(text))) => {
      if (isIndented(segs)) {
        const hang = new BoxRenderable(renderer, { paddingLeft: 4, flexShrink: 0 });
        hang.add(lineOf(renderer, theme, segs));
        return body.add(hang);
      }
      body.add(lineOf(renderer, theme, isFixed(segs) ? cutTo(segs, room) : segs, isFixed(segs) ? false : wrap));
    };
    if (phase.kind === "planning") add([[`… ${tr("mq.planning")}`, "dim"]]);
    else if (phase.kind === "plan" || phase.kind === "secret") {
      const { job, data } = phase;
      if (phase.kind === "secret") add([["→ ", "warn"], [tr("mq.sudo.asking", { name: phase.queue[0]! }), "strong"]]);
      else if (job.confirmName) {
        add([["→ ", "warn"], [tr("mq.typeName", { name: job.confirmName }), "strong"]]);
        const input = new InputRenderable(renderer, { value: typed, maxLength: 128, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong, flexShrink: 0 });
        input.on(InputRenderableEvents.INPUT, () => {
          typed = input.value;
        });
        input.on(InputRenderableEvents.ENTER, () => {
          if (phase.kind !== "plan" || !phase.job.confirmName) return;
          if (input.value.trim() !== phase.job.confirmName) {
            notice = { text: tr("mq.mismatch", { name: phase.job.confirmName }), tone: "error" };
            return paint();
          }
          notice = undefined;
          typed = "";
          execute(phase.job, phase.data);
        });
        body.add(input);
        queueMicrotask(() => {
          if (!input.isDestroyed) input.focus();
        });
      } else add([["→ ", "warn"], [tr("mq.again", { key: job.key }), "strong"]]);
      if (notice) add([[`${notice.tone === "error" ? "✗" : "!"} ${notice.text}`, notice.tone === "dim" ? "dim" : notice.tone]]);
      add([["", "text"]]);
      for (const l of job.facts(data)) add(l);
      if (job.names && job.names.length > 1) add([[tr("mq.plan.machines", { n: job.names.length, names: job.names.join(", ") }), "dim"]]);
    } else if (phase.kind === "running") {
      const { job, started, progress } = phase;
      const names = job.names ?? [];
      const secs = Math.floor((Date.now() - started) / 1000);
      if (names.length) {
        const [on, off] = meter(theme, progress.size, names.length, 12, theme.accent);
        body.add(new TextRenderable(renderer, { content: new StyledText([fg(theme.accent)(`… ${tr("mq.running")} `), on, off, fg(theme.textStrong)(` ${progress.size}/${names.length}`), fg(theme.textDim)(` · ${secs} s`)] as TextChunk[]), flexShrink: 0, wrapMode: "none" }));
        for (const n of names) {
          const p = progress.get(n);
          add(p ? [[`${p.mark} `, p.mark === "✓" ? "ok" : p.mark === "✗" ? "error" : p.mark === "!" ? "warn" : "dim"], [fit(n, 14), "strong"], [` ${safe(p.word, 40)}`, "dim"]] : [["… ", "accent"], [n, "text"]]);
        }
      } else add([[`… ${tr(job.terminal ? "mq.inTerminal" : "mq.running")} · ${secs} s`, "accent"]]);
    } else {
      for (const l of phase.lines) add(l);
      add([["", "text"]]);
      add([[tr(phase.job.scroll && phase.kind === "done" ? "mx.scroll" : "mq.anyKey"), "dim"]]);
      if (outScroll) body.scrollTo(outScroll);
    }
    parent.add(box);
    return true;
  }

  /** Room for the text of the panel beside the list, or of the panel alone below 100 columns. */
  function panelWidth(renderer: CliRenderer) {
    // Margins, borders, padding and the bar of the scroll come out of the width.
    return renderer.width >= SPLIT ? Math.floor((renderer.width - 8) / 2) - 5 : renderer.width - 10;
  }

  /** A line of segments cut at `width` characters, with … where it was cut. */
  function cutTo(segs: Seg[], width: number): Seg[] {
    const out: Seg[] = [];
    let used = 0;
    for (const [text, tone] of segs) {
      if (used + text.length <= width) {
        out.push([text, tone]);
        used += text.length;
        continue;
      }
      out.push([`${text.slice(0, Math.max(0, width - used - 1))}…`, tone]);
      break;
    }
    return out;
  }

  /** Room for the columns of a list: beside a plan the two panels share the width, beside a detail the list takes three fifths. */
  function innerWidth(renderer: CliRenderer, wide: boolean) {
    const share = phase.kind === "idle" && !history ? 0.6 : 0.5;
    return Math.max(24, (wide ? Math.floor((renderer.width - 6) * share) : renderer.width - 4) - 10);
  }

  function columns(width: number) {
    const stateSize = Math.min(23, Math.max(...Object.entries(STATE_WORD).map(([kind, key]) => STATE_LOOK[kind as keyof typeof STATE_LOOK].symbol.length + 1 + tr(key).length)) + 1);
    const idSize = Math.min(18, Math.max(...(["mq.id.ok", "mq.id.unknown", "mq.id.changed"] as TextKey[]).map((key) => tr(key).length)) + 3);
    const all = [
      { id: "name", head: "mq.col.name" as TextKey, size: 12 },
      { id: "state", head: "mq.col.state" as TextKey, size: stateSize },
      { id: "address", head: "mq.col.address" as TextKey, size: 16 },
      { id: "identity", head: "mq.col.identity" as TextKey, size: idSize },
      { id: "system", head: "mq.col.system" as TextKey, size: 22 },
      { id: "tags", head: "mq.col.tags" as TextKey, size: 12 },
    ];
    const out: typeof all = [];
    let used = 0;
    for (const c of all) {
      if (used + c.size > width) break;
      out.push(c);
      used += c.size;
    }
    if (out[0] && width - used > 0) out[0] = { ...out[0], size: out[0].size + Math.min(width - used, 10) };
    return out;
  }
  const cell = (text: string, width: number) => `${fit(text, Math.max(1, width - 1))} `;

  function identityOf(m: Machine): Seg {
    if (stateOf(m) === "changed") return [`! ${tr("mq.id.changed")}`, "error"];
    return m.hostFingerprint ? [`✓ ${tr("mq.id.ok")}`, "ok"] : [`○ ${tr("mq.id.unknown")}`, "warn"];
  }

  function summaryLine(renderer: CliRenderer, theme: Theme): TextRenderable {
    const s = summaryOf(machines());
    const narrow = renderer.width < 100;
    const [on, off] = meter(theme, s.up, s.total, narrow ? 6 : 10, theme.ok);
    const dot = narrow ? " · " : "  ·  ";
    const chunks = [
      fg(theme.textDim)(`${tr("mq.sum.up")} `), on, off, bold(fg(theme.textStrong)(` ${s.up}/${s.total}`)),
      fg(theme.textDim)(dot), fg(s.down ? theme.error : theme.textDim)(`✗ ${tr("mq.sum.down")} ${s.down}`),
      fg(theme.textDim)(dot), fg(s.noIdentity ? theme.warn : theme.textDim)(`○ ${tr("mq.sum.noIdentity")} ${s.noIdentity}`),
      fg(theme.textDim)(dot), fg(s.tailscale ? theme.ok : theme.textDim)(`● ${tr("mq.sum.tailscale")} ${s.tailscale}`),
    ];
    return new TextRenderable(renderer, { content: new StyledText(chunks as TextChunk[]), flexShrink: 0, wrapMode: "word" });
  }

  function listPanel(renderer: CliRenderer, theme: Theme, wide: boolean): BoxRenderable {
    const all = machines();
    const title = `${icon("network")}  ${tr("mq.view.list")} · ${all.length}${marked.size ? ` · ${tr("mq.marked", { n: marked.size })}` : ""}`;
    const box = panel(renderer, theme, { title, flexGrow: 3, flexBasis: 0, active: phase.kind === "idle" && !detail && !history });
    const say = (segs: Seg[]) => box.add(lineOf(renderer, theme, segs));
    if (!list?.machines && (list?.loading || !list)) {
      say([[`… ${tr("mq.loading")}`, "dim"]]);
      return box;
    }
    if (!list.machines && list.failure) {
      say([["✗ ", "error"], [list.failure.message, "error"]]);
      say([[tr("mq.retry"), "dim"]]);
      return box;
    }
    if (!all.length) {
      say([["○ ", "dim"], [tr("mq.empty"), "strong"]]);
      say([["", "text"]]);
      say([[tr("mq.empty.what"), "text"]]);
      say([[tr("mq.empty.need"), "text"]]);
      say([["", "text"]]);
      say([[tr("mq.empty.keys", { add: K.add, import: K.import }), "text"]]);
      return box;
    }
    const cols = columns(innerWidth(renderer, wide));
    box.add(lineOf(renderer, theme, [[`    ${cols.map((c) => cell(tr(c.head).toLocaleUpperCase(), c.size)).join("")}`, "dim"]], false));
    const scroller = area(renderer, theme);
    box.add(scroller);
    const nodes: TextRenderable[] = [];
    all.forEach((m, i) => {
      const active = i === row;
      const st = stateOf(m);
      const look = STATE_LOOK[st];
      const segs: Seg[] = cols.map((c): Seg => {
        if (c.id === "name") return [cell(safe(m.name, 63), c.size), active ? "strong" : "text"];
        if (c.id === "address") return [cell(`${safe(m.address, 253)}${m.port !== 22 ? `:${m.port}` : ""}`, c.size), "dim"];
        if (c.id === "state") return [cell(`${look.symbol} ${tr(STATE_WORD[st])}`, c.size), look.tone];
        if (c.id === "identity") {
          const id = identityOf(m);
          return [cell(id[0], c.size), id[1]];
        }
        if (c.id === "system") return [cell(safe((m.lastState as Row | null)?.system?.name ?? "-", 80), c.size), "dim"];
        return [cell(m.tags.map((t) => safe(t, 32)).join(",") || "-", c.size), "dim"];
      });
      const line = new TextRenderable(renderer, {
        content: new StyledText([fg(theme.accent)(active ? "▌ " : "  "), fg(marked.has(m.name) ? theme.accent : theme.textDim)(marked.has(m.name) ? "■ " : "□ "), ...segs.map(([t, tone]) => fg(colorOf(theme, tone))(t))] as TextChunk[]),
        wrapMode: "none", flexShrink: 0,
      });
      line.bg = active ? theme.surfaceHigh : i % 2 ? theme.surface : theme.surface;
      line.onMouseDown = () => {
        row = i;
        paint();
      };
      scroller.add(line);
      nodes.push(line);
      // Second line of the row: the next step in a short word, with its symbol and color (spec 0122, FR-011).
      const step = nextStepOf(m);
      if (step) {
        const stepLook = NEXT_STEP_LOOK[step.level];
        const sub = new TextRenderable(renderer, {
          content: new StyledText([fg(theme.textDim)("    "), fg(colorOf(theme, stepLook.tone))(`${stepLook.symbol} ${tr(NEXT_SHORT[step.id])}`)] as TextChunk[]),
          wrapMode: "none", flexShrink: 0,
        });
        sub.bg = line.bg;
        sub.onMouseDown = () => {
          row = i;
          paint();
        };
        scroller.add(sub);
      }
    });
    if (nodes[row]) scroller.scrollChildIntoView(nodes[row]!);
    if (list.failure) say([["✗ ", "error"], [list.failure.message, "error"]]);
    return box;
  }

  function detailPanel(renderer: CliRenderer, theme: Theme): BoxRenderable {
    const m = detail?.machine ?? selected();
    const box = panel(renderer, theme, { title: `${icon("details")}  ${m ? safe(m.name, 63) : tr("mq.detail")}`, flexGrow: 2, flexBasis: 0, active: Boolean(detail) });
    const text = area(renderer, theme);
    box.add(text);
    const add = (segs: Seg[], wrap = true) => text.add(lineOf(renderer, theme, segs, wrap));
    const k = (key: TextKey): Seg => [fit(tr(key), 14), "dim"];
    if (!m) {
      add([[tr(machines().length ? "mq.select" : "mq.empty.how"), "dim"]]);
      if (notice) add([[`! ${notice.text}`, notice.tone === "dim" ? "dim" : notice.tone]]);
      return box;
    }
    const st = stateOf(m);
    const s = (m.lastState ?? {}) as Row;
    add([k("mq.col.address"), [`${safe(m.address, 253)}:${m.port}`, "strong"]]);
    add([k("mq.col.user"), [safe(m.user, 32), "text"]]);
    add([k("mq.col.state"), [`${STATE_LOOK[st].symbol} ${tr(STATE_WORD[st])}`, STATE_LOOK[st].tone]]);
    add([k("mq.col.identity"), identityOf(m)]);
    const step = nextStepOf(m);
    if (step) {
      const look2 = NEXT_STEP_LOOK[step.level];
      add([k("mq.col.next"), [`${look2.symbol} ${tr(NEXT_SHORT[step.id])}`, look2.tone]]);
      add([[tr(NEXT_LONG[step.id]), "text"]]);
      if (step.id !== "ok") add([[`${tr("mq.ns.key", { key: nextStepKeyLabel(step.id) })}${step.command ? `: ${safe(step.command, 160)}` : ""}`, "accent"]]);
    }
    if (m.hostFingerprint) add([[safe(m.hostFingerprint, 120), "dim"]]);
    if (s.system) add([k("mq.col.system"), [safe(s.system.name ?? s.system.id ?? "-", 60), "text"]]);
    if (s.memory) {
      const used = Number(s.memory.totalKb) - Number(s.memory.availableKb);
      const pct = Math.round((used / Math.max(1, Number(s.memory.totalKb))) * 100);
      const [on, off] = meter(theme, pct, 100, 10);
      text.add(new TextRenderable(renderer, { content: new StyledText([fg(theme.textDim)(fit(tr("mq.memory"), 14)), on, off, fg(theme.text)(` ${pct}%`)] as TextChunk[]), flexShrink: 0, wrapMode: "none" }));
    }
    if (s.disk) {
      const pct = Math.round((Number(s.disk.usedKb) / Math.max(1, Number(s.disk.totalKb))) * 100);
      const [on, off] = meter(theme, pct, 100, 10);
      text.add(new TextRenderable(renderer, { content: new StyledText([fg(theme.textDim)(fit(tr("mq.disk"), 14)), on, off, fg(theme.text)(` ${pct}%`)] as TextChunk[]), flexShrink: 0, wrapMode: "none" }));
    }
    if (s.updates !== undefined && s.updates !== null) add([k("mq.updates"), [String(s.updates), Number(s.updates) ? "warn" : "text"]]);
    if (s.status && s.status !== "up" && s.message) add([["! ", "warn"], [safe(s.message, 200), "warn"]]);
    if (m.lastCheckedAt) add([k("mq.checked"), [safe(m.lastCheckedAt, 32).slice(0, 16).replace("T", " "), "dim"]]);
    add([["", "text"]]);
    if (!detail) {
      add([[tr("mq.detail.open"), "dim"]]);
    } else {
      add([[tr("mq.links"), "strong"]]);
      const links = m.links ?? [];
      if (!links.length) add([[tr("mq.links.none"), "dim"]]);
      links.forEach((l, i) => {
        const chosen = i === detail!.link;
        add([[chosen ? "▸ " : "  ", "accent"], [fit(tr(`mq.link.${l.kind}` as TextKey), 10), chosen ? "strong" : "dim"], [linkText(l), chosen ? "strong" : "text"]], false);
      });
      if (links.length) add([[tr("mq.links.how"), "dim"]]);
      if (detail.loading) add([[`… ${tr("mq.reading")}`, "dim"]]);
      if (detail.failure) add([["✗ ", "error"], [detail.failure.message, "error"]]);
    }
    if (notice) add([[`${notice.tone === "error" ? "✗" : "!"} ${notice.text}`, notice.tone === "dim" ? "dim" : notice.tone]]);
    return box;
  }

  function keysView(renderer: CliRenderer, theme: Theme, body: BoxRenderable, wide: boolean) {
    const rowBox = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
    const all = keys?.keys ?? [];
    const showList = wide || phase.kind === "idle";
    if (showList) {
      const box = panel(renderer, theme, { title: `${icon("key")}  ${tr("mq.view.keys")} · ${all.length}`, flexGrow: 3, flexBasis: 0, active: phase.kind === "idle" });
      const say = (segs: Seg[]) => box.add(lineOf(renderer, theme, segs));
      if (!keys?.keys && (keys?.loading || !keys)) say([[`… ${tr("mq.keys.loading")}`, "dim"]]);
      else if (!keys.keys && keys.failure) say([["✗ ", "error"], [keys.failure.message, "error"]]);
      else if (!all.length) {
        say([["○ ", "dim"], [tr("mq.keys.none"), "strong"]]);
        say([[tr("mq.keys.how"), "text"]]);
      } else {
        // Name and type always; fingerprint, machines and agent join as the width allows, the fingerprint taking what is left (whole in the detail).
        const inner = innerWidth(renderer, wide) - 2;
        const want = [{ i: 0, size: 14 }, { i: 1, size: 10 }, { i: 2, size: 20 }, { i: 4, size: 14 }, { i: 3, size: 8 }];
        const shown: Array<{ i: number; size: number }> = [];
        let used = 0;
        for (const w of want) if (used + w.size <= inner) (shown.push(w), (used += w.size));
        const fp = shown.find((w) => w.i === 2);
        if (fp) fp.size += Math.min(inner - used, 40);
        shown.sort((a, b) => a.i - b.i);
        const sizes = shown.map((w) => w.size);
        const heads = shown.map((w) => (["mq.col.name", "mq.col.type", "mq.col.fingerprint", "mq.col.agent", "mq.col.machines"] as TextKey[])[w.i]!);
        box.add(lineOf(renderer, theme, [[`  ${heads.map((h, i) => cell(tr(h).toLocaleUpperCase(), sizes[i]!)).join("")}`, "dim"]], false));
        const scroller = area(renderer, theme);
        box.add(scroller);
        all.forEach((key, i) => {
          const active = i === keyRow;
          const used = ((key.machines ?? []) as unknown[]).map((n) => safe(n, 63));
          const all: Seg[] = [
            [safe(key.name, 64), active ? "strong" : "text"],
            [safe(key.type, 16), "dim"],
            [safe(key.fingerprint, 120), "dim"],
            [key.inAgent ? `● ${tr("mq.yes")}` : `○ ${tr("mq.no")}`, key.inAgent ? "ok" : "dim"],
            [used.join(",") || "-", "text"],
          ];
          const segs: Seg[] = shown.map((w): Seg => [cell(all[w.i]![0], w.size), all[w.i]![1]]);
          const line = lineOf(renderer, theme, [[active ? "▌ " : "  ", "accent"], ...segs], false);
          line.bg = active ? theme.surfaceHigh : theme.surface;
          line.onMouseDown = () => {
            keyRow = i;
            paint();
          };
          scroller.add(line);
        });
      }
      rowBox.add(box);
    }
    if (!phasePanel(renderer, theme, rowBox) && wide) {
      const key = all[keyRow];
      const box = panel(renderer, theme, { title: `${icon("details")}  ${key ? safe(key.name, 64) : tr("mq.detail")}`, flexGrow: 2, flexBasis: 0 });
      const text = area(renderer, theme);
      box.add(text);
      const add = (segs: Seg[]) => text.add(lineOf(renderer, theme, segs));
      const k = (label: TextKey): Seg => [fit(tr(label), 12), "dim"];
      if (!key) add([[tr("mq.keys.how"), "dim"]]);
      else {
        add([k("mq.col.type"), [safe(key.type, 16), "strong"]]);
        add([k("mq.col.fingerprint"), [safe(key.fingerprint, 120), "text"]]);
        add([k("mq.key.public"), [home(safe(key.publicPath, 255)), "dim"]]);
        add([k("mq.key.comment"), [safe(key.comment ?? "-", 128), "text"]]);
        add([k("mq.key.phrase"), [key.hasPassphrase === null ? "-" : tr(key.hasPassphrase ? "mq.yes" : "mq.no"), "text"]]);
        add([k("mq.col.agent"), [tr(key.inAgent ? "mq.yes" : "mq.no"), key.inAgent ? "ok" : "dim"]]);
        add([k("mq.col.machines"), [((key.machines ?? []) as unknown[]).map((n) => safe(n, 63)).join(", ") || "-", "text"]]);
        add([["", "text"]]);
        add([[tr("mq.keys.private"), "dim"]]);
      }
      if (notice) add([[`! ${notice.text}`, notice.tone === "dim" ? "dim" : notice.tone]]);
      rowBox.add(box);
    }
    body.add(rowBox);
  }

  function draw(renderer: CliRenderer, theme: Theme, into: BoxRenderable) {
    for (const child of into.getChildren()) child.destroyRecursively();
    const wide = renderer.width >= SPLIT;
    const chip = (v: View, label: string) => (v === view ? bold(bg(theme.keyBackground)(fg(theme.keyText)(`[ ${label} ]`))) : fg(theme.textDim)(`  ${label}  `));
    into.add(new TextRenderable(renderer, { content: new StyledText([chip("list", `${icon("network")} ${tr("mq.view.list")}`.trim()), fg(theme.textDim)(" "), chip("keys", `${icon("key")} ${tr("mq.view.keys")}`.trim())] as TextChunk[]), flexShrink: 0, wrapMode: "none" }));
    if (view === "list" && list?.machines?.length) into.add(summaryLine(renderer, theme));
    const body = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0 });
    into.add(body);
    if (view === "keys") return keysView(renderer, theme, body, wide);
    const rowBox = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
    const side = phase.kind !== "idle" || detail || history;
    if (wide || !side) rowBox.add(listPanel(renderer, theme, wide));
    if (phasePanel(renderer, theme, rowBox)) {
      // A plan or a result takes the side of the panel.
    } else if (history) rowBox.add(actions.historyPanel(renderer, theme, history, panelWidth(renderer), (tone) => colorOf(theme, tone)));
    else if (wide || detail) rowBox.add(detailPanel(renderer, theme));
    body.add(rowBox);
  }

  /** `h`: the history of the actions, read again each time it opens. */
  function openHistory() {
    detail = undefined;
    notice = undefined;
    history = { loading: true, row: 0 };
    const mine = history;
    void call(req(["runs"], [], { limit: "200" })).then(({ result, failure }) => {
      if (history !== mine) return;
      history = failure ? { loading: false, failure, row: 0 } : { loading: false, runs: (((result!.data as Row)?.runs ?? []) as Row[]), row: 0 };
      paint();
    });
    refreshKeys();
    paint();
  }

  /* ------------------------------------------------------------ Keys */

  function screenKeys(): ScreenKey[] {
    if (phase.kind === "plan" && !phase.job.confirmName) return [keyOf(phase.job.key, "mq.k.confirm"), keyOf("esc", "mq.k.cancel", "escape")];
    if (phase.kind === "plan" || phase.kind === "secret") return [keyOf("enter", "mq.k.confirm", "return"), keyOf("esc", "mq.k.cancel", "escape")];
    if (phase.kind === "planning" || phase.kind === "running") return [];
    if (phase.kind === "done" && phase.job.scroll) return [{ key: "↑↓", action: tr("mx.k.scroll"), press: "down" }, keyOf("End", "mx.k.end", "end"), keyOf("esc", "mq.k.close", "escape")];
    const tab = keyOf("Tab", "mq.k.view", "tab");
    const move = { key: "↑↓", action: tr("key.item"), press: "down" };
    if (view === "keys") return [tab, move, keyOf(K.newKey, "mq.k.newKey"), keyOf(K.removeKey, "mq.k.removeKey")];
    if (detail) return [keyOf(K.go, "mq.k.go"), { key: "j", action: tr("mq.k.link"), press: "j" }, keyOf("esc", "mq.k.close", "escape")];
    if (history) return [{ key: "↑↓", action: tr("key.item"), press: "down" }, keyOf(K.history, "mq.k.close"), keyOf("esc", "mq.k.close", "escape")];
    return [
      tab, move,
      keyOf(K.detail, "mq.k.detail", "return"),
      keyOf(K.mark, "mq.k.mark", "space"),
      keyOf(K.markAll, "mq.k.markAll"),
      keyOf(K.status, "mq.k.status"),
      keyOf(K.terminal, "mx.k.ssh"),
      keyOf(K.command, "mx.k.run"),
      keyOf(K.update, "mx.k.update"),
      keyOf(K.reboot, "mx.k.reboot"),
      keyOf(K.remoteInit, "mx.k.remoteInit"),
      keyOf(K.inventory, "mx.k.inventory"),
      keyOf(K.history, "mx.k.history"),
      keyOf(K.tailscale, "mq.k.tailscale"),
      keyOf(K.add, "mq.k.add"),
      keyOf(K.import, "mq.k.import"),
      keyOf(K.edit, "mq.k.edit"),
      keyOf(K.trust, "mq.k.trust"),
      keyOf(K.installKey, "mq.k.installKey"),
      keyOf(K.address, "mq.k.address"),
      keyOf(K.remove, "mq.k.remove"),
    ];
  }

  function warn(key: TextKey) {
    notice = { text: tr(key), tone: "warn" };
    paint();
    return true;
  }

  function onKey(name: string, ctx: ScreenContext): boolean {
    if (form) return true;
    if (phase.kind === "planning" || phase.kind === "running" || phase.kind === "secret") return name !== "q";
    if (phase.kind === "plan") {
      const { job, data } = phase;
      if (!job.confirmName && name === job.key) {
        notice = undefined;
        confirm(job, data);
        return true;
      }
      toIdle();
      notice = { text: tr("mq.cancelled"), tone: "dim" };
      paint();
      return true;
    }
    if (phase.kind === "done" && phase.job.scroll && ["up", "down", "j", "pageup", "pagedown", "home", "end"].includes(name)) {
      const step = Math.max(1, (context?.renderer.height ?? 24) - 10);
      const most = phase.lines.length + 2;
      outScroll = name === "home" ? 0 : name === "end" ? most : Math.max(0, Math.min(most, outScroll + (name === "up" ? -1 : name === "pageup" ? -step : name === "pagedown" ? step : 1)));
      paint();
      return true;
    }
    if (phase.kind === "done" || phase.kind === "failed") {
      toIdle();
      notice = undefined;
      paint();
      if (name === "escape" || name === "return" || name === "enter") return true;
    }
    if (notice && name !== "escape") notice = undefined;
    if (name === "tab") {
      view = view === "list" ? "keys" : "list";
      detail = undefined;
      history = undefined;
      refreshKeys();
      paint();
      return true;
    }
    if (view === "keys") {
      const all = keys?.keys ?? [];
      if (name === "down" || name === "j") keyRow = Math.min(keyRow + 1, Math.max(0, all.length - 1));
      else if (name === "up") keyRow = Math.max(keyRow - 1, 0);
      else if (name === K.newKey) newKeyForm();
      else if (name === K.removeKey) {
        if (!all[keyRow]) return warn("mq.keys.none");
        keyRemoveForm(all[keyRow]!);
      } else return false;
      paint();
      return true;
    }
    if (history) {
      const runs = history.runs ?? [];
      // h on a history that could not be read reads it again.
      if (name === K.history && history.failure && !history.runs) {
        openHistory();
        return true;
      }
      if (name === "escape" || name === K.history) {
        history = undefined;
        refreshKeys();
        paint();
        return true;
      }
      if (name === "down" || name === "j" || name === "up") {
        history.row = name === "up" ? Math.max(0, history.row - 1) : Math.min(history.row + 1, Math.max(0, runs.length - 1));
        paint();
        return true;
      }
      // Any other key closes the history and acts on the list.
      history = undefined;
      refreshKeys();
    }
    if (detail) {
      const m = detail.machine;
      const links = m?.links ?? [];
      if (name === "escape") {
        detail = undefined;
        refreshKeys();
        paint();
        return true;
      }
      if (name === "j" || name === "down") {
        detail.link = Math.min(detail.link + 1, Math.max(0, links.length - 1));
        paint();
        return true;
      }
      if (name === "up") {
        detail.link = Math.max(0, detail.link - 1);
        paint();
        return true;
      }
      if (name === K.go) {
        const link = links[detail.link];
        if (!link) return warn("mq.links.none");
        ctx.open(LINK_MODULE[link.kind]);
        return true;
      }
      detail = undefined;
      refreshKeys();
    }
    const all = machines();
    if (name === "down" || name === "j") {
      row = Math.min(row + 1, Math.max(0, all.length - 1));
      paint();
      return true;
    }
    if (name === "up") {
      row = Math.max(row - 1, 0);
      paint();
      return true;
    }
    if (name === K.add) {
      machineForm("add");
      return true;
    }
    if (name === K.import) {
      importForm();
      return true;
    }
    if (name === K.history) {
      openHistory();
      return true;
    }
    const m = selected();
    const needs = [K.detail, "return", K.edit, K.remove, K.trust, K.status, K.mark, " ", K.markAll, K.tailscale, K.address, K.installKey, K.terminal, K.command, K.update, K.reboot, K.remoteInit, K.inventory];
    if (needs.includes(name as never) && !m) return warn("mq.select");
    if (!m) return false;
    switch (name) {
      case "return":
      case "enter":
        readDetail(m.name);
        return true;
      case K.mark:
      case " ":
        if (marked.has(m.name)) marked.delete(m.name);
        else marked.add(m.name);
        paint();
        return true;
      case K.markAll:
        if (marked.size === all.length) marked.clear();
        else for (const one of all) marked.add(one.name);
        paint();
        return true;
      case K.status:
        start(statusJob(targets()));
        return true;
      case K.tailscale:
        start(tailscaleJob(targets()));
        return true;
      case K.edit:
        machineForm("edit", m);
        return true;
      case K.remove:
        start(removeJob(m));
        return true;
      case K.trust:
        start(trustJob(m));
        return true;
      case K.address:
        start(addressJob(m));
        return true;
      case K.installKey:
        keyPickForm(m);
        return true;
      case K.terminal:
        start(actions.terminalJob(m));
        return true;
      case K.command:
        notice = undefined;
        actions.runForm(targets());
        return true;
      case K.update:
        start(actions.updateJob(targets()));
        return true;
      case K.reboot:
        start(actions.rebootJob(targets()));
        return true;
      case K.remoteInit:
        notice = undefined;
        actions.remoteInitForm(m);
        return true;
      case K.inventory:
        notice = undefined;
        actions.inventoryForm(targets());
        return true;
      default:
        return false;
    }
  }

  return {
    id: "machines",
    get title() {
      return tr("tab.machines");
    },
    description: "Machines administered over SSH",
    get keys() {
      return screenKeys();
    },
    mount(ctx) {
      // A new TUI starts on the List, with nothing marked or pending.
      closeForm();
      toIdle();
      context = ctx;
      view = "list";
      list = undefined;
      keys = undefined;
      row = 0;
      keyRow = 0;
      marked.clear();
      detail = undefined;
      history = undefined;
      notice = undefined;
      root = new BoxRenderable(ctx.renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0, paddingLeft: 1, paddingRight: 1, gap: 0 });
      return root;
    },
    onEnter(ctx) {
      context = ctx;
      visible = true;
      reload();
      refreshKeys();
    },
    onLeave() {
      visible = false;
      closeForm();
      // A plan or a typed value never outlives the screen.
      if (phase.kind !== "running") toIdle();
      else wipe();
      detail = undefined;
      history = undefined;
      notice = undefined;
    },
    onKey,
  };
}

export const machinesScreen: Screen = createMachinesScreen();
