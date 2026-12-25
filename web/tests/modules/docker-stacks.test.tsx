/**
 * Docker Swarm stacks UI tests (spec 0088 + spec 0089, T024–T028):
 * - Stacks collection DataGrid with "Selecionar stacks do servidor" button.
 * - Stack sources selection `/docker/stacks/fontes` (Switch, candidates, other
 *   path, plan & sequential execution, independent release action).
 * - Stack detail `/docker/stacks/:name` (tabs Services/Map/Source, source
 *   metadata + drift, read-only unmanaged state with disabled Edit/Deploy).
 * - Stack editor `/docker/stacks/new` and `/docker/stacks/:name/edit`
 *   (loads from `/source`, sends `baseSha256`, handles 409 conflict with
 *   Reload and Copy my text).
 * - Deploy (`--prune`) and Remove (exact name + `--delete-file`) dialogs.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { docker, stackCandidates, stackDetails, stackGraphs } from "./fixtures.ts";

afterEach(reset);

const posts = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations").map((call) => call.body);
const headers = (grid: HTMLElement) =>
  within(grid)
    .getAllByRole("columnheader")
    .map((cell) => cell.textContent?.trim())
    .filter((text) => text && text !== "Ações");

// SPECSFY: SPEC-0088 AC-001 US-001 FR-001
test("T020: Stacks collection renders DataGrid with Select server stacks button, New stack button and row actions", async () => {
  const w = world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() });
  const ui = mount("/docker?collection=stacks", w);
  const grid = await ui.findByRole("grid", { name: "Stacks" });
  await waitFor(() => expect(location.pathname).toBe("/docker/stacks"));

  expect(headers(grid)).toEqual(["ID", "Estado", "Serviços", "Réplicas", "Origem", "Arquivo"]);
  expect(ui.getByRole("link", { name: "Selecionar stacks do servidor" }).getAttribute("href")).toBe("/docker/stacks/fontes");
  expect(ui.getByRole("link", { name: "Nova stack" }).getAttribute("href")).toBe("/docker/stacks/new");

  const n8nRow = within(grid).getByText("n8n-v3").closest("tr")!;
  within(n8nRow).getByText("Em execução");
  within(n8nRow).getByText("4/4");
  within(n8nRow).getByText("Adotada");

  const redisRow = within(grid).getByText("redis").closest("tr")!;
  within(redisRow).getByText("Sem arquivo fonte");

  // Unmanaged stack menu only offers Abrir and Remover.
  fireEvent.click(within(redisRow).getByRole("button", { name: "Ações de redis" }));
  const redisMenu = within(await ui.findByRole("menu", { name: "Ações de redis" }));
  expect(redisMenu.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Abrir", "Remover"]);

  // Managed stack menu offers Abrir, Editar, Deploy, Remover.
  const portainerRow = within(grid).getByText("portainer").closest("tr")!;
  fireEvent.click(within(portainerRow).getByRole("button", { name: "Ações de portainer" }));
  const menu = within(await ui.findByRole("menu", { name: "Ações de portainer" }));
  expect(menu.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Abrir", "Editar", "Deploy", "Remover"]);

  // Clicking the row link opens /docker/stacks/portainer.
  fireEvent.click(within(portainerRow).getByRole("link", { name: "portainer" }));
  await waitFor(() => expect(location.pathname).toBe("/docker/stacks/portainer"));
});

// SPECSFY: SPEC-0088 AC-003 US-001 FR-001 FR-002
test("T020/T021: AC-003 handles disabled Docker access, inactive Swarm and missing stack", async () => {
  let ui = mount("/docker/stacks", world({ dockerEnabled: false, docker: docker() }));
  await ui.findByText("O acesso ao Docker está desligado.");
  expect(ui.getByRole("link", { name: "Abrir Configurações" }).getAttribute("href")).toBe("/settings#acessos");
  expect(ui.queryByRole("link", { name: "Nova stack" })).toBeNull();
  reset();

  ui = mount("/docker/stacks", world({ dockerEnabled: true, docker: docker(), dockerSwarmInactive: true }));
  await ui.findByText("O Docker Swarm não está ativo nesta máquina.");
  expect(ui.queryByRole("link", { name: "Nova stack" })).toBeNull();
  reset();

  ui = mount("/docker/stacks/nada", world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() }));
  await ui.findByText("Stack não encontrada.");
  expect(ui.getByRole("link", { name: "Voltar para Stacks" }).getAttribute("href")).toBe("/docker/stacks");
});

// SPECSFY: SPEC-0089 AC-001 AC-009 AC-010 US-001 US-002 FR-001 FR-007
test("T028: stack detail shows tabs, source metadata, drift warning and read-only state without source", async () => {
  // Managed stack with drift (n8n-v3).
  let ui = mount("/docker/stacks/n8n-v3", world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails(), dockerStackGraphs: stackGraphs() }));
  const grid = await ui.findByRole("grid", { name: "Serviços" });
  expect(headers(grid)).toEqual(["ID", "Nome", "Modo", "Réplicas", "Imagem", "Portas"]);
  expect(ui.getByRole("link", { name: "Mapa" }).getAttribute("href")).toBe("/docker/stacks/n8n-v3/mapa");
  expect(ui.getByRole("link", { name: "Selecionar stacks do servidor" }).getAttribute("href")).toBe("/docker/stacks/fontes");
  ui.getByText("/home/luizeof/stacks-internos/n8n-v3/n8n.yaml");
  ui.getByText("a1b2c3d4e5f6");
  expect(ui.getAllByText("Arquivo mudou desde o último deploy").length).toBeGreaterThanOrEqual(1);
  expect(ui.queryByText(/Gerar YAML/i)).toBeNull();
  reset();

  // Unmanaged stack (redis): read-only, disabled Edit & Deploy, button to select source file.
  ui = mount("/docker/stacks/redis", world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() }));
  // The heading is already there while the detail loads; the actions only come with the data.
  const editBtn = (await ui.findByRole("button", { name: "Editar" })) as HTMLButtonElement;
  ui.getByRole("heading", { name: "redis" });
  const deployBtn = ui.getByRole("button", { name: "Deploy" }) as HTMLButtonElement;
  expect(editBtn.disabled).toBe(true);
  expect(deployBtn.disabled).toBe(true);
  expect(ui.queryByText(/Gerar YAML/i)).toBeNull();
  const selectLink = ui.getByRole("link", { name: "Selecionar arquivo fonte" });
  expect(selectLink.getAttribute("href")).toBe("/docker/stacks/fontes?stack=redis");
});

// SPECSFY: SPEC-0089 AC-001 AC-002 AC-003 AC-005 US-001 FR-001 FR-002 FR-003 FR-004
test("T024/T025/T026: StackSourcesPage toggles Manage Switch, picks candidate or other path, runs adopt/release plan and supports independent release", async () => {
  const w = world({
    dockerEnabled: true,
    docker: docker(),
    dockerStackDetails: stackDetails(),
    dockerStackCandidates: stackCandidates(),
  });

  const ui = mount("/docker/stacks/fontes", w);
  const grid = await ui.findByRole("grid", { name: "Selecionar stacks do servidor" });
  expect(headers(grid)).toEqual(["ID", "Serviços", "Réplicas", "Situação", "Gerir"]);

  // Toggle redis Manage switch ON -> expands candidates.
  const redisSwitch = ui.getByRole("switch", { name: "Gerir redis" });
  expect(redisSwitch.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(redisSwitch);

  await ui.findByText("/home/luizeof/stacks-internos/redis/redis.yaml");
  ui.getByText("Nota 175");

  // Also test entering "Outro caminho".
  const otherInput = ui.getByLabelText("Outro caminho (redis)") as HTMLInputElement;
  fireEvent.change(otherInput, { target: { value: "/srv/custom/redis.yaml" } });

  // Toggle postgres Manage switch OFF -> marks for release.
  const pgSwitch = ui.getByRole("switch", { name: "Gerir postgres" });
  expect(pgSwitch.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(pgSwitch);

  // Footer bar reflects 1 adoption + 1 release.
  ui.getByText("1 adoções · 1 liberações");
  fireEvent.click(ui.getByRole("button", { name: "Salvar seleção" }));

  const dialog = within(await ui.findByRole("dialog", { name: "Plano da seleção de stacks" }));
  dialog.getByText("Adotar redis");
  dialog.getByText("/srv/custom/redis.yaml");
  dialog.getByText("Liberar postgres");

  fireEvent.click(dialog.getByRole("button", { name: "Confirmar e aplicar" }));
  await dialog.findByRole("button", { name: "Concluir" }, { timeout: 3000 });

  const ops = posts(w);
  expect(ops.some((p) => p.command?.join(" ") === "docker stack adopt" && p.args?.[0] === "redis" && p.options?.file === "/srv/custom/redis.yaml")).toBe(true);
  expect(ops.some((p) => p.command?.join(" ") === "docker stack release" && p.args?.[0] === "postgres")).toBe(true);
});

// SPECSFY: SPEC-0089 AC-006 AC-007 AC-010 US-002 FR-005 FR-006
test("T028: StackEditorPage loads from /source, sends baseSha256 and handles 409 conflict with Reload and Copy", async () => {
  let conflictOnce = true;
  let capturedBody: { yaml: string; baseSha256?: string; dryRun?: boolean } | undefined;

  const w = world({
    dockerEnabled: true,
    docker: docker(),
    dockerStackDetails: stackDetails(),
    onSaveStackFile: (_name, body) => {
      capturedBody = body;
      if (conflictOnce && !body.dryRun) {
        conflictOnce = false;
        return new Response(
          JSON.stringify({
            ok: false,
            error: {
              code: "conflict",
              message: "Source file changed externally.",
              details: { currentSha256: "9999888877776666555544443333222211110000" },
            },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } },
        );
      }
      return undefined;
    },
  });

  const ui = mount("/docker/stacks/n8n-v3/edit", w);
  const editor = (await ui.findByRole("textbox", { name: "Arquivo Compose YAML" })) as HTMLTextAreaElement;
  expect(editor.value).toContain("n8nio/n8n:1.81.0");

  // Save sends baseSha256 and triggers 409 conflict banner.
  fireEvent.change(editor, { target: { value: "services:\n  editor:\n    image: n8nio/n8n:1.82.0\n" } });
  fireEvent.click(ui.getByRole("button", { name: "Salvar" }));

  await ui.findByText("O arquivo fonte mudou fora do SetupVibe.");
  expect(capturedBody?.baseSha256).toBe("a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2");
  ui.getByText(/999988887777/);
  ui.getByRole("button", { name: "Copiar o meu texto" });

  // Reload file reloads from /source and clears conflict.
  fireEvent.click(ui.getByRole("button", { name: "Recarregar o arquivo" }));
  await waitFor(() => expect(ui.queryByText("O arquivo fonte mudou fora do SetupVibe.")).toBeNull());
  reset();

  // Unmanaged stack refuses edit and links to selection.
  const unmanagedUi = mount("/docker/stacks/redis/edit", w);
  await unmanagedUi.findByText("Sem arquivo fonte");
  expect(unmanagedUi.getByRole("link", { name: "Selecionar arquivo fonte" }).getAttribute("href")).toBe("/docker/stacks/fontes?stack=redis");
});

// SPECSFY: SPEC-0088 AC-008 AC-009 AC-010 US-003 FR-006 FR-007 NFR-001
test("T023: deploy toggles --prune and shows Portainer warning; remove requires exact stack name and toggles --delete-file", async () => {
  const w = world({ dockerEnabled: true, docker: docker(), dockerStackDetails: stackDetails() });
  w.ops.steps = [{ id: "update-portainer_portainer", description: "Update service portainer_portainer" }];
  w.ops.planPayload = {
    warnings: ['Stack "portainer" is managed by the SetupVibe portainer item (~/.setupvibe/portainer/stack.yml).'],
  };

  const ui = mount("/docker/stacks/portainer", w);
  // The heading is already there while the detail loads; the actions only come with the data.
  const deployButton = await ui.findByRole("button", { name: "Deploy" });
  ui.getByRole("heading", { name: "portainer" });

  fireEvent.click(deployButton);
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
