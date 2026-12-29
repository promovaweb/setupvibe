/**
 * Daily actions of the Machines screen of the TUI (spec 0119, T046, FR-012):
 * the terminal, a command in one or many machines, the package update, the
 * reboot, the SetupVibe remote, the Ansible inventory and the history.
 *
 * Keys (DEC-010), on the List: `s` opens the terminal of the selected machine,
 * `x` runs a command, `U` updates the packages, `B` reboots, `I` installs the
 * SetupVibe remote, `G` writes the Ansible inventory and `h` opens the
 * history. The actions in many machines take the marked ones, or the selected
 * one when none is marked.
 *
 * Every action runs the registered `machines` command (`machinesTuiDeps.run`)
 * and is recorded with origin `tui`. A form comes first when there is
 * something to ask, then the plan (the `--dry-run` of the command), the same
 * key confirms and any other key cancels; a reboot asks the name of each
 * machine the plan accepted. The progress shows each machine and the result
 * shows each one, the partial one (code 10) too; the output of a command
 * scrolls in its panel. The terminal hands the screen to `ssh` and comes back
 * to the same machine whatever the end, and refuses an unknown or changed host
 * identity before leaving. The sudo password and the password of the new
 * account are hidden fields; they reach the command only through the hooks of
 * that one run and leave memory when sent, when the run fails, when it is
 * cancelled and when the screen closes.
 *
 * Nothing here draws the screen: `machines.ts` owns the phases and the
 * panels, and calls the jobs, the forms and the history panel built here.
 */
import { BoxRenderable, ScrollBoxRenderable, StyledText, TextRenderable, fg, type CliRenderer, type ColorInput, type TextChunk } from "@opentui/core";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Result } from "../core/cli/registry.ts";
import { panel } from "../core/tui/components.ts";
import type { ScreenContext } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import type { Machine } from "../machines/store.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { MACHINES_KEYS as K, safe, stateOf, type Failure, type MachinesRequest } from "./machines-data.ts";
import { fit, plainText } from "./model.ts";
import { proxmoxForm, type FormValues } from "./proxmox-form.ts";

/** Id of the option to wait in the reboot form: `:` is not part of a machine name, so no machine takes it. */
const WAIT = ":wait";

type Row = Record<string, any>;
export type Tone = "text" | "strong" | "dim" | "ok" | "warn" | "error" | "accent";
export type Seg = [string, Tone];

/** An action of the screen: its plan, its run and how its result reads. */
export interface Job {
  key: string;
  title: string;
  /** Request of the plan; absent when the plan is the command itself. */
  plan?: MachinesRequest;
  run: (data: Row) => MachinesRequest;
  facts: (data: Row) => Seg[][];
  done: (data: Row, result: Result) => Seg[][];
  /** Name typed to confirm. */
  confirmName?: string;
  /** Machines of a batch, for the progress of each one. */
  names?: string[];
  /** The machines the plan accepted, which the progress follows once it is confirmed. */
  namesOf?: (data: Row) => string[];
  /** The run gets the terminal: the screen is suspended. */
  terminal?: boolean;
  /** Sudo passwords typed for this run. */
  sudo?: Map<string, string>;
  /** Password of the new account of remote init, typed in the form, for this run only. */
  account?: string;
  /** Machines whose sudo asks for a password, read from the plan. */
  asks?: (data: Row) => string[];
  /** A failure that leads to another plan (the terminal for a key). */
  retry?: (failure: Failure, data: Row) => Job | undefined;
  /** The plan said there is nothing to do. */
  noop?: (data: Row) => string | undefined;
  /** The plan left every machine out: the reason, and the plan stays on the screen. */
  refused?: (data: Row) => string | undefined;
  /** No plan: the run only reads, or it is the terminal. */
  direct?: true;
  /** Refused before anything runs (an unknown or changed host identity for the terminal). */
  blocked?: Seg[][];
  /** After the plan is confirmed: a form whose answers join the data of the run (the names typed for a reboot). */
  gate?: (data: Row, go: (data: Row) => void, cancel: () => void) => void;
  /** The plan reads the machines as the screen will ask the passwords itself. */
  prompts?: true;
  /** The result is output: the arrows scroll it. */
  scroll?: true;
}

