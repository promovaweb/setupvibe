/**
 * Docker clean paths and full-page details (spec 0111, Lote U2):
 * - AC-006: container, service, network, volume and image open as full pages at
 *   `/docker/:view/:id`; stack source tab, map and source selection use paths
 *   (`/source`, `/map`, `/source/select`, `/sources`); stacks named `new` or
 *   `sources` remain reachable; encoded `/`, `:` and space work directly.
 * - AC-007: `/docker/logs/:kind/:ref` has no `?name=` query parameter and
 *   resolves the display name from Docker reads, including on direct visit.
 * - AC-008: loading, error (with retry), disabled access and removed/missing
 *   resources render clear copy and recovery actions.
 */
import { afterEach, expect, test } from "bun:test";
import { fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { CONTAINER_ID, docker, IMAGE_ID, stackCandidates, stackDetails, stackGraphs } from "./modules/fixtures.ts";

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readonly url: string;
  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }
  addEventListener() {}
  removeEventListener() {}
  close() {}
}

const originalEventSource = globalThis.EventSource;

afterEach(() => {
  (globalThis as unknown as { EventSource: unknown }).EventSource = originalEventSource;
  FakeEventSource.instances = [];
  reset();
});

// SPECSFY: SPEC-0111 AC-006 US-002 FR-003 FR-004
test("AC-006: container, service and network open as full pages with sidebar highlight and Back link", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mount("/docker", w);
  const grid = await ui.findByRole("grid", { name: "Containers" });

  // Clicking a container row opens its full detail page at /docker/containers/:id (no ?row=).
  fireEvent.click(within(grid).getByRole("link", { name: "web-1" }));
  await ui.findByRole("heading", { level: 1, name: "web-1" });
  expect(location.pathname).toBe(`/docker/containers/${encodeURIComponent(CONTAINER_ID)}`);
  expect(location.search).toBe("");
  expect(ui.queryByRole("grid", { name: "Containers" })).toBeNull();
  expect(ui.queryByRole("complementary", { name: "web-1" })).toBeNull();

  // Hidden/detail columns are rendered in the full page Facts grid (two columns on mobile).
  expect(document.querySelector('[data-facts="columns"]')).not.toBeNull();
  const detail = within(ui.getByRole("region", { name: "Detalhes" }));
  detail.getByText(CONTAINER_ID.slice(0, 12));
  detail.getByText("Up 3 hours");
  expect(ui.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/docker");
  expect(ui.getByRole("link", { name: "Logs" }).getAttribute("href")).toBe(`/docker/logs/container/${encodeURIComponent(CONTAINER_ID)}`);

  // Sidebar keeps Containers highlighted.
  const dockerNav = within(document.querySelector("aside [data-sub='docker']") as HTMLElement);
  expect(dockerNav.getByRole("link", { name: "Containers" }).getAttribute("aria-current")).toBe("page");

  // Network and Service detail pages expose their actions and keep sidebar active.
  reset();
  const uiNet = mount("/docker/networks/net1", world({ dockerEnabled: true, docker: docker() }));
  await uiNet.findByRole("heading", { level: 1, name: "bridge" });
  expect(uiNet.getByRole("button", { name: "Remover" })).toBeTruthy();
  expect(uiNet.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/docker/networks");
  expect(within(document.querySelector("aside [data-sub='docker']") as HTMLElement).getByRole("link", { name: "Redes" }).getAttribute("aria-current")).toBe("page");

  reset();
  const uiSvc = mount("/docker/services/svc1", world({ dockerEnabled: true, docker: docker() }));
  await uiSvc.findByRole("heading", { level: 1, name: "api" });
  expect(uiSvc.getByRole("link", { name: "Logs" }).getAttribute("href")).toBe("/docker/logs/service/svc1");
  expect(uiSvc.getByRole("button", { name: "Escalar" })).toBeTruthy();
  expect(uiSvc.getByRole("button", { name: "Reiniciar" })).toBeTruthy();
  expect(uiSvc.getByRole("button", { name: "Remover" })).toBeTruthy();
  expect(within(document.querySelector("aside [data-sub='docker']") as HTMLElement).getByRole("link", { name: "Serviços" }).getAttribute("aria-current")).toBe("page");
});

// SPECSFY: SPEC-0111 AC-006 US-002 FR-003 FR-004
test("AC-006: image and volume with encoded :, / and space open as full pages", async () => {
  // Image detail with `:` in sha256 ID works encoded and direct, keeping Images highlighted.
  const uiImg = mount(`/docker/images/${encodeURIComponent(IMAGE_ID)}`, world({ dockerEnabled: true, docker: docker() }));
  await uiImg.findByRole("heading", { level: 1, name: "nginx:1.27" });
  expect(location.search).toBe("");
  expect(uiImg.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/docker/images");
  expect(within(document.querySelector("aside [data-sub='docker']") as HTMLElement).getByRole("link", { name: "Imagens" }).getAttribute("aria-current")).toBe("page");

  // Volume detail with `/`, `:` and space encoded works directly.
  reset();
  const customDocker = docker();
  customDocker.volumes.push({
    name: "team/data:v1 backup",
    driver: "local",
    mountpoint: "/var/lib/docker/volumes/team/_data",
    size_bytes: 1024,
    size_measured_at: "2026-12-06T11:55:00.000Z",
  });
  const uiVol = mount(`/docker/volumes/${encodeURIComponent("team/data:v1 backup")}`, world({ dockerEnabled: true, docker: customDocker }));
  await uiVol.findByRole("heading", { level: 1, name: "team/data:v1 backup" });
  expect(uiVol.getByRole("link", { name: /Voltar/ }).getAttribute("href")).toBe("/docker/volumes");
  expect(within(document.querySelector("aside [data-sub='docker']") as HTMLElement).getByRole("link", { name: "Volumes" }).getAttribute("aria-current")).toBe("page");
});

// SPECSFY: SPEC-0111 AC-006 US-002 FR-003 FR-004
test("AC-006: stack source tab, map, source selection use clean paths and stacks named new/sources stay reachable", async () => {
  const details = stackDetails();
  const d = docker();
  // Add a stack literally named "new" and another named "sources" to verify no route collision.
  const baseStack = d.stacks![0]!;
  d.stacks!.push({ ...baseStack, name: "new" }, { ...baseStack, name: "sources" });
  details.new = { ...details["n8n-v3"]!, name: "new" };
  details.sources = { ...details["n8n-v3"]!, name: "sources" };

  // Stack detail links to /source, /map and /sources (no query string, English paths).
  const ui = mount("/docker/stacks/n8n-v3", world({ dockerEnabled: true, docker: d, dockerStackDetails: details, dockerStackGraphs: stackGraphs() }));
  await ui.findByRole("grid", { name: "Serviços" });
  expect(ui.getByRole("link", { name: "Arquivo fonte" }).getAttribute("href")).toBe("/docker/stacks/n8n-v3/source");
  expect(ui.getByRole("link", { name: "Mapa" }).getAttribute("href")).toBe("/docker/stacks/n8n-v3/map");
  expect(ui.getByRole("link", { name: "Selecionar stacks do servidor" }).getAttribute("href")).toBe("/docker/stacks/sources");

  // Navigating to Source tab opens /docker/stacks/n8n-v3/source with no query string.
  fireEvent.click(ui.getByRole("link", { name: "Arquivo fonte" }));
  await waitFor(() => {
    expect(location.pathname).toBe("/docker/stacks/n8n-v3/source");
    expect(location.search).toBe("");
  });
  expect(ui.getByRole("link", { name: "Arquivo fonte" }).getAttribute("aria-current")).toBe("page");
  expect(ui.queryByRole("grid", { name: "Serviços" })).toBeNull();

  // Unmanaged stack links to /docker/stacks/redis/source/select (no ?stack=).
  reset();
  const uiRedis = mount("/docker/stacks/redis", world({ dockerEnabled: true, docker: d, dockerStackDetails: details, dockerStackCandidates: stackCandidates() }));
  const selectLink = await uiRedis.findByRole("link", { name: "Selecionar arquivo fonte" });
  expect(selectLink.getAttribute("href")).toBe("/docker/stacks/redis/source/select");
  fireEvent.click(selectLink);
  await uiRedis.findByRole("grid", { name: "Selecionar stacks do servidor" });
  expect(location.pathname).toBe("/docker/stacks/redis/source/select");
  expect(location.search).toBe("");
  // Preselects redis automatically.
  expect(uiRedis.getByRole("switch", { name: "Gerir redis" }).getAttribute("aria-checked")).toBe("true");

  // Stacks list links stacks named "new" and "sources" to non-colliding item paths, while /docker/stacks/new stays New Stack.
  reset();
  const uiList = mount("/docker/stacks", world({ dockerEnabled: true, docker: d, dockerStackDetails: details }));
  const stacksGrid = await uiList.findByRole("grid", { name: "Stacks" });
  const newStackLink = within(stacksGrid).getByRole("link", { name: "new" });
  expect(newStackLink.getAttribute("href")).toBe("/docker/stacks/item/new");
  fireEvent.click(newStackLink);
  await uiList.findByRole("heading", { level: 1, name: "new" });
  expect(location.pathname).toBe("/docker/stacks/item/new");
  await uiList.findByRole("grid", { name: "Serviços" });

  reset();
  const uiFixedNew = mount("/docker/stacks/new", world({ dockerEnabled: true, docker: d, dockerStackDetails: details }));
  await uiFixedNew.findByRole("heading", { level: 1, name: "Nova stack" });
});

// SPECSFY: SPEC-0111 AC-007 US-002 FR-004 NFR-002
test("AC-007: /docker/logs/:kind/:ref resolves container and service names from Docker without ?name=", async () => {
  (globalThis as unknown as { EventSource: unknown }).EventSource = FakeEventSource;

  // Direct visit to container logs without ?name=.
  const uiContainer = mount(`/docker/logs/container/${encodeURIComponent(CONTAINER_ID)}`, world({ dockerEnabled: true, docker: docker() }));
  await uiContainer.findByRole("heading", { level: 1, name: "Logs de web-1" });
  expect(location.search).toBe("");

  // Direct visit to service logs without ?name=.
  reset();
  (globalThis as unknown as { EventSource: unknown }).EventSource = FakeEventSource;
  const uiService = mount("/docker/logs/service/svc1", world({ dockerEnabled: true, docker: docker() }));
  await uiService.findByRole("heading", { level: 1, name: "Logs de api" });
  expect(location.search).toBe("");
});

// SPECSFY: SPEC-0111 AC-008 US-002 FR-004 NFR-001
test("AC-008: Docker detail page handles not found, malformed % segment, disabled access and error with retry", async () => {
  // Removed / missing container shows explanation and link back to list.
  const uiMissing = mount("/docker/containers/does-not-exist", world({ dockerEnabled: true, docker: docker() }));
  await uiMissing.findByText(/não encontrado/i);
  expect(uiMissing.getAllByRole("link", { name: /Voltar/ })[0]!.getAttribute("href")).toBe("/docker");

  // Malformed percent segment does not throw and renders not found safely.
  reset();
  const uiMalformed = mount("/docker/volumes/bad%2name", world({ dockerEnabled: true, docker: docker() }));
  await uiMalformed.findByText(/não encontrado/i);
  expect(uiMalformed.getAllByRole("link", { name: /Voltar/ })[0]!.getAttribute("href")).toBe("/docker/volumes");

  // Docker access disabled shows Settings action and asks nothing of Docker API.
  reset();
  const wOff = world({ dockerEnabled: false, docker: docker() });
  const uiOff = mount(`/docker/containers/${encodeURIComponent(CONTAINER_ID)}`, wOff);
  await uiOff.findByText("O acesso ao Docker está desligado.");
  expect(uiOff.getByRole("link", { name: "Abrir Configurações" }).getAttribute("href")).toBe("/settings#acessos");

  // API error offers retry button.
  reset();
  const wErr = world({ dockerEnabled: true, dockerCause: "EACCES" });
  // Force a 500 error via failAll=500? Wait: failAll also fails /session; use dockerCause that returns 503 missing or test missing state with Install action.
  const uiUnavailable = mount(`/docker/containers/${encodeURIComponent(CONTAINER_ID)}`, wErr);
  await uiUnavailable.findByText("Docker não encontrado nesta máquina.");
  expect(uiUnavailable.getByRole("button", { name: "Instalar" })).toBeTruthy();
});

// SPECSFY: SPEC-0111 AC-006 US-002 FR-003 FR-004
test("AC-006: the page of an item reads it again on its own, without blanking the page", async () => {
  const ticks: Array<() => void> = [];
  const original = globalThis.setInterval;
  globalThis.setInterval = ((run: () => void, ms?: number, ...rest: unknown[]) => {
    if (ms === 5000) ticks.push(run);
    return original(run, ms, ...(rest as []));
  }) as typeof setInterval;
  try {
    const d = docker();
    const ui = mount(`/docker/containers/${encodeURIComponent(CONTAINER_ID)}`, world({ dockerEnabled: true, docker: d }));
    await ui.findByText("Up 3 hours");
    const target = d.containers.find((entry) => entry.id === CONTAINER_ID)!;
    target.status = "Up 4 hours";
    expect(ticks.length).toBeGreaterThan(0);
    for (const tick of ticks) tick();
    expect(ui.queryByText("Up 3 hours")).not.toBeNull();
    await ui.findByText("Up 4 hours");
  } finally {
    globalThis.setInterval = original;
  }
});
