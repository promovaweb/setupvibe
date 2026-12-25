/**
 * Home (Painel) organized into thematic sections with content-proportional
 * cards on a fluid grid of at most 3 columns (spec 0057, DEC-005).
 */
import { afterEach, expect, test } from "bun:test";
import { act, FakeSocket, fireEvent, mount, overviewWithFailures, reset, stats, waitFor, within, world } from "./harness.tsx";
import * as sample from "./modules/fixtures.ts";

afterEach(reset);

function fullOverview() {
  return {
    at: "2026-12-09T13:00:00.000Z",
    next: { key: "overview.nextFix", target: "doctor" },
    cards: [
      { module: "inventory", number: 1, title_key: "tab.inventory", state: "error" as const, summary: [{ label: "summary.installed", value: "3" }, { label: "summary.outdated", value: "1", tone: "warn" as const }, { label: "status.failed", value: "1", tone: "error" as const }] },
      { module: "user", number: 2, title_key: "tab.user", state: "warn" as const, summary: [{ label: "overview.state", value: "2", value_key: "user.pending", tone: "warn" as const }, { label: "overview.init", value: "pending", value_key: "overview.initPending", tone: "warn" as const }] },
      { module: "doctor", number: 3, title_key: "tab.doctor", state: "error" as const, summary: [{ label: "doctor.problems", value: "1", tone: "error" as const }, { label: "doctor.warnings", value: "2", tone: "warn" as const }] },
      { module: "logs", number: 4, title_key: "tab.logs", state: "error" as const, summary: [{ label: "logs.runs", value: "20" }, { label: "status.failed", value: "1", tone: "error" as const }] },
      { module: "tailscale", number: 5, title_key: "tab.tailscale", state: "ok" as const, summary: [] },
      { module: "machine", number: 6, title_key: "tab.machine", state: "ok" as const, summary: [{ label: "mc.host", value: "agenciasyncadev" }, { label: "about.system", value: "linux x64" }, { label: "mc.uptime", value: "2 d 8 h" }] },
      { module: "about", number: 7, title_key: "tab.about", state: "ok" as const, summary: [{ label: "ts.version", value: "2.0.0-dev.103" }, { label: "user.edition", value: "linux" }] },
      { module: "docker", number: 8, title_key: "nav.docker", state: "ok" as const, summary: [] },
      { module: "service", number: 9, title_key: "nav.settings", state: "ok" as const, summary: [] },
    ],
  };
}

function richWorld(overrides: Parameters<typeof world>[0] = {}) {
  return world({
    edition: "linux",
    hostname: "agenciasyncadev",
    dockerEnabled: true,
    stats: stats(37),
    overview: fullOverview(),
    inventory: sample.inventory(),
    users: sample.users(),
    doctor: sample.doctor(),
    logs: sample.logs(),
    tailscale: sample.tailscale(),
    docker: sample.docker(),
    apiKey: { exists: true, prefix: "svk_3f9a1c7e", createdAt: "2026-12-01T10:00:00.000Z" },
    connection: { secure: true, reason: "tailnet" },
    system: {
      version: "2.0.0-dev.103",
      os: "Ubuntu",
      os_version: "24.04",
      arch: "x64",
      update: { current: "2.0.0-dev.103", latest: "2.0.0-dev.103", updateAvailable: true, source: "cache" },
    },
    ...overrides,
  });
}

