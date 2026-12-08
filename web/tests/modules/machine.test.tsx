/** Machine of the web: the live readings and what happens without a sensor (spec 0034, US-006). */
import { afterEach, expect, test } from "bun:test";
import { act, FakeSocket, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { machine, machineLive } from "./fixtures.ts";

afterEach(reset);

const subscribed = (socket: FakeSocket, topic: string) => {
  let on = false;
  for (const message of socket.sent) {
    if (!(message.topics ?? []).includes(topic)) continue;
    on = message.type === "subscribe";
  }
  return on;
};

// SPECSFY: SPEC-0034 AC-016 US-006 FR-008 FR-009 NFR-002
test("AC-016: the module follows the live readings and stops when the person leaves", async () => {
  const ui = mount("/machine", world({ machine: machine() }));
  const system = within(await ui.findByRole("region", { name: "Sistema" }));
  for (const text of ["vps-01", "6.12.74", "AMD EPYC 7B13", "kvm"]) await system.findByText(text);
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  const socket = FakeSocket.last();
  await waitFor(() => expect(subscribed(socket, "stats")).toBe(true));

  act(() => socket.emit("stats", machineLive(37)));
  const now = within(ui.getByRole("region", { name: "Agora" }));
  await now.findByText("37%");
  now.getByText(/0,42/);
  now.getByText("54 °C");
  const cores = within(ui.getByRole("region", { name: "Núcleos" }));
  expect(cores.getAllByRole("meter").length).toBe(4);
  expect(cores.getByRole("meter", { name: "Núcleo 3" }).getAttribute("aria-valuenow")).toBe("80");
  const net = within(ui.getByRole("grid", { name: "Rede" }));
  net.getByText("eth0");
  net.getByText("2,0 KB/s");
  const disks = within(ui.getByRole("grid", { name: "Discos" }));
  disks.getByText("nvme0n1");
  disks.getByText("4,0 KB/s");
  disks.getByText("8,0 KB/s");
  const processes = within(ui.getByRole("grid", { name: "Processos" }));
  processes.getByText("bun");
  processes.getByText("4242");

  act(() => socket.emit("stats", machineLive(64)));
  await now.findByText("64%");
  expect(now.queryByText("37%")).toBeNull();

  fireEvent.click(ui.getAllByRole("link", { name: /Sobre/ })[0]!);
  await ui.findByRole("heading", { level: 1, name: "Sobre" });
  await waitFor(() => expect(subscribed(socket, "stats")).toBe(false));
});

// SPECSFY: SPEC-0034 AC-018 US-006 FR-008 FR-009
test("AC-018: without a temperature sensor only that reading says so", async () => {
  const ui = mount("/machine", world({ machine: machine() }));
  await ui.findByRole("region", { name: "Sistema" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  act(() => FakeSocket.last().emit("stats", machineLive(21, [])));
  const now = within(ui.getByRole("region", { name: "Agora" }));
  await now.findByText("21%");
  now.getByText(/sem sensor/i);
  within(ui.getByRole("grid", { name: "Processos" })).getByText("bun");
});

// SPECSFY: SPEC-0034 AC-018 US-006 FR-009
test("AC-018: About stays available while the live connection is down", async () => {
  const ui = mount("/about", world());
  await ui.findByRole("heading", { level: 1, name: "Sobre" });
  await waitFor(() => expect(FakeSocket.instances.length).toBe(1));
  act(() => FakeSocket.last().drop(1006));
  // The version also sits in the footer of the sidebar since spec 0044.
  await within(ui.getByRole("region", { name: "Binário" })).findByText("2.0.0-dev.50");
  ui.getByRole("heading", { name: "Padrões" });
});
