/**
 * Capture script of one edition in one language, run in its own Bun process.
 *
 *   bun run scripts/screenshot-capture.ts <edition> <folder> <pt-BR|en>
 *
 * Drives the TUI with the fixed machine of `screenshot-fixtures.ts` through
 * the Home, every screen of `availableScreens()` and the states the manuals
 * show (help, filter, plan, confirmation, progress, result, empty, error and
 * the edition picker), then the CLI outputs the guides cite. Each frame is
 * written as `<folder>/<file>.svg`, and `<folder>/frames.json` lists them with
 * the SHA-256 of the SVG. `scripts/screenshots.ts` turns the SVGs into PNGs;
 * `shared/tests/screenshots-fresh.test.ts` compares the hashes with the
 * manifest, without a browser.
 *
 * File names follow `<edition>-<screen>[-<state>].png`, with the Portuguese
 * slugs the manuals already cite. Portuguese frames sit at the top of
 * `docs/images/tui/` and English ones under `docs/images/tui/en/`, with the
 * same names.
 */
import { keyedModules } from "../shared/core/tui/screens/ids.ts";
import { spyOn } from "bun:test";
import { createHash } from "node:crypto";
import { hostname, userInfo } from "node:os";
import { join } from "node:path";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { isEdition, type EditionId } from "../shared/core/app/edition.ts";
import type { Inventory } from "../shared/inventory.ts";
import { prepareMachine } from "./screenshot-fixtures.ts";
import { cliFrame, terminalSvg } from "./screenshot-svg.ts";
import { REFERENCE, type FrameEntry } from "./screenshot-frames.ts";

// Real names of the person running the script: a frame holding one of them fails the capture.
const PRIVATE = [hostname(), userInfo().username, process.env.HOME].filter((value): value is string => Boolean(value) && value!.length > 2);

const [choice, folder, language] = process.argv.slice(2);
if (!isEdition(choice) || !folder || (language !== "pt-BR" && language !== "en")) {
  throw new Error("Usage: screenshot-capture.ts <edition> <folder> <pt-BR|en>");
}
const id: EditionId = choice;
const lang: "pt-BR" | "en" = language;
const dir = join(folder, "home");
mkdirSync(dir, { recursive: true });
const { data, setVirtual, holdVirtual } = await prepareMachine(id, dir);
process.env.SETUPVIBE_LANG = lang;
// The images are the same whoever runs this: with TERM=dumb the TUI trades its symbols for letters.
process.env.TERM = "xterm-256color";

const { edition } = await import("../shared/core/app/edition.ts");
const { readState, writeState, statePath } = await import("../shared/state/store.ts");
const { mountTui } = await import("../shared/core/tui/index.ts");
const { availableScreens } = await import("../shared/core/tui/screens/index.ts");
const { runCli } = await import("../shared/core/cli/index.ts");
const { output } = await import("../shared/core/cli/output.ts");
const { autoPlan } = await import("../shared/auto/plan.ts");
const { resolveAnswers } = await import("../shared/auto/answers.ts");
const { selectItems } = await import("../shared/auto/selection.ts");
const { tr } = await import("../shared/tui/i18n.ts");
const { editionHasBundles } = await import("../shared/tui/bundles.ts");
const { createTestRenderer } = await import("@opentui/core/testing");

const inventory = edition().inventory as Inventory;
const EDITION_NAMES: Record<EditionId, string> = { remote: "Remote", macos: "macOS", windows: "Windows", wsl: "WSL", omarchy: "Omarchy", linux: "Linux", server: "Server" };
const capabilities = edition().capabilities;
const prefix = lang === "en" ? "en/" : "";
const entries: FrameEntry[] = [];
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

function guard(where: string, text: string) {
  for (const value of PRIVATE) if (text.includes(value)) throw new Error(`${where}: the frame shows "${value}" from the real machine.`);
  for (const bad of ["[object Object]", "undefined", "NaN"]) if (text.includes(bad)) throw new Error(`${where}: the frame shows ${bad}.\n${text}`);
}

async function capture(cols: number, rows: number, script: (ui: Driver) => Promise<void>, initialTab?: string) {
  const setup = await createTestRenderer({ width: cols, height: rows });
  const closed = mountTui(setup.renderer, initialTab ? { initialTab } : {});
  // The frame can only be read after its output ends; on a loaded machine that comes later than renderOnce.
  const render = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(2); await setup.renderOnce(); } await setup.renderer.idle(); };
  const ui: Driver = {
    frame: () => setup.captureCharFrame(),
    render,
    async key(name, times = 1) {
      for (let i = 0; i < times; i++) {
        if (name === "E") setup.mockInput.pressKey("e", { shift: true });
        else setup.mockInput.pressKey(name);
        // A lone Escape is told apart from an escape sequence after a short wait of the input parser.
        if (name === "ESCAPE") await Bun.sleep(60);
        await render();
      }
    },
    async type(text) { await setup.mockInput.typeText(text); await render(); },
    async wait(check, what) {
      for (let i = 0; i < 100; i++) {
        // On a busy machine a frame can still be going out (OutputBusy): it is read on the next turn.
        try {
          if (check(setup.captureCharFrame())) return;
        } catch (e) {
          if (!/OutputBusy/.test(String(e))) throw e;
        }
        await Bun.sleep(10);
        await render();
      }
      throw new Error(`${id}/${lang}: waiting for ${what}:\n${setup.captureCharFrame()}`);
    },
    save(slug, screen, state, required) {
      const text = setup.captureCharFrame();
      const where = `${id}/${lang}/${slug}`;
      for (const marker of [required].flat()) if (!text.includes(marker)) throw new Error(`${where}: frame without "${marker}":\n${text}`);
      guard(where, text);
      const file = `${prefix}${id}-${slug}`;
      const title = `SetupVibe ${EDITION_NAMES[id]} · ${screenTitle(screen, state)} · ${cols}×${rows}`;
      const svg = terminalSvg(setup.captureSpans(), title);
      writeFileSync(join(folder!, file.replace("/", "__") + ".svg"), svg);
      entries.push({ file: file + ".png", edition: id, screen, state, lang, cols, rows, hash: sha(svg) });
    },
  };
  try {
    await render();
    await script(ui);
  } finally {
    setup.renderer.destroy();
    await closed;
  }
}

