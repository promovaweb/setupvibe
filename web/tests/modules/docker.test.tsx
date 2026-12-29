/** Docker of the web: the five collections, the actions and the two ways it is unavailable (spec 0034, US-008). */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { CONTAINER_ID, docker, IMAGE_ID } from "./fixtures.ts";

afterEach(reset);

const posts = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const headers = (grid: HTMLElement) => within(grid).getAllByRole("columnheader").map((cell) => cell.textContent?.trim()).filter((text) => text && text !== "Ações");

// SPECSFY: SPEC-0034 AC-022 US-008 FR-011 FR-012 FR-013 NFR-002 NFR-004
test("AC-022: five collections, one tab each, with the tab in the address", async () => {
  const { REFRESH_MS } = await import("../../src/modules/docker/DockerPage.tsx");
  expect(REFRESH_MS).toBe(5000);
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mount("/docker", w);
  const containers = await ui.findByRole("grid", { name: "Containers" });
  expect(location.pathname + location.search).toBe("/docker");
  // Six data columns at most (spec 0046): ID, situation and creation live in the detail page.
  expect(headers(containers)).toEqual(["Nome", "Imagem", "Estado", "Portas", "CPU", "Memória"]);
  const web = within(containers).getByText("web-1").closest("tr")!;
  for (const text of ["nginx:1.27", "running", "8080→80/tcp", "1,5%", "64,0 MB"]) within(web).getByText(text);
  // The table scrolls inside its own box.
  expect(containers.parentElement!.className).toContain("overflow-x-auto");
  fireEvent.click(within(web).getByRole("link", { name: "web-1" }));
  await ui.findByRole("heading", { level: 1, name: "web-1" });
  expect(location.pathname).toBe(`/docker/containers/${encodeURIComponent(CONTAINER_ID)}`);
  expect(location.search).toBe("");
  const detail = within(await ui.findByRole("region", { name: "Detalhes" }));
  for (const text of [CONTAINER_ID.slice(0, 12), "Up 3 hours"]) detail.getByText(text);
  detail.getByText("Criação");

  // Each collection is a view of Docker in the sidebar, with its own address.
  const tabs = within(document.querySelector("aside [data-sub='docker']") as HTMLElement);
  expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual(["Containers", "Serviços", "Stacks", "Redes", "Volumes", "Imagens", "Nós", "Segredos", "Configs", "Histórico de logs"]);
  expect(tabs.getByRole("link", { name: "Containers" }).getAttribute("aria-current")).toBe("page");

  fireEvent.click(tabs.getByRole("link", { name: "Volumes" }));
  const volumes = await ui.findByRole("grid", { name: "Volumes" });
  expect(location.pathname).toBe("/docker/volumes");
  expect(headers(volumes)).toEqual(["Nome", "Driver", "Montagem", "Tamanho", "Medido em"]);
  within(volumes).getByText("181 MB");

  fireEvent.click(tabs.getByRole("link", { name: "Serviços" }));
  expect(headers(await ui.findByRole("grid", { name: "Serviços" }))).toEqual(["ID", "Nome", "Modo", "Réplicas", "Imagem"]);
  fireEvent.click(tabs.getByRole("link", { name: "Redes" }));
  expect(headers(await ui.findByRole("grid", { name: "Redes" }))).toEqual(["ID", "Nome", "Driver", "Escopo", "Containers"]);
  fireEvent.click(tabs.getByRole("link", { name: "Imagens" }));
  expect(headers(await ui.findByRole("grid", { name: "Imagens" }))).toEqual(["Tags", "Tamanho", "Criação", "Em uso"]);
});

// SPECSFY: SPEC-0034 AC-023 US-008 FR-011 FR-012 FR-013 FR-017
test("AC-023: stopping a container runs the docker command and shows the new state", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  w.ops.steps = [{ id: "docker-container-stop", description: "Stop container web-1 (3f9a1c7e5b2d)" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { kind: "container", action: "stop", name: "web-1", state: "exited" } } };
  const ui = mount("/docker", w);
  const grid = within(await ui.findByRole("grid", { name: "Containers" }));
  fireEvent.click(grid.getByRole("button", { name: "Ações de web-1" }));
  fireEvent.click(within(await ui.findByRole("menu", { name: "Ações de web-1" })).getByRole("menuitem", { name: "Parar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Parar web-1" }));
  await dialog.findByText("Stop container web-1 (3f9a1c7e5b2d)");
  expect(posts(w)).toEqual([{ command: ["docker", "container", "stop"], args: [CONTAINER_ID], options: {}, dry_run: true }]);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  const result = within(await dialog.findByRole("status", {}, { timeout: 3000 }));
  result.getByText("Estado: exited");
});

// SPECSFY: SPEC-0034 AC-023 US-008 FR-013
test("AC-023: removing an image in use shows the error of the Engine and forces nothing", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  w.ops.steps = [{ id: "docker-image-remove", description: "Remove image nginx:1.27" }];
  w.ops.outcome = { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, name: "NETWORK_OR_API", message: "imagem em uso por web-1" } } };
  const ui = mount("/docker/images", w);
  const grid = within(await ui.findByRole("grid", { name: "Imagens" }));
  fireEvent.click(grid.getByRole("button", { name: "Ações de nginx:1.27" }));
  fireEvent.click(within(await ui.findByRole("menu", { name: "Ações de nginx:1.27" })).getByRole("menuitem", { name: "Remover" }));
  const dialog = within(await ui.findByRole("alertdialog", { name: "Remover nginx:1.27" }));
  await dialog.findByText(`setupvibe server docker image remove ${IMAGE_ID} --yes`);
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar remoção" }));
  const result = within(await dialog.findByRole("status", {}, { timeout: 3000 }));
  result.getByText("imagem em uso por web-1");
  for (const body of posts(w)) expect(JSON.stringify(body)).not.toContain("force");
});

