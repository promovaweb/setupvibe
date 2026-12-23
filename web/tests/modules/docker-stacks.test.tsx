/**
 * Docker Swarm stacks UI tests (spec 0088, T020-T023):
 * - Stacks collection DataGrid, direct link `/docker?collection=stacks`, AC-003 states.
 * - Stack detail `/docker/stacks/:name` (services linking to 0087 logs, networks/configs/secrets, YAML, no-file generate CTA).
 * - Stack editor `/docker/stacks/new` and `/docker/stacks/:name/edit` (CodeEditor Tab/Esc, invalid/valid YAML, reconstructed warning, save & deploy).
 * - Deploy dialog (`--prune` Switch, Portainer warning) and Remove dialog (exact name input + `--delete-file` Switch).
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { docker, stackDetails, stackExports } from "./fixtures.ts";

afterEach(reset);

const posts = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const headers = (grid: HTMLElement) =>
  within(grid)
    .getAllByRole("columnheader")
    .map((cell) => cell.textContent?.trim())
    .filter((text) => text && text !== "Ações");

// SPECSFY: SPEC-0088 AC-001 US-001 FR-001
test("T020: Stacks collection renders DataGrid with ID, state, services, replicas, origin, file date, New stack button and row actions", async () => {
  const w = world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() });
  const ui = mount("/docker?collection=stacks", w);
  const grid = await ui.findByRole("grid", { name: "Stacks" });
  await waitFor(() => expect(location.pathname).toBe("/docker/stacks"));

  expect(headers(grid)).toEqual(["ID", "Estado", "Serviços", "Réplicas", "Origem", "Arquivo"]);
  expect(ui.getByRole("link", { name: "Nova stack" }).getAttribute("href")).toBe("/docker/stacks/new");

  const n8nRow = within(grid).getByText("n8n-v3").closest("tr")!;
  within(n8nRow).getByText("Em execução");
  within(n8nRow).getByText("4/4");
  within(n8nRow).getByText("Sem arquivo");

  const portainerRow = within(grid).getByText("portainer").closest("tr")!;
  within(portainerRow).getByText("Portainer");
  within(portainerRow).getByText("2/2");

  // Row actions menu has Abrir, Editar, Deploy, Remover.
  fireEvent.click(within(portainerRow).getByRole("button", { name: "Ações de portainer" }));
  const menu = within(await ui.findByRole("menu", { name: "Ações de portainer" }));
  expect(menu.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Abrir", "Editar", "Deploy", "Remover"]);

  // Clicking the row link opens /docker/stacks/portainer.
  fireEvent.click(within(portainerRow).getByRole("link", { name: "portainer" }));
  await waitFor(() => expect(location.pathname).toBe("/docker/stacks/portainer"));
});

// SPECSFY: SPEC-0088 AC-003 US-001 FR-001 FR-002
test("T020/T021: AC-003 handles disabled Docker access, inactive Swarm and missing stack", async () => {
  // 1) Docker access disabled.
  let ui = mount("/docker/stacks", world({ dockerEnabled: false, docker: docker() }));
  await ui.findByText("O acesso ao Docker está desligado.");
  expect(ui.getByRole("link", { name: "Abrir Configurações" }).getAttribute("href")).toBe("/settings#acessos");
  expect(ui.queryByRole("link", { name: "Nova stack" })).toBeNull();
  reset();

  // 2) Swarm inactive (409).
  ui = mount("/docker/stacks", world({ dockerEnabled: true, docker: docker(), dockerSwarmInactive: true }));
  await ui.findByText("O Docker Swarm não está ativo nesta máquina.");
  expect(ui.queryByRole("link", { name: "Nova stack" })).toBeNull();
  reset();

  // 3) Missing stack (404).
  ui = mount("/docker/stacks/nada", world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() }));
  await ui.findByText("Stack não encontrada.");
  expect(ui.getByRole("link", { name: "Voltar para Stacks" }).getAttribute("href")).toBe("/docker/stacks");
});

// SPECSFY: SPEC-0088 AC-002 AC-007 US-001 US-002 FR-002 FR-005
test("T021: stack detail shows services linking to live logs, resources, saved YAML and no-file generate CTA", async () => {
  // Stack with saved file (portainer).
  let ui = mount("/docker/stacks/portainer", world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() }));
  const grid = await ui.findByRole("grid", { name: "Serviços" });
  expect(headers(grid)).toEqual(["ID", "Nome", "Modo", "Réplicas", "Imagem", "Portas"]);
  const svcLink = within(grid).getByRole("link", { name: "portainer_portainer" });
  expect(svcLink.getAttribute("href")).toBe("/docker/logs/service/svc_portainer_web?name=portainer_portainer");
  ui.getByText("portainer_agent_network");
  ui.getByRole("button", { name: "Copiar YAML" });
  expect((ui.getByRole("textbox", { name: "Arquivo YAML salvo" }) as HTMLTextAreaElement).value).toContain("portainer/portainer-ce:2.24.0");
  reset();

  // Stack without saved file (redis) shows generate CTA.
  ui = mount("/docker/stacks/redis", world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails(), dockerStackExports: stackExports() }));
  await ui.findByText("Esta stack ainda não tem arquivo salvo no SetupVibe.");
  const genLink = ui.getByRole("link", { name: "Gerar YAML a partir dos serviços" });
  expect(genLink.getAttribute("href")).toBe("/docker/stacks/redis/edit?generate=1");
});

// SPECSFY: SPEC-0088 AC-004 AC-005 AC-007 AC-014 US-002 FR-003 FR-005
test("T022: stack editor validates name and YAML (invalid 422 vs valid), supports CodeEditor Tab/Esc and reconstructed export", async () => {
  const w = world({
    dockerEnabled: true,
    docker: docker(),
    dockerStackDetails: stackDetails(),
    dockerStackExports: stackExports(),
    onSaveStackFile: (_name, body) => {
      if (body.yaml.includes("[broken")) {
        return new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "invalid_yaml",
              message: "docker stack config rejected the YAML.",
              details: { errors: [{ line: 3, message: "did not find expected node content" }] },
            },
          }),
          { status: 422, headers: { "Content-Type": "application/json" } },
        );
      }
      return undefined;
    },
  });
  w.ops.steps = [{ id: "create-demo_web", description: "Create service demo_web" }];

  // New stack page.
  const ui = mount("/docker/stacks/new", w);
  const nameInput = (await ui.findByLabelText("Nome da stack")) as HTMLInputElement;
  const editor = ui.getByRole("textbox", { name: "Arquivo Compose YAML" }) as HTMLTextAreaElement;
  expect(editor.value).toContain("nginx:alpine");

  // Invalid stack name refused before calling PUT.
  fireEvent.change(nameInput, { target: { value: "../etc" } });
  fireEvent.click(ui.getByRole("button", { name: "Validar" }));
  await ui.findByText(/Nome inválido/);
  expect(callsTo(w, "PUT", "/api/v1/docker/stacks")).toHaveLength(0);

  // CodeEditor Tab inserts two spaces and Esc blurs.
  editor.focus();
  editor.selectionStart = 0;
  editor.selectionEnd = 0;
  fireEvent.keyDown(editor, { key: "Tab" });
  expect(editor.value.startsWith("  services:")).toBe(true);
  fireEvent.keyDown(editor, { key: "Escape" });

  // Invalid YAML returns 422 with line error and does not open deploy.
  fireEvent.change(nameInput, { target: { value: "demo" } });
  fireEvent.change(editor, { target: { value: "services:\n  web:\n    image: [broken\n" } });
  fireEvent.click(ui.getByRole("button", { name: "Salvar e fazer deploy" }));
  await ui.findByText("docker stack config rejected the YAML.");
  ui.getByText(/Linha 3: did not find expected node content/);
  expect(ui.queryByRole("dialog")).toBeNull();

  // Valid YAML saves and opens Deploy OperationDialog.
  fireEvent.change(editor, { target: { value: "services:\n  web:\n    image: nginx:alpine\n" } });
  fireEvent.click(ui.getByRole("button", { name: "Salvar e fazer deploy" }));
  const deployDialog = within(await ui.findByRole("dialog", { name: "Fazer deploy de demo" }));
  await deployDialog.findByText("Create service demo_web");
  reset();

  // Reconstructed YAML via ?generate=1 shows warning banner.
  const genUi = mount("/docker/stacks/redis/edit?generate=1", w);
  await genUi.findByText(/reconstruído a partir dos serviços em execução/i);
  const genEditor = genUi.getByRole("textbox", { name: "Arquivo Compose YAML" }) as HTMLTextAreaElement;
  expect(genEditor.value).toContain("redis:7-alpine");
});

// SPECSFY: SPEC-0088 AC-008 AC-009 AC-010 US-003 FR-006 FR-007 NFR-001
test("T023: deploy toggles --prune and shows Portainer warning; remove requires exact stack name and toggles --delete-file", async () => {
  const w = world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() });
  w.ops.steps = [{ id: "update-portainer_portainer", description: "Update service portainer_portainer" }];
  w.ops.planPayload = {
    warnings: ['Stack "portainer" is managed by the SetupVibe portainer item (~/.setupvibe/portainer/stack.yml).'],
  };

  const ui = mount("/docker/stacks/portainer", w);
  await ui.findByRole("heading", { name: "portainer" });

  // Deploy dialog with --prune Switch and Portainer warning.
  fireEvent.click(ui.getByRole("button", { name: "Deploy" }));
  const deployDialog = within(await ui.findByRole("dialog", { name: "Fazer deploy de portainer" }));
  await deployDialog.findByText(/managed by the SetupVibe portainer item/);
  expect(posts(w).at(-1)).toEqual({ command: ["docker", "stack", "deploy"], args: ["portainer"], options: {}, dry_run: true });

  const pruneSwitch = deployDialog.getByRole("switch", { name: /Remover serviços fora do arquivo/ });
  expect(pruneSwitch.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(pruneSwitch);
  await waitFor(() =>
    expect(posts(w).at(-1)).toEqual({ command: ["docker", "stack", "deploy"], args: ["portainer"], options: { prune: true }, dry_run: true }),
  );
  fireEvent.click(deployDialog.getByRole("button", { name: "Cancelar" }));

  // Remove dialog requires exact stack name and supports --delete-file Switch.
  fireEvent.click(ui.getByRole("button", { name: "Remover" }));
  const removeDialog = within(await ui.findByRole("alertdialog", { name: "Remover portainer" }));
  await removeDialog.findByText(/managed by the SetupVibe portainer item/);
  const confirmBtn = removeDialog.getByRole("button", { name: "Confirmar remoção" }) as HTMLButtonElement;
  expect(confirmBtn.disabled).toBe(true);

  const deleteFileSwitch = removeDialog.getByRole("switch", { name: /Apagar também o arquivo/ });
  expect(deleteFileSwitch.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(deleteFileSwitch);
  await waitFor(() =>
    expect(posts(w).at(-1)).toEqual({ command: ["docker", "stack", "remove"], args: ["portainer"], options: { "delete-file": true }, dry_run: true }),
  );

  const nameConfirm = removeDialog.getByLabelText("Digite o nome da stack para confirmar");
  fireEvent.change(nameConfirm, { target: { value: "wrong" } });
  expect((removeDialog.getByRole("button", { name: "Confirmar remoção" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(nameConfirm, { target: { value: "portainer" } });
  expect((removeDialog.getByRole("button", { name: "Confirmar remoção" }) as HTMLButtonElement).disabled).toBe(false);

  fireEvent.click(removeDialog.getByRole("button", { name: "Confirmar remoção" }));
  await removeDialog.findByRole("status", {}, { timeout: 3000 });
});
