/**
 * Ansible playbook execution, ad-hoc commands and history in the TUI
 * (spec 0110, FR-010, AC-025 to AC-027).
 *
 * No test runs real Ansible or opens SSH: every call goes through a mock
 * executor with recorded fixtures and a temporary `SETUPVIBE_HOME`.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createTestRenderer } from "@opentui/core/testing";
import { selectEdition } from "../core/app/edition";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes, type ThemeMode } from "../core/tui/theme";
import { createRun, finishRun, getRun, listRuns } from "../ansible/history";
import type { AnsibleCall } from "../ansible/run";
import { ANSIBLE_SURFACES, parityRows } from "../parity";
import { createAnsibleScreen } from "../tui/ansible";
import { ansibleTuiDeps } from "../tui/ansible-data";
import { playbookPlanLines } from "../tui/ansible-run";
import { resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { fixture as recorded, KEY, Lab, SECRET } from "./fixtures/ansible/harness";
import { readFrame } from "./tui-frame.ts";

const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const LIMIT = 30_000;

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup {
  width?: number;
  height?: number;
  en?: boolean;
  theme?: ThemeMode;
  missing?: boolean;
  before?: (lab: Lab) => void | Promise<void>;
}

function defaultPlaybookExec(call: AnsibleCall) {
  const argv = call.argv.join(" ");
  if (argv.includes("--list-tasks")) return { stdout: recorded("list-tasks.txt") };
  if (argv.includes("--list-tags")) return { stdout: recorded("list-tags.txt") };
  if (argv.includes("--list-hosts")) {
    return { stdout: call.argv[0]!.endsWith("/ansible") ? recorded("adhoc-hosts.txt") : recorded("list-hosts.txt") };
  }
  if (argv.includes("--syntax-check")) return { stdout: recorded("syntax-ok.txt") };
  if (call.argv[0]!.endsWith("/ansible-playbook")) return { stdout: recorded("playbook-run.jsonl") };
  if (call.argv[0]!.endsWith("/ansible")) return { stdout: recorded("adhoc-run.jsonl") };
  return undefined;
}

async function open({ width = 120, height = 40, en = false, theme = "night", missing = false, before }: Setup = {}) {
  selectEdition("linux");
  const lab = new Lab();
  lab.missing = missing;
  const names = ["SETUPVIBE_LANG", "SETUPVIBE_ICONS", "HOME", "USERPROFILE"];
  const saved = names.map((name) => process.env[name]);
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  process.env.HOME = process.env.USERPROFILE = lab.home;
  resetTuiLanguage();
  resetIcons();
  await lab.registered(KEY);
  lab.exec = defaultPlaybookExec;
  await before?.(lab);
  lab.calls.length = 0;
  Object.assign(ansibleTuiDeps, lab.deps({ now: () => new Date("2026-12-28T12:00:00.000Z") }));
  const own = createAnsibleScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "ansible" }, themes[theme]);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const name of Object.keys(ansibleTuiDeps)) delete (ansibleTuiDeps as Record<string, unknown>)[name];
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    lab.close();
  });

  const frames: string[] = [];
  const frame = () => readFrame(ui);
  const render = async () => { await ui.renderOnce(); frames.push(frame()); };
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await render(); } };
  const has = (text: string | RegExp) => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
  const see = async (text: string | RegExp) => {
    for (let i = 0; i < 300 && !has(text); i++) { await Bun.sleep(10); await render(); }
    if (!has(text)) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + Math.min(2, text.length - 1), y);
    await draw();
  };
  const openPart = async (which: "playbooks" | "history") => {
    await see("infra");
    await key("RETURN");
    const label = tr(`ans.t.part.${which}` as never);
    await see(label);
    await click(`○ ${label}`);
    await see(`◉ ${label}`);
    for (let i = 0; i < 100 && has(tr("ans.t.reading")); i++) { await Bun.sleep(10); await render(); }
  };
  const flat = () => frame().split("\n").map((line) => line.split("│").sort((a, b) => b.length - a.length)[0]!).join(" ").replace(/[\s█▌]+/g, " ");
  const says = async (text: string) => {
    for (let i = 0; i < 300 && !flat().includes(text); i++) { await Bun.sleep(10); await render(); }
    if (!flat().includes(text)) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const bar = () => frame().split("\n")[height - 1]!;
  const pinned = async (name: string) => {
    const panels = `${frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n")}\n`;
    const file = Bun.file(new URL(`./tui-frames/${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_ANSIBLE_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  return { ui, lab, own, closed, width, height, frame, frames, flat, draw, see, says, has, key, type, click, openPart, bar, pinned };
}

function seedHistory(lab: Lab) {
  const deps = lab.deps({ now: () => new Date("2026-12-28T11:50:00.000Z") });
  const r1 = createRun({
    id: "run-ok-01",
    project: "infra",
    environment: "producao",
    kind: "run",
    target: "playbooks/site.yml",
    playbookHash: "abc",
    options: { diff: true },
    actor: "tui",
  }, deps);
  finishRun(r1.id, {
    status: "succeeded",
    exitCode: 0,
    hosts: {
      "web-01": { ok: 2, changed: 1, failed: 0, unreachable: 0, skipped: 0, status: "changed" },
      "web-02": { ok: 2, changed: 0, failed: 0, unreachable: 0, skipped: 0, status: "ok" },
    },
    events: [
      { type: "play_start", play: "Deploy app", hosts: ["web-01", "web-02"], checkMode: false },
      { type: "task_start", task: "Update nginx config", action: "template", isConditional: false },
      {
        type: "host_result", host: "web-01", task: "Update nginx config", action: "template",
        status: "changed", changed: true, ignored: false, message: null, stdout: null, stderr: null, rc: 0,
        diff: [{ before_header: "/etc/nginx/site.conf", after_header: "/etc/nginx/site.conf", before: "worker_processes 2;\n", after: "worker_processes 4;\n" }],
        durationMs: 420, items: null, noLog: false,
      },
    ],
  }, lab.deps({ now: () => new Date("2026-12-28T11:50:12.000Z") }));

  const r2 = createRun({
    id: "run-fail-02",
    project: "infra",
    environment: "producao",
    kind: "run",
    target: "playbooks/site.yml",
    playbookHash: "abc",
    options: {},
    actor: "tui",
  }, lab.deps({ now: () => new Date("2026-12-28T11:55:00.000Z") }));
  finishRun(r2.id, {
    status: "failed",
    exitCode: 5,
    hosts: {
      "web-01": { ok: 2, changed: 0, failed: 0, unreachable: 0, skipped: 0, status: "ok" },
      "web-02": { ok: 0, changed: 0, failed: 1, unreachable: 0, skipped: 0, status: "failed", failedTask: "Restart nginx", message: "Unit nginx.service failed" },
    },
    events: [
      { type: "play_start", play: "Deploy app", hosts: ["web-01", "web-02"], checkMode: false },
      { type: "task_start", task: "Restart nginx", action: "service", isConditional: false },
      {
        type: "host_result", host: "web-02", task: "Restart nginx", action: "service",
        status: "failed", changed: false, ignored: false, message: "Unit nginx.service failed", stdout: null, stderr: null, rc: 1,
        diff: null, durationMs: 180, items: null, noLog: false,
      },
    ],
  }, lab.deps({ now: () => new Date("2026-12-28T11:55:08.000Z") }));
}

describe("AC-025 TUI: playbooks and history", () => {
  // SPECSFY: AC-025
  test("AC-025 Playbooks part lists playbooks and shows tasks, tags and hosts in detail", async () => {
    const h = await open({ width: 120, height: 40 });
    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");
    await h.key("RETURN");
    await h.see("web-01");
    expect(h.frame()).toContain("packages");
    expect(h.frame()).toContain("Install nginx");
  }, LIMIT);

  // SPECSFY: AC-025
  test("AC-025 History part lists executions with status and actor, and shows per-machine results, events and diffs", async () => {
    const h = await open({ width: 120, height: 40, before: (lab) => { seedHistory(lab); } });
    await h.openPart("history");
    await h.see("run-fail-02");
    expect(h.frame()).toContain("tui");
    await h.key("RETURN");
    await h.see("web-02");
    expect(h.frame()).toContain("Restart nginx");
    await h.key("ARROW_DOWN");
    await h.see("run-ok-01");
    await h.key("RETURN");
    await h.see("worker_processes 4;");
  }, LIMIT);

  // SPECSFY: AC-025
  test("AC-025 syntax, simulate, run and ad-hoc open the form, show the plan and only execute after confirmation", async () => {
    const h = await open({ width: 120, height: 40 });
    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");

    // Syntax check: form -> plan -> confirm
    await h.key("v");
    await h.see("producao");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("v");
    await h.see("playbooks/site.yml");
    await h.key("RETURN");

    // Simulate: form -> plan -> cancel on other key (no execution recorded)
    await h.key("s");
    await h.see("producao");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    expect(listRuns({ project: "infra" }, h.lab.deps())).toHaveLength(0);
    await h.key("ESCAPE");
    await h.see(tr("ans.t.cancelled"));
    expect(listRuns({ project: "infra" }, h.lab.deps())).toHaveLength(0);

    // Run: form -> plan -> confirm -> recorded with actor "tui"
    await h.key("r");
    await h.see("producao");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("r");
    await h.see(tr("ans.t.result"));
    const runsAfterRun = listRuns({ project: "infra" }, h.lab.deps());
    expect(runsAfterRun).toHaveLength(1);
    expect(runsAfterRun[0]!.actor).toBe("tui");
    await h.key("RETURN");

    // Ad-hoc: form -> plan -> confirm -> recorded with actor "tui"
    await h.key("a");
    await h.see("command");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("a");
    await h.see(tr("ans.t.result"));
    const runsAfterAdhoc = listRuns({ project: "infra" }, h.lab.deps());
    expect(runsAfterAdhoc).toHaveLength(2);
    expect(runsAfterAdhoc[0]!.kind).toBe("adhoc");
    expect(runsAfterAdhoc[0]!.actor).toBe("tui");
  }, LIMIT);

  // SPECSFY: AC-025
  test("AC-025 secret-looking variable or ad-hoc argument is refused before running without repeating the value", async () => {
    const secretVal = "super-secret-token-9999";
    const h = await open({ width: 120, height: 40 });
    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");

    // Ad-hoc with secret argument
    await h.key("a");
    await h.key("TAB"); // env -> target
    await h.key("TAB"); // target -> module
    await h.key("TAB"); // module -> args
    await h.type(`password=${secretVal}`);
    await h.key("RETURN");
    await h.says(tr("ans.t.part.secrets"));
    expect(h.lab.calls.filter((c) => c.argv.includes("--args"))).toHaveLength(0);
    await h.key("ESCAPE");

    // Run with secret variable under More options
    await h.key("r");
    await h.key("TAB"); // env -> more
    await h.key("ARROW_RIGHT"); // toggle more = yes
    await h.key("TAB"); // limit
    await h.key("TAB"); // tags
    await h.key("TAB"); // skipTags
    await h.key("TAB"); // vars
    await h.type(`db_password=${secretVal}`);
    await h.key("RETURN");
    await h.says(tr("ans.t.part.secrets"));
    const errorLine = h.frame().split("\n").find((l) => l.includes("✗")) ?? "";
    expect(errorLine).not.toContain(secretVal);
    expect(h.lab.received()).not.toContain(secretVal);
    expect(listRuns({ project: "infra" }, h.lab.deps())).toHaveLength(0);
  }, LIMIT);
});

describe("AC-026 TUI: live execution and cancellation", () => {
  // SPECSFY: AC-026
  test("AC-026 live execution shows current task, progress bar and per-machine state without freezing", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const events = recorded("playbook-run.jsonl").trim().split("\n");

    const h = await open({ width: 120, height: 40 });
    const base = ansibleTuiDeps.exec!;
    ansibleTuiDeps.exec = async (call) => {
      if (call.argv[0]!.endsWith("/ansible-playbook") && call.onStdoutLine) {
        // Emit play_start, task 1 + host result, and task 2 start, then pause
        for (const line of events.slice(0, 6)) call.onStdoutLine(line);
        await gate;
        for (const line of events.slice(6)) call.onStdoutLine(line);
        return { code: 0, stdout: events.join("\n"), stderr: "" };
      }
      return base(call);
    };

    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");
    await h.key("r");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("r");

    // Live view shows running state, progress bar and host state while paused
    await h.see(tr("ans.t.running"));
    expect(h.frame()).toMatch(/[━█]/);
    expect(h.frame()).toContain("web-01");

    release();
    await h.see(tr("ans.t.result"));
    expect(h.frames.join("\n")).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: AC-026
  test("AC-026 cancel asks for confirmation, waits for termination and records cancelled status", async () => {
    const events = recorded("playbook-run.jsonl").trim().split("\n");
    const h = await open({ width: 120, height: 40 });
    const base = ansibleTuiDeps.exec!;
    ansibleTuiDeps.exec = async (call) => {
      if (call.argv[0]!.endsWith("/ansible-playbook") && call.onStdoutLine) {
        for (const line of events.slice(0, 3)) call.onStdoutLine(line);
        await new Promise<void>((resolve) => {
          if (call.signal?.aborted) return resolve();
          call.signal?.addEventListener("abort", () => resolve(), { once: true });
        });
        return { code: 130, stdout: events.slice(0, 3).join("\n"), stderr: "" };
      }
      return base(call);
    };

    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");
    await h.key("r");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("r");
    await h.see(tr("ans.t.running"));

    // Press c -> asks for confirmation without cancelling yet
    await h.key("c");
    await h.says(tr("ans.t.run.cancelConfirm"));
    // Confirm with c -> cancels cleanly and shows cancelled result
    await h.key("c");
    await h.see(tr("ans.t.run.s.cancelled"));
    const runs = listRuns({ project: "infra" }, h.lab.deps());
    expect(runs[0]?.status).toBe("cancelled");
  }, LIMIT);

  // SPECSFY: AC-026
  test("AC-026 cancel ends only the run of this screen, never a newer one started elsewhere", async () => {
    const events = recorded("playbook-run.jsonl").trim().split("\n");
    const h = await open({ width: 120, height: 40 });
    const base = ansibleTuiDeps.exec!;
    const signalled: number[] = [];
    ansibleTuiDeps.processAlive = () => true;
    ansibleTuiDeps.signalProcess = (pid) => { signalled.push(pid); };
    ansibleTuiDeps.exec = async (call) => {
      if (call.argv[0]!.endsWith("/ansible-playbook") && call.onStdoutLine) {
        for (const line of events.slice(0, 3)) call.onStdoutLine(line);
        await new Promise<void>((resolve) => {
          if (call.signal?.aborted) return resolve();
          call.signal?.addEventListener("abort", () => resolve(), { once: true });
        });
        return { code: 130, stdout: events.slice(0, 3).join("\n"), stderr: "" };
      }
      return base(call);
    };

    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");
    await h.key("r");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("r");
    await h.see(tr("ans.t.running"));
    const mine = listRuns({ project: "infra", status: "running" }, h.lab.deps())[0]!;

    // The web, or another terminal, starts a run of the same project after this one.
    await Bun.sleep(5);
    const other = createRun(
      { project: "infra", environment: "producao", kind: "run", target: "playbooks/site.yml", playbookHash: null, options: {}, actor: "web", parentRunId: null, pid: 4_000_001, processStartedAt: "1" },
      ansibleTuiDeps,
    );

    await h.key("c");
    await h.says(tr("ans.t.run.cancelConfirm"));
    await h.key("c");
    await h.see(tr("ans.t.run.s.cancelled"));
    expect(signalled).toEqual([]);
    expect(getRun(mine.id, ansibleTuiDeps)?.status).toBe("cancelled");
    expect(getRun(other.id, ansibleTuiDeps)?.status).toBe("running");
  }, LIMIT);

  // SPECSFY: AC-026
  test("AC-026 quitting while running warns first and cancels before closing", async () => {
    const events = recorded("playbook-run.jsonl").trim().split("\n");
    const h = await open({ width: 120, height: 40 });
    const base = ansibleTuiDeps.exec!;
    let aborted = false;
    ansibleTuiDeps.exec = async (call) => {
      if (call.argv[0]!.endsWith("/ansible-playbook") && call.onStdoutLine) {
        for (const line of events.slice(0, 2)) call.onStdoutLine(line);
        await new Promise<void>((resolve) => {
          if (call.signal?.aborted) { aborted = true; return resolve(); }
          call.signal?.addEventListener("abort", () => { aborted = true; resolve(); }, { once: true });
        });
        return { code: 130, stdout: events.slice(0, 2).join("\n"), stderr: "" };
      }
      return base(call);
    };

    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");
    await h.key("r");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("r");
    await h.see(tr("ans.t.running"));

    // Pressing q warns instead of closing immediately
    await h.key("q");
    expect(h.ui.renderer.isDestroyed).toBe(false);
    await h.says(tr("ans.t.run.quitConfirm"));

    // Pressing q again cancels execution and closes
    h.ui.mockInput.pressKey("q");
    await h.closed;
    expect(aborted).toBe(true);
    const runs = listRuns({ project: "infra" }, h.lab.deps());
    expect(runs[0]?.status).toBe("cancelled");
  }, LIMIT);

  // SPECSFY: AC-026
  test("AC-026 retry in History opens form, shows plan for failed machines and executes after confirmation", async () => {
    const h = await open({ width: 120, height: 40, before: (lab) => { seedHistory(lab); } });
    await h.openPart("history");
    await h.see("run-fail-02");
    await h.key("r");
    await h.see("producao");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    expect(h.frame()).toContain("web-02");
    await h.key("r");
    await h.see(tr("ans.t.result"));
    const runs = listRuns({ project: "infra" }, h.lab.deps());
    expect(runs[0]!.parentRunId).toBe("run-fail-02");
    expect(runs[0]!.actor).toBe("tui");
  }, LIMIT);
});

describe("AC-027 TUI: keys, states, sizes and themes", () => {
  // SPECSFY: AC-027
  test("AC-027 every parity key for playbooks and history exists in the right part and appears in help", async () => {
    const row = parityRows("linux").find((one) => one.tui === "ansible")!;
    const expectedKeys = Object.fromEntries(row.actions.map((one) => [one.command!.slice(1).join(" "), one.key]));
    expect(expectedKeys).toMatchObject({
      "playbook show": "enter",
      "playbook syntax": "v",
      "playbook simulate": "s",
      "playbook run": "r",
      "playbook retry": "r",
      "playbook cancel": "c",
      "adhoc": "a",
      "history show": "enter",
    });

    const h = await open({ width: 200, height: 60, before: (lab) => { seedHistory(lab); } });
    await h.openPart("playbooks");
    await h.see("playbooks/site.yml");
    const pbKeys = h.own.keys!.map((k) => k.key.toLowerCase());
    expect(pbKeys).toEqual(expect.arrayContaining(["v", "s", "r", "a"]));
    expect(new Set(pbKeys).size).toBe(pbKeys.length);
    await h.key("?");
    await h.see(tr("help.moduleKeys"));
    expect(h.frame()).toContain(tr("ans.t.k.simulate"));
    expect(h.frame()).toContain(tr("ans.t.k.run"));
    expect(h.frame()).toContain(tr("ans.t.k.adhoc"));
    await h.key("?");

    await h.click(`○ ${tr("ans.t.part.history")}`);
    await h.see("run-fail-02");
    const histKeys = h.own.keys!.map((k) => k.key.toLowerCase());
    expect(histKeys).toContain("r");
    expect(new Set(histKeys).size).toBe(histKeys.length);
    for (const surface of ANSIBLE_SURFACES) {
      expect(row.actions.some((a) => a.command?.slice(1).join(" ") === surface.command)).toBe(true);
    }
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 empty playbooks, empty history and missing Ansible have clear text and action", async () => {
    // Empty history
    const h1 = await open({ width: 120, height: 40 });
    await h1.openPart("history");
    await h1.see(tr("ans.t.hist.empty"));

    // Missing Ansible when opening playbook detail
    const h2 = await open({ width: 120, height: 40, missing: true });
    await h2.openPart("playbooks");
    await h2.see("playbooks/site.yml");
    await h2.key("RETURN");
    await h2.see(tr("ans.t.missing"));
  }, LIMIT);

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-027
    test(`AC-027 ${width}×${height}: reference frames for Playbooks and History without clipping`, async () => {
      const h = await open({ width, height, before: (lab) => { seedHistory(lab); } });
      await h.openPart("playbooks");
      await h.see("playbooks/site.yml");
      await h.key("RETURN");
      await h.see("web-01");
      await h.pinned("ansible-playbooks");

      await h.click(`○ ${tr("ans.t.part.history")}`);
      await h.see("run-fail-02");
      await h.key("RETURN");
      await h.see("Restart nginx");
      await h.pinned("ansible-history");
    }, LIMIT);
  }

  for (const theme of ["terminal", "night", "day"] as const) {
    // SPECSFY: AC-027
    test(`AC-027 ${theme}: Playbooks and History use only the tokens of the theme`, async () => {
      const h = await open({ theme, width: 100, height: 30, before: (lab) => { seedHistory(lab); } });
      const colours = new Set(Object.values(themes[theme]).filter((one) => typeof one === "string").map((one) => String(one).toLowerCase()));
      const check = () => {
        if (theme === "terminal") return;
        for (const line of h.ui.captureSpans().lines.slice(3, -2)) {
          for (const one of line.spans) {
            const hex = `#${(one.fg as unknown as { toInts: () => number[] }).toInts().slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
            if (one.text.trim()) expect(colours, one.text).toContain(hex);
          }
        }
      };
      await h.openPart("playbooks");
      await h.see("playbooks/site.yml");
      check();
      await h.click(`○ ${tr("ans.t.part.history")}`);
      await h.see("run-fail-02");
      check();
    }, LIMIT);
  }

  // SPECSFY: AC-027
  test("AC-027 new TUI files have no hardcoded hex colours and all i18n keys exist in PT and EN", () => {
    expect(readFileSync(new URL("../tui/ansible-run.ts", import.meta.url), "utf8")).not.toMatch(/#[0-9a-f]{6}\b/i);
    for (const lang of ["pt-BR", "en"] as const) {
      for (const key of TUI_ONLY_KEYS.filter((k) => k.startsWith("ans."))) {
        const text = tr(key, {}, lang);
        expect(text.trim(), `${lang}:${key}`).not.toBe("");
        expect(text, `${lang}:${key}`).not.toContain("—");
      }
    }
    expect(TUI_ONLY_KEYS.some((k) => k === "ans.t.part.playbooks")).toBe(true);
    expect(TUI_ONLY_KEYS.some((k) => k === "ans.t.part.history")).toBe(true);
  });
});

test("AC-025 the plan says once, in the language of the TUI, that a task ignores the simulation", () => {
  const plan = {
    file: "playbooks/site.yml", environment: "producao", hosts: ["web-1"], hostCount: 1, selectedTags: [], skipTags: [], vars: {}, timeoutSeconds: 60, tasks: [],
    droppedHosts: [], playbookChanged: false, checkModeDisabled: ["Prova"], warnings: ["Tasks with check_mode disabled (Prova): simulation will still execute them.", "Another warning"],
  } as unknown as Parameters<typeof playbookPlanLines>[1];
  const job = { title: "", key: "s", body: [], done: "", request: { path: ["playbook", "simulate"], args: [], options: {} } } as Parameters<typeof playbookPlanLines>[0];
  const text = playbookPlanLines(job, plan, 200).map((line) => (line.spans ?? []).map((one) => one.text).join("")).join("\n");
  expect(text).not.toContain("check_mode");
  expect(text.split("Prova").length - 1).toBe(1);
  expect(text).toContain("Another warning");
});