// SPECSFY: SPEC-0057 AC-001 US-001 FR-001 FR-002 FR-005 NFR-001 NFR-002
test("AC-001: the Home renders named sections on a max-3-column fluid grid with closed rows and content-sized cards", async () => {
  const ui = mount("/", richWorld());
  const sections = await waitFor(() => {
    const found = [...document.querySelectorAll("[data-home-section]")] as HTMLElement[];
    expect(found.length).toBe(6);
    return found;
  });
  expect(sections.map((el) => el.getAttribute("data-home-section"))).toEqual([
    "machine",
    "tools",
    "health",
    "virtual",
    "network",
    "service",
  ]);
  for (const name of [
    "Sistema e recursos",
    "Ferramentas e itens instalados",
    "Saúde e manutenção",
    "Contêineres e virtualização",
    "Rede e acesso",
    "Serviço e sistema",
  ]) {
    expect(ui.getByRole("heading", { level: 2, name })).toBeDefined();
  }
  const grids = [...document.querySelectorAll("[data-home-section] [data-layout='fluid']")] as HTMLElement[];
  expect(grids.length).toBe(6);
  for (const grid of grids) {
    expect(grid.className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
    expect(grid.className).toContain("lg:grid-cols-2");
    expect(grid.className).toContain("2xl:grid-cols-3");
    expect(grid.className).not.toContain("xl:grid-cols-12");
    expect(grid.className).toContain("gap-gutter");
  }
  const cards = [...document.querySelectorAll("[data-home-card]")] as HTMLElement[];
  expect(cards.length).toBeGreaterThanOrEqual(10);
  const allowed = new Set(["1", "2", "3"]);
  for (const card of cards) {
    expect(allowed.has(card.getAttribute("data-card-size") ?? "")).toBe(true);
  }
  // Every section row closes at 3 columns in 2xl without leaving holes (multi-card rows sum to 3; sole-card sections span 3).
  for (const section of sections) {
    const sectionCards = [...section.querySelectorAll("[data-home-card]")] as HTMLElement[];
    const sum = sectionCards.reduce((total, el) => total + Number(el.getAttribute("data-card-size")), 0);
    expect([section.getAttribute("data-home-section"), sum % 3]).toEqual([section.getAttribute("data-home-section"), 0]);
  }
  // No legacy 1x1 squeezed bento grid on the Home.
  expect(document.querySelector("[data-bento]")).toBeNull();
});

// SPECSFY: SPEC-0057 AC-002 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-001 NFR-002
test("AC-002: Machine and resources section shows live gauges, next step, disk mounts and machine identity", async () => {
  const ui = mount("/", richWorld());
  const section = await waitFor(() => {
    const el = document.querySelector('[data-home-section="machine"]') as HTMLElement | null;
    expect(el).not.toBeNull();
    return el!;
  });
  const scope = within(section);
  // Live gauges
  const now = await scope.findByRole("region", { name: "Agora" });
  await within(now).findByText("37%");
  // Next step banner
  const next = await scope.findByRole("link", { name: /Abra o Doctor/ });
  expect(next.getAttribute("href")).toBe("/doctor");
  // Disk usage by mount point from GET /api/v1/disks: with 1 mount point it stays compact at 1 col
  // and Machine closes the 3-col row at 2 cols.
  const disksCard = await waitFor(() => {
    const el = section.querySelector('[data-home-card="disks"]') as HTMLElement | null;
    expect(el?.textContent).toContain("/");
    expect(el?.textContent).toContain("41%");
    return el!;
  });
  expect(disksCard.getAttribute("data-card-size")).toBe("1");
  expect(disksCard.getAttribute("href") ?? disksCard.querySelector("a")?.getAttribute("href")).toBe("/machine/storage");
  // Machine identity card without truncating hostname
  const machineCard = section.querySelector('[data-home-card="machine"]') as HTMLElement;
  expect(machineCard).not.toBeNull();
  expect(machineCard.getAttribute("data-card-size")).toBe("2");
  expect(machineCard.textContent).toContain("agenciasyncadev");
  expect(machineCard.textContent).toContain("2 d 8 h");
  expect(machineCard.getAttribute("href") ?? machineCard.querySelector("a")?.getAttribute("href")).toBe("/machine");
});

// SPECSFY: SPEC-0057 AC-003 US-001 US-002 FR-001 FR-002 FR-003 FR-004 NFR-001
test("AC-003: Tools and Health sections show inventory distribution, pending updates, doctor findings and recent runs", async () => {
  // Even if /overview lags behind with "ok" and 0 failures, /api/v1/inventory drives the card numbers, bar and state.
  const staleOverview = fullOverview();
  staleOverview.cards[0] = {
    module: "inventory",
    number: 1,
    title_key: "tab.inventory",
    state: "ok",
    summary: [{ label: "summary.installed", value: "3" }, { label: "summary.outdated", value: "0" }, { label: "status.failed", value: "0" }],
  };
  mount("/", richWorld({ overview: staleOverview }));
  const pendingCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="pending-updates"]') as HTMLElement | null;
    expect(el?.textContent).toContain("Node");
    expect(el?.textContent).toContain("24.1.0");
    return el!;
  });
  expect(pendingCard.getAttribute("href") ?? pendingCard.querySelector("a")?.getAttribute("href")).toBe("/inventory");

  const invCard = document.querySelector('[data-home-card="inventory"]') as HTMLElement;
  expect(invCard).not.toBeNull();
  expect(invCard.querySelector('[data-chart="distribution"]')).not.toBeNull();
  expect(invCard.getAttribute("href") ?? invCard.querySelector("a")?.getAttribute("href")).toBe("/inventory");
  // Counts, bar and badge all come from /api/v1/inventory, never contradicting PendingUpdatesCard.
  const figures = [...invCard.querySelectorAll("dl dd")].map((el) => el.textContent);
  expect(figures).toEqual(["3", "1", "1"]);
  expect(invCard.textContent).toContain("com falha");
  expect(invCard.textContent).not.toContain("em ordem");

  const doctorCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="doctor"]') as HTMLElement | null;
    expect(el?.textContent).toContain("curl, git");
    return el!;
  });
  expect(doctorCard.getAttribute("href") ?? doctorCard.querySelector("a")?.getAttribute("href")).toBe("/doctor");

  const logsCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="logs"]') as HTMLElement | null;
    expect(el?.textContent).toContain("20");
    expect(el?.textContent).toContain("install");
    return el!;
  });
  expect(logsCard.getAttribute("href") ?? logsCard.querySelector("a")?.getAttribute("href")).toBe("/logs");
});

