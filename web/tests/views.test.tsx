/**
 * Information architecture of the authenticated web (spec 0046): fewer
 * columns and cards, more views. Modules with views of different content get
 * children in the sidebar, each with its own address; sibling views of a
 * screen are tabs with the address; each view opens with at most one summary
 * strip and one main content; tables keep up to six data columns and what
 * the width hides lives in the detail of the row. Nothing new is read or
 * done: the same routes, commands and data.
 */
import { afterEach, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fireEvent, mount, overviewWithFailures, reset, stats, waitFor, within, world, type World } from "./harness.tsx";
import { docker, doctor, inventory, machine, machineLive, qemu, tailscale, users } from "./modules/fixtures.ts";

const SRC = new URL("../src/", import.meta.url).pathname;
const WEB = new URL("../", import.meta.url).pathname;
const ROOT = new URL("../../", import.meta.url).pathname;
const read = (path: string) => (existsSync(join(SRC, path)) ? readFileSync(join(SRC, path), "utf8") : "");
const readRoot = (path: string) => (existsSync(join(ROOT, path)) ? readFileSync(join(ROOT, path), "utf8") : "");
const css = () => read("styles/app.css");
const CHAPTER = "docs/user/12-servico-web-api-e-mcp.md";

/** Every source file of the web, by its path under `web/src`. */
function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(tsx|ts|css)$/.test(name) ? [relative(SRC, path)] : [];
  });
}

/** The block of the CSS source that a selector opens, up to its closing brace at the same depth. */
function blockOf(source: string, opener: string): string {
  const start = source.indexOf(opener);
  if (start < 0) return "";
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    if (source[i] === "}") depth -= 1;
    if (depth === 0) return source.slice(source.indexOf("{", start) + 1, i);
  }
  return "";
}
const reduced = () =>
  css()
    .split("@media (prefers-reduced-motion: reduce)")
    .slice(1)
    .map((part) => blockOf(`@media (prefers-reduced-motion: reduce)${part}`, "@media (prefers-reduced-motion: reduce)"))
    .join("\n");

afterEach(reset);

/** The sidebar of the shell (the fixed one; the menu of small screens is a second copy). */
const sidebar = () => within(document.querySelector("aside nav[aria-label='Módulos']") as HTMLElement);
const item = (label: string) => document.querySelector(`aside nav [data-label="${label}"]`) as HTMLElement | null;
/** Data columns of a grid: the selection and the actions do not count. */
const dataHeaders = (grid: HTMLElement) =>
  within(grid)
    .getAllByRole("columnheader")
    .filter((cell) => !cell.querySelector("[role=switch]") && cell.textContent?.trim() && cell.textContent.trim() !== "Ações")
    .map((cell) => cell.textContent!.trim());
const rich = (overrides: Partial<World> = {}) =>
  world({
    stats: stats(),
    overview: overviewWithFailures(),
    inventory: inventory(),
    users: users(),
    doctor: doctor(),
    tailscale: tailscale(),
    machine: { ...machine(), live: machineLive() },
    dockerEnabled: true,
    docker: docker(),
    ...overrides,
  });
const press = (key: string, target: Element = document.body) => fireEvent.keyDown(target, { key });

// SPECSFY: SPEC-0046 AC-001 US-001 FR-001
test("AC-001: modules with several views have children in the sidebar", async () => {
  mount("/machine", rich());
  await waitFor(() => expect(document.querySelector("aside [data-sub='machine']")).not.toBeNull());
  const children = within(document.querySelector("aside [data-sub='machine']") as HTMLElement).getAllByRole("link").map((link) => link.textContent?.trim());
  // Spec 0059 expanded the Machine module sidebar children to seven dedicated views.
  expect(children).toEqual(["Visão geral", "CPU e load", "Memória", "Disco", "Rede", "Containers", "Processos"]);
  const { navItems } = await import("../src/app/modules.ts");
  const { modulesOf } = await import("./harness.tsx");
  const items = navItems(modulesOf("server"), true) as Array<{ id: string; views?: Array<{ route: string }> }>;
  const views = (id: string) => items.find((entry) => entry.id === id)?.views?.map((view) => view.route) ?? [];
  expect(views("tailscale")).toEqual(["/tailscale", "/tailscale/peers", "/tailscale/check"]);
  expect(views("docker")).toEqual(["/docker", "/docker/services", "/docker/stacks", "/docker/networks", "/docker/volumes", "/docker/images", "/docker/nodes", "/docker/secrets", "/docker/configs", "/docker/logs/history"]);
  expect(views("settings")).toEqual(["/settings", "/settings/secrets", "/settings/edition", "/settings/appearance"]);
  for (const id of ["inventory", "user", "doctor", "logs", "about"]) expect(views(id)).toEqual([]);
});