interface Driver {
  frame(): string;
  render(): Promise<void>;
  key(name: string, times?: number): Promise<void>;
  type(text: string): Promise<void>;
  wait(check: (frame: string) => boolean, what: string): Promise<void>;
  save(slug: string, screen: string, state: string, required: string | string[]): void;
}

/** Window title of the image: the screen title in the frame language, then the state. */
function screenTitle(screen: string, state: string): string {
  const en = lang === "en";
  const names: Record<string, [string, string]> = {
    overview: ["Início", "Home"], picker: ["Escolha de edição", "Edition picker"], inventory: ["Inventário", "Inventory"],
    user: ["Usuários", "Users"], doctor: ["Doctor", "Doctor"], logs: ["Logs", "Logs"], tailscale: ["Tailscale", "Tailscale"],
    machine: ["Máquina", "Machine"], about: ["Sobre", "About"], wsl: ["WSL", "WSL"], qemu: ["QEMU", "QEMU"],
    docker: ["Docker", "Docker"], migrate: ["Migração", "Migration"], ansible: ["Ansible", "Ansible"],
  };
  const states: Record<string, [string, string]> = {
    help: ["ajuda", "help"], filter: ["filtro", "filter"], plan: ["plano", "plan"], confirm: ["confirmação", "confirmation"],
    progress: ["em andamento", "in progress"], result: ["resultado", "result"], empty: ["vazio", "empty"], error: ["erro", "error"],
    actions: ["ações", "actions"], details: ["ficha", "details"], create: ["criar", "create"], shell: ["shell", "shell"],
    security: ["segurança", "security"], marked: ["marcado", "marked"], narrow: ["80×24", "80×24"],
    off: ["acesso desligado", "access off"], bundles: ["pacotes", "bundles"],
    galaxy: ["Galaxy", "Galaxy"], modules: ["módulos", "modules"], lint: ["conferência", "check"], fix: ["correção", "correction"], templates: ["modelos", "templates"],
  };
  const name = names[screen]?.[en ? 1 : 0] ?? screen;
  const extra = states[state]?.[en ? 1 : 0];
  return extra ? `${name} · ${extra}` : name;
}

/** Number key of a screen in this edition. */
function numberOf(screenId: string): string {
  // The same digits the TUI answers to: the tenth module is "0" and Proxmox has no digit where there are eleven (spec 0090).
  const index = keyedModules(availableScreens()).findIndex(screen => screen.id === screenId);
  if (index < 0 || index > 9) throw new Error(`${id}: screen ${screenId} has no digit key.`);
  return index === 9 ? "0" : String(index + 1);
}

/** Opens a module from anywhere: back to the Home first, so every module mounts fresh. */
async function open(ui: Driver, screenId: string) {
  if (!ui.frame().split("\n")[0]!.includes(tr("tab.overview"))) await ui.key("ESCAPE");
  await ui.key(numberOf(screenId));
}

/** Inventory: the bundles (spec 0051), categories, the status filter, marking, the help and the install flow with a fake subprocess. */
async function inventoryFlow(ui: Driver) {
  await open(ui, "inventory");
  // Where the edition has install kits (renamed from Bundles/Pacotes in spec 0058) the Inventory opens on them; `v` goes to the categories and tools.
  if (editionHasBundles()) {
    ui.save("inventario-pacotes", "inventory", "bundles", "Kits");
    await ui.key("v");
  }
  const categories = inventory.categories.filter(c => inventory.items.some(item => item.category === c.id));
  let index = 0;
  const go = async (name: string) => {
    const target = categories.findIndex(c => c.id === name);
    if (target < 0) return false;
    while (index !== target) { await ui.key("l"); index = (index + 1) % categories.length; }
    return true;
  };
  ui.save("inventario-categorias", "inventory", "main", tr("tab.inventory"));
  if (await go("shell")) ui.save("shell", "inventory", "shell", "Shell");
  if (capabilities.includes("security") && await go("security")) ui.save("seguranca", "inventory", "security", lang === "en" ? "Security" : "Segurança");
  // The first category with an item to install carries the install flow.
  const selected = new Set(readState<{ items: { id: string }[] }>("selection.json", { items: [] }).items.map(item => item.id));
  const target = ["languages", "network", "shell", "system", ...categories.map(c => c.id)].find(name =>
    inventory.items.some(item => item.category === name && !item.initOnly && !selected.has(item.id) && item.install && Object.keys(item.install).length));
  if (!target || !await go(target)) throw new Error(`${id}: no category with an item to install.`);
  await ui.key("f");
  await ui.key("s");
  ui.save("inventario-filtro", "inventory", "filter", tr("tab.inventory"));
  await ui.key(" ");
  ui.save("inventario", "inventory", "marked", lang === "en" ? "marked" : "marcado");
  await ui.key("?");
  ui.save("ajuda", "inventory", "help", tr("help.title"));
  await ui.key("?");

  // The TUI runs `setupvibe <edition> install --json`; only that subprocess is replaced, nothing is installed.
  let finish: (() => void) | undefined;
  const log = statePath("logs", "2026-06-15T10-15-00-000Z-install.log");
  let stepIds: string[] = [];
  let installed: string[] = [];
  const event = (item: string) => JSON.stringify({ time: "2026-06-15T10:15:01Z", item, action: "install", status: "ok" });
  const system = (edition().inventory as Inventory).systems[0]!;
  const headless = id === "server" || id === "remote";
  const spawn = spyOn(Bun, "spawn").mockImplementation(((argv: string[]) => {
    const pos = argv.indexOf("install");
    if (pos < 0 || !argv.includes("--json")) throw new Error("Unexpected subprocess: " + argv.join(" "));
    const ids = argv.slice(pos + 1).filter(s => !s.startsWith("--"));
    let steps: { id: string; description: string }[];
    try {
      steps = autoPlan({ edition: id, inventory, system, arch: "x64", variant: headless ? "remote-headless" : "local",
        user: "ana", userHasKey: true, home: "/home/ana", initDone: true, memoryGb: 8, shell: false, createdNopasswd: false,
        answers: resolveAnswers({}, {}), selection: selectItems({ inventory, system, headless, ids }) }).steps;
    } catch {
      steps = ids.map(item => ({ id: item, description: `Install ${item}` }));
    }
    if (!steps.length) steps = ids.map(item => ({ id: item, description: `Install ${item}` }));
    stepIds = steps.map(step => step.id);
    installed = ids;
    const preview = argv.includes("--dry-run");
    const exited = preview ? Promise.resolve(0) : new Promise<number>(resolve => { finish = () => resolve(0); });
    if (!preview) writeFileSync(log, event(stepIds[0]!) + "\n");
    return { stdout: new Response(JSON.stringify({ data: { steps: steps.map(({ id, description }) => ({ id, description })) } })).body, exited };
  }) as typeof Bun.spawn);
  try {
    await ui.key("i");
    await ui.wait(frame => frame.includes(tr("inv.plan")), "the install plan");
    ui.save("plano", "inventory", "plan", tr("inv.plan"));
    await ui.key("i");
    // The first step comes from the log the TUI polls: a fixed wait would miss it on a loaded machine.
    await ui.wait(frame => frame.includes(tr("inv.progressRunning")) && frame.includes(`${stepIds[0]} · install`), "the first step of the install");
    ui.save("progresso", "inventory", "progress", tr("inv.progressRunning"));
    writeFileSync(log, stepIds.map(event).join("\n") + "\n");
    if (!finish) throw new Error("The TUI did not confirm the plan.");
    const previous = readState<{ items: { id: string; version: string }[] }>("selection.json", { items: [] });
    const added = inventory.items.filter(item => installed.includes(item.id)).map(({ id, version }) => ({ id, version }));
    writeState("selection.json", { items: [...previous.items.filter(item => !installed.includes(item.id)), ...added] });
    finish();
    await ui.wait(frame => frame.includes(tr("inv.progressDone")), "the install result");
    ui.save("resultado", "inventory", "result", tr("inv.progressDone"));
  } finally { spawn.mockRestore(); }
}

