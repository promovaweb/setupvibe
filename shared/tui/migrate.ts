/**
 * Migration screen of the TUI (spec 0048): the move from SetupVibe 1 to
 * SetupVibe 2 in one place, while it is possible.
 *
 * The screen stays out of the numbered modules (keys 1 to 9 and 0 do not
 * move): `M` opens it from anywhere and the Home shows the key and leads to
 * it from the next-step band, but only while `migrationOpen()` is true
 * (capability, SetupVibe 1 found, no migration recorded).
 *
 * Three panels: Found (the traces and the editions), What changes (the
 * backup, the `.local` files with the lines that move, masked, and the
 * SetupVibe 1 duplicates, which space marks for `--remove-legacy`) and Plan
 * (the steps of `migrate --dry-run`). The action is the registered command:
 * the first `m` reads the plan of the current choice and asks to confirm,
 * the second runs `migrate` in a subprocess, follows the newest run log for
 * the live progress and shows the result with the log name. Exit 13 says
 * the command needs sudo. Opened when the migration is not possible (or
 * after it), the screen says "Nothing to migrate" with the reason.
 *
 * `migrateTuiDeps.run` is replaced in tests: the command never runs there.
 */
import { BoxRenderable, StyledText, TextRenderable, bold, fg, t, type CliRenderer } from "@opentui/core";
import { selfArgv } from "../commands/auto.ts";
import { elevationArgs } from "../commands/elevation.ts";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen, ScreenContext, ScreenKey } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { migrationStatus, resetMigrationCache, type MigrationStatus } from "../legacy/migration.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { logEvents, logFiles, planFromEnvelope, type LogEvent } from "./model.ts";

/** Runs the CLI of this edition in a subprocess: exit code and stdout. */
async function runCli(args: string[]): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

/** Replaceable part of the screen, for tests: the CLI. */
export const migrateTuiDeps = {
  run: runCli,
};

type Phase = "idle" | "confirm" | "running" | "done" | "failed";

/** Mark of an event of the run log: symbol and color. */
function mark(theme: Theme, status: string): [string, Theme["text"]] {
  if (status === "ok" || status === "skip") return ["✓", theme.ok];
  if (status === "fail") return ["✗", theme.error];
  return ["◐", theme.warn];
}

function text(renderer: CliRenderer, theme: Theme, wrap = true): TextRenderable {
  return new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: wrap ? "word" : "none", flexShrink: 0 });
}