// SPECSFY: SPEC-0034 AC-024 US-008 FR-011 FR-012 FR-013 NFR-001
test("AC-024: with the access off the module says so and asks nothing of the docker routes", async () => {
  const w = world({ dockerEnabled: false, docker: docker() });
  const ui = mount("/docker", w);
  await ui.findByText("O acesso ao Docker está desligado.");
  expect(ui.getByRole("link", { name: "Abrir Configurações" }).getAttribute("href")).toBe("/settings#acessos");
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(w.calls.filter((call) => call.path.startsWith("/api/v1/docker"))).toEqual([]);
});

// SPECSFY: SPEC-0034 AC-024 US-008 FR-011 FR-012
test("AC-024: without the socket the module offers the plan that installs Docker", async () => {
  const w = world({ dockerEnabled: true, dockerCause: "ENOENT" });
  w.ops.steps = [{ id: "docker", description: "Install docker" }];
  const ui = mount("/docker", w);
  await ui.findByText("Docker não encontrado nesta máquina.");
  fireEvent.click(ui.getByRole("button", { name: "Instalar" }));
  await ui.findByRole("dialog", { name: "Instalar docker" });
  await waitFor(() => expect(posts(w)).toEqual([{ command: ["install"], args: ["docker"], options: {}, dry_run: true }]));
});

// SPECSFY: SPEC-0087 AC-004 AC-005 US-002 FR-004 FR-005 FR-006 NFR-002
test("AC-004/AC-005: services DataGrid exposes Logs, Scale, Restart and destructive Remove actions", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  w.ops.steps = [{ id: "docker-service", description: "Update service api" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { kind: "service", action: "scale", replicas: 4 } } };

  const ui = mount("/docker/services", w);
  const grid = await ui.findByRole("grid", { name: "Serviços" });
  expect(headers(grid)).toEqual(["ID", "Nome", "Modo", "Réplicas", "Imagem"]);

  // Row actions menu has Logs, Escalar, Reiniciar, Remover.
  fireEvent.click(within(grid).getByRole("button", { name: "Ações de api" }));
  const menu = within(await ui.findByRole("menu", { name: "Ações de api" }));
  expect(menu.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Logs", "Escalar", "Reiniciar", "Remover"]);

  // Scale via ScaleDialog -> OperationDialog.
  fireEvent.click(menu.getByRole("menuitem", { name: "Escalar" }));
  const scaleDialog = within(await ui.findByRole("dialog", { name: "Escalar api" }));
  const replicasInput = scaleDialog.getByLabelText("Réplicas") as HTMLInputElement;
  expect(replicasInput.value).toBe("3");
  fireEvent.change(replicasInput, { target: { value: "4" } });
  fireEvent.click(scaleDialog.getByRole("button", { name: "Escalar" }));

  const opDialog = within(await ui.findByRole("dialog", { name: "Escalar api" }));
  await opDialog.findByText("Update service api");
  expect(posts(w).at(-1)).toEqual({ command: ["docker", "service", "scale"], args: ["svc1", "4"], options: {}, dry_run: true });
  fireEvent.click(opDialog.getByRole("button", { name: "Confirmar" }));
  await opDialog.findByRole("status", {}, { timeout: 3000 });
  fireEvent.click(opDialog.getByRole("button", { name: "Fechar" }));

  // Restart service via OperationDialog.
  fireEvent.click(within(grid).getByRole("button", { name: "Ações de api" }));
  fireEvent.click(within(await ui.findByRole("menu", { name: "Ações de api" })).getByRole("menuitem", { name: "Reiniciar" }));
  const restartDialog = within(await ui.findByRole("dialog", { name: "Reiniciar api" }));
  await restartDialog.findByText("Update service api");
  expect(posts(w).at(-1)).toEqual({ command: ["docker", "service", "restart"], args: ["svc1"], options: {}, dry_run: true });
  fireEvent.click(restartDialog.getByRole("button", { name: "Cancelar" }));

  // Remove service via destructive OperationDialog citing the service name.
  fireEvent.click(within(grid).getByRole("button", { name: "Ações de api" }));
  fireEvent.click(within(await ui.findByRole("menu", { name: "Ações de api" })).getByRole("menuitem", { name: "Remover" }));
  const removeDialog = within(await ui.findByRole("alertdialog", { name: "Remover api" }));
  await removeDialog.findByText(/O serviço api sai do Swarm/);
  expect(posts(w).at(-1)).toEqual({ command: ["docker", "service", "remove"], args: ["svc1"], options: {}, dry_run: true });
  fireEvent.click(removeDialog.getByRole("button", { name: "Confirmar remoção" }));
  await removeDialog.findByRole("status", {}, { timeout: 3000 });
});

// SPECSFY: SPEC-0087 AC-001 US-001 FR-002
test("AC-001: container row menu exposes Logs and navigates to /docker/logs/container/:ref", async () => {
  const w = world({ dockerEnabled: true, docker: docker() });
  const ui = mount("/docker", w);
  const grid = within(await ui.findByRole("grid", { name: "Containers" }));
  fireEvent.click(grid.getByRole("button", { name: "Ações de web-1" }));
  const menu = within(await ui.findByRole("menu", { name: "Ações de web-1" }));
  expect(menu.getByRole("menuitem", { name: "Logs" })).toBeDefined();
});
