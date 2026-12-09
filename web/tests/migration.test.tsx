/**
 * Migration of the web (spec 0048): the item right after the Dashboard
 * while the migration is possible, the page `/migrate` with what SetupVibe 1
 * left, what changes, the lines that move and the duplicates with a Switch,
 * the run through the operation dialog and the item that leaves the sidebar
 * once the migration is recorded, without a reload.
 */
import { afterEach, expect, test } from "bun:test";
import { callsTo, fireEvent, mount, NOTHING_TO_MIGRATE, reset, waitFor, within, world } from "./harness.tsx";
import type { MigrationStatus } from "../src/lib/types.ts";

afterEach(reset);

/** The read of the SetupVibe 1 machine of the fixture. */
function pending(): MigrationStatus {
  return {
    available: true,
    reason: "available",
    edition: "server",
    target: "server",
    v1: { found: true, edition: "server", traces: ["~/.zshrc from SetupVibe 1", "~/.tmux.conf from SetupVibe 1", "~/.setupvibe/bin/ssh_copy_id"] },
    files: [
      { id: "zshrc", path: "~/.zshrc", action: "convert", local: "~/.zshrc.local", moved: 2 },
      { id: "tmux", path: "~/.tmux.conf", action: "convert", local: "~/.tmux.conf.local", moved: 0 },
      { id: "ssh-copy-id", path: "~/.setupvibe/bin/ssh_copy_id", action: "shortcut", moved: 0 },
    ],
    moved: { zshrc: ["export GITHUB_TOKEN=****", "alias ll='ls -la --color'"], tmux: [] },
    duplicates: [
      { id: "go", path: "~/.local/go", removable: true },
      { id: "rbenv", path: "~/.rbenv", removable: true },
    ],
    linuxbrew: false,
    command: "setupvibe server migrate",
  };
}

const migrated: MigrationStatus = { ...NOTHING_TO_MIGRATE, reason: "migrated", v1: { found: true, edition: "server", traces: ["~/.setupvibe/portainer-compose.yml"] }, migrated: { at: "2026-12-08T11:00:01.000Z", edition: "server" } };

const sidebarLinks = () => [...document.querySelectorAll<HTMLAnchorElement>("nav a[data-label]")].map((a) => a.getAttribute("data-label"));

// SPECSFY: SPEC-0048 AC-013 US-001 FR-006 NFR-003
test("AC-013 o item Migração fica logo depois do Painel, com a marca e a tecla M, só quando a migração é possível", async () => {
  const ui = mount("/", world({ migration: pending() }));
  const item = await within(await ui.findByRole("navigation", { name: "Módulos" })).findByRole("link", { name: /Migração/ });
  expect(item.getAttribute("href")).toBe("/migrate");
  expect(sidebarLinks().slice(0, 2)).toEqual(["Painel", "Migração"]);
  within(item).getByText("pendente");
  expect(item.querySelector("kbd")?.textContent).toBe("M");
  // The numbered modules keep their keys.
  const inventory = document.querySelector<HTMLAnchorElement>('nav a[href="/inventory"]')!;
  expect(inventory.querySelector("kbd")?.textContent).toBe("1");
  reset();

  const none = mount("/", world());
  await within(await none.findByRole("navigation", { name: "Módulos" })).findByRole("link", { name: /Inventário/ });
  expect(sidebarLinks()).not.toContain("Migração");
});

// SPECSFY: SPEC-0048 AC-014 US-001 FR-001 FR-006
test("AC-014 /migrate sem migração possível mostra nada a migrar, o motivo e o caminho de volta", async () => {
  const ui = mount("/migrate", world({ migration: migrated }));
  await ui.findByRole("heading", { name: "Nada a migrar" });
  ui.getByText(/já foi migrada/);
  expect(ui.getByRole("link", { name: "Voltar ao Painel" }).getAttribute("href")).toBe("/");
  expect(ui.queryByRole("button", { name: "Migrar" })).toBeNull();
});

// SPECSFY: SPEC-0048 AC-015 US-002 FR-006 NFR-003
test("AC-015 a página mostra o encontrado, o que muda, as linhas e as duplicatas com Switch", async () => {
  const ui = mount("/migrate", world({ migration: pending() }));
  await ui.findByRole("heading", { level: 1, name: "Migração" });
  // Anatomy of spec 0046: the header, one summary band and one main content.
  within(await ui.findByRole("region", { name: "Resumo da migração" })).getByText("server");
  for (const title of ["Encontrado", "O que muda", "Plano"]) ui.getByRole("heading", { name: title });
  for (const text of ["~/.zshrc", "~/.tmux.conf", "~/.setupvibe/bin/ssh_copy_id", "export GITHUB_TOKEN=****"]) ui.getAllByText(text);
  ui.getByText(/cópia de segurança/);
  const switches = ui.getAllByRole("switch");
  expect(switches.map((s) => s.getAttribute("aria-checked"))).toEqual(["false", "false"]);
  ui.getByRole("switch", { name: /go/ });
  expect(document.querySelector('main input[type="checkbox"]')).toBeNull();
});

// SPECSFY: SPEC-0048 AC-016 US-003 FR-006 NFR-001
test("AC-016 Migrar abre o diálogo de operação com migrate e as duplicatas ligadas", async () => {
  const w = world({ migration: pending() });
  w.ops.steps = [{ id: "migrate-zshrc", description: "Move ~/.zshrc from SetupVibe 1 to the SetupVibe 2 block" }];
  const ui = mount("/migrate", w);
  fireEvent.click(await ui.findByRole("switch", { name: /go/ }));
  fireEvent.click(ui.getByRole("button", { name: "Migrar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Migrar do SetupVibe 1" }));
  await dialog.findByText("Move ~/.zshrc from SetupVibe 1 to the SetupVibe 2 block");
  expect(callsTo(w, "POST", "/api/v1/operations")[0]!.body).toEqual({ command: ["migrate"], args: [], options: { "remove-legacy": "go" }, dry_run: true });
  // Every write goes through the operations route.
  expect(w.calls.filter((c) => c.method !== "GET" && c.path !== "/api/v1/operations")).toEqual([]);
});

// SPECSFY: SPEC-0048 AC-017 US-004 FR-006 FR-007
test("AC-017 depois de migrar o item some sem recarregar e a página leva a Logs", async () => {
  const w = world({ migration: pending() });
  w.ops.steps = [{ id: "migrate-zshrc", description: "Move ~/.zshrc" }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { log: "/home/deploy/.setupvibe/logs/2026-12-08T11-00-00-000Z-migrate.log", results: [] } } };
  w.ops.onRun = () => {
    w.migration = migrated;
  };
  const ui = mount("/migrate", w);
  fireEvent.click(await ui.findByRole("button", { name: "Migrar" }));
  const dialog = within(await ui.findByRole("dialog", { name: "Migrar do SetupVibe 1" }));
  await dialog.findByText("Move ~/.zshrc");
  fireEvent.click(dialog.getByRole("button", { name: "Confirmar" }));
  // The end of the run, not the busy line of the plan.
  await waitFor(() => expect(document.querySelector("dialog [data-result]")).not.toBeNull(), { timeout: 3000 });
  fireEvent.click(dialog.getByRole("button", { name: "Fechar" }));
  await waitFor(() => expect(sidebarLinks()).not.toContain("Migração"));
  await ui.findByText("Migração concluída");
  expect(ui.getByRole("link", { name: "Ver em Logs" }).getAttribute("href")).toBe("/logs");
});
