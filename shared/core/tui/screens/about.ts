/**
 * About tab: binary identity, version, update status, paths and credits.
 * Uses the same data as the `about` command and the same `upgrade` command as
 * the CLI, web and MCP (spec 0068): `U` plans (`upgrade --dry-run --json`),
 * asks confirmation (`s`), runs (`upgrade --json`) and shows the result.
 */
import { BoxRenderable, StyledText, TextRenderable, bold, fg, t } from "@opentui/core";
import { currentEditionId } from "../../app/edition.ts";
import { manifest } from "../../app/manifest.ts";
import { aboutData } from "../../cli/commands/about.ts";
import { spacer, list, panel, dim, keyValueTable, heading } from "../components.ts";
import type { Screen } from "../screen.ts";
import { checkForUpdate, updateChannel, type UpdateStatus } from "../../../state/update.ts";
import { icon } from "../../../tui/icons.ts";
import { tr } from "../../../tui/i18n.ts";

/** Runs `setupvibe <edition> <args>` and returns its JSON data (replaceable in tests). */
export type AboutUpgradeRunner = (args: string[]) => Promise<Record<string, unknown>>;

function selfBin(): string[] {
  const main = Bun.main;
  return main.startsWith("/$bunfs/") || /^[A-Z]:[\\/]~BUN[\\/]/.test(main) ? [process.execPath] : [process.execPath, "run", main];
}

const spawnUpgrade: AboutUpgradeRunner = async (args) => {
  const child = Bun.spawn([...selfBin(), currentEditionId(), ...args], {
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  });
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  let parsed: { ok?: boolean; data?: Record<string, unknown>; error?: { message?: string } } | undefined;
  for (const line of out.trim().split("\n").reverse()) {
    try {
      const item = JSON.parse(line) as { ok?: boolean; data?: Record<string, unknown>; error?: { message?: string } };
      if (typeof item.ok === "boolean") {
        parsed = item;
        break;
      }
    } catch {
      // Ignore non-JSON lines.
    }
  }
  if (code !== 0 || parsed?.ok === false) {
    throw new Error(parsed?.error?.message ?? (err.trim().split("\n").pop() || out.trim().split("\n").pop() || `exit ${code}`));
  }
  return parsed?.data ?? {};
};

let customUpgradeRunner: AboutUpgradeRunner | undefined;

/** Replaces the upgrade runner in tests; `undefined` restores the child process. */
export function setAboutUpgradeRunner(runner: AboutUpgradeRunner | undefined): void {
  customUpgradeRunner = runner;
}

type UpgradeMode =
  | { kind: "view" }
  | { kind: "planning" }
  | { kind: "plan"; version: string; steps: string[] }
  | { kind: "working"; version: string }
  | { kind: "result"; version?: string; error?: string; message?: string };