/** Lines kept on one line: output and the difference of a file, cut at the width of the panel. */
const FIXED = new WeakSet<Seg[]>();
export const fixed = (segs: Seg[]): Seg[] => (FIXED.add(segs), segs);
export const isFixed = (segs: Seg[]) => FIXED.has(segs);
/** Lines that hang under the name of a machine: they wrap aligned to their own text. */
const INDENT = new WeakSet<Seg[]>();
export const indented = (segs: Seg[]): Seg[] => (INDENT.add(segs), segs);
export const isIndented = (segs: Seg[]) => INDENT.has(segs);

/** What the actions need from the screen. */
export interface ActionsHost {
  context(): ScreenContext | undefined;
  /** Local SSH keys of the Keys view. */
  keys(): Row[];
  start(job: Job): void;
  /** The open form of the screen, at most one. */
  form(): unknown;
  setForm(form: { close(): void } | undefined): void;
  /** The key that closed a form reaches the screen too: the form stays until it has passed. */
  releaseForm(): void;
  paint(): void;
  /** Back to the list with "Cancelled". */
  cancelled(): void;
}

const req = (path: string[], args: string[] = [], options: Record<string, string | boolean> = {}): MachinesRequest => ({ path, args, options });
/** A path under the home folder, with ~ in its place. */
const home = (path: string) => {
  const root = process.env.HOME;
  return root && path.startsWith(`${root}/`) ? `~${path.slice(root.length)}` : path;
};