// SPECSFY: SPEC-0046 AC-002 US-001 FR-001 NFR-002
test("AC-002: the views of a module open only while it is active, and System, Docker and Tailscale keep theirs in groups", async () => {
  mount("/settings/secrets", rich());
  await waitFor(() => expect(item("Configurações")?.getAttribute("aria-expanded")).toBe("true"));
  expect(document.querySelector("aside [data-sub='settings'] [aria-current='page']")?.getAttribute("href")).toBe("/settings/secrets");
  reset();
  mount("/machine/cpu", rich());
  await waitFor(() => expect(document.querySelector("aside [data-side-group='machine'] > button")?.getAttribute("aria-expanded")).toBe("true"));
  const nav = sidebar();
  // Spec 0059 renamed "CPU e memória" to "CPU e load" and added "Containers" under Machine; check a Docker-only child ("Imagens") stays closed.
  expect(nav.getByRole("link", { name: "CPU e load" }).getAttribute("aria-current")).toBe("page");
  expect(document.querySelector("aside [data-sub='settings']")).toBeNull();
  expect(item("Configurações")?.getAttribute("aria-expanded")).toBe("false");
  // A closed group takes its views out of reach.
  expect(nav.getByRole("button", { name: /^Tailscale/ }).getAttribute("aria-expanded")).toBe("false");
  expect(document.querySelector("aside [data-sub='tailscale']")!.closest("[inert]")).not.toBeNull();
});

// SPECSFY: SPEC-0046 AC-003 US-001 FR-001 FR-003
test("AC-003: the parent keeps the counter and the key", async () => {
  const overview = overviewWithFailures();
  overview.cards.push({ module: "tailscale", number: 5, title_key: "tab.tailscale", state: "warn", summary: [{ label: "ts.offline", value: "2", tone: "warn" }] });
  mount("/tailscale", rich({ overview }));
  const head = () => document.querySelector<HTMLElement>("aside [data-side-group='tailscale'] > button");
  // As a boolean: a failure must not print the whole document.
  await waitFor(() => expect(!!head()?.querySelector("[data-count]")).toBe(true));
  const parent = head()!;
  expect(parent.getAttribute("aria-expanded")).toBe("true");
  expect(parent.querySelector("kbd")?.textContent).toBe("5");
  const keys = [...document.querySelectorAll("aside nav kbd")].map((kbd) => kbd.textContent);
  expect(keys.sort()).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "Esc"]);
  const children = document.querySelector("aside [data-sub='tailscale']") as HTMLElement;
  // SPEC-0049: an edition that manages Tailscale has six views (Services, Funnel and Settings added); SPEC-0054 adds the Panel; SPEC-0117 adds Credential and Network.
  expect(children.querySelectorAll("a").length).toBe(9);
  expect(children.querySelectorAll("kbd").length).toBe(0);
});

// SPECSFY: SPEC-0046 AC-004 US-001 FR-001 FR-007
test("AC-004: each child has its own route that reloads", async () => {
  const ui = mount("/machine/storage", rich());
  const grid = await ui.findByRole("grid", { name: "Armazenamento" });
  within(grid).getByText("/");
  expect(ui.getByRole("heading", { level: 1 }).textContent).toBe("Sistema");
  expect(ui.queryByRole("grid", { name: "Processos" })).toBeNull();
});

// SPECSFY: SPEC-0046 AC-005 US-001 FR-002 NFR-002
test("AC-005: with the sidebar collapsed the children become tabs of the page", async () => {
  const ui = mount("/docker", rich());
  await ui.findByRole("grid", { name: "Containers" });
  const strip = () => document.querySelector("[data-view-tabs]") as HTMLElement;
  expect(strip()?.className).toContain("lg:hidden");
  fireEvent.click(ui.getByRole("button", { name: "Recolher a barra lateral" }));
  const tabs = within(strip());
  expect(tabs.getAllByRole("tab").map((tab) => tab.textContent?.trim())).toEqual(["Containers", "Serviços", "Stacks", "Redes", "Volumes", "Imagens", "Nós", "Segredos", "Configs", "Histórico de logs"]);
  expect(tabs.getByRole("tab", { name: "Containers" }).getAttribute("aria-selected")).toBe("true");
  expect(strip().className).not.toContain("lg:hidden");
});

// SPECSFY: SPEC-0046 AC-006 US-001 FR-002 US-004
test("AC-006: the menu of small screens lists the children and closes on a choice", async () => {
  const ui = mount("/settings", rich());
  await ui.findByRole("heading", { level: 1, name: "Configurações" });
  fireEvent.click(ui.getByRole("button", { name: "Menu" }));
  const menu = within(await ui.findByRole("dialog", { name: "Módulos" }));
  expect(within(menu.getByRole("navigation", { name: "Módulos" })).getAllByRole("link").map((link) => link.textContent?.trim())).toEqual(expect.arrayContaining(["Acesso", "Segredos", "Edição"]));
  const settingsSecrets = menu.getAllByRole("link", { name: "Segredos" }).find((link) => link.getAttribute("href") === "/settings/secrets")!;
  fireEvent.click(settingsSecrets);
  await waitFor(() => expect(location.pathname).toBe("/settings/secrets"));
  await waitFor(() => expect(ui.queryByRole("dialog", { name: "Módulos" })).toBeNull());
});

// SPECSFY: SPEC-0046 AC-007 US-001 FR-003 US-004
test("AC-007: the keys [ and ] walk between the views", async () => {
  const ui = mount("/machine", rich());
  await ui.findByRole("heading", { level: 1, name: "Sistema" });
  press("]");
  await waitFor(() => expect(location.pathname).toBe("/machine/cpu"));
  press("[");
  await waitFor(() => expect(location.pathname).toBe("/machine"));
  press("?");
  const help = within(await ui.findByRole("dialog"));
  expect(help.getAllByText("[").length).toBeGreaterThan(0);
  expect(help.getAllByText("]").length).toBeGreaterThan(0);
});

