/**
 * Docker Swarm stack visual topology map tests (spec 0089, T027):
 * - StackMapPage at `/docker/stacks/:name/mapa` with layered SVG (`StackGraph`).
 * - Nodes (ports, services, networks, volumes, secrets, configs), edges,
 *   external dashed resources and file-vs-Swarm diff table.
 * - Keyboard focus + Enter/click on a service node opens the service panel
 *   with a direct link to `/docker/logs/service/:id`.
 * - Unmanaged stack renders Swarm-only map with "Sem arquivo fonte" banner and
 *   link to `/docker/stacks/fontes?stack=<name>`.
 */
import { afterEach, expect, test } from "bun:test";
import { fireEvent, mount, reset, within, world } from "../harness.tsx";
import { docker, stackDetails, stackGraphs } from "./fixtures.ts";

afterEach(reset);

// SPECSFY: SPEC-0089 AC-011 AC-012 US-003 FR-008 FR-009
test("T027: StackMapPage renders layered SVG nodes, edges, external markers, diffs, zoom, keyboard selection and service logs link", async () => {
  const w = world({
    dockerEnabled: true,
    docker: docker(),
    dockerStackDetails: stackDetails(),
    dockerStackGraphs: stackGraphs(),
  });

  const ui = mount("/docker/stacks/n8n-v3/mapa", w);
  const svg = await ui.findByRole("img", { name: "Mapa da stack n8n-v3" });

  // Services, ports and resources rendered as focusable role="button" nodes.
  const editorNode = within(svg).getByRole("button", { name: /Serviço · editor · 1\/1 · Em execução · Diferente/ });
  expect(editorNode.getAttribute("tabindex")).toBe("0");
  expect(editorNode.getAttribute("data-status")).toBe("diferente");

  const netNode = within(svg).getByRole("button", { name: /Rede · network_swarm_public · externo/ });
  expect(netNode.getAttribute("data-external")).toBe("true");
  expect(netNode.querySelector("rect")?.getAttribute("stroke-dasharray")).toBe("6 4");

  // Edges exist for port, network, volume, secret and config.
  const edgesGroup = within(svg).getByTestId("stack-graph-edges");
  expect(edgesGroup.querySelectorAll("path").length).toBe(6);

  // Zoom controls update percentage.
  expect(ui.getByTestId("stack-graph-zoom").textContent).toBe("100%");
  fireEvent.click(ui.getByRole("button", { name: "Aproximar" }));
  expect(ui.getByTestId("stack-graph-zoom").textContent).toBe("120%");
  fireEvent.click(ui.getByRole("button", { name: "Afastar" }));
  expect(ui.getByTestId("stack-graph-zoom").textContent).toBe("100%");
  fireEvent.click(ui.getByRole("button", { name: "Ajustar" }));
  expect(ui.getByTestId("stack-graph-zoom").textContent).toBe("100%");

  // Keyboard Enter on service node opens the detail panel with logs link.
  editorNode.focus();
  fireEvent.keyDown(editorNode, { key: "Enter" });
  const panel = within(ui.getByTestId("stack-map-detail-panel"));
  panel.getByText("n8nio/n8n:1.80.0");
  const logsLink = panel.getByRole("link", { name: "Ver logs" });
  expect(logsLink.getAttribute("href")).toBe("/docker/logs/service/svc_n8n_editor?name=n8n-v3_editor");

  // Diff table below the map lists file-vs-Swarm differences.
  const diffGrid = ui.getByRole("grid", { name: "Diferenças entre arquivo e Swarm" });
  within(diffGrid).getByText("editor");
  within(diffGrid).getByText("webhooks");
  within(diffGrid).getByText("No arquivo, não está rodando");
});

// SPECSFY: SPEC-0089 AC-013 US-003 FR-008
test("T027: unmanaged stack map shows Swarm-only resources and banner linking to stack selection", async () => {
  const w = world({
    dockerEnabled: true,
    docker: docker(),
    dockerStackDetails: stackDetails(),
    dockerStackGraphs: stackGraphs(),
  });

  const ui = mount("/docker/stacks/redis/mapa", w);
  await ui.findByRole("img", { name: "Mapa da stack redis" });
  ui.getByText("Sem arquivo fonte: o mapa mostra apenas os recursos em execução no Swarm.");
  const selectLinks = ui.getAllByRole("link", { name: "Selecionar arquivo fonte" });
  expect(selectLinks[0]!.getAttribute("href")).toBe("/docker/stacks/fontes?stack=redis");
  ui.getByText("Nenhuma diferença entre o arquivo fonte e o Swarm.");
});