/** Users: list, account details and the create dialog. */
async function usersFlow(ui: Driver) {
  await open(ui, "user");
  ui.save("usuarios", "user", "main", "deploy");
  await ui.key("RETURN");
  ui.save("ficha", "user", "details", "/home/ana");
  await ui.key("ESCAPE");
  await ui.key("n");
  ui.save("criar-usuario", "user", "create", lang === "en" ? "Create user" : "Criar usuário");
  await ui.key("ESCAPE");
}

/** `wsl` or `qemu`: list, filter, actions, plan, confirmation, progress, result, form, empty and error. */
async function virtualFlow(ui: Driver, provider: "wsl" | "qemu") {
  const wsl = provider === "wsl";
  const first = wsl ? "Debian-A" : "dev";
  const second = wsl ? "Debian-B" : "lab";
  const confirm = lang === "en" ? "y" : "s";
  setVirtual("ready");
  await open(ui, provider);
  await ui.wait(frame => frame.includes(second), "the instance list");
  ui.save(provider, provider, "main", [first, second]);
  await ui.key("?");
  ui.save(`${provider}-ajuda`, provider, "help", tr("help.title"));
  await ui.key("?");
  // The stopped instance carries the actions.
  await ui.key("ARROW_DOWN");
  await ui.key("TAB");
  ui.save(`${provider}-acoes`, provider, "actions", second);
  const { virtualActions } = await import("../shared/tui/virtual-actions.ts");
  const actions = virtualActions(provider, second);
  const move = async (action: string) => {
    const index = actions.findIndex(item => item.id === action);
    if (index < 0) throw new Error(`${provider}: no action ${action}.`);
    await ui.key("ARROW_UP", actions.length);
    await ui.key("ARROW_DOWN", index);
  };
  // The first action with a real --dry-run preview shows the plan, then runs held to show the progress.
  const previewed = actions.find(action => action.dryRun && !action.fields?.length && !action.warning && !action.interactive)
    ?? actions.find(action => action.dryRun && !action.fields?.length && !action.interactive);
  if (!previewed) throw new Error(`${provider}: no action with a preview.`);
  await move(previewed.id);
  await ui.key("RETURN");
  await ui.wait(frame => frame.includes("1. "), "the plan of " + previewed.id);
  ui.save(`${provider}-plano`, provider, "plan", "1. ");
  const release = holdVirtual();
  await ui.key(confirm);
  await ui.wait(frame => frame.includes(tr("vm.progress")), "the progress of " + previewed.id);
  ui.save(`${provider}-progresso`, provider, "progress", tr("vm.progress"));
  release();
  await ui.wait(frame => frame.includes("✓ " + previewed.title), "the result of " + previewed.id);
  ui.save(`${provider}-resultado`, provider, "result", "✓ " + previewed.title);
  await ui.key("RETURN");
  // Removal asks for the name: the plan shows the destructive warning and --confirm.
  await ui.key("TAB");
  await move("remove");
  await ui.key("RETURN");
  await ui.wait(frame => frame.includes("--confirm"), "the removal confirmation");
  ui.save(`${provider}-confirmacao`, provider, "confirm", "--confirm");
  await ui.key("ESCAPE");
  if (!wsl) {
    await move("create");
    await ui.key("RETURN");
    await ui.wait(frame => /1\D{1,6}5/.test(frame), "the create form");
    await ui.type("lab2");
    ui.save("qemu-criar", provider, "create", "lab2");
    await ui.key("ESCAPE");
  }
  setVirtual("empty");
  await open(ui, provider);
  await ui.wait(frame => frame.includes(tr(`vm.empty.${provider}`)), "the empty list");
  ui.save(`${provider}-vazio`, provider, "empty", tr(`vm.empty.${provider}`));
  setVirtual("denied");
  await open(ui, provider);
  await ui.wait(frame => frame.includes(tr("vm.e.permission")), "the permission error");
  ui.save(`${provider}-erro`, provider, "error", tr("vm.e.permission"));
  // The name filter is kept between visits, so it comes last.
  setVirtual("ready");
  await open(ui, provider);
  await ui.wait(frame => frame.includes(second), "the instance list again");
  await ui.key("/");
  await ui.type(second);
  await ui.key("RETURN");
  await ui.wait(frame => frame.includes("1/2"), "the filtered list");
  ui.save(`${provider}-filtro`, provider, "filter", "1/2");
}