// SPECSFY: SPEC-0046 AC-008 US-002 FR-004 FR-002
test("AC-008: tabs are a tablist with the address", async () => {
  const ui = mount("/users", rich());
  const list = within(await ui.findByRole("tablist", { name: "Usuários" }));
  // Spec 0060 made "Contas" the default tab on /users; spec 0111 gives "Conferência" the path `/users/check`.
  fireEvent.click(list.getByRole("tab", { name: /^Conferência/ }));
  await waitFor(() => expect(location.pathname).toBe("/users/check"));
  expect(location.search).toBe("");
  const currentList = within(await ui.findByRole("tablist", { name: "Usuários" }));
  const chosen = currentList.getByRole("tab", { name: /^Conferência/ });
  expect(chosen.getAttribute("aria-selected")).toBe("true");
  expect(currentList.getByRole("tab", { name: /^Contas/ }).getAttribute("aria-selected")).toBe("false");
  const panel = ui.getByRole("tabpanel");
  expect(panel.getAttribute("aria-labelledby")).toBe(chosen.id);
});

// SPECSFY: SPEC-0046 AC-009 US-002 FR-004 FR-003
test("AC-009: tabs answer the arrows, Home and End", async () => {
  const ui = mount("/doctor", rich());
  const list = within(await ui.findByRole("tablist", { name: "Doctor" }));
  const first = list.getByRole("tab", { name: /A corrigir/ });
  first.focus();
  fireEvent.keyDown(first, { key: "ArrowRight" });
  await waitFor(() => expect(list.getByRole("tab", { name: /Em ordem/ }).getAttribute("aria-selected")).toBe("true"));
  fireEvent.keyDown(list.getByRole("tab", { name: /Em ordem/ }), { key: "Home" });
  await waitFor(() => expect(list.getByRole("tab", { name: /A corrigir/ }).getAttribute("aria-selected")).toBe("true"));
  fireEvent.keyDown(list.getByRole("tab", { name: /A corrigir/ }), { key: "End" });
  await waitFor(() => expect(list.getByRole("tab", { name: /Em ordem/ }).getAttribute("aria-selected")).toBe("true"));
  expect(list.getAllByRole("tab").map((tab) => tab.tabIndex)).toEqual([-1, 0]);
});

