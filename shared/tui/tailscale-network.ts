/**
 * The one Tailscale credential in the TUI (spec 0117, T042, FR-013): the
 * Credential and Network views of the Tailscale module and the entry of
 * This machine with the credential.
 *
 *   ╭─   Credential ───────────────────╮  ╭─   How to connect ───────────╮
 *   │ Type         OAuth client         │  │ Recommended: an OAuth client │
 *   │ Tailnet      example.com          │  │ with the all scope ...       │
 *   │ ✓ devices:core   allowed          │  │ C connects · X removes       │
 *   ╰───────────────────────────────────╯  ╰──────────────────────────────╯
 *
 * Keys (DEC-010): on Credential, `C` connects (or replaces) in a form whose
 * secret is a hidden field and `X` removes with the name of the tailnet
 * typed; on This machine, `e` enters with the credential; on Network,
 * `enter` reads the machine, `A` approves, `V` turns the key expiry on or
 * off, `R` removes with the name typed, `t` prepares the tag and `N` shows
 * the command of the CLI that creates a key for a new server.
 *
 * Every change runs the registered command: first with `--dry-run`, whose
 * plan waits for the same key or for the typed name, then for real. The
 * secret shows as dots, goes only to the stdin of the command and is dropped
 * when it is sent, when the plan is cancelled, when the view changes and when
 * the screen closes; a line that would carry it is masked. The entry key
 * never reaches the TUI. Entering with the credential runs with `--after 5`,
 * because it may drop the connection of whoever uses this TUI over SSH
 * through the tailnet; the result is read from the record of the entry.
 */
import { BoxRenderable, InputRenderable, InputRenderableEvents, ScrollBoxRenderable, StyledText, TextRenderable, fg, type CliRenderer, type TextChunk } from "@opentui/core";
import { selfArgv } from "../commands/auto.ts";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { CREDENTIALS_PAGE, KEYS_PAGE } from "../tailscale/credential.ts";
import { cleanText } from "../tailscale/devices.ts";
import { readEnrollRecord } from "../tailscale/enroll-record.ts";
import { TAG } from "../tailscale/policy.ts";
import { parseLastEnvelope } from "./docker-stacks.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit, plainText } from "./model.ts";
import { proxmoxForm, type FormValues } from "./proxmox-form.ts";

type Row = Record<string, any>;
type Color = Theme["text"];
type Seg = [string, Color];
export type NetworkView = "credential" | "network";

/** Runs the CLI of this edition in a subprocess. `input`, the credential, goes only to its stdin. */
async function runCli(args: string[], input?: string): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: input === undefined ? "ignore" : new Blob([input]), stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

/** Replaceable parts, for tests: the CLI, the record of the entry and how often it is read. */
export const tailscaleNetworkTuiDeps = {
  run: runCli as (args: string[], input?: string) => Promise<{ code: number; out: string }>,
  enrollRecord: (): Row => readEnrollRecord(),
  pollMs: 1000,
};

/** For tests: whether a typed credential waits in memory. */
export const tailscaleNetworkProbe = { holdsValue: (): boolean => false };

/** Keys of DEC-010. */
export const NETWORK_KEYS = { connect: "C", removeCredential: "X", enroll: "e", detail: "enter", approve: "A", expiry: "V", remove: "R", tag: "t", serverKey: "N" } as const;

/** How long the result of an entry is waited for, in milliseconds. */
const ENROLL_WAIT = 120_000;
const NAVIGATION = new Set(["j", "k", "up", "down", "u"]);

/** Text of a third party: no control sequence, one line. */
const safe = (value: unknown) => plainText(cleanText(value)).replace(/\s+/g, " ").trim();
/** A cell of a table: cut to its width with one space after it. */
const cell = (text: string, width: number) => `${fit(text, Math.max(1, width - 1))} `;
const day = (iso: unknown) => (typeof iso === "string" && iso ? iso.slice(0, 10) : "-");

/* ------------------------------------------------------------------- Jobs */

interface Job {
  /** Key that opened the plan and confirms it when no name is typed. */
  key: string;
  title: string;
  /** Arguments of the plan; absent when the plan needs no command. */
  plan?: string[];
  run: (data: Row) => string[];
  /** Name typed to confirm, when the action asks for it. */
  confirmName?: string;
  /** The credential, for the stdin of the command only. */
  input?: string;
  facts: (data: Row) => Seg[][];
  done: (data: Row) => string;
  /** The entry: after the run, the result comes from the record. */
  enroll?: true;
}

type Phase =
  | { kind: "idle" }
  | { kind: "planning"; job: Job }
  | { kind: "plan"; job: Job; data: Row }
  | { kind: "running"; job: Job; started: number }
  | { kind: "waiting"; job: Job; started: number; since: number }
  | { kind: "done"; job: Job; text: string }
  | { kind: "failed"; job: Job; text: string }
  | { kind: "info"; title: string; lines: Seg[][] };

interface Read { loading: boolean; data?: Row; error?: string }

/** What the Tailscale screen gives this part. */
export interface NetworkHost {
  context(): { renderer: CliRenderer; theme: Theme } | undefined;
  refresh(): void;
  refreshKeys(): void;
  /** Whether This machine can enter: the editions with the service and the client installed. */
  canEnroll(): boolean;
}

