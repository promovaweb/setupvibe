/**
 * Live Docker logs page and LogStream component tests (spec 0087, T020).
 */
import { afterEach, expect, test } from "bun:test";
import { act, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { CONTAINER_ID, docker } from "./fixtures.ts";

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  readonly url: string;
  readonly listeners = new Map<string, Set<(event: any) => void>>();
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: (event: any) => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (event: any) => void) {
    this.listeners.get(type)?.delete(listener);
  }

  emit(type: string, data?: unknown) {
    const event = data === undefined ? {} : { data: typeof data === "string" ? data : JSON.stringify(data) };
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event);
  }

  close() {
    this.closed = true;
  }
}

const originalEventSource = globalThis.EventSource;

function installFakeEventSource() {
  FakeEventSource.instances = [];
  (globalThis as unknown as { EventSource: unknown }).EventSource = FakeEventSource;
}

afterEach(() => {
  (globalThis as unknown as { EventSource: unknown }).EventSource = originalEventSource;
  FakeEventSource.instances = [];
  reset();
});

// SPECSFY: SPEC-0087 AC-001 AC-002 AC-010 US-001 FR-001 FR-002 FR-003 NFR-001
test("AC-001/AC-002: /docker/logs/service/:ref streams lines, highlights stderr, supports pause/filter/tail/clear and breadcrumb", async () => {
  installFakeEventSource();
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mount("/docker/logs/service/svc1", w);

  await ui.findByRole("heading", { name: "Logs de api" });
  const logRegion = ui.getByRole("log", { name: "Fluxo de logs" });
  expect(logRegion.getAttribute("aria-live")).toBe("off");

  // Breadcrumb has valid links and aria-current="page".
  const currentCrumb = document.querySelector('main nav li[aria-current="page"]');
  expect(currentCrumb?.textContent).toContain("Logs de api");

  expect(FakeEventSource.instances).toHaveLength(1);
  const es = FakeEventSource.instances[0]!;
  expect(es.url).toBe("/api/v1/docker/logs/stream?kind=service&ref=svc1&tail=200&timestamps=true");

  act(() => {
    es.emit("open");
    es.emit("line", { ts: "2026-12-22T17:10:01.000Z", stream: "stdout", task: "app_web.1", node: "mgr-1", line: "started ok" });
    es.emit("line", { ts: "2026-12-22T17:10:02.000Z", stream: "stderr", task: "app_web.2", node: "wrk-2", line: "connection failed" });
  });

  await within(logRegion).findByText("started ok");
  within(logRegion).getByText("app_web.1@mgr-1");
  within(logRegion).getByText("connection failed");
  within(logRegion).getByText("app_web.2@wrk-2");
  expect(logRegion.querySelector('[data-stream="stderr"]')).not.toBeNull();

  // Pause: buffers new lines and enables aria-live="polite".
  fireEvent.click(ui.getByRole("button", { name: "Pausar" }));
  expect(logRegion.getAttribute("aria-live")).toBe("polite");
  act(() => {
    es.emit("line", { ts: "2026-12-22T17:10:03.000Z", stream: "stdout", task: "app_web.1", node: "mgr-1", line: "queued while paused" });
  });
  await ui.findByText(/Pausado · 1 nova/);
  expect(within(logRegion).queryByText("queued while paused")).toBeNull();

  // Resume flushes queued lines.
  fireEvent.click(ui.getByRole("button", { name: "Continuar" }));
  await within(logRegion).findByText("queued while paused");

  // Filter narrows displayed lines.
  const filterInput = ui.getByLabelText("Filtrar linhas");
  fireEvent.change(filterInput, { target: { value: "failed" } });
  expect(within(logRegion).queryByText("started ok")).toBeNull();
  within(logRegion).getByText("connection failed");
  fireEvent.change(filterInput, { target: { value: "" } });

  // Clear empties the view.
  fireEvent.click(ui.getByRole("button", { name: "Limpar" }));
  await within(logRegion).findByText("Sem linhas no período.");

  // Switching tail reconnects with the selected tail.
  fireEvent.click(ui.getByRole("button", { name: "1000" }));
  await waitFor(() => expect(FakeEventSource.instances).toHaveLength(2));
  expect(es.closed).toBe(true);
  expect(FakeEventSource.instances[1]!.url).toContain("tail=1000");

  // End event stops the stream and shows end banner.
  act(() => {
    FakeEventSource.instances[1]!.emit("end", { reason: "eof" });
  });
  await ui.findByText(/Fim do fluxo/);
  expect(FakeEventSource.instances[1]!.closed).toBe(true);
});

// SPECSFY: SPEC-0087 AC-003 US-001 FR-002 NFR-001
test("AC-003: with Docker access off, /docker/logs shows permission state and never opens EventSource", async () => {
  installFakeEventSource();
  const w = world({ dockerEnabled: false, docker: docker() });
  const ui = mount(`/docker/logs/container/${encodeURIComponent(CONTAINER_ID)}`, w);

  await ui.findByText("O acesso ao Docker está desligado.");
  expect(ui.getByRole("link", { name: "Abrir Configurações" }).getAttribute("href")).toBe("/settings#acessos");
  expect(FakeEventSource.instances).toHaveLength(0);
});

// SPECSFY: SPEC-0087 AC-013 US-001 FR-001 NFR-001
test("AC-013: LogStream caps stored lines at 5000, dropping the oldest", async () => {
  installFakeEventSource();
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mount(`/docker/logs/container/${encodeURIComponent(CONTAINER_ID)}`, w);

  await ui.findByRole("heading", { name: "Logs de web-1" });
  const es = FakeEventSource.instances[0]!;
  act(() => {
    es.emit("open");
    for (let i = 1; i <= 5005; i++) {
      es.emit("line", { ts: null, stream: "stdout", line: `line-${i}` });
    }
  });

  await ui.findByText("5000 de 5000 linhas");
  const logRegion = ui.getByRole("log", { name: "Fluxo de logs" });
  expect(within(logRegion).queryByText("line-1")).toBeNull();
  expect(within(logRegion).queryByText("line-5")).toBeNull();
  within(logRegion).getByText("line-6");
  within(logRegion).getByText("line-5005");
});