export function createMigrateScreen(): Screen {
  let status: MigrationStatus | undefined;
  let plan: string[] | undefined;
  let planError = "";
  let reading = false;
  let phase: Phase = "idle";
  let cursor = 0;
  const marked = new Set<string>();
  let events: LogEvent[] = [];
  let total = 0;
  let log = "";
  let code = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let paint = () => {};
  let context: ScreenContext | undefined;

  const removable = () => (status?.duplicates ?? []).filter((d) => d.removable);
  const removeArgs = () => {
    const ids = removable().filter((d) => marked.has(d.id)).map((d) => d.id);
    return ids.length ? ["--remove-legacy", ids.join(",")] : [];
  };

  const readPlan = (then?: () => void) => {
    reading = true;
    planError = "";
    paint();
    void migrateTuiDeps.run(["migrate", ...removeArgs(), "--dry-run", "--json"]).then(({ code: exit, out }) => {
      reading = false;
      if (exit !== 0) {
        plan = undefined;
        planError = tr("mig.planFailed", { code: exit });
      } else {
        plan = planFromEnvelope(out);
        then?.();
      }
      paint();
      context?.refreshKeys?.();
    });
  };

  const reload = () => {
    phase = "idle";
    events = [];
    log = "";
    plan = undefined;
    status = migrationStatus();
    cursor = Math.min(cursor, Math.max(0, removable().length - 1));
    for (const id of [...marked]) if (!removable().some((d) => d.id === id)) marked.delete(id);
    if (status.available) readPlan();
    else paint();
    context?.refreshKeys?.();
  };

  const run = () => {
    phase = "running";
    total = Math.max(plan?.length ?? 0, 1);
    events = [];
    const before = logFiles()[0];
    const follow = () => {
      const newest = logFiles()[0];
      if (newest && newest !== before) {
        log = newest;
        events = logEvents(newest);
      }
      paint();
    };
    if (timer) clearInterval(timer);
    timer = setInterval(follow, 80);
    timer.unref?.();
    paint();
    context?.refreshKeys?.();
    void migrateTuiDeps.run(["migrate", ...removeArgs(), ...elevationArgs(["migrate"], true), "--json"]).then(({ code: exit }) => {
      if (timer) clearInterval(timer);
      timer = undefined;
      follow();
      code = exit;
      phase = exit === 0 ? "done" : "failed";
      // The Home, the M key and the next step read the new state at once.
      resetMigrationCache();
      status = migrationStatus();
      paint();
      context?.refreshKeys?.();
    });
  };

  return {
    id: "migrate",
    get title() {
      return tr("mig.title");
    },
    get description() {
      return tr("mig.sub");
    },
    get keys(): ScreenKey[] {
      if (phase === "running") return [];
      if (phase === "done" || phase === "failed" || !status?.available) return [{ key: "u", action: tr("key.refresh"), press: "u" }];
      return [
        { key: "j/k", action: tr("key.item"), press: "j" },
        { key: "space", action: tr("mig.key.mark"), press: "space" },
        { key: "m", action: tr("mig.key.migrate"), press: "m" },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: (ctx) => {
      context = ctx;
      // A new TUI (or a language switch) starts from a clean choice.
      marked.clear();
      cursor = 0;
      if (phase !== "running") phase = "idle";
      const { renderer, theme } = ctx;
      const dim = fg(theme.textDim);
      const strong = fg(theme.textStrong);
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const top = new BoxRenderable(renderer, { flexDirection: "row", gap: 2, flexShrink: 1, minHeight: 5 });
      const found = panel(renderer, theme, { title: `${icon("found")}  ${tr("mig.found")}`, flexGrow: 2, flexBasis: 0 });
      const changes = panel(renderer, theme, { title: `${icon("changes")}  ${tr("mig.changes")}`, flexGrow: 3, flexBasis: 0, active: true });
      const planBox = panel(renderer, theme, { title: `${icon("plan")}  ${tr("mig.plan")}`, flexGrow: 1 });
      const nothing = panel(renderer, theme, { title: `${icon("migrate")}  ${tr("mig.title")}`, flexGrow: 1 });
      // Each panel is a column of lines, rebuilt in place when the content changes.
      const column = (box: BoxRenderable) => {
        const body = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, minHeight: 0, overflow: "hidden" });
        box.add(body);
        const lines: TextRenderable[] = [];
        const set = (content: Array<StyledText | string>) => {
          while (lines.length > content.length) lines.pop()!.destroy();
          content.forEach((value, index) => {
            const existing = lines[index];
            if (existing) existing.content = value;
            else {
              const created = text(renderer, theme);
              created.content = value;
              body.add(created);
              lines.push(created);
            }
          });
        };
        return { set };
      };
      const line = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "none", height: 1, flexShrink: 0 });
      const foundText = column(found);
      const changesText = column(changes);
      const planText = column(planBox);
      const nothingText = column(nothing);
      top.add(found);
      top.add(changes);
      root.add(top);
      root.add(planBox);
      root.add(nothing);
      root.add(line);


      paint = () => {
        if (renderer.isDestroyed || !status) return;
        const showNothing = phase === "idle" && !status.available;
        top.visible = !showNothing;
        planBox.visible = !showNothing;
        nothing.visible = showNothing;
        if (showNothing) {
          const reason = tr(`mig.reason.${status.reason}` as TextKey, { at: (status.migrated?.at ?? "").slice(0, 16).replace("T", " "), edition: status.edition });
          nothingText.set([t`${bold(strong(tr("mig.nothing")))}`, "", reason, "", t`${dim(tr("mig.back"))}`]);
          line.content = "";
          return;
        }

        // Found: the traces and the editions.
        const traces = status.v1.traces.map((trace) => t`${fg(theme.accent)("● ")}${trace}`);
        // The lines that move to the .local files sit here, one per row, secrets masked.
        const moved: Array<StyledText | string> = [];
        for (const [id, local] of [["zshrc", "~/.zshrc.local"], ["tmux", "~/.tmux.conf.local"]] as const) {
          const lines = status.moved[id];
          if (lines.length) moved.push("", t`${dim(tr("mig.moved", { local }))}`, ...lines.map((line) => t`  ${strong(line)}`));
        }
        foundText.set([t`${dim(tr("mig.from", { edition: status.v1.edition ?? "?", target: status.target }))}`, "", ...traces, ...moved]);

        // What changes: backup, the files and the duplicates.
        const rows: Array<StyledText | string> = [t`${fg(theme.ok)("✓ ")}${tr("mig.backup")}`];
        const locals = status.files.filter((file) => file.action === "convert").map((file) => file.local ?? "");
        if (locals.length) rows.push(t`${fg(theme.ok)("✓ ")}${tr("mig.keeps", { local: locals.join(", ") })}`);
        if (status.files.some((file) => file.action === "shortcut")) rows.push(t`${fg(theme.ok)("✓ ")}${tr("mig.shortcut")}`);
        if (status.files.some((file) => file.action === "replace-block")) rows.push(t`${fg(theme.ok)("✓ ")}${tr("mig.omarchy")}`);
        const dups = removable();
        if (dups.length) {
          rows.push(t`${dim(tr("mig.duplicates"))}`);
          dups.forEach((dup, index) => {
            const on = marked.has(dup.id);
            const pointer = index === cursor && phase !== "running" ? fg(theme.accent)("▸ ") : "  ";
            rows.push(t`${pointer}${on ? fg(theme.warn)("● ") : dim("○ ")}${on ? `${tr("mig.remove")} ` : ""}${strong(dup.id)} ${dim(dup.path)}`);
          });
        } else rows.push(t`${dim(tr("mig.noDuplicates"))}`);
        if (status.linuxbrew) rows.push(t`${dim(tr("mig.linuxbrew"))}`);
        changesText.set(rows);

        // Plan: the dry run, or the events of the run.
        if (phase === "running" || phase === "done" || phase === "failed") {
          planText.set(events.length ? events.map((e) => {
            const [symbol, color] = mark(theme, e.status);
            return t`${fg(color)(`${symbol} `)}${e.item} ${dim(e.status)}`;
          }) : [t`${dim("…")}`]);
        } else if (reading && !plan) planText.set([t`${dim(tr("mig.reading"))}`]);
        else if (planError) planText.set([t`${fg(theme.error)(`✗ ${planError}`)}`]);
        else planText.set((plan ?? []).length ? plan! : [t`${dim(tr("mig.reading"))}`]);

        // The status line: symbol, color and word.
        const done = events.filter((e) => e.status === "ok" || e.status === "fail" || e.status === "skip").length;
        if (phase === "running") line.content = t`${fg(theme.warn)("◐ ")}${tr("mig.running", { done, total })}`;
        else if (phase === "done") line.content = t`${fg(theme.ok)("✓ ")}${strong(tr("mig.done", { log: log || "-" }))}`;
        else if (phase === "failed")
          line.content = code === 13
            ? t`${fg(theme.error)("✗ ")}${tr("mig.sudo", { command: status.command })}`
            : t`${fg(theme.error)("✗ ")}${strong(tr("mig.failed", { code, log: log || "-" }))}`;
        else if (phase === "confirm") line.content = t`${fg(theme.warn)("▲ ")}${strong(tr("mig.confirm", { n: plan?.length ?? 0 }))}`;
        else line.content = t`${dim(tr("mig.idle"))}`;
      };
      return root;
    },
    onEnter: (ctx) => {
      context = ctx;
      if (phase === "running") return;
      reload();
    },
    onLeave: () => {
      if (phase === "done" || phase === "failed" || phase === "confirm") phase = "idle";
    },
    onKey: (name) => {
      if (phase === "running") return ["m", "space", " ", "j", "k", "u", "down", "up"].includes(name);
      if (name === "u") {
        reload();
        return true;
      }
      if (!status?.available || phase === "done" || phase === "failed") return false;
      const dups = removable();
      if ((name === "j" || name === "down") && dups.length) {
        cursor = (cursor + 1) % dups.length;
        paint();
        return true;
      }
      if ((name === "k" || name === "up") && dups.length) {
        cursor = (cursor - 1 + dups.length) % dups.length;
        paint();
        return true;
      }
      if ((name === "space" || name === " ") && dups.length) {
        const id = dups[cursor]!.id;
        if (marked.has(id)) marked.delete(id);
        else marked.add(id);
        // A new choice is a new plan: confirm it again.
        phase = "idle";
        paint();
        return true;
      }
      if (name === "m") {
        if (reading) return true;
        if (phase === "confirm") run();
        else readPlan(() => (phase = "confirm"));
        return true;
      }
      return false;
    },
  };
}

export const migrateScreen: Screen = createMigrateScreen();