export interface NetworkPart {
  /** A plan, a run, a result or a panel of this part is on the screen. */
  active(): boolean;
  /** A command is running: the view does not change. */
  busy(): boolean;
  formOpen(): boolean;
  keys(view: NetworkView | "self"): ScreenKey[];
  onKey(name: string, view: NetworkView | "self"): boolean;
  /** Paints the Credential or the Network view in the body of the screen. */
  paint(view: NetworkView, body: BoxRenderable): void;
  /** Paints the panel of the entry in This machine: true when there is one. */
  paintPhase(parent: BoxRenderable): boolean;
  /** Reads the credential and the machines again. */
  reload(): void;
  /** Drops every plan, value, panel, form and timer. */
  reset(): void;
}

const keyOf = (key: string, action: TextKey, press = key): ScreenKey => ({ key, action: tr(action), press });
const cli = (...args: string[]) => [manifest.bin, ...args].join(" ");

/** Message of a failed envelope, or of a sudo password that is missing. */
function failure(code: number, out: string): string {
  if (code === 13) return tr("ts.act.sudo");
  const env = parseLastEnvelope(out);
  const message = env?.error?.message ?? out.trim().split("\n").filter(Boolean).at(-1) ?? "";
  return safe(message) || tr("tsn.failed", { code });
}

