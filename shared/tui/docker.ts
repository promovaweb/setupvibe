/**
 * Docker module of the TUI (spec 0034, FR-014), the same data and actions
 * as the Docker module of the web.
 *
 *   ┌ ◈  Docker · Containers ────────────────────────────────────────┐
 *   │ [Containers 2]  Services 1  Networks 3  Volumes 4  Images 9     │
 *   │ ID            NAME      IMAGE     STATE      STATUS   PORTS …   │
 *   │ ▶ a1b2c3d4e5f6 web-1    nginx     ● running  Up 2 h   8080→80   │
 *   └─────────────────────────────────────────────────────────────────┘
 *   ┌ Details / Plan ─────────────────────────────────────────────────┐
 *   │ the selected item, or the steps of the plan waiting for the key │
 *   └─────────────────────────────────────────────────────────────────┘
 *
 * `Tab` switches the collection, `j`/`k` move, `u` reads again. On
 * containers `s` stops, `S` starts and `R` restarts; `x` removes the
 * selected container, image, volume or network. The first press builds the
 * plan with `--dry-run`; the second press of the same key runs it; any
 * other key cancels. Actions run the `docker` commands in a subprocess, so
 * the TUI, the web and the CLI share one code path. The collections are read
 * again every 5 s while the module is open, like the `docker` channel of
 * the web. With the Docker access of the service off the module shows the
 * warning of the web and never opens the socket.
 */
import { BoxRenderable, ScrollBoxRenderable, StyledText, TextRenderable, bg, bold, fg, t, type CliRenderer } from "@opentui/core";
import { selfArgv } from "../commands/auto.ts";
import { DOCKER_COLLECTIONS, dockerAccessAllowed, portText, readDocker, type DockerCollection } from "../commands/docker.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { manifest } from "../core/app/manifest.ts";
import { panel } from "../core/tui/components.ts";
import type { Screen } from "../core/tui/screen.ts";
import type { Theme } from "../core/tui/theme.ts";
import { formatBytes } from "../tailscale/status.ts";
import { setDockerAccess, setDockerCounts, type DockerCounts } from "./docker-summary.ts";
import { tr, type TextKey } from "./i18n.ts";
import { icon } from "./icons.ts";
import { fit, planFromEnvelope } from "./model.ts";

type Row = Record<string, any>;

