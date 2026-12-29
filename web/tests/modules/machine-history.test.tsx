/**
 * Spec 0059: Machine submenus, 24h/48h/72h/7d history charts, 48h forecast
 * (dashed line, uncertainty band, disk full ETA, insufficient data), live
 * WebSocket updates and Containers view.
 */
import { afterEach, expect, test } from "bun:test";
import { act, FakeSocket, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { machine, machineLive } from "./fixtures.ts";

afterEach(reset);

function sampleHistory() {
  const base = Date.now() - 24 * 3_600_000;
  return Array.from({ length: 24 }, (_, i) => ({
    at: new Date(base + i * 3_600_000).toISOString(),
    avg: 30 + i * 0.5,
    min: 25 + i * 0.5,
    max: 35 + i * 0.5,
  }));
}

function sampleForecast(metric: string) {
  const base = Date.now();
  const isDisk = metric.startsWith("disk_used:");
  return {
    metric,
    status: "ok",
    method: "theil_sen_seasonal",
    horizon_hours: 48,
    available_hours: 168,
    min_hours: 6,
    slope_per_day: isDisk ? 5_000_000_000 : 1.2,
    ...(isDisk
      ? {
          capacity: 100 * 1024 ** 3,
          full_at: new Date(base + 12 * 86_400_000).toISOString(),
          days_to_full: 12.4,
          growth_per_day: 5_000_000_000,
        }
      : {}),
    points: Array.from({ length: 48 }, (_, h) => ({
      at: new Date(base + (h + 1) * 3_600_000).toISOString(),
      value: isDisk ? 42 * 1024 ** 3 + h * 200_000_000 : 42 + h * 0.1,
      low: isDisk ? 40 * 1024 ** 3 + h * 150_000_000 : 38 + h * 0.1,
      high: isDisk ? 44 * 1024 ** 3 + h * 250_000_000 : 46 + h * 0.1,
    })),
  };
}

// SPECSFY: SPEC-0059 AC-007 US-003 FR-006 FR-007 FR-008 NFR-004
test("AC-007: Machine submenus render history, period selector (24h/48h/72h/Semana), 48h forecast and disk full ETA", async () => {
  const w = Object.assign(world({ machine: machine(), history: sampleHistory(), dockerEnabled: true }), {
    forecast: sampleForecast,
    statsItems: {
      docker_enabled: true,
      mounts: [{ mount: "/", device: "/dev/nvme0n1p2", fs_type: "ext4", size: 100 * 1024 ** 3, used: 41 * 1024 ** 3, available: 59 * 1024 ** 3, percent: 41, last_seen: new Date().toISOString() }],
      interfaces: [{ iface: "eth0", rx_bps: 2048, tx_bps: 1024, last_seen: new Date().toISOString() }],
      containers: [{ name: "postgres", image: "postgres:17", state: "running", cpu_pct: 12.4, mem_used: 512_000_000, mem_limit: 4_000_000_000, last_seen: new Date().toISOString() }],
    },
  });

  const ui = mount("/machine/cpu", w);
  await waitFor(() => expect(document.querySelector("aside [data-sub='machine']")).not.toBeNull());
  const sub = within(document.querySelector("aside [data-sub='machine']") as HTMLElement);
  for (const label of ["Visão geral", "CPU e load", "Memória", "Disco", "Rede", "Containers", "Processos"]) {
    sub.getByRole("link", { name: label });
  }

  // Forecast chart renders dashed forecast series, uncertainty band and Now divider
  await waitFor(() => expect(document.querySelector("[data-forecast-series='cpu']")).not.toBeNull());
  expect(document.querySelector("[data-forecast-band='cpu']")).not.toBeNull();
  expect(document.querySelector("[data-now-divider]")).not.toBeNull();

  // Period selector updates history.state without changing the address bar (spec 0111)
  fireEvent.click(ui.getByRole("radio", { name: "Semana" }));
  await waitFor(() => expect((ui.getByRole("radio", { name: "Semana" }) as HTMLInputElement).checked).toBe(true));
  expect(location.search).toBe("");
  fireEvent.click(ui.getByRole("radio", { name: "72 h" }));
  await waitFor(() => expect((ui.getByRole("radio", { name: "72 h" }) as HTMLInputElement).checked).toBe(true));
  expect(location.search).toBe("");
  fireEvent.click(ui.getByRole("radio", { name: "48 h" }));
  await waitFor(() => expect((ui.getByRole("radio", { name: "48 h" }) as HTMLInputElement).checked).toBe(true));
  expect(location.search).toBe("");

  // Navigate to Disk and check disk full ETA callout
  fireEvent.click(sub.getByRole("link", { name: "Disco" }));
  await waitFor(() => expect(document.querySelector("[data-disk-eta]")).not.toBeNull());

  // Navigate to Memory
  fireEvent.click(sub.getByRole("link", { name: "Memória" }));
  await waitFor(() => expect(document.querySelector("[data-forecast-series='mem_used']")).not.toBeNull());

  // Navigate to Containers and check tracked container table
  fireEvent.click(sub.getByRole("link", { name: "Containers" }));
  const grid = within(await ui.findByRole("grid", { name: "Containers registrados" }));
  grid.getByText("postgres");
});

// SPECSFY: SPEC-0059 AC-008 US-003 FR-006 FR-007 FR-008 NFR-004
test("AC-008: Containers view shows honest EmptyState when Docker access is disabled", async () => {
  const w = Object.assign(world({ machine: machine(), history: sampleHistory(), dockerEnabled: false }), {
    statsItems: { docker_enabled: false, mounts: [], interfaces: [], containers: [] },
  });
  const ui = mount("/machine/containers", w);
  await ui.findByText("Acesso ao Docker desligado");
  ui.getByRole("button", { name: "Abrir Configurações" });
});

// SPECSFY: SPEC-0059 AC-011 US-003 FR-006 FR-007 FR-008 NFR-004
test("AC-011: Insufficient history shows honest notice without fabricating forecast and keeps chart visible when socket drops", async () => {
  const ui = mount("/machine/cpu", world({ machine: machine(), history: sampleHistory() }));
  await waitFor(() => expect(document.querySelector("[data-forecast-notice]")).not.toBeNull());
  expect(document.querySelector("[data-forecast-series]")).toBeNull();

  // Live reading updates the chart and strip, and dropping the socket keeps the history visible
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  act(() => FakeSocket.last().emit("stats", machineLive(52)));
  await waitFor(() => expect(document.querySelector("[data-chart-forecast]")).not.toBeNull());
  act(() => FakeSocket.last().drop(1006));
  expect(document.querySelector("[data-chart-forecast]")).not.toBeNull();
});

// SPECSFY: SPEC-0059 AC-013 US-003 FR-007 FR-011 FR-012 NFR-004
test("AC-013: ForecastChart renders solid history markers and hollow forecast markers for every Machine item", async () => {
  const w = Object.assign(world({ machine: machine(), history: sampleHistory(), dockerEnabled: true }), {
    forecast: sampleForecast,
    statsItems: {
      docker_enabled: true,
      mounts: [{ mount: "/", device: "/dev/nvme0n1p2", fs_type: "ext4", size: 100 * 1024 ** 3, used: 41 * 1024 ** 3, available: 59 * 1024 ** 3, percent: 41, last_seen: new Date().toISOString() }],
      interfaces: [{ iface: "eth0", rx_bps: 2048, tx_bps: 1024, last_seen: new Date().toISOString() }],
      containers: [{ name: "postgres", image: "postgres:17", state: "running", cpu_pct: 12.4, mem_used: 512_000_000, mem_limit: 4_000_000_000, last_seen: new Date().toISOString() }],
    },
  });

  mount("/machine/cpu", w);
  await waitFor(() => expect(document.querySelectorAll("[data-point-kind='history']").length).toBeGreaterThan(0));
  expect(document.querySelectorAll("[data-point-kind='forecast']").length).toBeGreaterThan(0);
  // Distinct visual treatment without relying solely on color (solid vs hollow data attribute)
  expect(document.querySelector("[data-point-kind='history']")?.getAttribute("data-point-style")).toBe("solid");
  expect(document.querySelector("[data-point-kind='forecast']")?.getAttribute("data-point-style")).toBe("hollow");
});

// SPECSFY: SPEC-0059 AC-014 US-003 FR-007 FR-011 FR-012 NFR-004
test("AC-014: Keyboard and pointer interaction show guide line, active point and accessible tooltip with item, value and time", async () => {
  const w = Object.assign(world({ machine: machine(), history: sampleHistory(), dockerEnabled: true }), {
    forecast: sampleForecast,
  });
  mount("/machine/cpu", w);
  const plot = await waitFor(() => {
    const el = document.querySelector("[data-chart-interactive]") as HTMLElement | null;
    expect(el).not.toBeNull();
    return el!;
  });

  fireEvent.focus(plot);
  await waitFor(() => expect(document.querySelector("[data-chart-tooltip]")).not.toBeNull());
  expect(document.querySelector("[data-chart-guide]")).not.toBeNull();
  expect(document.querySelector("[data-chart-active-point]")).not.toBeNull();

  const tooltip = document.querySelector("[role='tooltip'][data-chart-tooltip]") as HTMLElement;
  expect(tooltip).not.toBeNull();
  expect(tooltip.textContent).toContain("%");

  // Step forward into forecast with ArrowRight, then jump to End (+48h) and Home (first history)
  fireEvent.keyDown(plot, { key: "End" });
  await waitFor(() => expect(document.querySelector("[data-chart-active-point]")?.getAttribute("data-point-kind")).toBe("forecast"));
  fireEvent.keyDown(plot, { key: "Home" });
  await waitFor(() => expect(document.querySelector("[data-chart-active-point]")?.getAttribute("data-point-kind")).toBe("history"));
  fireEvent.keyDown(plot, { key: "Escape" });
  await waitFor(() => expect(document.querySelector("[data-chart-tooltip]")).toBeNull());
});

// SPECSFY: SPEC-0059 AC-016 US-003 FR-011 FR-012 NFR-004
test("AC-016: Dense 7-day history caps visible static markers to avoid blobbing while keeping all samples navigable", async () => {
  const base = Date.now() - 168 * 3_600_000;
  const denseHistory = Array.from({ length: 168 }, (_, i) => ({
    at: new Date(base + i * 3_600_000).toISOString(),
    avg: 25 + Math.sin(i / 6) * 15,
    min: 20,
    max: 50,
  }));
  const w = Object.assign(world({ machine: machine(), history: denseHistory, dockerEnabled: true }), {
    forecast: sampleForecast,
  });
  const ui = mount("/machine/cpu", w);
  fireEvent.click(await ui.findByRole("radio", { name: "Semana" }));
  const plot = await waitFor(() => {
    const el = document.querySelector("[data-chart-interactive]") as HTMLElement | null;
    expect(el).not.toBeNull();
    return el!;
  });

  expect(plot.getAttribute("data-chart-sampling")).toBe("sampled");
  const visibleHistoryDots = document.querySelectorAll("[data-point-kind='history']").length;
  expect(visibleHistoryDots).toBeGreaterThan(0);
  expect(visibleHistoryDots).toBeLessThanOrEqual(48);

  // Every aggregated point remains reachable via keyboard
  expect(Number(plot.getAttribute("data-chart-total-points"))).toBeGreaterThanOrEqual(168);
});