// SPECSFY: SPEC-0046 AC-010 US-002 FR-004 NFR-001
test("AC-010: the ink of the tabs slides and stops under reduced motion", () => {
  const source = read("components/ui/tabs.tsx");
  expect(source.match(/data-tab-ink/g)?.length).toBe(1);
  const rule = blockOf(css(), ".tab-ink {");
  expect(rule).toMatch(/transition:\s*(transform|translate)[^;]*var\(--dur-/);
  expect(reduced()).toContain(".tab-ink");
});

// SPECSFY: SPEC-0046 AC-011 US-004 NFR-001 FR-001
test("AC-011: the children of a group enter by token and never animate height", () => {
  expect(read("components/shell/AppSidebar.tsx")).toContain("sub-in");
  const rule = blockOf(css(), ".sub-in {");
  expect(rule).toMatch(/animation:\s*sub-in\s+var\(--dur-/);
  const frames = blockOf(css(), "@keyframes sub-in");
  expect(frames).not.toBe("");
  expect(frames).not.toMatch(/height|max-height|width|margin|padding/);
  expect(reduced()).toContain(".sub-in");
});

// SPECSFY: SPEC-0046 AC-012 US-002 FR-005 FR-007 NFR-004
test("AC-012: one summary strip per view", async () => {
  expect(read("components/data/SummaryStrip.tsx")).toContain("text-figure");
  const retired = ["Agora", "Estado dos itens", "Resumo desta lista", "Resultado da checagem"];
  const screens: Array<[string, World, string]> = [
    ["/", rich(), "Painel"],
    ["/inventory", rich(), "Inventário"],
    ["/doctor", rich(), "Doctor"],
    ["/docker", rich(), "Docker"],
    ["/machine", rich(), "Sistema"],
    ["/qemu", rich({ edition: "omarchy", qemu: qemu() }), "QEMU"],
  ];
  for (const [path, w, title] of screens) {
    const ui = mount(path, w);
    await ui.findByRole("heading", { level: 1, name: new RegExp(title) });
    await waitFor(() => expect(document.querySelectorAll("[data-strip]").length).toBe(1), { timeout: 3000 });
    const titles = [...document.querySelectorAll("[data-panel-title]")].map((node) => node.textContent?.trim());
    for (const name of retired) expect(titles).not.toContain(name);
    reset();
  }
});

// SPECSFY: SPEC-0046 AC-013 US-002 FR-006 NFR-003
test("AC-013: the Painel is the overview without the uniform grid of cards", async () => {
  // Spec 0057 (DEC-004) supersedes spec 0046 DEC-010: proportional cards in thematic sections replace the old bento.
  const w = rich();
  mount("/", w);
  const cards = await waitFor(() => {
    const found = [...document.querySelectorAll("[data-home-card]")] as HTMLElement[];
    expect(found.length).toBeGreaterThanOrEqual(6);
    return found;
  });
  expect(document.querySelector("[data-module-card]")).toBeNull();
  const sizes = new Set(cards.map((card) => card.getAttribute("data-card-size")));
  expect(sizes.size).toBeGreaterThanOrEqual(2);
  expect(document.querySelectorAll("[data-home-section]").length).toBeGreaterThanOrEqual(4);
});

// SPECSFY: SPEC-0046 AC-014 US-002 FR-006 FR-004
test("AC-014: Painel is a single view without tabs and /?tab=history opens it cleanly (spec 0057 DEC-006)", async () => {
  const ui = mount("/?tab=history", rich());
  await ui.findByRole("heading", { level: 1, name: "Painel" });
  await waitFor(() => expect(document.querySelectorAll("[data-home-section]").length).toBeGreaterThanOrEqual(4));
  expect(ui.queryAllByRole("tablist", { name: "Painel" }).length).toBe(0);
  expect(document.querySelectorAll("[data-page-tabs]").length).toBe(0);
});

// SPECSFY: SPEC-0046 AC-015 US-002 FR-005 FR-007
test("AC-015: in the Inventory the category is a select and the status is a tab", async () => {
  const ui = mount("/inventory", rich());
  await ui.findByRole("grid");
  expect(ui.queryByRole("navigation", { name: "Categorias" })).toBeNull();
  const select = ui.getByRole("combobox", { name: "Categorias" });
  expect(select.closest("[data-panel-header]")).not.toBeNull();
  expect([...select.querySelectorAll("option")].every((option) => /\(\d+\/\d+\)$/.test(option.textContent ?? ""))).toBe(true);
  const status = within(ui.getByRole("tablist", { name: "Filtro de status" }));
  const tabs = status.getAllByRole("tab");
  expect(tabs.length).toBe(4);
  for (const tab of tabs) expect(tab.querySelector("[data-tab-count]")).not.toBeNull();
});

// SPECSFY: SPEC-0046 AC-016 US-002 FR-006 NFR-002
test("AC-016: each card of the Home leads to the module with its state", async () => {
  const overview = overviewWithFailures();
  overview.cards.push({ module: "docker", number: 8, title_key: "nav.docker", state: "off", summary: [] });
  mount("/", rich({ overview, dockerEnabled: false }));
  const card = (id: string) => document.querySelector(`[data-home-card="${id}"]`) as HTMLElement | null;
  const inv = await waitFor(() => {
    const el = card("inventory");
    expect(el).not.toBeNull();
    expect(el!.querySelector("[data-state]")).not.toBeNull();
    return el!;
  });
  expect(inv.getAttribute("href") ?? inv.querySelector("a")?.getAttribute("href")).toBe("/inventory");
  const state = inv.querySelector("[data-state]") as HTMLElement;
  expect(state.getAttribute("data-state")).toBe("error");
  expect(state.querySelector("svg")).not.toBeNull();
  expect(state.textContent?.trim().length).toBeGreaterThan(0);

  const docker = await waitFor(() => {
    const el = card("docker");
    expect(el).not.toBeNull();
    expect(el!.textContent).toContain("desabilitado");
    return el!;
  });
  expect(docker.getAttribute("href") ?? docker.querySelector("a")?.getAttribute("href")).toBe("/settings");
});

// SPECSFY: SPEC-0046 AC-017 US-002 FR-004 FR-007
test("AC-017: Users and Doctor split their views in tabs", async () => {
  let ui = mount("/users", rich());
  await ui.findByRole("tablist", { name: "Usuários" });
  expect(ui.queryByRole("grid", { name: /Contas/ })).toBeNull();
  reset();
  ui = mount("/doctor", rich());
  await ui.findByRole("tablist", { name: "Doctor" });
  const levels = [...document.querySelectorAll("[data-finding]")].map((node) => node.getAttribute("data-level"));
  expect(levels.length).toBeGreaterThan(0);
  expect(levels).not.toContain("ok");
  expect(levels.join(",")).toBe([...levels].sort((a, b) => (a === b ? 0 : a === "fail" ? -1 : 1)).join(","));
  fireEvent.click(ui.getByRole("tab", { name: /Em ordem/ }));
  await waitFor(() => expect([...document.querySelectorAll("[data-finding]")].every((node) => node.getAttribute("data-level") === "ok")).toBe(true));
});

// SPECSFY: SPEC-0046 AC-018 US-002 FR-007 NFR-003
test("AC-018: the Machine splits into five views without losing a datum", async () => {
  const seen: string[] = [];
  const views: Array<[string, (ui: ReturnType<typeof mount>) => Promise<unknown>]> = [
    ["/machine", (ui) => ui.findByText("AMD EPYC 7B13")],
    ["/machine/cpu", (ui) => ui.findByText("Núcleos")],
    ["/machine/storage", (ui) => ui.findByRole("grid", { name: "Armazenamento" })],
    ["/machine/network", (ui) => ui.findByRole("grid", { name: "Rede" })],
    ["/machine/processes", (ui) => ui.findByRole("grid", { name: "Processos" })],
  ];
  for (const [path, ready] of views) {
    const ui = mount(path, rich());
    await ready(ui);
    seen.push(document.querySelector("main")!.textContent ?? "");
    reset();
  }
  expect(seen[0]).toContain("6.12.74");
  expect(seen[1]).toContain("Carga");
  expect(seen[2]).toContain("nvme0n1");
  expect(seen[3]).toContain("203.0.113.7");
  expect(seen[4]).toContain("postgres");
  const all = seen.join("\n");
  for (const label of ["CPU", "Carga", "Memória", "Swap", "Temperatura", "Ligada há", "Núcleos", "Armazenamento", "Rede", "Processos", "Kernel", "Fuso horário", "Endereços", "America/Sao_Paulo", "pt_BR.UTF-8", "kvm", "eth0", "bun"]) expect(all).toContain(label);
});

// SPECSFY: SPEC-0046 AC-019 US-002 FR-007 NFR-003
test("AC-019: Tailscale splits into three views without losing a datum", async () => {
  let ui = mount("/tailscale", rich());
  await ui.findAllByText("example.com");
  ui.getByText(/127\.0\.0\.1:7373/);
  expect(ui.queryByRole("grid")).toBeNull();
  reset();
  ui = mount("/tailscale/peers", rich());
  const grid = await ui.findByRole("grid", { name: "Máquinas" });
  within(grid).getByText("notebook");
  reset();
  ui = mount("/tailscale/check", rich());
  await ui.findByText("Tailscale SSH is not enabled");
  ui.getByRole("button", { name: /Testar rede/ });
});

// SPECSFY: SPEC-0046 AC-020 US-003 FR-008
test("AC-020: no table has more than six data columns", async () => {
  const screens: Array<[string, World]> = [
    ["/docker", rich()],
    ["/docker/services", rich()],
    ["/docker/networks", rich()],
    ["/docker/volumes", rich()],
    ["/docker/images", rich()],
    ["/inventory", rich()],
    // Spec 0060 (FR-002) replaced the /users accounts table with a uniform card grid (`UserCardGrid`).
    ["/tailscale/peers", rich()],
    ["/machine/processes", rich()],
    ["/qemu", rich({ edition: "omarchy", qemu: qemu() })],
  ];
  for (const [path, w] of screens) {
    const ui = mount(path, w);
    const grids = await ui.findAllByRole("grid", {}, { timeout: 3000 });
    for (const grid of grids) expect({ path, n: dataHeaders(grid).length <= 6 }).toEqual({ path, n: true });
    reset();
  }
});

// SPECSFY: SPEC-0046 AC-021 US-003 FR-009 FR-008
test("AC-021: Docker shows ID, status and creation in the detail page", async () => {
  const ui = mount("/docker", rich());
  const grid = await ui.findByRole("grid", { name: "Containers" });
  for (const name of ["ID", "Situação", "Criação"]) expect(dataHeaders(grid)).not.toContain(name);
  fireEvent.click(within(grid).getByText("web-1"));
  await ui.findByRole("heading", { level: 1, name: "web-1" });
  expect(location.pathname).toMatch(/^\/docker\/containers\//);
  expect(location.search).toBe("");
  const detail = within(await ui.findByRole("region", { name: "Detalhes" }));
  for (const label of ["ID", "Situação", "Criação"]) detail.getByText(label);
  detail.getByText("Up 3 hours");
});

// SPECSFY: SPEC-0046 AC-022 US-003 FR-009 NFR-003
test("AC-022: every datum the width hides is in the detail of the row", async () => {
  for (const file of sources().filter((path) => path.endsWith(".tsx") || path.endsWith(".ts"))) {
    const source = read(file);
    expect({ file, roomy: /roomy:/.test(source) }).toEqual({ file, roomy: false });
    // A column hidden by width needs a detail view in the same module (side panel or dedicated full page since spec 0111).
    const module = sources().filter((other) => other.startsWith(file.slice(0, file.lastIndexOf("/") + 1))).map(read).join("\n");
    if (/wide: true/.test(source)) expect({ file, detail: /<(RowDetail|DetailPanel|ItemDetail|AccountDetail)\b|\b(ToolPage|UserDetailPage|QemuVmPage|TailscalePeerPage|TailscaleServicePage|LogRunPage|DockerResourcePage)\b/.test(module) }).toEqual({ file, detail: true });
  }
  const ui = mount("/docker/volumes", rich());
  const grid = await ui.findByRole("grid", { name: "Volumes" });
  fireEvent.click(within(grid).getByText("pgdata"));
  await ui.findByRole("heading", { level: 1, name: "pgdata" });
  const detail = within(await ui.findByRole("region", { name: "Detalhes" }));
  for (const label of ["Driver", "Montagem", "Medido em"]) detail.getByText(label);
});

// SPECSFY: SPEC-0046 AC-023 US-003 FR-009 NFR-002 NFR-001
test("AC-023: the detail of the row works by keyboard and navigates cleanly", async () => {
  const ui = mount("/docker/volumes", rich());
  const grid = await ui.findByRole("grid", { name: "Volumes" });
  const row = grid.querySelector("tr[data-row]") as HTMLElement;
  row.focus();
  fireEvent.keyDown(row, { key: "Enter" });
  await ui.findByRole("heading", { level: 1, name: "pgdata" });
  expect(location.pathname).toBe("/docker/volumes/pgdata");
  expect(location.search).toBe("");
  fireEvent.click(ui.getByRole("link", { name: /Voltar/ }));
  await ui.findByRole("grid", { name: "Volumes" });
  expect(location.pathname).toBe("/docker/volumes");
});

// SPECSFY: SPEC-0046 AC-024 US-003 FR-009 FR-008
test("AC-024: tailnet machines show the system and the last contact in the detail", async () => {
  const ui = mount("/tailscale/peers", rich());
  const grid = await ui.findByRole("grid", { name: "Máquinas" });
  expect(dataHeaders(grid).length).toBeLessThanOrEqual(5);
  fireEvent.click(within(grid).getByText("nas"));
  await ui.findByRole("heading", { level: 1, name: "nas" });
  const detail = within(await ui.findByRole("region", { name: "Detalhes da máquina" }));
  detail.getByText("Sistema");
  detail.getByText("Último contato");
  detail.getByText("DNS");
  detail.getByText("IPs");
});

// SPECSFY: SPEC-0046 AC-025 US-004 FR-010
test("AC-025: the legacy Docker address strips the query string and opens the path", async () => {
  const before = history.length;
  const ui = mount("/docker?tab=images", rich());
  await waitFor(() => expect(location.pathname).toBe("/docker"));
  expect(location.search).toBe("");
  await ui.findByRole("grid", { name: "Containers" });
  expect(history.length).toBe(before);
});

// SPECSFY: SPEC-0046 AC-026 US-004 FR-010 FR-001
test("AC-026: the old anchors of the Settings keep working", async () => {
  let ui = mount("/settings#acessos", rich());
  await ui.findByRole("switch", { name: /API/ });
  expect(location.pathname).toBe("/settings");
  reset();
  ui = mount("/settings#segredos", rich());
  await waitFor(() => expect(location.pathname).toBe("/settings/secrets"));
  reset();
  ui = mount("/settings#edicao", rich());
  await waitFor(() => expect(location.pathname).toBe("/settings/edition"));
});

// SPECSFY: SPEC-0046 AC-027 US-004 FR-010 NFR-005
test("AC-027: internal links point at addresses that exist", async () => {
  for (const file of sources()) expect({ file, old: /\/docker\?tab=|tab:\s*TABS/.test(read(file)) }).toEqual({ file, old: false });
  expect(read("modules/docker/DockerPage.tsx")).toContain("/settings#acessos");
  const { navItems } = await import("../src/app/modules.ts");
  const { modulesOf } = await import("./harness.tsx");
  const routes = new Set<string>();
  for (const entry of navItems(modulesOf("omarchy"), true, false, "omarchy") as Array<{ route: string; views?: Array<{ route: string }> }>) {
    routes.add(entry.route);
    for (const view of entry.views ?? []) routes.add(view.route);
  }
  // Pages reached from a view, such as /tailscale/enroll, are routes of the app and not items of the menu.
  for (const match of read("app/App.tsx").matchAll(/^\s*\["(\/[a-z/-]+)",/gm)) routes.add(match[1]!);
  const chapter = readRoot(CHAPTER);
  const cited = [...chapter.matchAll(/`(\/(?:machine|tailscale|docker|settings)(?:\/[a-z]+)?)`/g)].map((match) => match[1]!);
  expect(cited).toContain("/machine/cpu");
  for (const path of cited) expect({ path, known: routes.has(path) }).toEqual({ path, known: true });
});

// SPECSFY: SPEC-0046 AC-028 US-002 NFR-004 FR-005
test("AC-028: title, figures and header more compact by token", () => {
  const header = read("components/shell/PageHeader.tsx");
  expect(header).toContain("text-2xl");
  expect(header).not.toContain("text-3xl");
  expect(css()).toMatch(/--text-figure:\s*[\d.]+rem/);
  expect(read("components/data/SummaryStrip.tsx")).toContain("text-figure");
  for (const file of sources()) expect({ file, density: /densidade|density/i.test(read(file)) }).toEqual({ file, density: false });
});

// SPECSFY: SPEC-0046 AC-029 US-004 NFR-004 NFR-003
test("AC-029: no new dependency", () => {
  const path = join(WEB, "tests/views-deps.json");
  expect(existsSync(path)).toBe(true);
  const recorded = JSON.parse(readFileSync(path, "utf8")) as { dependencies: string[]; api: string[]; bundleLimitKb: number };
  const pkg = JSON.parse(readRoot("package.json")) as { dependencies: Record<string, string> };
  expect(Object.keys(pkg.dependencies).sort()).toEqual([...recorded.dependencies].sort());
  const refine = JSON.parse(readFileSync(join(WEB, "tests/refine-deps.json"), "utf8")) as { dependencies: string[] };
  expect([...recorded.dependencies].sort()).toEqual([...refine.dependencies].sort());
  // The routes the client calls, under API_PREFIX: method and path of each request.
  const routes = [...read("lib/api.ts").matchAll(/"(GET|POST|PATCH|PUT|DELETE)", ["`](\/[^"?`$]*)/g)].map((match) => `${match[1]} ${match[2]}`);
  expect([...new Set(routes)].sort()).toEqual([...recorded.api].sort());
  expect(recorded.bundleLimitKb).toBe(255);
});

// SPECSFY: SPEC-0046 AC-030 US-002 FR-005 FR-004
test("AC-030: QEMU separates the machines from the host", async () => {
  const ui = mount("/qemu", rich({ edition: "omarchy", qemu: qemu() }));
  await ui.findByRole("grid", { name: "Máquinas virtuais" });
  const strip = within(document.querySelector("[data-strip]") as HTMLElement);
  strip.getByText("vCPUs");
  expect(ui.getByRole("tab", { name: /^Máquinas virtuais/ }).getAttribute("aria-selected")).toBe("true");
  expect(ui.queryByText("vncviewer")).toBeNull();
  fireEvent.click(ui.getByRole("tab", { name: "Host" }));
  await ui.findByText("vncviewer");
  ui.getByText("KVM");
  ui.getByText("setupvibe omarchy qemu init");
  expect(ui.queryByRole("grid", { name: "Máquinas virtuais" })).toBeNull();
});

// SPECSFY: SPEC-0046 AC-031 US-004 NFR-003 NFR-002
test("AC-031: switches and the fluid layout stay", () => {
  for (const file of sources()) expect({ file, checkbox: /type="checkbox"/.test(read(file)) }).toEqual({ file, checkbox: false });
  const shell = read("components/shell/AppShell.tsx");
  expect(shell).not.toMatch(/max-w-(?:screen|\d|7xl|6xl)|mx-auto/);
  expect(read("components/ui/tabs.tsx")).toMatch(/pointer-coarse:(?:min-)?h-11/);
});

// SPECSFY: SPEC-0046 AC-032 US-004 NFR-005
test("AC-032: the stamp and the interface documents record the structure", () => {
  expect(css().split("\n").slice(0, 30).join("\n")).toMatch(/Hallmark[^\n]*spec 0046/);
  const system = readRoot("DESIGNSYSTEM.MD");
  for (const word of ["0046", "submenu", "abas", "faixa de resumo", "detalhe da linha"]) expect(system.toLowerCase()).toContain(word);
  const map = readRoot("INTERFACE.md");
  for (const word of ["0046", "Tabs", "web/src/components/ui/tabs.tsx", "SummaryStrip", "web/src/components/data/SummaryStrip.tsx", "ViewTabs", "web/src/components/shell/ViewTabs.tsx", "RowDetail"]) expect(map).toContain(word);
});

// SPECSFY: SPEC-0046 AC-033 US-004 NFR-005 FR-010
test("AC-033: the guide and the captures show the new routes", () => {
  const chapter = readRoot(CHAPTER);
  for (const text of ["/machine/cpu", "/docker/images", "/docker/stacks/sources", "/docker/stacks/:name/map"]) expect(chapter).toContain(text);
  expect(chapter.toLowerCase()).toMatch(/submenu/);
  expect(chapter.toLowerCase()).toMatch(/abas/);
  const images = [...chapter.matchAll(/\]\((\.\.\/images\/web\/[^)]+\.png)\)/g)].map((match) => match[1]!);
  expect(images.length).toBeGreaterThan(0);
  for (const image of images) expect({ image, exists: existsSync(join(ROOT, "docs/user", image)) }).toEqual({ image, exists: true });
});

// SPECSFY: SPEC-0046 AC-034 US-002 FR-006 NFR-001 NFR-002
test("AC-034: the Home sections are proportional, with icons, enter in sequence and fit with the strip", async () => {
  // Spec 0057 (DEC-004, DEC-005) replaces the spec 0046 bento with proportional max-3-column section cards.
  const overview = overviewWithFailures(2);
  overview.cards.push({ module: "about", number: 7, title_key: "tab.about", state: "ok", summary: [{ label: "summary.installed", value: "1" }] });
  mount("/", rich({ overview }));
  const cards = await waitFor(() => {
    const found = [...document.querySelectorAll("[data-home-card]")] as HTMLElement[];
    expect(found.length).toBeGreaterThanOrEqual(6);
    return found;
  });
  for (const entry of cards) {
    const id = entry.getAttribute("data-home-card");
    const isLink = entry.tagName === "A" || entry.querySelector("a") !== null;
    expect([id, isLink]).toEqual([id, true]);
    expect([id, entry.querySelector("svg") !== null]).toEqual([id, true]);
    expect([id, entry.querySelector("[data-panel-header]")]).toEqual([id, null]);
  }
  const sizes = new Set(cards.map((entry) => entry.getAttribute("data-card-size")));
  expect(sizes.size).toBeGreaterThanOrEqual(2);
  // Cards enter in sequence on a responsive 1-col mobile / 2-col tablet / 3-col desktop fluid grid.
  const steps = cards.map((entry) => Number(entry.style.getPropertyValue("--enter")));
  for (let i = 1; i < steps.length; i += 1) expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
  for (const entry of cards) expect(entry.className).toMatch(/\benter-rise\b/);
  const grid = cards[0]!.parentElement as HTMLElement;
  expect(grid.getAttribute("data-layout")).toBe("fluid");
  expect(grid.className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
  expect(grid.className).toMatch(/lg:grid-cols-2/);
  expect(grid.className).toMatch(/2xl:grid-cols-3/);
  expect(reduced()).toMatch(/\.enter-rise/);
});

// SPECSFY: SPEC-0046 AC-035 US-002 FR-006 NFR-001
test("AC-035: operational Home cards list what their modules point out", async () => {
  const base = doctor();
  const extra = Array.from({ length: 3 }, (_, index) => ({ id: `web-extra-${index}`, level: "warn" as const, text: `extra warning ${index + 1}` }));
  mount("/", rich({ overview: overviewWithFailures(2), doctor: { ...base, findings: [...base.findings, ...extra] } }));
  const card = (id: string) => document.querySelector(`[data-home-card="${id}"]`) as HTMLElement;
  // Pending updates card lists the inventory items with problems; Doctor card lists failure first, 4 lines and "mais 2".
  const pending = await waitFor(() => {
    const el = card("pending-updates");
    expect(el?.textContent).toContain("Docker");
    expect(el?.textContent).toContain("Node");
    return el!;
  });
  expect(pending.querySelectorAll("ul li").length).toBeGreaterThanOrEqual(2);
  const doctorCard = await waitFor(() => {
    const el = card("doctor");
    const items = [...(el?.querySelectorAll("ul li") ?? [])].map((li) => (li.textContent ?? "").trim());
    expect(items.length).toBeGreaterThanOrEqual(4);
    return { el: el!, items };
  });
  expect(doctorCard.items[0]).toMatch(/curl, git/);
  expect(doctorCard.el.textContent).toMatch(/mais 2/);
  expect(doctorCard.el.textContent).toMatch(/Doctor/);
});

// SPECSFY: SPEC-0046 AC-035 US-002 FR-006
test("AC-035: when Doctor has no issues its Home card shows an empty/ok state with no list", async () => {
  const base = doctor();
  mount("/", rich({ overview: overviewWithFailures(2), doctor: { ...base, findings: base.findings.filter((entry) => entry.level === "ok") } }));
  const card = await waitFor(() => {
    const found = document.querySelector('[data-home-card="doctor"]') as HTMLElement | null;
    expect(found).not.toBeNull();
    expect(found!.querySelector("[data-card-empty]")).not.toBeNull();
    return found!;
  });
  expect(card.querySelector("ul")).toBeNull();
  expect(card.querySelector("[data-state]")?.getAttribute("data-state")).toBe("ok");
});

// SPECSFY: SPEC-0046 AC-036 US-002 FR-005 NFR-001
test("AC-036: the summary strip spreads its figures across the width", async () => {
  for (const path of ["/machine/cpu", "/docker"]) {
    reset();
    mount(path, rich());
    const strip = await waitFor(() => {
      const found = document.querySelector("main [data-strip]") as HTMLElement | null;
      expect(found?.querySelector("dl")).toBeTruthy();
      return found!;
    });
    const list = strip.querySelector("dl") as HTMLElement;
    // Equal columns with a minimum, never a row of figures squeezed to the left.
    expect([path, list.className]).toEqual([path, expect.stringMatching(/@4xl:grid-cols-\[repeat\(auto-fit,minmax\(8\.5rem,1fr\)\)\]/)]);
    expect([path, /\bsm:flex\b/.test(list.className)]).toEqual([path, false]);
    expect([path, list.className]).toEqual([path, expect.stringMatching(/(^|\s)grid-cols-2(\s|$)/)]);
    // With a part beside the figures, each takes half the row on wide screens.
    if (strip.children.length > 1) expect([path, strip.className]).toEqual([path, expect.stringMatching(/xl:grid-cols-2/)]);
  }
});

// SPECSFY: SPEC-0046 AC-037 US-001 FR-001 NFR-002
test("AC-037: the list of the sidebar scrolls, shows the open view and says there is more below", async () => {
  const seen: string[] = [];
  const original = (HTMLElement.prototype as any).scrollIntoView;
  (HTMLElement.prototype as any).scrollIntoView = function (this: HTMLElement) {
    seen.push((this.textContent ?? "").trim());
  };
  try {
    mount("/docker/images", rich());
    const list = await waitFor(() => {
      const found = document.querySelector("aside [data-side-list]") as HTMLElement | null;
      expect(found?.querySelector("[data-sub=\"docker\"] [aria-current=page]")).toBeTruthy();
      return found!;
    });
    // The list scrolls inside the column, between the brand and the version.
    expect(list.className).toMatch(/\boverflow-y-auto\b/);
    expect(list.className).toMatch(/\bmin-h-0\b/);
    // The open view is brought into sight on the change of route.
    await waitFor(() => expect(seen).toContain("Imagens"));
    // A taller list than the column says there is more below, and stops saying it at the end.
    Object.defineProperty(list, "scrollHeight", { configurable: true, value: 900 });
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 500 });
    list.scrollTop = 0;
    fireEvent.scroll(list);
    await waitFor(() => expect(list.hasAttribute("data-more-below")).toBe(true));
    const hint = list.parentElement!.querySelector("[data-more-hint]") as HTMLElement;
    expect(hint.className).toMatch(/opacity-100/);
    list.scrollTop = 400;
    fireEvent.scroll(list);
    await waitFor(() => expect(list.hasAttribute("data-more-below")).toBe(false));
    expect(list.hasAttribute("data-more-above")).toBe(true);
  } finally {
    (HTMLElement.prototype as any).scrollIntoView = original;
  }
});
