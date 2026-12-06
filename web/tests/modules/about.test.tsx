/** About of the web: the facts of the binary, in the chosen language (spec 0034, US-006). */
import { afterEach, expect, test } from "bun:test";
import { mount, overviewWithFailures, reset, within, world } from "../harness.tsx";

afterEach(reset);

// SPECSFY: SPEC-0034 AC-017 US-006 FR-008 FR-009
test("AC-017: binary, version, edition, update, system, project, license, credits and standards", async () => {
  const overview = overviewWithFailures(0);
  overview.cards[0]!.summary.push({ label: "summary.outdated", value: "3", tone: "warn" });
  const w = world({ overview });
  const ui = mount("/about", w);
  await ui.findByRole("heading", { level: 1, name: "Sobre" });
  const binary = within(ui.getByRole("region", { name: "Binário" }));
  await binary.findByText("2.0.0-dev.50");
  binary.getByText("setupvibe");
  binary.getByText("server");
  binary.getByText("Atualização");
  await binary.findByText(/3 itens desatualizados/);
  binary.getByText("Sistema");
  binary.getByText("Idioma");
  binary.getByText("português");
  ui.getByText("Configura e mantém um ambiente de desenvolvimento fixado no macOS, no Linux e no Windows.");

  const project = within(ui.getByRole("region", { name: "Projeto" }));
  for (const label of ["Autor", "Licença", "Site", "Repositório"]) project.getByText(label);
  project.getByText("GPL-3.0");
  expect(project.getByRole("link", { name: /github\.com/ }).getAttribute("href")).toContain("github.com/promovaweb/setupvibe");
  expect(within(ui.getByRole("region", { name: "Créditos" })).getAllByRole("link").length).toBeGreaterThan(3);

  const standards = within(ui.getByRole("region", { name: "Padrões" }));
  for (const text of ["OpenCLI 0.1 para descrever o CLI", "MCP 2025-11-25 por stdio", "códigos de saída fixos (0 é sucesso)", "settings.json em texto puro"]) standards.getByText(text);
});

// SPECSFY: SPEC-0034 AC-017 US-006 FR-009
test("AC-017: the description and the standards follow the chosen language", async () => {
  localStorage.setItem("sv.lang", "en");
  const ui = mount("/about", world());
  await ui.findByRole("heading", { level: 1, name: "About" });
  const standards = within(ui.getByRole("region", { name: "Standards" }));
  standards.getByText(/OpenCLI 0\.1/);
  expect(standards.queryByText("OpenCLI 0.1 para descrever o CLI")).toBeNull();
  expect(ui.queryByText("Configura e mantém um ambiente de desenvolvimento fixado no macOS, no Linux e no Windows.")).toBeNull();
});