// SPECSFY: SPEC-0057 AC-004 US-002 FR-001 FR-003 FR-004 FR-005 NFR-002
test("AC-004: Containers, Tailscale online peers and Users cards reflect real API state including disabled Docker", async () => {
  mount("/", richWorld());
  const dockerCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="docker"]') as HTMLElement | null;
    expect(el?.textContent).toContain("web-1");
    expect(el?.textContent).toContain("db-1");
    return el!;
  });
  expect(dockerCard.getAttribute("href") ?? dockerCard.querySelector("a")?.getAttribute("href")).toBe("/docker");

  const tsCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="tailscale"]') as HTMLElement | null;
    expect(el?.textContent).toContain("100.64.0.1");
    expect(el?.textContent).toContain("notebook");
    return el!;
  });
  expect(tsCard.getAttribute("href") ?? tsCard.querySelector("a")?.getAttribute("href")).toBe("/tailscale/peers");

  const usersCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="users"]') as HTMLElement | null;
    expect(el?.textContent).toContain("2");
    return el!;
  });
  expect(usersCard.getAttribute("href") ?? usersCard.querySelector("a")?.getAttribute("href")).toBe("/users");

  // With Docker disabled and no QEMU, the sole card in the section spans the full row (3) as a compact horizontal strip.
  reset();
  mount("/", richWorld({ dockerEnabled: false }));
  const offDocker = await waitFor(() => {
    const el = document.querySelector('[data-home-card="docker"]') as HTMLElement | null;
    expect(el?.textContent).toContain("desabilitado");
    return el!;
  });
  expect(offDocker.getAttribute("data-card-size")).toBe("3");
  expect(offDocker.hasAttribute("data-card-strip")).toBe(true);
  expect(offDocker.getAttribute("href") ?? offDocker.querySelector("a")?.getAttribute("href")).toBe("/settings");
});

// SPECSFY: SPEC-0057 AC-005 US-002 FR-002 FR-003 FR-004 FR-005 NFR-001 NFR-002
test("AC-005: Service and About cards show real config and version, and empty or failed cards degrade independently", async () => {
  mount("/", richWorld({ logs: { runs: [], events: {} }, doctor: undefined }));
  const serviceCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="service"]') as HTMLElement | null;
    expect(el?.textContent).toContain("svk_3f9a1c7e");
    return el!;
  });
  expect(serviceCard.getAttribute("href") ?? serviceCard.querySelector("a")?.getAttribute("href")).toBe("/settings");

  const aboutCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="about"]') as HTMLElement | null;
    expect(el?.textContent).toContain("2.0.0-dev.103");
    expect(el?.textContent).toContain("2.0.0-dev.103");
    return el!;
  });
  expect(aboutCard.getAttribute("href") ?? aboutCard.querySelector("a")?.getAttribute("href")).toBe("/about");

  // Empty logs shows an explicit empty state.
  const logsCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="logs"]') as HTMLElement | null;
    expect(el?.querySelector("[data-card-empty]")).not.toBeNull();
    return el!;
  });
  expect(logsCard).not.toBeNull();

  // Missing doctor route (404) shows an error with retry button without blocking other sections.
  const doctorCard = await waitFor(() => {
    const el = document.querySelector('[data-home-card="doctor"]') as HTMLElement | null;
    expect(el?.querySelector("button")).not.toBeNull();
    return el!;
  });
  expect(doctorCard.textContent).toContain("Tentar de novo");
});

// SPECSFY: SPEC-0057 AC-006 US-001 US-002 FR-001 FR-004 FR-005 NFR-001 NFR-002
test("AC-006: Painel renders single-view sections without tabs, accepts /?tab=history cleanly, and updates live via WebSocket", async () => {
  const w = richWorld({ overview: overviewWithFailures(2) });
  const ui = mount("/", w);
  const now = await ui.findByRole("region", { name: "Agora" });
  expect(document.querySelectorAll("[data-page-tabs]").length).toBe(0);
  expect(ui.queryAllByRole("tablist").length).toBe(0);
  expect(ui.queryAllByRole("tab").length).toBe(0);

  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  const socket = FakeSocket.last();
  const root = document.getElementById("root")?.firstChild ?? document.body.firstChild;

  act(() => socket.emit("stats", stats(71)));
  await within(now).findByText("71%");
  act(() => socket.emit("overview", overviewWithFailures(0)));
  await ui.findByRole("link", { name: /Nada pendente/ });
  expect(document.getElementById("root")?.firstChild ?? document.body.firstChild).toBe(root);

  // Legacy /?tab=history link opens the same single-view Painel without error and without tabs.
  reset();
  const legacy = mount("/?tab=history", richWorld());
  await legacy.findByRole("heading", { level: 1, name: "Painel" });
  await waitFor(() => expect(document.querySelectorAll("[data-home-section]").length).toBe(6));
  expect(document.querySelectorAll("[data-page-tabs]").length).toBe(0);
  expect(legacy.queryAllByRole("tablist").length).toBe(0);
  expect(document.querySelectorAll("[data-chart-history]").length).toBe(0);
});