export function createTailscaleNetworkPart(host: NetworkHost): NetworkPart {
  let phase: Phase = { kind: "idle" };
  let form: { close(): void } | undefined;
  let notice: { text: string; tone: "warn" | "error" } | undefined;
  let typed = "";
  let failedSecret = false;
  let ticker: ReturnType<typeof setInterval> | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  let cred: Read | undefined;
  let net: Read | undefined;
  let row = -1;
  const details = new Map<string, Read>();

  const jobOf = () => ("job" in phase ? phase.job : undefined);
  tailscaleNetworkProbe.holdsValue = () => jobOf()?.input !== undefined;
  const wipe = () => {
    const job = jobOf();
    if (job) job.input = undefined;
  };
  const stop = () => {
    if (ticker) clearInterval(ticker);
    if (poll) clearInterval(poll);
    ticker = poll = undefined;
  };
  const toIdle = () => {
    wipe();
    stop();
    typed = "";
    phase = { kind: "idle" };
    host.refreshKeys();
  };
  /** A line never carries the credential, not even inside an error. */
  const scrub = (text: string, job: Job) => {
    let out = text;
    for (const part of (job.input ?? "").split("\n")) if (part.length >= 3) out = out.split(part).join("•••");
    return out.replace(/tskey-[A-Za-z0-9-]+/g, "tskey-••••");
  };

  /* ------------------------------------------------------------ Reads */

  async function read(args: string[]): Promise<Read> {
    try {
      const { code, out } = await tailscaleNetworkTuiDeps.run([...args, "--json"]);
      const env = parseLastEnvelope(out);
      if (code !== 0 || !env?.ok) return { loading: false, error: failure(code, out) };
      return { loading: false, data: (env.data ?? {}) as Row };
    } catch (e) {
      return { loading: false, error: safe(e instanceof Error ? e.message : e) };
    }
  }

  function reload() {
    cred = { loading: true, ...(cred?.data ? { data: cred.data } : {}) };
    net = { loading: true, ...(net?.data ? { data: net.data } : {}) };
    details.clear();
    void read(["tailscale", "credential", "show"]).then((r) => {
      cred = r;
      host.refresh();
      host.refreshKeys();
    });
    void read(["tailscale", "devices"]).then((r) => {
      net = r;
      host.refresh();
    });
  }
  const ensure = () => {
    if (!cred || !net) reload();
  };

  const devices = (): Row[] => (net?.data?.available !== false && Array.isArray(net?.data?.devices) ? net!.data!.devices : []);
  const selected = (): Row | undefined => (row >= 0 ? devices()[row] : undefined);

  function readDetail(id: string) {
    details.set(id, { loading: true });
    host.refresh();
    void read(["tailscale", "device", "show", id]).then((r) => {
      details.set(id, r.data?.device ? { loading: false, data: r.data.device } : r);
      host.refresh();
    });
  }

  /* --------------------------------------------------------- Plan, run */

  function start(job: Job) {
    notice = undefined;
    typed = "";
    stop();
    if (!job.plan) {
      phase = { kind: "plan", job, data: {} };
      host.refreshKeys();
      return host.refresh();
    }
    phase = { kind: "planning", job };
    host.refreshKeys();
    host.refresh();
    void tailscaleNetworkTuiDeps.run([...job.plan, "--dry-run", "--json"], job.input).then(({ code, out }) => {
      if (phase.kind !== "planning" || phase.job !== job) return;
      const env = parseLastEnvelope(out);
      if (code !== 0 || !env?.ok) {
        const text = scrub(failure(code, out), job);
        if (job.input !== undefined) failedSecret = true;
        wipe();
        phase = { kind: "failed", job, text };
      } else {
        const data = (env.data ?? {}) as Row;
        if (job.input !== undefined) failedSecret = false;
        if (data.changed === false || data.already === true || data.status === "present") {
          wipe();
          phase = { kind: "done", job, text: tr("tsn.noop") };
        } else phase = { kind: "plan", job, data };
      }
      host.refreshKeys();
      host.refresh();
    }, () => {
      if (phase.kind !== "planning" || phase.job !== job) return;
      if (job.input !== undefined) failedSecret = true;
      wipe();
      phase = { kind: "failed", job, text: tr("tsn.failed", { code: "?" }) };
      host.refreshKeys();
      host.refresh();
    });
  }

  function execute(job: Job, data: Row) {
    const started = Date.now();
    phase = { kind: "running", job, started };
    ticker = setInterval(() => host.refresh(), 1000);
    ticker.unref?.();
    host.refreshKeys();
    host.refresh();
    void tailscaleNetworkTuiDeps.run([...job.run(data), "--json"], job.input).then(({ code, out }) => {
      if (phase.kind !== "running" || phase.job !== job) return;
      const env = parseLastEnvelope(out);
      const result = (env?.data ?? {}) as Row;
      const good = code === 0 && env?.ok === true;
      const text = good ? scrub(job.done(result), job) : scrub(failure(code, out), job);
      if (!good && job.input !== undefined) failedSecret = true;
      if (good && job.input !== undefined) failedSecret = false;
      wipe();
      stop();
      if (good && job.enroll) return waitEnroll(job, started);
      phase = good ? { kind: "done", job, text } : { kind: "failed", job, text };
      host.refreshKeys();
      reload();
      host.refresh();
    }, () => {
      if (phase.kind !== "running" || phase.job !== job) return;
      if (job.input !== undefined) failedSecret = true;
      wipe();
      stop();
      phase = { kind: "failed", job, text: tr("tsn.failed", { code: "?" }) };
      host.refreshKeys();
      host.refresh();
    });
  }

  /** The entry runs in the background: its record says how it went. */
  function waitEnroll(job: Job, started: number) {
    phase = { kind: "waiting", job, started, since: Date.now() };
    const check = () => {
      if (phase.kind !== "waiting" || phase.job !== job) return;
      const record = tailscaleNetworkTuiDeps.enrollRecord();
      const at = typeof record.at === "string" ? Date.parse(record.at) : NaN;
      if (record.available && at >= started - 1000) {
        stop();
        const text = safe([record.message, record.next].filter(Boolean).join(" "));
        phase = record.ok ? { kind: "done", job, text: text || tr("tsn.enrolled") } : { kind: "failed", job, text: text || tr("tsn.enrollFailed") };
        reload();
      } else if (Date.now() - phase.since > ENROLL_WAIT) {
        stop();
        phase = { kind: "failed", job, text: tr("tsn.enrollLate") };
      }
      host.refreshKeys();
      host.refresh();
    };
    ticker = setInterval(() => host.refresh(), 1000);
    ticker.unref?.();
    poll = setInterval(check, tailscaleNetworkTuiDeps.pollMs);
    poll.unref?.();
    host.refresh();
  }

  /* ------------------------------------------------------------- Jobs */

  function connectJob(values: FormValues, secret: string): Job {
    const oauth = values.kind !== "token";
    const replace = cred?.data?.configured === true ? ["--replace"] : [];
    const expires = oauth ? [] : ["--expires", values.expires!];
    const base = ["tailscale", "credential", "connect", ...replace, ...expires];
    return {
      key: NETWORK_KEYS.connect, title: tr(replace.length ? "tsn.a.replace" : "tsn.a.connect"),
      plan: base, run: () => base,
      input: oauth ? `${values.clientId!.trim()}\n${secret}\n` : `${secret}\n`,
      facts: (data) => [
        [[tr(data.kind === "api-token" ? "tsn.kind.token" : "tsn.kind.oauth"), "strong" as never], [`  ${tr("tsn.plan.tailnet", { tailnet: safe(data.tailnet), n: Number(data.devices ?? 0) })}`, "text" as never]],
        ...scopeLines(data.scopes),
        ...(data.expiresAt ? [[[tr("tsn.expiresOn", { day: day(data.expiresAt) }), "text" as never]] as Seg[]] : []),
        ...(Array.isArray(data.warnings) ? data.warnings.map((w: unknown) => [[`! ${safe(w)}`, "warn" as never]] as Seg[]) : []),
        [[tr("tsn.plan.vault"), "dim" as never]],
      ],
      done: (data) => tr("tsn.done.connect", { tailnet: safe(data.tailnet) }),
    };
  }

  function removeCredentialJob(): Job | undefined {
    const name = cred?.data?.confirmName;
    if (!name) return undefined;
    const base = ["tailscale", "credential", "remove", "--confirm-name", String(name)];
    return {
      key: NETWORK_KEYS.removeCredential, title: tr("tsn.a.removeCredential"), confirmName: String(name),
      plan: base, run: () => base,
      facts: (data) => [[[safe(data.effect), "text" as never]]],
      done: () => tr("tsn.done.removeCredential", { tailnet: String(name) }),
    };
  }

  function enrollJob(): Job {
    return {
      key: NETWORK_KEYS.enroll, title: tr("tsn.a.enroll"), enroll: true,
      plan: ["tailscale", "enroll", "--tag"],
      run: (data) => ["tailscale", "enroll", "--tag", ...(data.needsConfirmDisconnect ? ["--confirm-disconnect"] : []), "--yes", "--after", "5"],
      facts: (data) => [
        [[tr("tsn.enroll.what", { tailnet: safe(data.tailnet), tag: TAG }), "strong" as never]],
        ...(data.warning ? [[[`! ${safe(data.warning)}`, "warn" as never]] as Seg[]] : []),
        [[`! ${tr("tsn.enroll.ssh")}`, "warn" as never]],
        [["", "text" as never]],
        [[tr("tsn.enroll.account"), "text" as never]],
        [[tr("tsn.enroll.credential", { tag: TAG }), "text" as never]],
      ],
      done: () => tr("tsn.enrolled"),
    };
  }

  const deviceName = (d: Row) => safe(d.name) || safe(d.id);

  function deviceJob(kind: "approve" | "expiry" | "remove", d: Row): Job {
    const id = String(d.id);
    const name = deviceName(d);
    if (kind === "approve") {
      const base = ["tailscale", "device", "approve", id];
      return { key: NETWORK_KEYS.approve, title: tr("tsn.a.approve", { name }), plan: base, run: () => [...base, "--yes"], facts: () => [[[tr("tsn.plan.approve", { name }), "text" as never]]], done: () => tr("tsn.done.approve", { name }) };
    }
    if (kind === "expiry") {
      const state = d.keyExpiryDisabled ? "on" : "off";
      const base = ["tailscale", "device", "expiry", id, state];
      return { key: NETWORK_KEYS.expiry, title: tr("tsn.a.expiry", { name }), plan: base, run: () => [...base, "--yes"], facts: (data) => [[[safe(data.warning), "warn" as never]]], done: () => tr(state === "off" ? "tsn.done.expiryOff" : "tsn.done.expiryOn", { name }) };
    }
    const base = ["tailscale", "device", "remove", id, "--confirm-name", name];
    return { key: NETWORK_KEYS.remove, title: tr("tsn.a.remove", { name }), confirmName: name, plan: base, run: () => base, facts: (data) => [[[safe(data.effect), "text" as never]]], done: () => tr("tsn.done.remove", { name }) };
  }

  function prepareJob(): Job {
    const base = ["tailscale", "network", "prepare"];
    return {
      key: NETWORK_KEYS.tag, title: tr("tsn.a.tag", { tag: TAG }), plan: base, run: () => [...base, "--yes"],
      facts: (data) => [
        ...(data.reason ? [[[`! ${safe(data.reason)}`, "warn" as never]] as Seg[]] : []),
        ...String(data.diff ?? "").split("\n").filter(Boolean).slice(0, 12).map((l) => [[safe(l), (l.startsWith("+") ? "ok" : l.startsWith("-") ? "error" : "dim") as never]] as Seg[]),
        ...(data.diff ? [[[tr(data.validation?.ok ? "tsn.plan.valid" : "tsn.plan.notValid"), "dim" as never]] as Seg[]] : [[[tr("tsn.plan.paste"), "warn" as never]] as Seg[], ...String(data.snippet ?? "").split("\n").map((l) => [[safe(l), "accent" as never]] as Seg[])]),
      ],
      done: () => tr("tsn.done.tag", { tag: TAG }),
    };
  }

  /** N: the command of the CLI, read from the plan of `key create`; no key is created. */
  function serverKey() {
    phase = { kind: "info", title: tr("tsn.a.serverKey"), lines: [[[`… ${tr("tsn.reading")}`, "dim" as never]]] };
    host.refreshKeys();
    host.refresh();
    void read(["tailscale", "key", "create", "--dry-run"]).then((r) => {
      if (phase.kind !== "info") return;
      const command = safe(r.data?.command) || cli("tailscale", "key", "create", "--reveal");
      const hours = Math.round(Number(r.data?.expirySeconds ?? 3600) / 3600);
      phase = {
        kind: "info", title: tr("tsn.a.serverKey"),
        lines: [
          [[tr("tsn.key.where"), "text" as never]],
          [[command, "accent" as never]],
          [["", "text" as never]],
          [[tr("tsn.key.what", { hours, tag: TAG }), "dim" as never]],
          ...(r.error ? [[[`✗ ${r.error}`, "error" as never]] as Seg[]] : []),
        ],
      };
      host.refresh();
    });
  }

  /* ------------------------------------------------------------- Form */

  function connectForm() {
    const ctx = host.context();
    if (!ctx || form) return;
    notice = undefined;
    const again = failedSecret;
    form = proxmoxForm(ctx.renderer, ctx.theme, {
      title: tr("tsn.f.title"),
      fields: [
        { id: "kind", label: "tsn.f.kind", help: (v) => tr(v.kind === "token" ? "tsn.h.token" : "tsn.h.oauth", { page: v.kind === "token" ? KEYS_PAGE : CREDENTIALS_PAGE }), options: () => [{ value: "oauth", label: tr("tsn.kind.oauth") }, { value: "token", label: tr("tsn.kind.token") }] },
        { id: "clientId", label: "tsn.f.clientId", help: () => tr("tsn.h.clientId"), maxLength: 128, when: (v) => v.kind !== "token" },
        { id: "secret", label: "tsn.f.secret", help: () => tr(again ? "tsn.h.again" : "tsn.h.secret"), secret: true },
        { id: "expires", label: "tsn.f.expires", help: () => tr("tsn.h.expires"), maxLength: 10, when: (v) => v.kind === "token" },
      ],
      initial: { kind: "oauth" },
    }, (values, secret) => {
      const oauth = values.kind !== "token";
      if (oauth && !/^[A-Za-z0-9_-]{1,128}$/.test((values.clientId ?? "").trim())) return { field: "clientId", message: tr("tsn.v.clientId") };
      if (!secret) return { field: "secret", message: tr(again ? "tsn.v.again" : "tsn.v.secret") };
      if (/\s|[\x00-\x1f\x7f]/.test(secret) || secret.length > 512) return { field: "secret", message: tr("tsn.v.oneLine") };
      if (!oauth && !/^\d{4}-\d{2}-\d{2}$/.test(values.expires ?? "")) return { field: "expires", message: tr("tsn.v.expires") };
      form = undefined;
      const job = connectJob(values, secret);
      queueMicrotask(() => start(job));
      return undefined;
    }, () => {
      form = undefined;
      host.refreshKeys();
      host.refresh();
    });
  }

  /* ----------------------------------------------------------- Paint */

  function lineOf(renderer: CliRenderer, theme: Theme, segs: Seg[], wrap = true): TextRenderable {
    const color = (c: Color | string): Color => {
      if (c === "strong") return theme.textStrong;
      if (c === "dim") return theme.textDim;
      if (c === "warn") return theme.warn;
      if (c === "error") return theme.error;
      if (c === "ok") return theme.ok;
      if (c === "accent") return theme.accent;
      if (c === "text") return theme.text;
      return c as Color;
    };
    return new TextRenderable(renderer, {
      content: new StyledText(segs.map(([text, c]) => fg(color(c))(text)) as TextChunk[]),
      fg: theme.text, wrapMode: wrap ? "word" : "none", flexShrink: 0,
    });
  }
  const area = (renderer: CliRenderer, theme: Theme) => new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });

  function scopeLines(scopes: unknown): Seg[][] {
    if (!Array.isArray(scopes)) return [];
    return scopes.flatMap((s: Row): Seg[][] => {
      const state = s.status === "granted" ? ["✓", "ok", "tsn.scope.granted"] : s.status === "missing" ? ["✗", "error", "tsn.scope.missing"] : ["?", "warn", "tsn.scope.unchecked"];
      const line: Seg[] = [[`${state[0]} `, state[1] as never], [fit(safe(s.name), 16), "strong" as never], [` ${tr(state[2] as TextKey)}`, state[1] as never]];
      // What a missing permission stops goes under it, indented, so a long text wraps under the text.
      return s.status === "missing" && s.enables ? [line, [[`  ${safe(s.enables)}`, "dim" as never]]] : [line];
    });
  }

  /** The panel of a plan, a run, a result or an information; false when idle. */
  function phasePanel(renderer: CliRenderer, theme: Theme, parent: BoxRenderable): boolean {
    if (phase.kind === "idle") return false;
    const tone = phase.kind === "planning" || phase.kind === "plan" ? theme.warn : phase.kind === "running" || phase.kind === "waiting" || phase.kind === "info" ? theme.accent : phase.kind === "done" ? theme.ok : theme.error;
    const title = phase.kind === "info" ? phase.title : `${tr("ts.act.plan")} · ${phase.job.title}`;
    const box = panel(renderer, theme, { title: `${icon(phase.kind === "info" ? "key" : "plan")}  ${title}`, flexGrow: 2, flexBasis: 0, active: true });
    box.borderColor = tone;
    const body = area(renderer, theme);
    box.add(body);
    const add = (segs: Seg[], wrap = true) => body.add(lineOf(renderer, theme, segs, wrap));
    if (phase.kind === "info") {
      for (const l of phase.lines) add(l);
      add([["", "text" as never]]);
      add([[tr("tsn.anyKey"), "dim" as never]]);
    } else if (phase.kind === "planning") add([[`… ${tr("ts.act.planning")}`, "dim" as never]]);
    else if (phase.kind === "plan") {
      // The confirmation comes first, so a short panel still shows it; the facts follow.
      if (phase.job.confirmName) {
        add([["→ ", "warn" as never], [tr("tsn.typeName", { name: phase.job.confirmName }), "strong" as never]]);
        const input = new InputRenderable(renderer, { value: typed, maxLength: 128, backgroundColor: theme.surfaceHigh, textColor: theme.textStrong, focusedBackgroundColor: theme.surfaceHigh, focusedTextColor: theme.textStrong, flexShrink: 0 });
        input.on(InputRenderableEvents.INPUT, () => {
          typed = input.value;
        });
        input.on(InputRenderableEvents.ENTER, () => {
          if (phase.kind !== "plan" || !phase.job.confirmName) return;
          if (input.value.trim() !== phase.job.confirmName) {
            notice = { text: tr("tsn.mismatch", { name: phase.job.confirmName }), tone: "error" };
            return host.refresh();
          }
          notice = undefined;
          typed = "";
          execute(phase.job, phase.data);
        });
        body.add(input);
        queueMicrotask(() => {
          if (!input.isDestroyed) input.focus();
        });
      } else add([["→ ", "warn" as never], [tr("tsn.again", { key: phase.job.key }), "strong" as never]]);
      if (notice) add([[`${notice.tone === "error" ? "✗" : "!"} ${notice.text}`, notice.tone as never]]);
      add([["", "text" as never]]);
      const job = phase.job;
      for (const l of job.facts(phase.data)) add(l.map(([text, c]) => [scrub(text, job), c] as Seg));
    } else if (phase.kind === "running") add([[`… ${tr("ts.act.running")} · ${Math.floor((Date.now() - phase.started) / 1000)} s`, "accent" as never]]);
    else if (phase.kind === "waiting") {
      add([[`… ${tr("tsn.waiting")} · ${Math.floor((Date.now() - phase.since) / 1000)} s`, "accent" as never]]);
      add([[tr("tsn.enroll.ssh"), "dim" as never]]);
    } else if (phase.kind === "done") add([["✓ ", "ok" as never], [phase.text, "strong" as never]]);
    else add([["✗ ", "error" as never], [phase.text, "error" as never]]);
    if (notice && phase.kind !== "plan") add([[`${notice.tone === "error" ? "✗" : "!"} ${notice.text}`, notice.tone as never]]);
    parent.add(box);
    return true;
  }

  const k = (key: TextKey, width = 13): Seg => [fit(tr(key), width), "dim" as never];

  function credentialView(renderer: CliRenderer, theme: Theme, body: BoxRenderable) {
    const rowBox = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
    const left = panel(renderer, theme, { title: `${icon("key")}  ${tr("tsn.view.credential")}`, flexGrow: 3, flexBasis: 0, active: phase.kind === "idle" });
    const list = area(renderer, theme);
    left.add(list);
    const add = (segs: Seg[], wrap = true) => list.add(lineOf(renderer, theme, segs, wrap));
    const c = cred?.data;
    if (!c && cred?.error) add([[`✗ ${cred.error}`, "error" as never]]);
    else if (!c) add([[`… ${tr("tsn.reading")}`, "dim" as never]]);
    else if (!c.configured) {
      add([["○ ", "dim" as never], [tr("tsn.none"), "strong" as never]]);
      add([["", "text" as never]]);
      add([[tr("tsn.none.how"), "text" as never]]);
    } else {
      const state = c.expired ? ["✗", "error", "tsn.expired"] : c.expiresSoon ? ["!", "warn", "tsn.soon"] : ["●", "ok", "tsn.usable"];
      add([k("tsn.state"), [`${state[0]} ${tr(state[2] as TextKey)}`, state[1] as never]], false);
      add([k("tsn.type"), [tr(c.kind === "api-token" ? "tsn.kind.token" : "tsn.kind.oauth"), "strong" as never]], false);
      add([k("ts.tailnet"), [safe(c.tailnet), "strong" as never]], false);
      add([k("tsn.expiry"), c.expiresAt ? [day(c.expiresAt), (c.expired ? "error" : c.expiresSoon ? "warn" : "text") as never] : [tr("tsn.noExpiry"), "dim" as never]], false);
      add([k("tsn.saved"), [day(c.savedAt), "text" as never]], false);
      add([k("tsn.tested"), [day(c.checkedAt), "text" as never]], false);
      add([["", "text" as never]]);
      add([[tr("tsn.scopes"), "strong" as never]]);
      for (const l of scopeLines(c.scopes)) add(l);
      if (c.expired) add([[`! ${tr("tsn.expired.how", { page: KEYS_PAGE })}`, "warn" as never]]);
    }
    rowBox.add(left);
    if (!phasePanel(renderer, theme, rowBox)) {
      const right = panel(renderer, theme, { title: `${icon("guide")}  ${tr("tsn.how.title")}`, flexGrow: 2, flexBasis: 0 });
      const text = area(renderer, theme);
      right.add(text);
      text.add(lineOf(renderer, theme, [[tr("tsn.how.oauth", { page: CREDENTIALS_PAGE }), "text" as never]]));
      text.add(lineOf(renderer, theme, [["", "text" as never]]));
      text.add(lineOf(renderer, theme, [[tr("tsn.how.token", { page: KEYS_PAGE }), "text" as never]]));
      text.add(lineOf(renderer, theme, [["", "text" as never]]));
      text.add(lineOf(renderer, theme, [[tr("tsn.how.hidden"), "dim" as never]]));
      if (notice) text.add(lineOf(renderer, theme, [[`! ${notice.text}`, notice.tone as never]]));
      rowBox.add(right);
    }
    body.add(rowBox);
  }

  /** Columns of the machines that fit in the width of the list. */
  function columns(width: number): Array<{ id: string; head: TextKey | "ID"; size: number }> {
    const all = [
      { id: "name", head: "tsn.col.name" as const, size: 18 },
      { id: "state", head: "tsn.col.state" as const, size: 13 },
      { id: "tag", head: "tsn.col.owner" as const, size: 16 },
      { id: "id", head: "ID" as const, size: 9 },
      { id: "key", head: "tsn.col.key" as const, size: 14 },
    ];
    const out: typeof all = [];
    let used = 4;
    for (const c of all) {
      if (used + c.size > width) break;
      out.push(c);
      used += c.size;
    }
    const spare = width - used;
    if (out[0] && spare > 0) out[0] = { ...out[0], size: out[0].size + Math.min(spare, 14) };
    return out;
  }

  function stateOf(theme: Theme, d: Row): Seg {
    if (!d.authorized) return [`! ${tr("tsn.st.waiting")}`, theme.warn];
    if (d.connected) return [`● ${tr("tsn.st.connected")}`, theme.ok];
    return [`○ ${tr("tsn.st.offline")}`, theme.textDim];
  }

  function networkView(renderer: CliRenderer, theme: Theme, body: BoxRenderable) {
    const rowBox = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexGrow: 1, minHeight: 0 });
    const list = devices();
    const tailnet = safe(net?.data?.tailnet ?? cred?.data?.tailnet ?? "");
    const left = panel(renderer, theme, { title: `${icon("network")}  ${tr("tsn.view.network")}${tailnet ? ` · ${tailnet}` : ""} · ${list.length}`, flexGrow: 3, flexBasis: 0, active: phase.kind === "idle" });
    rowBox.add(left);
    const innerWidth = Math.max(24, Math.floor((renderer.width - 4) * 0.6) - 4);
    const say = (segs: Seg[]) => left.add(lineOf(renderer, theme, segs));
    const c = cred?.data;
    const state = (() => {
      if (c && !c.configured) return "none";
      if (c?.expired) return "expired";
      if (net?.error) return "error";
      if (!net?.data && (net?.loading || !net)) return "loading";
      if (net?.data?.available === false) return net.data.scope ? "forbidden" : "unavailable";
      return list.length ? "list" : "empty";
    })();
    if (state === "loading") say([[`… ${tr("tsn.net.loading")}`, "dim" as never]]);
    else if (state === "none") {
      say([["○ ", "dim" as never], [tr("tsn.none"), "strong" as never]]);
      say([[tr("tsn.net.none"), "text" as never]]);
    } else if (state === "expired") {
      say([["✗ ", "error" as never], [tr("tsn.net.expired", { day: day(c?.expiresAt) }), "error" as never]]);
      say([[tr("tsn.expired.how", { page: KEYS_PAGE }), "text" as never]]);
    } else if (state === "error") {
      say([["✗ ", "error" as never], [net!.error!, "error" as never]]);
      say([[tr("tsn.net.retry"), "dim" as never]]);
    } else if (state === "forbidden") {
      say([["! ", "warn" as never], [tr("tsn.net.forbidden", { scope: safe(net!.data!.scope) }), "warn" as never]]);
      say([[safe(net!.data!.reason), "dim" as never]]);
    } else if (state === "unavailable") say([["! ", "warn" as never], [safe(net!.data!.reason), "warn" as never]]);
    else if (state === "empty") say([["○ ", "dim" as never], [tr("tsn.net.empty", { tailnet }), "text" as never]]);
    else {
      const approved = list.filter((d) => d.authorized).length;
      const waiting = list.length - approved;
      const soon = Number(net?.data?.summary?.expiringSoon ?? 0);
      const bar = 10;
      const filled = Math.round((approved / Math.max(1, list.length)) * bar);
      left.add(lineOf(renderer, theme, [
        [tr("tsn.approved"), "dim" as never], [" ", "text" as never], ["█".repeat(filled), "ok" as never], ["░".repeat(bar - filled), "dim" as never],
        [` ${approved}/${list.length}`, "strong" as never],
      ], false));
      const attention = [...(waiting ? [tr("tsn.waitingN", { n: waiting })] : []), ...(soon ? [tr("tsn.soonN", { n: soon })] : [])];
      if (attention.length) left.add(lineOf(renderer, theme, [[`! ${attention.join(" · ")}`, "warn" as never]]));
      const cols = columns(innerWidth);
      left.add(lineOf(renderer, theme, [[`  ${cols.map((col) => cell(col.head === "ID" ? "ID" : tr(col.head).toLocaleUpperCase(), col.size)).join("")}`, "dim" as never]], false));
      const scroller = area(renderer, theme);
      left.add(scroller);
      row = Math.min(row, list.length - 1);
      const nodes: TextRenderable[] = [];
      list.forEach((d, i) => {
        const active = i === row;
        const cells: Seg[] = cols.map((col) => {
          if (col.id === "name") return [cell(`${deviceName(d)}${d.self ? " *" : ""}`, col.size), active ? theme.textStrong : theme.text];
          if (col.id === "state") {
            const s = stateOf(theme, d);
            return [cell(s[0], col.size), s[1]];
          }
          if (col.id === "tag") return [cell((Array.isArray(d.tags) && d.tags.length ? d.tags.map(safe).join(",") : safe(d.user)) || "-", col.size), theme.textDim];
          if (col.id === "id") return [cell(safe(d.id), col.size), theme.textDim];
          return [cell(d.keyExpiryDisabled ? tr("tsn.keyOff") : day(d.keyExpiry), col.size), theme.textDim];
        });
        const l = lineOf(renderer, theme, [[active ? "▌ " : "  ", theme.accent], ...cells], false);
        l.bg = active ? theme.surfaceHigh : theme.surface;
        l.onMouseDown = () => {
          row = i;
          host.refresh();
        };
        scroller.add(l);
        nodes.push(l);
      });
      if (nodes[row]) scroller.scrollChildIntoView(nodes[row]!);
    }
    if (!phasePanel(renderer, theme, rowBox)) {
      const d = selected();
      const right = panel(renderer, theme, { title: `${icon("details")}  ${tr("inv.details")}`, flexGrow: 2, flexBasis: 0 });
      const text = area(renderer, theme);
      right.add(text);
      const add = (segs: Seg[], wrap = true) => text.add(lineOf(renderer, theme, segs, wrap));
      if (state !== "list") add([[tr("tsn.net.about"), "dim" as never]]);
      else if (!d) add([[tr("tsn.select"), "dim" as never]]);
      else {
        const full = details.get(String(d.id));
        const x = full?.data ?? d;
        add([[deviceName(x), "strong" as never], [`  ${safe(x.os)}`, "dim" as never]]);
        add([[safe(x.fqdn), "dim" as never]]);
        add([["", "text" as never]]);
        add([[fit("ID", 11), "dim" as never], [safe(x.id), "text" as never]], false);
        add([k("tsn.col.owner", 11), [(Array.isArray(x.tags) && x.tags.length ? x.tags.map(safe).join(", ") : safe(x.user)) || "-", "text" as never]]);
        add([k("tsn.col.state", 11), stateOf(theme, x)], false);
        add([k("ts.ips", 11), [(Array.isArray(x.addresses) ? x.addresses.map(safe).join("  ") : "") || "-", "text" as never]]);
        add([k("tsn.col.key", 11), [x.keyExpiryDisabled ? tr("tsn.keyOff") : day(x.keyExpiry), "text" as never]], false);
        add([k("tsn.client", 11), [`${safe(x.clientVersion) || "-"}${x.updateAvailable ? `  ↑ ${tr("tsn.update")}` : ""}`, (x.updateAvailable ? "warn" : "text") as never]], false);
        if (full?.loading) add([[`… ${tr("tsn.reading")}`, "dim" as never]]);
        if (full?.error) add([[`✗ ${full.error}`, "error" as never]]);
        if (x.self) add([[`! ${tr("tsn.selfNote")}`, "warn" as never]]);
      }
      if (notice) add([[`${notice.tone === "error" ? "✗" : "!"} ${notice.text}`, notice.tone as never]]);
      rowBox.add(right);
    }
    body.add(rowBox);
  }

  /* ------------------------------------------------------------- Keys */

  function keys(view: NetworkView | "self"): ScreenKey[] {
    if (phase.kind === "plan" && !phase.job.confirmName) return [keyOf(phase.job.key, "tsn.k.confirm"), keyOf("esc", "tsn.k.cancel", "escape")];
    if (phase.kind === "plan") return [keyOf("enter", "tsn.k.confirm", "return"), keyOf("esc", "tsn.k.cancel", "escape")];
    if (view === "self") return host.canEnroll() ? [keyOf(NETWORK_KEYS.enroll, "tsn.k.enroll")] : [];
    const refresh = keyOf("u", "key.refresh");
    if (view === "credential") {
      return [keyOf(NETWORK_KEYS.connect, cred?.data?.configured ? "tsn.k.replace" : "tsn.k.connect"), ...(cred?.data?.configured ? [keyOf(NETWORK_KEYS.removeCredential, "tsn.k.removeCredential")] : []), refresh];
    }
    return [
      { key: "j/k", action: tr("key.item"), press: "j" },
      keyOf("enter", "tsn.k.detail", "return"),
      keyOf(NETWORK_KEYS.approve, "tsn.k.approve"),
      keyOf(NETWORK_KEYS.expiry, "tsn.k.expiry"),
      keyOf(NETWORK_KEYS.remove, "tsn.k.remove"),
      keyOf(NETWORK_KEYS.tag, "tsn.k.tag"),
      keyOf(NETWORK_KEYS.serverKey, "tsn.k.serverKey"),
      refresh,
    ];
  }

  function warn(key: TextKey, values: Record<string, string | number> = {}) {
    notice = { text: tr(key, values), tone: "warn" };
    host.refresh();
    return true;
  }

  function onKey(name: string, view: NetworkView | "self"): boolean {
    if (form) return true;
    if (phase.kind === "planning" || phase.kind === "running") return name !== "q";
    if (phase.kind === "waiting") return name !== "q";
    if (phase.kind === "plan") {
      const { job, data } = phase;
      if (!job.confirmName && name === job.key) {
        execute(job, data);
        return true;
      }
      toIdle();
      notice = undefined;
      host.refresh();
      if (name === "escape" || !NAVIGATION.has(name)) return true;
      if (view === "self") return false;
    } else if (phase.kind !== "idle") {
      toIdle();
      host.refresh();
      if (name === "escape") return true;
      if (view === "self" && name !== NETWORK_KEYS.enroll) return false;
    }
    if (notice && name !== "escape") notice = undefined;

    if (view === "self") {
      if (name !== NETWORK_KEYS.enroll || !host.canEnroll()) return false;
      start(enrollJob());
      return true;
    }
    ensure();
    if (name === "u") {
      reload();
      host.refresh();
      return true;
    }
    if (view === "credential") {
      if (name === NETWORK_KEYS.connect) {
        connectForm();
        return true;
      }
      if (name === NETWORK_KEYS.removeCredential) {
        const job = removeCredentialJob();
        if (!job) return warn("tsn.none");
        start(job);
        return true;
      }
      return false;
    }
    const list = devices();
    if (name === "j" || name === "down") {
      if (list.length) row = Math.min(row + 1, list.length - 1);
      host.refresh();
      return true;
    }
    if (name === "k" || name === "up") {
      if (list.length) row = Math.max(row - 1, 0);
      host.refresh();
      return true;
    }
    if (name === NETWORK_KEYS.tag) {
      start(prepareJob());
      return true;
    }
    if (name === NETWORK_KEYS.serverKey) {
      serverKey();
      return true;
    }
    const d = selected();
    if (["return", "enter", NETWORK_KEYS.approve, NETWORK_KEYS.expiry, NETWORK_KEYS.remove].includes(name) && !d) return warn("tsn.select");
    if (!d) return false;
    if (name === "return" || name === "enter") {
      readDetail(String(d.id));
      return true;
    }
    if (name === NETWORK_KEYS.approve) {
      if (d.authorized) return warn("tsn.alreadyApproved", { name: deviceName(d) });
      start(deviceJob("approve", d));
      return true;
    }
    if (name === NETWORK_KEYS.expiry) {
      start(deviceJob("expiry", d));
      return true;
    }
    if (name === NETWORK_KEYS.remove) {
      if (d.self) {
        phase = { kind: "info", title: tr("tsn.a.remove", { name: deviceName(d) }), lines: [[[`! ${tr("tsn.selfRemove", { name: deviceName(d) })}`, "warn" as never]], [[cli("tailscale", "logout"), "accent" as never]]] };
        host.refreshKeys();
        host.refresh();
        return true;
      }
      start(deviceJob("remove", d));
      return true;
    }
    return false;
  }

  return {
    active: () => phase.kind !== "idle" || Boolean(form),
    busy: () => phase.kind === "planning" || phase.kind === "running" || phase.kind === "waiting",
    formOpen: () => Boolean(form),
    keys,
    onKey,
    paint(view, body) {
      ensure();
      const ctx = host.context();
      if (!ctx) return;
      if (view === "credential") credentialView(ctx.renderer, ctx.theme, body);
      else networkView(ctx.renderer, ctx.theme, body);
    },
    paintPhase(parent) {
      const ctx = host.context();
      return ctx ? phasePanel(ctx.renderer, ctx.theme, parent) : false;
    },
    reload,
    reset() {
      form?.close();
      form = undefined;
      notice = undefined;
      failedSecret = false;
      toIdle();
      // A new mount reads the credential and the machines again.
      cred = net = undefined;
      details.clear();
      row = -1;
    },
  };
}