/** Runs the CLI of this edition in a subprocess: exit code and stdout. */
async function runCli(args: string[]): Promise<{ code: number; out: string }> {
  const proc = Bun.spawn([...selfArgv(), manifest.edition, ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const out = await new Response(proc.stdout).text();
  return { code: await proc.exited, out };
}

/** Replaceable parts of the module, for tests: the access switch, the reads and the CLI. */
export const dockerTuiDeps = {
  access: (): boolean => dockerAccessAllowed(),
  read: (collection: DockerCollection): Promise<Row[]> => readDocker(collection),
  run: runCli,
};

// The Home card reads the access switch through the summary module.
setDockerAccess(() => dockerTuiDeps.access());

type Verb = "stop" | "start" | "restart" | "remove";
const KEY_VERB: Record<string, Verb> = { s: "stop", S: "start", R: "restart", x: "remove" };
const KIND: Partial<Record<DockerCollection, "container" | "image" | "volume" | "network">> = { containers: "container", images: "image", volumes: "volume", networks: "network" };

/** Target of an action on a row: the container or network id, the volume name, the first tag or id of an image. */
function target(collection: DockerCollection, row: Row): string {
  if (collection === "volumes") return String(row.name);
  if (collection === "images") return (row.tags as string[] | undefined)?.[0] ?? String(row.id);
  return String(row.id);
}

/** Name of a row as the plan and the result show it. */
function label(collection: DockerCollection, row: Row): string {
  if (collection === "images") return (row.tags as string[] | undefined)?.[0] ?? String(row.id).replace(/^sha256:/, "").slice(0, 12);
  return String(row.name ?? row.id);
}

/** Symbol, color and word of a container state. */
function stateMark(theme: Theme, state: string): { text: string; color: Theme["text"] } {
  if (state === "running") return { text: `● ${state}`, color: theme.ok };
  if (state === "paused" || state === "restarting") return { text: `◐ ${state}`, color: theme.warn };
  if (state === "dead") return { text: `✗ ${state}`, color: theme.error };
  return { text: `○ ${state || "-"}`, color: theme.textDim };
}

/** A table cell: truncated with … so two spaces always separate it from the next column. */
const cell = (text: string, width: number) => fit(fit(text, width - 2), width);
const day = (iso: unknown) => (typeof iso === "string" ? iso.slice(0, 10) : "-");
const dash = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : String(v));

/** Column headers and cells of each collection: the columns of FR-011, the same as the web. */
function columns(collection: DockerCollection): Array<[string, number]> {
  const h = (key: TextKey) => tr(key).toLocaleUpperCase();
  switch (collection) {
    case "containers":
      return [["ID", 14], [h("dk.col.name"), 24], [h("dk.col.image"), 26], [h("dk.col.state"), 14], [h("dk.col.status"), 22], [h("dk.col.ports"), 20], ["CPU", 8], [h("dk.col.memory"), 11], [h("dk.col.created"), 11]];
    case "services":
      return [[h("dk.col.name"), 30], [h("dk.col.mode"), 14], [h("dk.col.replicas"), 10], [h("dk.col.image"), 60]];
    case "networks":
      return [["ID", 14], [h("dk.col.name"), 30], [h("dk.col.driver"), 12], [h("dk.col.scope"), 10], [h("dk.col.containers"), 12]];
    case "volumes":
      return [[h("dk.col.name"), 36], [h("dk.col.driver"), 10], [h("dk.col.mountpoint"), 50], [h("dk.col.size"), 12], [h("dk.col.measured"), 20]];
    case "images":
      return [["ID", 14], [h("dk.col.tags"), 46], [h("dk.col.size"), 11], [h("dk.col.created"), 12], [h("dk.col.inUse"), 8]];
  }
}

function cells(collection: DockerCollection, row: Row): string[] {
  switch (collection) {
    case "containers":
      return [String(row.short_id ?? String(row.id).slice(0, 12)), String(row.name), String(row.image), "", String(row.status ?? ""), portText(row.ports) || "-", typeof row.cpu_percent === "number" ? `${row.cpu_percent.toFixed(1)}%` : "-", typeof row.mem_bytes === "number" ? formatBytes(row.mem_bytes) : "-", day(row.created)];
    case "services":
      return [String(row.name), dash(row.mode), dash(row.replicas), dash(row.image)];
    case "networks":
      return [String(row.id).slice(0, 12), String(row.name), dash(row.driver), dash(row.scope), String(row.containers ?? 0)];
    case "volumes":
      return [String(row.name), dash(row.driver), dash(row.mountpoint), typeof row.size_bytes === "number" ? formatBytes(row.size_bytes) : tr("dk.measuring"), row.size_measured_at ? String(row.size_measured_at).slice(0, 16).replace("T", " ") : "-"];
    case "images":
      return [String(row.id).replace(/^sha256:/, "").slice(0, 12), (row.tags as string[]).join(", ") || "<none>", formatBytes(Number(row.size_bytes ?? 0)), day(row.created), String(row.in_use ?? 0)];
  }
}

/** Priority of the columns of each collection: the first ones stay on an 80-column terminal. */
const PRIORITY: Record<DockerCollection, number[]> = {
  containers: [0, 1, 3, 2, 4, 5, 6, 7, 8],
  services: [0, 2, 1, 3],
  networks: [1, 2, 4, 3, 0],
  volumes: [0, 3, 1, 4, 2],
  images: [1, 2, 4, 0, 3],
};

/** Indexes of the columns that fit `width`, in their table order. */
function visibleColumns(collection: DockerCollection, all: Array<[string, number]>, width: number): number[] {
  const keep: number[] = [];
  let used = 0;
  for (const c of PRIORITY[collection]) {
    if (keep.length && used + all[c]![1] > width) continue;
    keep.push(c);
    used += all[c]![1];
  }
  return keep.sort((a, b) => a - b);
}

function line(renderer: CliRenderer, theme: Theme, height?: number): TextRenderable {
  return new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "none", flexShrink: 0, ...(height ? { height } : {}) });
}