/**
 * Docker (spec 0034): the containers, the plan of a stop and the warning with the access off, from fixed collections.
 * Spec 0114 adds the Swarm nodes, the plan of a drain with the typed name and the form of a new secret.
 * Spec 0115 adds the log history: the sources and the lines of a day filtered by text and output.
 */
async function dockerFlow(ui: Driver) {
  const { dockerTuiDeps } = await import("../shared/tui/docker.ts");
  const saved = { ...dockerTuiDeps };
  const collections: Record<string, unknown[]> = {
    containers: [
      { id: "a1b2c3d4e5f6a7b8c9d0", short_id: "a1b2c3d4e5f6", name: "web-1", image: "nginx:1.27", state: "running", status: "Up 2 hours", ports: [{ ip: "0.0.0.0", private: 80, public: 8080, type: "tcp" }], cpu_percent: 1.5, mem_bytes: 52_428_800, created: "2026-06-01T10:00:00.000Z" },
      { id: "b2c3d4e5f6a7b8c9d0e1", short_id: "b2c3d4e5f6a7", name: "api-1", image: "node:24-alpine", state: "running", status: "Up 2 hours", ports: [{ ip: "0.0.0.0", private: 3000, public: 3000, type: "tcp" }], cpu_percent: 0.4, mem_bytes: 94_371_840, created: "2026-06-01T10:00:00.000Z" },
      { id: "f6e5d4c3b2a1f6e5d4c3", short_id: "f6e5d4c3b2a1", name: "db-1", image: "postgres:17", state: "exited", status: "Exited (0) 3 days ago", ports: [], cpu_percent: null, mem_bytes: null, created: "2026-05-20T10:00:00.000Z" },
    ],
    services: [], stacks: [], networks: [{ id: "net0000000000aa", name: "bridge", driver: "bridge", scope: "local", containers: 2 }],
    volumes: [{ name: "pgdata", driver: "local", mountpoint: "/var/lib/docker/volumes/pgdata/_data", size_bytes: 268_435_456, size_measured_at: "2026-06-15T09:00:00.000Z" }],
    images: [{ id: "sha256:img1", tags: ["nginx:1.27"], size_bytes: 190_000_000, created: "2026-05-01T10:00:00.000Z", in_use: 1 }],
  };
  dockerTuiDeps.access = () => true;
  dockerTuiDeps.read = async (collection) => collections[collection] as never;
  const node = (n: number, role: string, availability: string, state: string, extra: Record<string, unknown> = {}) => ({ id: `n${n}${"x".repeat(24)}`, short_id: `n${n}xxxxxxxxxxx`, hostname: `vps-${n}`, role, availability, state, engine_version: "29.7.2", addr: `10.0.0.${n}`, leader: false, reachability: role === "manager" ? "reachable" : null, local: false, version: 10 + n, labels: {}, ...extra });
  const nodes = [node(1, "manager", "active", "ready", { leader: true, local: true, labels: { zone: "sp" } }), node(2, "worker", "active", "ready"), node(3, "worker", "drain", "down", { engine_version: "29.6.0" })];
  const summary = { total_nodes: 3, active_nodes: 2, managers: 1, reachable_managers: 1, quorum_needed: 1, has_quorum: true };
  dockerTuiDeps.readSwarm = async (collection) => ({ available: true, state: "manager", managers: ["10.0.0.1:2377"], rows: (collection === "nodes" ? nodes : collection === "secrets" ? [{ id: "s1".padEnd(25, "a"), short_id: "s1aaaaaaaaaa", name: "db_password", labels: {}, created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z", version: 3, services_count: 1 }] : []) as never, summary: collection === "nodes" ? summary : undefined });
  const ok = (data: unknown) => ({ code: 0, out: JSON.stringify({ ok: true, data }) });
  // Log history of spec 0115: two sources, the days of one and the lines of a day.
  const warning = "Saved container and service logs may contain sensitive data (tokens, passwords, personal data). Files are stored locally with 0600 permissions.";
  const source = (over: Record<string, unknown>) => ({ id: 1, kind: "service", source_key: "app_web", target_id: "svcweb", enabled: true, retention_days: 7, cursor_ts: "2026-06-15T10:00:05.000000000Z", last_collected_at: "2026-06-15T10:00:10.000Z", last_error: null, total_lines: 1840, total_bytes: 3_250_000, days_count: 3, created_at: "2026-06-13T08:00:00.000Z", updated_at: "2026-06-15T10:00:10.000Z", ...over });
  const historySources = [source({}), source({ id: 2, kind: "container", source_key: "api-1", target_id: "b2c3d4e5f6a7", enabled: false, retention_days: 14, total_lines: 420, total_bytes: 610_000, days_count: 2 })];
  const historyLines = [
    { ts: "2026-06-15T10:00:01.000000000Z", stream: "stderr", line: "ERROR database timeout after 5000 ms", task: "app_web.2", node: "vps-2" },
    { ts: "2026-06-15T10:02:40.000000000Z", stream: "stderr", line: "ERROR payment refused: card expired", task: "app_web.1", node: "vps-1" },
    { ts: "2026-06-15T10:04:12.000000000Z", stream: "stderr", line: "ERROR retry 3 of 3 for order 1042", task: "app_web.2", node: "vps-2" },
  ];
  dockerTuiDeps.run = async (args) => {
    if (args[1] === "logs" && args[3] === "sources") return ok({ sources: historySources, total_bytes: 3_860_000, max_bytes: 500 * 1024 * 1024, max_mb: 500, sensitive_data_warning: warning });
    if (args[1] === "logs" && args[3] === "show") return ok({ source: historySources.find((s) => s.source_key === args[5]), days: ["2026-06-13", "2026-06-14", "2026-06-15"].map((day, i) => ({ day, file_rel: day, line_count: 600 + i * 20, size_bytes: 1_080_000 + i * 5000, first_ts: day + "T00:00:02.000Z", last_ts: day + "T23:59:40.000Z", updated_at: day + "T23:59:40.000Z" })), gaps: [{ id: 1, from_ts: "2026-06-14T03:00:00.000Z", to_ts: "2026-06-14T03:20:00.000Z", reason: "engine_log_rotated", recorded_at: "2026-06-14T03:21:00.000Z" }], max_bytes: 500 * 1024 * 1024, max_mb: 500, sensitive_data_warning: warning });
    if (args[1] === "logs" && args[3] === "read") return ok({ kind: args[4], source_key: args[5], entries: historyLines.filter((l) => !args.includes("--stream") || l.stream === args[args.indexOf("--stream") + 1]), next_cursor: null, gaps: [], corrupt_lines: 0, sensitive_data_warning: warning });
    if (args[1] === "node" && args[2] === "show") return ok({ node: nodes.find((n) => n.id === args[3]), tasks: args[3] === nodes[1]!.id ? [{ service: "app_api", replica: "app_api.1", state: "running", image: "node:24-alpine" }, { service: "app_web", replica: "app_web.2", state: "running", image: "nginx:1.27" }] : [] });
    if (args[1] === "node" && args[2] === "availability") return ok({ dryRun: true, hostname: "vps-2", from: "active", to: "drain", version: 12, tasks_to_evict: [{ replica: "app_api.1" }, { replica: "app_web.2" }], warnings: [], requires_confirm_name: true, steps: [] });
    return ok({ dryRun: true, steps: [{ id: "docker", description: (lang === "en" ? "Stop container " : "Parar o container ") + "web-1 (a1b2c3d4e5f6)" }] });
  };
  try {
    await open(ui, "docker");
    await ui.wait(frame => frame.includes("db-1"), "the container list");
    ui.save("docker", "docker", "main", ["web-1", "nginx:1.27"]);
    await ui.key("s");
    await ui.wait(frame => frame.includes(tr("dk.plan")), "the stop plan");
    ui.save("docker-plano", "docker", "plan", tr("dk.plan"));
    await ui.key("k");
    // The Swarm collections come after Images: Nodes, then the plan of a drain, then a new secret.
    for (let i = 0; i < 6; i++) await ui.key("TAB");
    await ui.wait(frame => frame.includes("vps-3"), "the Swarm nodes");
    ui.save("docker-nos", "docker", "nodes", ["vps-1", tr("dks.sum.managers")]);
    await ui.key("j");
    await ui.key("a");
    await ui.key("ARROW_RIGHT");
    await ui.key("ARROW_RIGHT");
    await ui.key("RETURN");
    await ui.wait(frame => frame.includes("vps-2 drain"), "the drain plan");
    ui.save("docker-esvaziar", "docker", "drain", "vps-2 drain");
    await ui.key("ESCAPE");
    await ui.key("TAB");
    await ui.wait(frame => frame.includes("db_password"), "the secrets");
    await ui.key("n");
    await ui.wait(frame => frame.includes(tr("dks.f.secret")), "the secret form");
    await ui.type("api_key");
    await ui.key("TAB");
    await ui.type("s3nh4-do-exemplo");
    ui.save("docker-segredo", "docker", "secret", tr("dks.f.secret"));
    await ui.key("ESCAPE");
    // H opens the log history; Enter opens the source, then its last day, filtered by text and output.
    await ui.key("H");
    await ui.wait(frame => frame.includes("api-1") && frame.includes("2026-06-15"), "the log history");
    ui.save("docker-historico", "docker", "history", tr("dkh.title"));
    await ui.key("RETURN");
    await ui.wait(frame => frame.includes("2026-06-14"), "the days of app_web");
    await ui.key("j");
    await ui.key("j");
    await ui.key("RETURN");
    await ui.wait(frame => frame.includes("ERROR payment refused"), "the lines of the day");
    await ui.key("/");
    await ui.type("error");
    await ui.key("RETURN");
    await ui.key("s");
    await ui.key("s");
    await ui.wait(frame => frame.includes("stderr") && frame.includes("ERROR retry"), "the filtered lines");
    ui.save("docker-historico-dia", "docker", "history-day", "ERROR payment refused");
    await ui.key("ESCAPE");
    await ui.key("ESCAPE");
    await ui.key("ESCAPE");
    dockerTuiDeps.access = () => false;
    await open(ui, "docker");
    await ui.wait(frame => frame.includes(tr("dk.off")), "the access warning");
    ui.save("docker-desligado", "docker", "off", tr("dk.off"));
  } finally {
    Object.assign(dockerTuiDeps, saved);
  }
}

/**
 * Migration (spec 0048): the screen with a SetupVibe 1 planted in a folder of
 * its own (fixtures/v1-home.ts), the plan and the result, with the command
 * replaced. The machine of the other frames keeps no SetupVibe 1, so the
 * Home frames do not change; the key M opens the screen once the SetupVibe 1
 * of the folder is the one read.
 */
async function migrateFlow(ui: Driver) {
  const { v1Home, insideHome } = await import("../shared/tests/fixtures/v1-home.ts");
  const { migrationDeps, resetMigrationCache } = await import("../shared/legacy/migration.ts");
  const { migrateTuiDeps } = await import("../shared/tui/migrate.ts");
  const { existsSync } = await import("node:fs");
  const v1 = v1Home({ home: join(folder!, "v1-home") });
  const saved = { home: migrationDeps.home, exists: migrationDeps.exists, run: migrateTuiDeps.run };
  migrationDeps.home = () => v1.home;
  migrationDeps.exists = insideHome(v1.home, existsSync);
  resetMigrationCache();
  const steps = [
    "Move ~/.zshrc from SetupVibe 1 to the SetupVibe 2 block, keeping your lines in ~/.zshrc.local",
    "Move ~/.tmux.conf from SetupVibe 1 to the SetupVibe 2 block, keeping your lines in ~/.tmux.conf.local",
    "Keep ssh_copy_id as a shortcut to setupvibe ssh copy-id, with the same options",
    "Write the SetupVibe block to ~/.zshrc",
  ];
  migrateTuiDeps.run = async (args) => {
    if (args.includes("--dry-run")) return { code: 0, out: JSON.stringify({ ok: true, data: { dryRun: true, steps: steps.map((description, i) => ({ id: "step-" + i, description })) } }) };
    const logs = statePath("logs");
    mkdirSync(logs, { recursive: true });
    const line = (item: string) => JSON.stringify({ time: "2026-06-15T10:20:00.000Z", item, action: "migrate", status: "ok", durationMs: 12 });
    writeFileSync(join(logs, "2026-06-15T10-20-00-000Z-migrate.log"), ["migrate-zshrc", "migrate-tmux", "migrate-ssh-copy-id", "shell-block"].map(line).join("\n") + "\n");
    return { code: 0, out: JSON.stringify({ ok: true, data: {} }) };
  };
  try {
    if (!ui.frame().split("\n")[0]!.includes(tr("tab.overview"))) await ui.key("ESCAPE");
    // The key M opens the screen while the migration is possible, as the person does.
    await ui.key("M");
    await ui.wait(frame => frame.includes("Keep ssh_copy_id as a shortcut"), "the migration plan");
    ui.save("migracao", "migrate", "main", [tr("mig.found"), tr("mig.changes")]);
    await ui.key("m");
    await ui.key("m");
    await ui.wait(frame => frame.includes(tr("mig.done", { log: "2026-06-15T10-20-00-000Z-migrate.log" })), "the migration result");
    ui.save("migracao-resultado", "migrate", "result", "migrate.log");
  } finally {
    Object.assign(migrationDeps, { home: saved.home, exists: saved.exists });
    migrateTuiDeps.run = saved.run;
    resetMigrationCache();
    // The run log of the frame leaves, so the Logs frames after it stay the same.
    rmSync(join(statePath("logs"), "2026-06-15T10-20-00-000Z-migrate.log"), { force: true });
    v1.remove();
    await ui.key("ESCAPE");
  }
}

/**
 * Ansible (spec 0113): Galaxy, modules, check, correction and templates, over
 * the project of the test lab in a folder of its own. No program of Ansible
 * runs: the answers are the recorded ones of the tests.
 */
async function ansibleFlow() {
  const { Lab, fixture } = await import("../shared/tests/fixtures/ansible/harness.ts");
  const { ansibleTuiDeps } = await import("../shared/tui/ansible-data.ts");
  const { showTemplate } = await import("../shared/ansible/templates.ts");
  const { homedir } = await import("../shared/system/home.ts");
  const home = join(folder!, "ansible-home");
  mkdirSync(home, { recursive: true });
  const lab = new Lab(home);
  // The paths of the frames start at the home folder of the lab, so they are the same in every run.
  const mocked = homedir as unknown as ReturnType<typeof spyOn>;
  const saved = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  const before = homedir();
  try {
    mocked.mockReturnValue(lab.home as never);
    process.env.HOME = process.env.USERPROFILE = lab.home;
    await lab.registered();
    lab.write("infra/requirements.yml", "collections:\n  - name: ansible.posix\n    version: 2.1.0\n  - community.docker\n");
    lab.write("infra/playbooks/a.yml", "- name: Web\n  hosts: all\n  tasks:\n    - name: Update\n      ansible.builtin.apt:\n        update_cache: yes\n");
    lab.write("infra/playbooks/b.yml", "- name: Containers\n  hosts: all\n  tasks: []\n");
    const root = ".ansible/collections/ansible_collections";
    lab.write(`${root}/ansible/posix/MANIFEST.json`, JSON.stringify({ collection_info: { namespace: "ansible", name: "posix", version: "2.1.0" } }));
    lab.write(`${root}/ansible.posix-2.1.0.info/GALAXY.yml`, "name: ansible.posix\nserver: https://galaxy.ansible.com/api/\nversion: 2.1.0\n");
    const base = lab.deps({ now: () => new Date("2026-06-15T10:15:00.000Z"), env: { HOME: lab.home, PATH: "/usr/bin" } });
    Object.assign(ansibleTuiDeps, base, {
      exec: async (call: Parameters<NonNullable<typeof base.exec>>[0]) => {
        const said = (stdout: string, code = 0) => ({ code, stdout, stderr: "" });
        const program = call.argv[0]!.split("/").at(-1);
        const last = call.argv.at(-1)!;
        if (program === "git") return said("", 1);
        if (program === "ansible-galaxy") return said(call.argv[1] === "collection" ? JSON.stringify({ [lab.path(root)]: { "ansible.posix": { version: "2.1.0" } } }) : `# ${lab.path("infra/roles")}\n`);
        if (program === "ansible-doc") {
          if (!call.argv.includes("--list") && !call.argv.includes("-l")) return said(fixture("doc-user.json"));
          return said(last.startsWith("ansible.builtin") ? fixture("doc-list-builtin.json") : last.startsWith("ansible.posix") ? fixture("doc-list-posix.json") : "{}");
        }
        if (program === "ansible-lint") {
          const file = join(call.cwd, "playbooks/a.yml");
          if (call.argv.some(one => one.startsWith("--fix"))) writeFileSync(file, readFileSync(file, "utf8").replace(": yes", ": true"));
          return readFileSync(file, "utf8").includes(": yes") ? said(fixture("lint-findings.json").replaceAll("nada.falta", "community.docker"), 2) : said(fixture("lint-clean.json"));
        }
        return base.exec!(call);
      },
    });
    await capture(REFERENCE.cols, REFERENCE.rows, async ui => {
      const part = async (which: "galaxy" | "modules" | "lint" | "templates") => {
        for (let i = 0; i < 10 && !ui.frame().includes(`◉ ${tr(`ans.t.part.${which}`)}`); i++) await ui.key("ARROW_RIGHT");
        await ui.wait(frame => frame.includes(`◉ ${tr(`ans.t.part.${which}`)}`) && !frame.includes(tr("ans.t.reading")), `the part ${which}`);
      };
      await ui.wait(frame => frame.includes("infra"), "the projects");
      await ui.key("RETURN");
      await part("galaxy");
      ui.save("ansible-galaxy", "ansible", "galaxy", "community.docker");
      await part("modules");
      await ui.key("/");
      await ui.type("user");
      await ui.key("RETURN");
      await ui.wait(frame => /▌ ansible\.builtin\.user/.test(frame), "the module that was searched");
      await ui.key("RETURN");
      await ui.wait(frame => frame.includes(tr("ans.t.mo.required")), "the documentation of the module");
      ui.save("ansible-modulos", "ansible", "modules", "ansible.builtin.user");
      await part("lint");
      await ui.key("v");
      await ui.wait(frame => frame.includes("name[missing]"), "the check");
      ui.save("ansible-conferencia", "ansible", "lint", "name[missing]");
      await ui.key("f");
      await ui.key("RETURN");
      await ui.wait(frame => frame.includes(tr("ans.t.planHead")), "the plan of the correction");
      ui.save("ansible-correcao", "ansible", "fix", "update_cache");
      await ui.key("ESCAPE");
      await part("templates");
      await ui.wait(frame => frame.includes(showTemplate("vps-setup").title[lang]), "the templates");
      ui.save("ansible-modelos", "ansible", "templates", showTemplate("vps-setup").title[lang]);
    }, "ansible");
  } finally {
    for (const name of Object.keys(ansibleTuiDeps)) delete (ansibleTuiDeps as Record<string, unknown>)[name];
    lab.close();
    mocked.mockReturnValue(before as never);
    Object.assign(process.env, saved);
  }
}

await capture(REFERENCE.cols, REFERENCE.rows, async ui => {
  ui.save("inicio", "overview", "main", "oficina-" + id);
  await ui.key("?");
  ui.save("inicio-ajuda", "overview", "help", tr("help.title"));
  await ui.key("?");
  await ui.key("E");
  ui.save("edicao", "picker", "main", id);
  await ui.key("ESCAPE");
  // The WSL edition has no Inventory, User or Doctor screen (spec 0027).
  const has = (screen: string) => availableScreens().some(s => s.id === screen);
  if (has("inventory")) await inventoryFlow(ui);
  if (has("user")) await usersFlow(ui);
  for (const [screen, slug, marker] of [
    ["doctor", "doctor", "setupvibe"], ["logs", "logs", "install"], ["tailscale", "tailscale", "100.64.0."],
    ["machine", "maquina", "oficina-"], ["about", "sobre", "setupvibe"],
  ] as const) {
    if (!has(screen)) continue;
    await open(ui, screen);
    ui.save(slug, screen, "main", marker);
  }
  if (availableScreens().some(screen => screen.id === "wsl")) await virtualFlow(ui, "wsl");
  if (availableScreens().some(screen => screen.id === "qemu")) await virtualFlow(ui, "qemu");
  if (has("docker")) await dockerFlow(ui);
  if (capabilities.includes("migrate")) await migrateFlow(ui);
});
/**
 * Proxmox resource pools, guest tags and bulk actions (spec 0108): captures
 * the groups screen (pools + members), a bulk start plan and its result over
 * an injected fake transport without touching any real server or vault.
 */
async function proxmoxGroupsFlow() {
  const { addConnection } = await import("../shared/proxmox/connections.ts");
  const { openServiceDb } = await import("../shared/service/db.ts");
  const { proxmoxTuiDeps } = await import("../shared/tui/proxmox-data.ts");
  const { GROUPS_KEYS } = await import("../shared/tui/proxmox-groups.ts");
  const { HOME_VARIABLE, MASTER_KEY_VARIABLE } = await import("../shared/core/config/paths.ts");

  const home = join(folder!, "proxmox-groups-home");
  mkdirSync(home, { recursive: true });
  const saved = { [HOME_VARIABLE]: process.env[HOME_VARIABLE], [MASTER_KEY_VARIABLE]: process.env[MASTER_KEY_VARIABLE] };
  process.env[HOME_VARIABLE] = home;
  delete process.env[MASTER_KEY_VARIABLE];

  const GB = 1024 ** 3;
  const db = openServiceDb({ path: join(home, "service.db") });
  const guests: Array<Record<string, any>> = [
    { vmid: 100, type: "qemu", node: "pve1", name: "web-01", status: "running", pool: "producao", tags: "web;prod", cpu: 0.2, maxcpu: 2, mem: 2 * GB, maxmem: 4 * GB, disk: 10 * GB, maxdisk: 32 * GB, uptime: 3600 },
    { vmid: 101, type: "lxc", node: "pve1", name: "cache-01", status: "stopped", pool: "producao", tags: "web", cpu: 0, maxcpu: 1, mem: 0, maxmem: GB, disk: 2 * GB, maxdisk: 8 * GB, uptime: 0 },
    { vmid: 102, type: "qemu", node: "pve2", name: "db-01", status: "stopped", pool: null, tags: "db", cpu: 0, maxcpu: 4, mem: 0, maxmem: 8 * GB, disk: 20 * GB, maxdisk: 64 * GB, uptime: 0 },
  ];
  const storages = [
    { id: "storage/pve1/local-lvm", type: "storage", node: "pve1", storage: "local-lvm", plugintype: "lvmthin", content: "images,rootdir", shared: 0, status: "available", pool: "producao", disk: 100 * GB, maxdisk: 400 * GB },
  ];
  const fetchMock = async (url: string, init: { method: string; body?: string }) => {
    const at = new URL(url);
    const path = decodeURIComponent(at.pathname.replace("/api2/json", ""));
    const form = Object.fromEntries(new URLSearchParams(init.body ?? at.search));
    const ok = (data: unknown = null) => Response.json({ data });
    if (path === "/nodes") return ok([{ node: "pve1", status: "online", cpu: 0.2, maxcpu: 8, mem: 16 * GB, maxmem: 64 * GB }, { node: "pve2", status: "online", cpu: 0.1, maxcpu: 8, mem: 8 * GB, maxmem: 64 * GB }]);
    if (path === "/cluster/options") return ok({ "tag-style": "color-map=web:2563eb:ffffff;prod:16a34a:ffffff,ordering=alphabetical", "user-tag-access": "user-allow=free", "registered-tags": "prod;staging" });
    if (path === "/cluster/ha/resources") return ok([]);
    if (path === "/access/permissions") return ok({ [form.path ?? "/"]: { "VM.Audit": 1, "Pool.Audit": 1, "Datastore.Audit": 1 } });
    if (path === "/cluster/resources") return ok(form.type === "storage" ? storages : form.type === "vm" ? guests : [...guests, ...storages]);
    if (path === "/pools") return ok([{ poolid: "producao", comment: "Clientes ativos", members: [...guests.filter((g) => g.pool === "producao"), ...storages] }]);
    if (path === "/pools/producao") return ok({ comment: "Clientes ativos", members: [...guests.filter((g) => g.pool === "producao"), ...storages] });
    if (/\/tasks\/UPID.*\/status$/.test(path)) return ok({ status: "stopped", exitstatus: "OK" });
    const act = path.match(/^\/nodes\/([^/]+)\/(qemu|lxc)\/(\d+)\/status\/start$/);
    if (act && init.method === "POST") {
      const g = guests.find((x) => x.vmid === Number(act[3]));
      if (g) g.status = "running";
      return ok(`UPID:${act[1]}:0001A2B3:0C0D0E0F:676E9A00:qmstart:${act[3]}:root@pam:`);
    }
    const cfg = path.match(/^\/nodes\/[^/]+\/(qemu|lxc)\/(\d+)\/config$/);
    if (cfg) {
      const g = guests.find((x) => x.vmid === Number(cfg[2]));
      return ok({ name: g?.name, cores: g?.maxcpu ?? 2, memory: 4096, tags: g?.tags ?? "" });
    }
    return ok([]);
  };

  try {
    const deps = { db, fetch: fetchMock as never, isRoot: () => true, which: () => false, now: () => new Date("2026-12-29T12:00:00.000Z"), clock: () => 0, sleep: async () => {} };
    addConnection({ name: "casa", url: "https://192.0.2.10", tokenId: "root@pam!setupvibe", secret: "test-secret-0000" }, deps);
    Object.assign(proxmoxTuiDeps, deps);
    await capture(REFERENCE.cols, REFERENCE.rows, async ui => {
      await ui.wait(frame => frame.includes("web-01"), "Proxmox guests");
      await ui.key(GROUPS_KEYS.panel);
      await ui.wait(frame => frame.includes("producao") && frame.includes("Clientes ativos"), "Proxmox groups");
      ui.save("proxmox-grupos", "proxmox", "groups", "producao");
      await ui.key("ARROW_RIGHT");
      await ui.wait(frame => frame.includes("web") && frame.includes("#2563eb"), "Proxmox tags");
      ui.save("proxmox-etiquetas", "proxmox", "tags", "#2563eb");
      await ui.key("g");
      await ui.wait(frame => frame.includes("web-01"), "Proxmox guests list");
      await ui.key(GROUPS_KEYS.selectAll);
      await ui.key("S");
      await ui.wait(frame => frame.includes("cache-01") && frame.includes("db-01"), "Proxmox bulk plan");
      ui.save("proxmox-grupo-plano", "proxmox", "bulk-plan", "cache-01");
    }, "proxmox");
  } finally {
    for (const k of Object.keys(proxmoxTuiDeps)) delete (proxmoxTuiDeps as Record<string, unknown>)[k];
    db.close();
    if (saved[HOME_VARIABLE] === undefined) delete process.env[HOME_VARIABLE]; else process.env[HOME_VARIABLE] = saved[HOME_VARIABLE];
    if (saved[MASTER_KEY_VARIABLE] === undefined) delete process.env[MASTER_KEY_VARIABLE]; else process.env[MASTER_KEY_VARIABLE] = saved[MASTER_KEY_VARIABLE];
  }
}

// Ansible does not run on Windows, so the WSL edition has no frames of its tools.
if (id !== "wsl" && availableScreens().some(screen => screen.id === "ansible")) await ansibleFlow();
if (id === "linux" && availableScreens().some(screen => screen.id === "proxmox")) await proxmoxGroupsFlow();
// The narrowest reference size, kept for the Linux guide.
if (id === "linux") await capture(80, 24, async ui => {
  await open(ui, "logs");
  ui.save("80x24", "logs", "narrow", "09:00");
});

// CLI outputs cited by the guides, in Portuguese only: the CLI text is the same in both languages.
const cli: FrameEntry[] = [];
if (lang === "pt-BR") {
  // The native editions check process.platform before running doctor, so only the parser outputs are drawn for them.
  const native = id === "macos" || id === "windows" || id === "wsl";
  const commands: [string, string][] = native ? [["help", "--help"]] : [["help", "--help"], ["list", "list"], ["doctor", "doctor"]];
  if (id === "macos") commands.push(["list", "list"]);
  if (capabilities.includes("user")) commands.push(["user-list", "user list"]);
  if (id === "linux") commands.push(["shell", "shell --help"], ["config", "config get tui.theme"]);
  if (capabilities.includes("security")) commands.push(["security", "security apply --help"]);
  if (capabilities.includes("swarm")) commands.push(["swarm", "swarm token --help"]);
  if (capabilities.includes("wsl")) commands.push(["wsl", "wsl --help"]);
  if (capabilities.includes("qemu")) commands.push(["qemu", "qemu --help"]);
  for (const [slug, command] of commands) {
    let text = "";
    const write = spyOn(output, "stdout").mockImplementation(chunk => { text += chunk; return true; });
    const err = spyOn(output, "stderr").mockImplementation(() => true);
    let code: number;
    try { code = await runCli(command.split(" ")); } finally { write.mockRestore(); err.mockRestore(); }
    if (!text.trim()) throw new Error(`CLI ${id} ${command} printed nothing (exit ${code}).`);
    guard(`cli ${id} ${command}`, text);
    const svg = cliFrame(`setupvibe ${id} ${command}`, text);
    writeFileSync(join(folder, `cli__${id}-${slug}.svg`), svg);
    cli.push({ file: `${id}-${slug}.png`, edition: id, screen: "cli", state: slug, lang, cols: 0, rows: 0, hash: sha(svg) });
  }
}
writeFileSync(join(folder, "frames.json"), JSON.stringify({ tui: entries, cli }));
void data;