/** A line of output of a third party: no control sequence, the spaces kept, at most `max` characters. */
export function outputLine(value: unknown, max = 400): string {
  const text = plainText(String(value ?? "")).replace(/\r/g, "").trimEnd();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** An ISO time in the local time of this machine, `2026-12-29 09:30`. */
export function localTime(iso: unknown): string {
  const date = new Date(String(iso ?? ""));
  if (Number.isNaN(date.getTime())) return safe(iso, 20);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} ${p(date.getHours())}:${p(date.getMinutes())}`;
}

/** The short reason a plan left a machine out. */
const REASON: Record<string, TextKey> = {
  "self-machine": "mx.r.self",
  "swarm-quorum": "mx.r.swarm",
  "identity-changed": "mx.r.changed",
  "identity-unknown": "mx.r.unknown",
  unreachable: "mx.r.unreachable",
  "unsupported-system": "mx.r.system",
  sudo: "mx.r.sudo",
  access: "mx.r.access",
  "needs-key": "mx.r.access",
  "already-installed": "mx.r.installed",
  "missing-curl": "mx.r.curl",
  "apt-busy": "mx.r.apt",
  timeout: "mx.r.timeout",
};
/** The plain explanation of the refusals that take a machine or the cluster down. */
const WHY: Record<string, TextKey> = { "self-machine": "mx.why.self", "swarm-quorum": "mx.why.swarm" };

/** The line of a machine in a plan: accepted with what it will do, or left out with the reason. */
function planLine(m: Row, accepted: boolean, what: string): Seg[][] {
  const name: Seg = [fit(safe(m.machine, 24), 14), "strong"];
  if (accepted) return [[["• ", "accent"], name, [` ${what}`, "text"]]];
  const reason = tr(REASON[String(m.reason)] ?? "mx.r.other");
  const out: Seg[][] = [[["! ", "warn"], name, [` ${tr("mx.leftOut")} · ${reason}`, "warn"]]];
  // The plain explanation replaces the message of the command when there is one.
  const why = WHY[String(m.reason)];
  if (why) out.push(indented([[tr(why), "text"]]));
  else if (m.message) out.push(indented([[safe(m.message, 200), "dim"]]));
  return out;
}

/** Mark and tone of a final state of a machine. */
const LOOK: Record<string, [string, Tone]> = { ok: ["✓", "ok"], failed: ["✗", "error"], timeout: ["✗", "error"], refused: ["!", "warn"], skipped: ["↷", "dim"], cancelled: ["↷", "dim"] };
const look = (state: unknown): [string, Tone] => LOOK[String(state)] ?? ["✗", "error"];
const stateWord = (state: unknown) => tr((`mx.rs.${String(state)}` as TextKey));

/** The head of the result of a batch: how many went well and how many did not, partial too. */
function head(result: Result, ok: number, bad: number, key: TextKey): Seg[] {
  const partial = result.code === ExitCode.PARTIAL || bad > 0;
  return [[partial ? "! " : "✓ ", partial ? "warn" : "ok"], [tr(key, { ok, bad }), "strong"]];
}

export function createMachineActions(host: ActionsHost) {
  /** A form of these actions is open with a hidden field that may hold a value. */
  let holding = false;

  const accepted = (d: Row, action: string) => (((d.plan?.machines ?? []) as Row[]).filter((m) => m.action === action).map((m) => String(m.machine)));
  const asking = (d: Row, action: string) => (((d.plan?.machines ?? []) as Row[]).filter((m) => m.action === action && m.sudo === "password").map((m) => String(m.machine)));

  function open(make: (renderer: CliRenderer, theme: Theme) => { close(): void }): boolean {
    const ctx = host.context();
    if (!ctx || host.form()) return false;
    host.setForm(make(ctx.renderer, ctx.theme));
    return true;
  }

  /* ------------------------------------------------------- Terminal */

  /** `s`: the terminal of one machine, refused before leaving when its identity is not confirmed. */
  function terminalJob(m: Machine): Job {
    const st = stateOf(m);
    const blocked: Seg[][] | undefined = st === "changed"
      ? [[["✗ ", "error"], [tr("mx.ssh.changed", { name: m.name }), "error"]], [[tr("mq.changed.how"), "text"]]]
      : !m.hostFingerprint || st === "unknown"
        ? [[["✗ ", "error"], [tr("mx.ssh.unknown", { name: m.name }), "error"]], [[tr("mx.ssh.unknownHow"), "text"]]]
        : undefined;
    return {
      key: K.terminal, title: tr("mx.a.ssh", { name: m.name }), terminal: true, direct: true,
      ...(blocked ? { blocked } : {}),
      run: () => req(["ssh"], [m.name]),
      facts: () => [],
      done: () => [[["✓ ", "ok"], [tr("mx.done.ssh", { name: m.name }), "strong"]]],
    };
  }

  /* -------------------------------------------------------- Command */

  function runJob(names: string[], command: string, sudo: boolean, timeout: number): Job {
    const options = { ...(sudo ? { sudo: true } : {}), timeout: String(timeout) };
    return {
      key: K.command, title: tr("mx.a.run", { n: names.length }), names, prompts: true, scroll: true,
      plan: req(["run"], [...names, "--", command], { ...options, "dry-run": true }),
      run: () => req(["run"], [...names, "--", command], { ...options, yes: true }),
      namesOf: (d) => accepted(d, "run"),
      asks: (d) => (sudo ? asking(d, "run") : []),
      refused: (d) => (accepted(d, "run").length ? undefined : tr("mx.none.run")),
      facts: (d) => {
        const plan = (d.plan ?? {}) as Row;
        return [
          [[tr("mx.run.command"), "dim"]],
          [[outputLine(plan.command ?? command, 8192), "strong"]],
          [[tr("mx.run.how", { timeout: Number(plan.timeoutSeconds ?? timeout), sudo: tr(sudo ? "mq.yes" : "mq.no") }), "dim"]],
          [["", "text"]],
          ...((plan.machines ?? []) as Row[]).flatMap((m) => planLine(m, m.action === "run", `${safe(m.user, 32)}@${safe(m.address, 64)}`)),
        ];
      },
      done: (_d, result) => {
        const results = (((result.data as Row)?.results ?? []) as Row[]);
        const good = results.filter((r) => r.state === "ok").length;
        const out: Seg[][] = [head(result, good, results.length - good, "mx.done.run")];
        for (const r of results) {
          const [mark, tone] = look(r.state);
          out.push([["", "text"]]);
          out.push([[`${mark} `, tone], [fit(safe(r.machine, 24), 14), "strong"], [` ${stateWord(r.state)} · ${tr("mx.code", { code: Number(r.code) })}`, tone]]);
          for (const line of String(r.stdout ?? "").split("\n")) if (line.length) out.push(fixed([["  ", "text"], [outputLine(line), "text"]]));
          if (Number(r.stdoutTruncatedBytes) > 0) out.push([["  ", "text"], [tr("mx.run.cut", { bytes: Number(r.stdoutTruncatedBytes) }), "warn"]]);
          for (const line of String(r.stderr ?? "").split("\n")) if (line.length) out.push(fixed([["  ", "text"], [outputLine(line), "warn"]]));
          if (Number(r.stderrTruncatedBytes) > 0) out.push([["  ", "text"], [tr("mx.run.cut", { bytes: Number(r.stderrTruncatedBytes) }), "warn"]]);
          if (r.state !== "ok" && r.message) out.push([["  ", "text"], [safe(r.message, 300), tone]]);
          if (r.hint) out.push([["  ", "text"], [safe(r.hint, 300), "accent"]]);
        }
        return out;
      },
    };
  }

  /** `x`: the field of the command, whether it runs with sudo, and the time limit of each machine. */
  function runForm(names: string[]) {
    open((renderer, theme) => proxmoxForm(renderer, theme, {
      title: tr("mx.f.runTitle", { n: names.length }),
      fields: [
        { id: "command", label: "mx.f.command", help: () => tr("mx.h.command", { names: names.map((n) => safe(n, 24)).join(", ") }), maxLength: 8192 },
        { id: "sudo", label: "mx.f.sudo", help: () => tr("mx.h.runSudo"), options: () => [{ value: "no", label: tr("mq.no") }, { value: "yes", label: tr("mq.yes") }] },
        { id: "timeout", label: "mx.f.timeout", help: () => tr("mx.h.timeout"), maxLength: 4 },
      ],
      initial: { sudo: "no", timeout: "60" },
    }, (v: FormValues) => {
      const command = (v.command ?? "").trim();
      if (!command) return { field: "command", message: tr("mx.v.command") };
      if (/[\0]/.test(command)) return { field: "command", message: tr("mq.v.oneLine") };
      const timeout = Number((v.timeout ?? "60").trim() || "60");
      if (!Number.isInteger(timeout) || timeout < 5 || timeout > 3600) return { field: "timeout", message: tr("mx.v.timeout") };
      host.releaseForm();
      queueMicrotask(() => host.start(runJob(names, command, v.sudo === "yes", timeout)));
      return undefined;
    }, () => {
      host.releaseForm();
      host.paint();
    }));
  }

  /* --------------------------------------------------------- Update */

  function updateJob(names: string[]): Job {
    return {
      key: K.update, title: tr("mx.a.update", { n: names.length }), names, prompts: true,
      plan: req(["update"], names, { "dry-run": true }),
      run: (d) => req(["update"], accepted(d, "update"), { yes: true }),
      namesOf: (d) => accepted(d, "update"),
      asks: (d) => asking(d, "update"),
      refused: (d) => (accepted(d, "update").length ? undefined : tr("mx.none.update")),
      facts: (d) => [
        ...((d.plan?.machines ?? []) as Row[]).flatMap((m) => {
          const pending = m.pendingUpdates === null || m.pendingUpdates === undefined ? tr("mx.upd.unknown") : tr("mx.upd.pending", { n: Number(m.pendingUpdates) });
          const system = safe(m.system?.name ?? m.system?.id ?? "-", 40);
          return planLine(m, m.action === "update", `${pending} · ${system} · ${tr(m.sudo === "password" ? "mq.ts.sudoAsk" : "mq.ts.sudoOk")}`);
        }),
        [["", "text"]],
        [[tr("mx.upd.how"), "dim"]],
      ],
      done: (_d, result) => {
        const results = (((result.data as Row)?.results ?? []) as Row[]);
        const good = results.filter((r) => r.state === "ok").length;
        return [
          head(result, good, results.length - good, "mx.done.update"),
          ...results.flatMap((r): Seg[][] => {
            const [mark, tone] = look(r.state);
            const name: Seg = [fit(safe(r.machine, 24), 14), "strong"];
            if (r.state !== "ok") return [[[`${mark} `, tone], name, [` ${stateWord(r.state)} · ${safe(r.message, 200)}`, tone]], ...(r.hint ? [[["    ", "text"], [safe(r.hint, 200), "accent"]] as Seg[]] : [])];
            return [[[`${mark} `, tone], name, [` ${tr("mx.upd.done", { n: Number(r.upgraded ?? 0) })}`, "text"], ...(r.rebootRequired ? [[` · ${tr("mx.upd.reboot")}`, "warn"] as Seg] : [])]];
          }),
        ];
      },
    };
  }

  /* --------------------------------------------------------- Reboot */

  /** The form of the reboot: the name of each machine the plan accepted, and whether to wait for it to answer again. */
  function typedNames(names: string[], go: (extra: Row) => void, cancel: () => void) {
    let sent = false;
    const ok = open((renderer, theme) => proxmoxForm(renderer, theme, {
      title: tr("mx.f.rebootTitle"),
      fields: [
        ...names.map((name) => ({ id: name, label: name as TextKey, help: () => tr("mx.h.typeName", { name }), maxLength: 64 })),
        { id: WAIT, label: "mx.f.wait", help: () => tr("mx.h.wait"), options: () => [{ value: "no", label: tr("mq.no") }, { value: "yes", label: tr("mq.yes") }] },
      ],
      initial: { [WAIT]: "no" },
    }, (v: FormValues) => {
      for (const name of names) if ((v[name] ?? "").trim() !== name) return { field: name, message: tr("mx.v.typeName", { name }) };
      sent = true;
      host.releaseForm();
      queueMicrotask(() => go({ typed: names, wait: v[WAIT] === "yes" }));
      return undefined;
    }, () => {
      host.releaseForm();
      if (!sent) cancel();
      host.paint();
    }));
    if (!ok) cancel();
  }

  function rebootJob(names: string[]): Job {
    return {
      key: K.reboot, title: tr("mx.a.reboot", { n: names.length }), names, prompts: true,
      plan: req(["reboot"], names, { "dry-run": true }),
      gate: (d, go, cancel) => typedNames(accepted(d, "reboot"), (extra) => go({ ...d, ...extra }), cancel),
      run: (d) => {
        const targets = (d.typed as string[] | undefined) ?? accepted(d, "reboot");
        return req(["reboot"], targets, { "confirm-name": targets.join(","), ...(d.wait ? { wait: true } : {}) });
      },
      namesOf: (d) => accepted(d, "reboot"),
      asks: (d) => asking(d, "reboot"),
      refused: (d) => (accepted(d, "reboot").length ? undefined : tr("mx.none.reboot")),
      facts: (d) => [
        [[tr("mx.reb.how"), "text"]],
        [["", "text"]],
        ...((d.plan?.machines ?? []) as Row[]).flatMap((m) => planLine(m, m.action === "reboot", [tr("mx.reb.will"), ...(m.isSwarmManager ? [tr("mx.reb.manager")] : []), tr(m.sudo === "password" ? "mq.ts.sudoAsk" : "mq.ts.sudoOk")].join(" · "))),
        ...(d.plan?.swarmReadable === false ? [[["! ", "warn"], [tr("mx.reb.noSwarm"), "warn"]] as Seg[]] : []),
      ],
      done: (_d, result) => {
        const results = (((result.data as Row)?.results ?? []) as Row[]);
        const good = results.filter((r) => r.state === "ok").length;
        return [
          head(result, good, results.length - good, "mx.done.reboot"),
          ...results.map((r): Seg[] => {
            const [mark, tone] = look(r.state);
            return [[`${mark} `, tone], [fit(safe(r.machine, 24), 14), "strong"], [` ${tr(`mx.rb.${String(r.rebootState)}` as TextKey)}`, tone], ...(r.state !== "ok" && r.message ? [[` · ${safe(r.message, 200)}`, "dim"] as Seg] : [])];
          }),
          [["", "text"]],
          [[tr("mx.reb.after"), "dim"]],
        ];
      },
    };
  }

  /* -------------------------------------------------- Remote init */

  function remoteInitJob(m: Machine, user: string, mode: string, keyPath: string | undefined, account: string | undefined): Job {
    const options: Record<string, string | boolean> = {
      user, ...(keyPath ? { "ssh-key": keyPath } : {}),
      ...(mode === "key" ? { nopasswd: true } : mode === "password" ? { "password-stdin": true } : {}),
    };
    return {
      key: K.remoteInit, title: tr("mx.a.remoteInit", { name: m.name }), names: [m.name], prompts: true,
      ...(account ? { account } : {}),
      plan: req(["remote-init"], [m.name], { ...options, "dry-run": true }),
      run: () => req(["remote-init"], [m.name], { ...options, yes: true }),
      asks: (d) => (d.plan?.action === "install" && d.plan?.sudo === "password" ? [m.name] : []),
      refused: (d) => (d.plan?.action === "refuse" ? safe(d.plan?.message ?? tr("mx.none.remoteInit"), 300) : undefined),
      facts: (d) => {
        const p = (d.plan ?? {}) as Row;
        const k = (label: TextKey): Seg => [fit(tr(label), 12), "dim"];
        return [
          [k("mq.col.system"), [safe(p.system?.name ?? p.system?.id ?? "-", 60), "text"]],
          [k("mx.ri.user"), [safe(p.user ?? user, 32), "strong"]],
          [k("mx.ri.mode"), [tr(`mx.ri.${mode}` as TextKey), "text"]],
          [k("mq.f.key"), [p.sshKeyPath ? home(safe(p.sshKeyPath, 255)) : "-", "dim"]],
          [k("mx.f.sudo"), [tr(p.sudo === "password" ? "mq.ts.sudoAsk" : "mq.ts.sudoOk"), "text"]],
          ...(p.action === "refuse" ? [[["! ", "warn"], [safe(p.message, 300), "warn"]] as Seg[], ...(p.hint ? [[[safe(p.hint, 300), "accent"]] as Seg[]] : [])] : []),
          [["", "text"]],
          ...((p.steps ?? []) as unknown[]).map((s): Seg[] => [["• ", "accent"], [safe(s, 300), "text"]]),
          [[tr("mx.ri.noTailscale"), "dim"]],
        ];
      },
      done: (_d, result) => {
        const r = (((result.data as Row)?.result ?? {}) as Row);
        const [mark, tone] = look(r.state ?? (result.code ? "failed" : "ok"));
        return [
          [[`${mark} `, tone], [safe(r.message ?? (typeof result.text === "string" ? result.text : ""), 300), "strong"]],
          ...(r.next ? [[[safe(r.next, 300), "accent"]] as Seg[]] : []),
        ];
      },
    };
  }

  /** `I`: the working login, the kind of account, its password when it has one, and the public key. */
  function remoteInitForm(m: Machine) {
    const keys = host.keys().filter((k) => k.publicPath);
    let sent = false;
    const opened = open((renderer, theme) => proxmoxForm(renderer, theme, {
      title: tr("mx.f.remoteInitTitle", { name: m.name }),
      fields: [
        { id: "user", label: "mx.ri.user", help: () => tr("mx.h.riUser"), maxLength: 32 },
        { id: "mode", label: "mx.ri.mode", help: (v) => tr(`mx.h.ri.${v.mode ?? "key"}` as TextKey), options: () => ["key", "password", "adopt"].map((value) => ({ value, label: tr(`mx.ri.${value}` as TextKey) })) },
        { id: "account", label: "mx.f.account", help: () => tr("mx.h.account"), secret: true, when: (v) => v.mode === "password" },
        { id: "key", label: "mq.f.key", help: () => tr(keys.length ? "mx.h.riKey" : "mx.h.riNoKey"), none: "mx.h.riNoKey", list: () => keys.map((k) => ({ value: String(k.publicPath), label: safe(k.name, 40), note: home(safe(k.publicPath, 200)) })) },
      ],
      initial: { mode: "key", ...(keys[0] ? { key: String(keys[0].publicPath) } : {}) },
    }, (v: FormValues, secret: string) => {
      const user = (v.user ?? "").trim();
      if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(user)) return { field: "user", message: tr("mx.v.user") };
      const mode = v.mode ?? "key";
      const key = (v.key ?? "").trim() || undefined;
      if (mode === "key" && !key) return { field: "key", message: tr("mx.h.riNoKey") };
      if (mode === "password" && !secret) return { field: "account", message: tr("mx.v.account") };
      if (mode === "password" && /[\r\n\0]/.test(secret)) return { field: "account", message: tr("mq.v.oneLine") };
      sent = true;
      holding = false;
      host.releaseForm();
      const job = remoteInitJob(m, user, mode, key, mode === "password" ? secret : undefined);
      queueMicrotask(() => host.start(job));
      return undefined;
    }, () => {
      // Closed without sending: what was typed leaves memory with the form.
      holding = false;
      host.releaseForm();
      if (!sent) host.paint();
    }));
    if (opened) holding = true;
  }

  /* ------------------------------------------------------ Inventory */

  function inventoryJob(names: string[], o: { project: string; environment: string; group: string; createGroup: boolean; updateExisting: boolean }): Job {
    const options: Record<string, string | boolean> = {
      project: o.project, environment: o.environment, group: o.group,
      ...(o.createGroup ? { "create-group": true } : {}), ...(o.updateExisting ? { "update-existing": true } : {}),
    };
    return {
      key: K.inventory, title: tr("mx.a.inventory", { n: names.length }),
      plan: req(["ansible-inventory"], names, { ...options, "dry-run": true }),
      run: () => req(["ansible-inventory"], names, { ...options, yes: true }),
      noop: (d) => (!String(d.plan?.diff ?? "").trim() && !((d.plan?.entries ?? []) as Row[]).some((e) => e.status === "add" || e.status === "update") ? tr("mx.inv.same", { project: safe(o.project, 64), environment: safe(o.environment, 64) }) : undefined),
      facts: (d) => {
        const p = (d.plan ?? {}) as Row;
        return [
          [[tr("mx.inv.target", { project: safe(p.project ?? o.project, 64), environment: safe(p.environment ?? o.environment, 64), group: safe(p.group ?? o.group, 64) }), "strong"]],
          ...(p.groupMissing ? [[["! ", "warn"], [tr("mx.inv.newGroup", { group: safe(p.group, 64) }), "warn"]] as Seg[]] : []),
          ...((p.warnings ?? []) as unknown[]).map((w): Seg[] => [["! ", "warn"], [safe(w, 200), "warn"]]),
          ...((p.entries ?? []) as Row[]).map((e): Seg[] => {
            const good = e.status === "add" || e.status === "update";
            return [[good ? "• " : e.status === "unchanged" ? "↷ " : "! ", good ? "accent" : e.status === "unchanged" ? "dim" : "warn"], [fit(safe(e.machine, 24), 14), "strong"], [` ${tr(`mx.inv.st.${String(e.status)}` as TextKey)} · ${safe(e.message, 160)}`, good ? "text" : "dim"]];
          }),
          [["", "text"]],
          [[tr("mx.inv.diff"), "dim"]],
          ...String(p.diff ?? "").split("\n").filter((l) => l.length).map((line) => fixed([[outputLine(line), line.startsWith("+") ? "ok" : line.startsWith("-") ? "error" : line.startsWith("@@") ? "accent" : "dim"]])),
          [["", "text"]],
          [[tr("mx.inv.safe"), "dim"]],
        ];
      },
      done: (d, result) => {
        const r = (((result.data as Row)?.result ?? {}) as Row);
        const partial = result.code === ExitCode.PARTIAL;
        return [
          [[partial ? "! " : "✓ ", partial ? "warn" : "ok"], [tr("mx.done.inventory", { n: Number(r.linked ?? 0), project: safe(r.project ?? o.project, 64), environment: safe(r.environment ?? o.environment, 64) }), "strong"]],
          ...(r.warning ? [[["! ", "warn"], [safe(r.warning, 200), "warn"]] as Seg[]] : []),
          ...(partial ? [[[tr("mx.inv.conflict"), "dim"]] as Seg[]] : []),
          ...((d.plan?.entries ?? []) as Row[]).filter((e) => e.status === "conflict").map((e): Seg[] => [["! ", "warn"], [safe(e.machine, 24), "strong"], [` · ${safe(e.message, 160)}`, "dim"]]),
        ];
      },
    };
  }

  /** `G`: project, environment and group of the inventory, and whether to create the group or update the hosts. */
  function inventoryForm(names: string[]) {
    const token = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
    const yesNo = () => [{ value: "no", label: tr("mq.no") }, { value: "yes", label: tr("mq.yes") }];
    open((renderer, theme) => proxmoxForm(renderer, theme, {
      title: tr("mx.f.inventoryTitle", { n: names.length }),
      fields: [
        { id: "project", label: "mq.f.project", help: () => tr("mx.h.invProject"), maxLength: 64 },
        { id: "environment", label: "mq.f.environment", help: () => tr("mx.h.invEnvironment"), maxLength: 64 },
        { id: "group", label: "mx.f.group", help: () => tr("mx.h.invGroup"), maxLength: 64 },
        { id: "createGroup", label: "mx.f.createGroup", help: () => tr("mx.h.createGroup"), options: yesNo },
        { id: "updateExisting", label: "mx.f.updateExisting", help: () => tr("mx.h.updateExisting"), options: yesNo },
      ],
      initial: { createGroup: "no", updateExisting: "no" },
    }, (v: FormValues) => {
      for (const id of ["project", "environment", "group"]) if (!token.test((v[id] ?? "").trim())) return { field: id, message: tr("mx.v.token") };
      host.releaseForm();
      const job = inventoryJob(names, { project: v.project!.trim(), environment: v.environment!.trim(), group: v.group!.trim(), createGroup: v.createGroup === "yes", updateExisting: v.updateExisting === "yes" });
      queueMicrotask(() => host.start(job));
      return undefined;
    }, () => {
      host.releaseForm();
      host.paint();
    }));
  }

  /* -------------------------------------------------------- History */

  /** The history panel: the actions of every machine, newest first, with the local time and a clean summary. */
  function historyPanel(renderer: CliRenderer, theme: Theme, state: HistoryRead, width: number, color: (tone: Tone) => ColorInput, grow = 3): BoxRenderable {
    const runs = state.runs ?? [];
    const box = panel(renderer, theme, { title: `${icon("details")}  ${tr("mx.hist.title")}${state.runs ? ` · ${runs.length}` : ""}`, flexGrow: grow, flexBasis: 0, active: true });
    const body = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
    box.add(body);
    const line = (segs: Seg[], wrap = true) => new TextRenderable(renderer, { content: new StyledText(segs.map(([text, tone]) => fg(color(tone))(text)) as TextChunk[]), wrapMode: wrap ? "word" : "none", flexShrink: 0 });
    if (!state.runs && state.loading) {
      body.add(line([[`… ${tr("mx.hist.loading")}`, "dim"]]));
      return box;
    }
    if (!state.runs && state.failure) {
      body.add(line([["✗ ", "error"], [state.failure.message, "error"]]));
      body.add(line([[tr("mx.hist.retry"), "dim"]]));
      return box;
    }
    if (!runs.length) {
      body.add(line([["○ ", "dim"], [tr("mx.hist.empty"), "strong"]]));
      body.add(line([["", "text"]]));
      body.add(line([[tr("mx.hist.emptyHow"), "text"]]));
      return box;
    }
    // First line: when, machine and state; second line: action, origin, code and the summary.
    const inner = Math.max(24, width);
    const nameSize = Math.min(20, Math.max(8, inner - 2 - 17 - 14));
    body.add(line([[fit(`  ${fit(tr("mx.hist.when").toLocaleUpperCase(), 17)}${fit(tr("mq.col.name").toLocaleUpperCase(), nameSize + 1)}${tr("mq.col.state").toLocaleUpperCase()}`, inner).trimEnd(), "dim"]], false));
    const nodes: TextRenderable[] = [];
    runs.forEach((r, i) => {
      const active = i === state.row;
      const [mark, tone] = look(r.state);
      const first = `${fit(localTime(r.startedAt), 17)}${fit(safe(r.machine, 63), nameSize + 1)}`;
      const room = Math.max(4, inner - 2 - first.length);
      const top = line([[active ? "▌ " : "  ", "accent"], [first, active ? "strong" : "text"], [fit(`${mark} ${stateWord(r.state)}`, room).trimEnd(), tone]], false);
      top.bg = active ? theme.surfaceHigh : theme.surface;
      const second = line([[fit(`    ${tr(`mx.act.${String(r.action)}` as TextKey)} · ${tr("mx.hist.origin", { origin: safe(r.origin, 8) })} · ${tr("mx.code", { code: Number(r.code) })} · ${safe(r.summary, 300)}`, inner).trimEnd(), "dim"]], false);
      second.bg = top.bg;
      const pick = () => {
        state.row = i;
        host.paint();
      };
      top.onMouseDown = pick;
      second.onMouseDown = pick;
      body.add(top);
      body.add(second);
      nodes.push(top);
    });
    if (nodes[state.row]) body.scrollChildIntoView(nodes[state.row]!);
    if (state.failure) body.add(line([["✗ ", "error"], [state.failure.message, "error"]]));
    return box;
  }

  return {
    terminalJob,
    runForm,
    updateJob,
    rebootJob,
    remoteInitForm,
    inventoryForm,
    historyPanel,
    /** A hidden field of these forms may hold a value. */
    holds: () => holding,
    /** The screen closed the form: nothing typed stays. */
    reset: () => {
      holding = false;
    },
  };
}

/** Read of the history: the runs, or why they could not be read. */
export interface HistoryRead {
  loading: boolean;
  runs?: Row[];
  failure?: Failure;
  row: number;
}