export function createDockerScreen(): Screen {
  let collection: DockerCollection = "containers";
  const rows = new Map<DockerCollection, Row[]>();
  let row = 0;
  let visible = false;
  let loading = false;
  /** Why the collections are not shown: access off, Docker missing or a failed read. */
  let blocked: { kind: "off" | "missing" | "failed"; message?: string } | undefined;
  let pending: { key: string; verb: Verb; args: string[]; name: string; steps: string[] } | undefined;
  let busy = false;
  let message: { text: string; level: "info" | "ok" | "error" } | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let request = 0;
  let refresh = () => {};
  const current = (): Row | undefined => rows.get(collection)?.[row];

  const load = () => {
    const id = ++request;
    if (!dockerTuiDeps.access()) {
      blocked = { kind: "off" };
      rows.clear();
      refresh();
      return;
    }
    loading = !rows.size;
    refresh();
    void Promise.all(DOCKER_COLLECTIONS.map(async (c) => [c, await dockerTuiDeps.read(c)] as const)).then(
      (read) => {
        if (id !== request) return;
        for (const [c, list] of read) rows.set(c, list);
        setDockerCounts(Object.fromEntries(read.map(([c, list]) => [c, list.length])) as DockerCounts, (rows.get("containers") ?? []).filter((c) => c.state === "running").length);
        blocked = undefined;
        loading = false;
        row = Math.min(row, Math.max(0, (rows.get(collection)?.length ?? 1) - 1));
        if (visible) refresh();
      },
      (e: unknown) => {
        if (id !== request) return;
        loading = false;
        rows.clear();
        const code = e instanceof AppError ? e.code : undefined;
        blocked = code === ExitCode.PERMISSION && (e as Error).message.startsWith("Docker access is off") ? { kind: "off" } : code === ExitCode.NOT_FOUND ? { kind: "missing" } : { kind: "failed", message: e instanceof Error ? e.message : String(e) };
        if (visible) refresh();
      },
    );
  };

  const say = (text: string, level: "info" | "ok" | "error" = "info") => {
    message = { text, level };
    refresh();
  };

  const act = (key: string) => {
    if (busy || blocked || loading) return;
    const verb = KEY_VERB[key]!;
    const kind = KIND[collection];
    if (verb !== "remove" && collection !== "containers") return say(tr("dk.containersOnly"));
    if (!kind) return say(tr("dk.noRemove"));
    const item = current();
    if (!item) return say(tr("dk.empty"));
    const args = ["docker", kind, verb, target(collection, item), ...(verb === "remove" ? ["--yes"] : [])];
    const name = label(collection, item);
    const verbText = tr(`dk.verb.${verb}` as TextKey);
    busy = true;
    if (!(pending && pending.key === key && pending.args.join(" ") === args.join(" "))) {
      // First press: the plan of --dry-run, then wait for the same key.
      pending = undefined;
      say(tr("dk.planning"));
      void dockerTuiDeps.run([...args, "--dry-run", "--json"]).then(({ code, out }) => {
        busy = false;
        if (code !== 0) return say(`✗ ${tr("dk.failed", { verb: verbText, code, message: errorText(out) })}`, "error");
        pending = { key, verb, args, name, steps: planFromEnvelope(out) };
        say(tr("dk.planHint", { key, verb: verbText }));
      });
      return;
    }
    pending = undefined;
    say(tr("dk.running", { verb: verbText, name }));
    void dockerTuiDeps.run([...args, "--json"]).then(({ code, out }) => {
      busy = false;
      if (code === 0) say(`✓ ${tr("dk.done", { verb: verbText, name })}`, "ok");
      else say(`✗ ${tr("dk.failed", { verb: verbText, code, message: errorText(out) })}`, "error");
      load();
    });
  };

  return {
    id: "docker",
    get title() {
      return tr("tab.docker");
    },
    description: "Containers, services, networks, volumes and images of the local Docker, with start, stop, restart and remove",
    get keys() {
      return [
        { key: "Tab", action: tr("dk.collection"), press: "tab" },
        { key: "j/k", action: tr("key.item"), press: "j" },
        { key: "s", action: tr("dk.verb.stop"), press: "s" },
        { key: "S", action: tr("dk.verb.start"), press: "S" },
        { key: "R", action: tr("dk.verb.restart"), press: "R" },
        { key: "x", action: tr("dk.verb.remove"), press: "x" },
        { key: "u", action: tr("key.refresh"), press: "u" },
      ];
    },
    mount: ({ renderer, theme }) => {
      const root = new BoxRenderable(renderer, { flexDirection: "column", flexGrow: 1, gap: 1, paddingTop: 1 });
      const list = panel(renderer, theme, { title: "", flexGrow: 1, active: true });
      const tabs = line(renderer, theme, 1);
      const header = line(renderer, theme, 1);
      const body = new ScrollBoxRenderable(renderer, { flexGrow: 1, minHeight: 0, scrollY: true, scrollX: false, backgroundColor: theme.surface, contentOptions: { flexDirection: "column" } });
      list.add(tabs);
      list.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
      list.add(header);
      list.add(body);
      const detail = panel(renderer, theme, { title: "", height: 9 });
      const detailText = new TextRenderable(renderer, { content: "", fg: theme.text, wrapMode: "word", flexGrow: 1 });
      const status = line(renderer, theme, 1);
      detail.add(new BoxRenderable(renderer, { height: 1, flexShrink: 0 }));
      detail.add(detailText);
      detail.add(status);
      root.add(list);
      root.add(detail);

      const dim = fg(theme.textDim);
      const strong = fg(theme.textStrong);
      refresh = () => {
        if (renderer.isDestroyed) return;
        for (const child of body.getChildren()) body.remove(child);
        const name = tr(`dk.${collection}` as TextKey);
        const colKey = (c: DockerCollection) => (c === "containers" ? "containers" : c === "services" ? "services" : c === "networks" ? "network" : c === "volumes" ? "volumes" : "images");
        const colIcon = icon(colKey(collection));
        list.title = ` ${colIcon || icon("docker")}  Docker · ${name} `;
        const count = (c: DockerCollection) => (rows.has(c) ? ` ${rows.get(c)!.length}` : "");
        const chip = (c: DockerCollection) => {
          const g = icon(colKey(c));
          const text = `${g ? `${g} ` : ""}${tr(`dk.${c}` as TextKey)}${count(c)}`;
          return c === collection ? bold(bg(theme.keyBackground)(fg(theme.keyText)(`[ ${text} ]`))) : fg(theme.textDim)(` ${text} `);
        };
        tabs.content = new StyledText(DOCKER_COLLECTIONS.flatMap((c, i) => (i ? [fg(theme.textDim)("  "), chip(c)] : [chip(c)])) as never);
        tabs.fg = theme.textDim;
        status.content = message ? t`${fg(message.level === "ok" ? theme.ok : message.level === "error" ? theme.error : theme.textStrong)(message.text)}` : "";

        if (blocked) {
          header.content = "";
          detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
          if (blocked.kind === "off") detailText.content = t`${fg(theme.warn)(`! ${tr("dk.off")}`)}\n${dim(tr("dk.offHint"))}`;
          else if (blocked.kind === "missing") detailText.content = t`${fg(theme.warn)(`! ${tr("dk.missing")}`)}\n${dim(tr("dk.missingHint"))} ${fg(theme.accent)(`${manifest.bin} ${manifest.edition} install docker`)}`;
          else detailText.content = t`${fg(theme.error)(`✗ ${tr("dk.failedRead")}`)}\n${dim(blocked.message ?? "")}`;
          return;
        }
        if (loading) {
          header.content = "";
          detailText.content = t`${dim(tr("dk.loading"))}`;
          return;
        }
        // Columns that fit the panel, in the priority order of the collection; the rest leave on narrow terminals.
        const all = columns(collection);
        const shown = visibleColumns(collection, all, renderer.width - 8);
        const cols = shown.map((c) => all[c]!);
        header.content = t`${dim(`  ${cols.map(([title, width]) => cell(title, width)).join("")}`)}`;
        const items = rows.get(collection) ?? [];
        row = Math.min(row, Math.max(0, items.length - 1));
        if (!items.length) {
          const empty = line(renderer, theme, 1);
          empty.content = t`${dim(`  ${tr("dk.empty")}`)}`;
          body.add(empty);
        }
        let selected: TextRenderable | undefined;
        items.forEach((item, i) => {
          const l = line(renderer, theme, 1);
          const active = i === row;
          const values = cells(collection, item);
          // The first column stands out, the state of a container has its symbol and color, the rest is dim.
          const chunks = shown.map((c, n) => {
            const width = all[c]![1];
            if (collection === "containers" && c === 3) {
              const mark = stateMark(theme, String(item.state ?? ""));
              return fg(mark.color)(cell(mark.text, width));
            }
            return n === 0 ? fg(active ? theme.textStrong : theme.text)(cell(values[c] ?? "", width)) : dim(cell(values[c] ?? "", width));
          });
          l.content = new StyledText([fg(theme.accent)(active ? "▶ " : "  "), ...chunks]);
          l.bg = active ? theme.surfaceHigh : theme.surface;
          l.onMouseDown = () => {
            row = i;
            pending = undefined;
            refresh();
          };
          body.add(l);
          if (active) selected = l;
        });
        if (selected) body.scrollChildIntoView(selected);

        if (pending) {
          detail.title = ` ${icon("plan")}  ${tr("dk.plan")} · ${tr(`dk.verb.${pending.verb}` as TextKey)} ${pending.name} `;
          detailText.content = t`${fg(theme.warn)(pending.steps.length ? pending.steps.join("\n") : pending.args.join(" "))}`;
          return;
        }
        const item = current();
        detail.title = ` ${icon("details")}  ${tr("dk.details")} `;
        if (!item) {
          detailText.content = "";
          return;
        }
        // The first fields of the row, as the JSON of the command names them.
        const facts = Object.entries(item)
          .filter(([key]) => !["ports", "tags", "short_id"].includes(key))
          .slice(0, 5)
          .map(([key, value]) => `${fit(key, 14)}${dash(value)}`)
          .join("\n");
        detailText.content = t`${bold(strong(label(collection, item)))}\n${dim(facts)}`;
      };
      refresh();
      return root;
    },
    onEnter: () => {
      visible = true;
      // Each visit opens on the first container, as the Home card promises.
      collection = "containers";
      row = 0;
      pending = undefined;
      message = undefined;
      load();
      if (timer) clearInterval(timer);
      // Like the docker channel of the web: every 5 s while the module is open.
      timer = setInterval(() => {
        if (!busy && !pending) load();
      }, 5000);
      timer.unref?.();
    },
    onLeave: () => {
      visible = false;
      ++request;
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    onKey: (name) => {
      if (name in KEY_VERB) {
        act(name);
        return true;
      }
      // Any other key cancels a plan waiting for confirmation.
      const cancelled = Boolean(pending);
      pending = undefined;
      if (cancelled) message = undefined;
      const total = rows.get(collection)?.length ?? 0;
      if (name === "tab") {
        collection = DOCKER_COLLECTIONS[(DOCKER_COLLECTIONS.indexOf(collection) + 1) % DOCKER_COLLECTIONS.length]!;
        row = 0;
      } else if (name === "j" || name === "down") row = Math.min(row + 1, Math.max(total - 1, 0));
      else if (name === "k" || name === "up") row = Math.max(row - 1, 0);
      else if (name === "u") load();
      else if (!cancelled) return false;
      refresh();
      return true;
    },
  };
}

/** Error message of a failed command: the `error.message` of its JSON envelope, or the last line. */
function errorText(out: string): string {
  const lines = out.trim().split("\n").filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const parsed = JSON.parse(lines[i]!);
      if (parsed?.error?.message) return String(parsed.error.message);
    } catch {
      // Not JSON: keep looking.
    }
  }
  return lines.at(-1) ?? "";
}

export const dockerScreen: Screen = createDockerScreen();