export const aboutScreen: Screen = (() => {
  let update: UpdateStatus | undefined;
  let mode: UpgradeMode = { kind: "view" };
  let visible = false;
  let refresh = () => {};
  let refreshKeys: (() => void) | undefined;

  const runner = (): AboutUpgradeRunner => customUpgradeRunner ?? spawnUpgrade;

  const setMode = (next: UpgradeMode) => {
    mode = next;
    refresh();
    refreshKeys?.();
  };

  const loadUpdate = (force = false) => {
    void checkForUpdate(manifest.version, updateChannel(manifest.version), { force }).then((status) => {
      update = status;
      if (visible) refresh();
    });
  };

  const planUpgrade = () => {
    setMode({ kind: "planning" });
    void runner()(["upgrade", "--dry-run", "--json"])
      .then((data) => {
        const latest = typeof data.latest === "string" ? data.latest : (update?.latest ?? manifest.version);
        const rawSteps = Array.isArray(data.steps) ? data.steps : [];
        const steps = rawSteps.map((s) => (typeof s === "string" ? s : String((s as { description?: unknown }).description ?? "")));
        if (!steps.length) {
          setMode({ kind: "result", message: tr("home.updateCurrent") });
          return;
        }
        setMode({ kind: "plan", version: latest, steps });
      })
      .catch((error: unknown) => setMode({ kind: "result", error: error instanceof Error ? error.message : String(error) }));
  };

  const runUpgrade = (version: string) => {
    setMode({ kind: "working", version });
    void runner()(["upgrade", "--json"])
      .then((data) => {
        const latest = typeof data.latest === "string" ? data.latest : version;
        setMode({ kind: "result", version: latest, message: tr("upd.upgradeDone", { version: latest }) });
      })
      .catch((error: unknown) => setMode({ kind: "result", error: error instanceof Error ? error.message : String(error) }))
      .finally(() => loadUpdate(true));
  };

  return {
    id: "about",
    title: "About",
    description: "Binary, version, update, license and credits",
    get keys() {
      if (mode.kind === "plan") return [{ key: "s", action: tr("svc.confirm"), press: "s" }];
      if (mode.kind === "result") return [{ key: "Enter", action: tr("svc.dismiss"), press: "return" }];
      if (mode.kind === "planning" || mode.kind === "working") return [];
      return [
        { key: "U", action: tr("key.upgrade"), press: "U" },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: ({ renderer, theme, refreshKeys: rk }) => {
      refreshKeys = rk;
      const d = aboutData();
      const rootBox = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });

      const top = new BoxRenderable(renderer, { flexDirection: "row", flexShrink: 0, gap: 2 });

      const binary = panel(renderer, theme, { title: `${icon("binary")}  ${tr("about.binary")}`, flexGrow: 3, flexBasis: 0, active: true });
      binary.add(spacer(renderer));
      binary.add(new TextRenderable(renderer, { content: `${d.title}  v${d.version}`, fg: theme.accent }));
      const updateLine = new TextRenderable(renderer, { content: "", fg: theme.textDim, flexShrink: 0, wrapMode: "word" });
      binary.add(updateLine);
      binary.add(dim(renderer, theme, tr("about.description")));
      binary.add(spacer(renderer));
      binary.add(
        keyValueTable(renderer, theme, [
          [tr("about.executable"), d.executable],
          [tr("about.runtime"), d.runtime],
          [tr("about.platform"), d.platform],
          [tr("about.system"), d.system],
          ["PID", String(d.pid)],
          [tr("about.data"), d.dataDir],
        ]),
      );
      top.add(binary);

      const project = panel(renderer, theme, { title: `${icon("project")}  ${tr("about.project")}`, flexGrow: 2, flexBasis: 0 });
      project.add(spacer(renderer));
      project.add(
        keyValueTable(renderer, theme, [
          [tr("about.author"), d.author || "-", theme.textStrong],
          [tr("about.license"), d.license],
          [tr("about.site"), d.site || "-", theme.accentSecondary],
          [tr("about.repository"), d.repository || "-", theme.accentSecondary],
        ]),
      );
      top.add(project);
      rootBox.add(top);

      const actionBox = new BoxRenderable(renderer, { flexDirection: "column", flexShrink: 0 });
      rootBox.add(actionBox);

      const bottom = new BoxRenderable(renderer, { flexDirection: "row", flexGrow: 1, gap: 2 });

      const creditsPanel = panel(renderer, theme, { title: `${icon("heart")}  ${tr("about.credits")}`, flexGrow: 3, flexBasis: 0 });
      creditsPanel.add(spacer(renderer));
      const nameWidth = Math.max(...d.credits.map((c) => c.name.length));
      // Name and link on one line, the role below it, so no text is cut.
      for (const c of d.credits) {
        creditsPanel.add(
          new TextRenderable(renderer, {
            content: t`${fg(theme.textStrong)(c.name.padEnd(nameWidth + 2))}${fg(theme.accentSecondary)(c.url.replace(/^https:\/\//, ""))}\n${fg(theme.textDim)(`${" ".repeat(nameWidth + 3)}${c.role}`)}`,
            wrapMode: "none",
            height: 2,
            flexShrink: 0,
          }),
        );
      }
      bottom.add(creditsPanel);

      const standards = panel(renderer, theme, { title: `${icon("standards")}  ${tr("about.standards")}`, flexGrow: 2, flexBasis: 0 });
      standards.add(spacer(renderer));
      standards.add(heading(renderer, theme, tr("about.std.interface")));
      standards.add(list(renderer, theme, [tr("about.std.opencli"), tr("about.std.mcp"), tr("about.std.exit")]));
      standards.add(spacer(renderer));
      standards.add(heading(renderer, theme, tr("about.std.data")));
      standards.add(list(renderer, theme, [tr("about.std.settings"), tr("about.std.credentials"), tr("about.std.key")]));
      bottom.add(standards);
      rootBox.add(bottom);

      const dimFg = fg(theme.textDim);
      const strongFg = fg(theme.textStrong);

      const renderStatus = (): StyledText | string => {
        if (!update) return t`${dimFg(tr("home.updateChecking"))}`;
        if (update.updateAvailable && update.latest) {
          return t`${fg(theme.warn)(`↑ v${d.version} → v${update.latest}`)}  ${dimFg(`[U] ${tr("upd.upgradeNow")}`)}`;
        }
        if (update.source === "offline") return t`${dimFg(tr("home.updateOffline"))}`;
        return t`${fg(theme.ok)(`✓ ${tr("home.updateCurrent")}`)}`;
      };

      const paint = () => {
        if (renderer.isDestroyed) return;
        updateLine.content = renderStatus();
        for (const child of actionBox.getChildren()) actionBox.remove(child);
        if (mode.kind === "view") return;
        const box = panel(renderer, theme, { title: `${icon("update")}  ${tr("upd.upgradeNow")}` });
        box.add(spacer(renderer));
        if (mode.kind === "planning") {
          box.add(new TextRenderable(renderer, { content: t`${dimFg(tr("home.updateChecking"))}`, fg: theme.text, flexShrink: 0 }));
        } else if (mode.kind === "plan") {
          box.add(new TextRenderable(renderer, { content: t`${bold(strongFg(tr("upd.upgradeTitle", { version: mode.version })))}`, fg: theme.text, flexShrink: 0 }));
          for (const step of mode.steps) {
            box.add(new TextRenderable(renderer, { content: t`  ${dimFg("•")} ${step}`, fg: theme.text, flexShrink: 0, wrapMode: "word" }));
          }
          box.add(new TextRenderable(renderer, { content: t`${fg(theme.warn)(tr("svc.confirm"))}`, fg: theme.text, flexShrink: 0 }));
        } else if (mode.kind === "working") {
          box.add(new TextRenderable(renderer, { content: t`${dimFg(tr("upd.upgradeWorking"))}`, fg: theme.text, flexShrink: 0 }));
        } else if (mode.kind === "result") {
          if (mode.error) {
            box.add(new TextRenderable(renderer, { content: t`${fg(theme.error)(`✗ ${mode.error}`)}  ${dimFg(tr("svc.dismiss"))}`, fg: theme.text, flexShrink: 0, wrapMode: "word" }));
          } else {
            box.add(new TextRenderable(renderer, { content: t`${fg(theme.ok)(`✓ ${mode.message ?? "ok"}`)}  ${dimFg(tr("svc.dismiss"))}`, fg: theme.text, flexShrink: 0, wrapMode: "word" }));
          }
        }
        actionBox.add(box);
      };

      refresh = paint;
      paint();
      return rootBox;
    },
    onEnter: () => {
      visible = true;
      loadUpdate(false);
    },
    onLeave: () => {
      visible = false;
      mode = { kind: "view" };
    },
    onKey: (name) => {
      if (mode.kind === "planning" || mode.kind === "working") return true;
      if (mode.kind === "plan") {
        if (name === "s" || name === "y") runUpgrade(mode.version);
        else if (name === "n" || name === "escape" || name === "backspace") setMode({ kind: "view" });
        return true;
      }
      if (mode.kind === "result") {
        if (name === "return" || name === "enter" || name === "escape") setMode({ kind: "view" });
        return true;
      }
      if (name === "U") {
        planUpgrade();
        return true;
      }
      if (name === "u") {
        loadUpdate(true);
        return true;
      }
      return false;
    },
  };
})();
