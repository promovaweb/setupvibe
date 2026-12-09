/**
 * Update banner of the web shell (spec 0038): a published version, a new
 * binary on disk waiting for the restart of the service, and a tab that
 * still runs the interface of the version before the restart.
 */
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { FakeSocket, fireEvent, mount, reset, waitFor, world, type World } from "./harness.tsx";
import { DISMISSED_KEY, pageReload, SYSTEM_REFRESH_MS } from "../src/lib/update.ts";

afterEach(reset);

const INSTALL = "curl --proto '=https' --tlsv1.2 -fsSL https://raw.githubusercontent.com/promovaweb/setupvibe/v2/install.sh | sh";
const CHANGELOG = "https://github.com/promovaweb/setupvibe/releases/tag/v2.0.1";

function update(overrides: Record<string, unknown> = {}) {
  return { current: "2.0.0", latest: "2.0.1", updateAvailable: true, source: "cache", changelog: CHANGELOG, installCommand: INSTALL, installed: null, ...overrides };
}

const banner = (ui: ReturnType<typeof mount>, text: string | RegExp) => ui.findByText(text).then((node) => node.closest('[role="status"]') as HTMLElement);

/** Drops the live connection; the store opens a new one after 1 s and the shell reads /system again. */
async function reconnect(w: World): Promise<void> {
  const before = w.calls.filter((call) => call.path === "/api/v1/system").length;
  FakeSocket.last().drop(1006);
  await waitFor(() => expect(w.calls.filter((call) => call.path === "/api/v1/system").length).toBeGreaterThan(before), { timeout: 3000 });
}

// SPECSFY: SPEC-0038 AC-003 US-001 FR-001 FR-002 NFR-001
test("AC-003: a versão publicada aparece no topo com o changelog e o command do instalador", async () => {
  const ui = mount("/", world({ system: { version: "2.0.0", update: update() } }));
  const region = await banner(ui, "Nova versão 2.0.1 disponível");
  expect(region.getAttribute("aria-live")).toBe("polite");
  const link = region.querySelector("a")!;
  expect(link.textContent).toContain("Ver o changelog");
  expect(link.getAttribute("href")).toBe(CHANGELOG);
  expect(region.querySelector("code")!.textContent).toBe(INSTALL);
  expect([...region.querySelectorAll("button")].map((b) => b.textContent?.trim() || b.getAttribute("aria-label"))).toEqual(["Atualizar agora", "Dispensar aviso", "Copiar"]);
});

// SPECSFY: SPEC-0038 AC-004 US-001 FR-002
test("AC-004: o descarte guarda a versão no navegador e a faixa volta com outra versão", async () => {
  localStorage.setItem(DISMISSED_KEY, "2.0.1");
  const w = world({ system: { version: "2.0.0", update: update() } });
  const ui = mount("/", w);
  await ui.findByRole("heading", { name: "Painel" });
  await ui.findByText("Ao vivo");
  expect(ui.queryByText("Nova versão 2.0.1 disponível")).toBeNull();

  w.system = { version: "2.0.0", update: update({ latest: "2.0.2", changelog: CHANGELOG.replace("2.0.1", "2.0.2") }) };
  await reconnect(w);
  const region = await banner(ui, "Nova versão 2.0.2 disponível");
  fireEvent.click(region.querySelector('button[aria-label="Dispensar aviso"]')!);
  await waitFor(() => expect(ui.queryByText("Nova versão 2.0.2 disponível")).toBeNull());
  expect(localStorage.getItem(DISMISSED_KEY)).toBe("2.0.2");
});

// SPECSFY: SPEC-0038 AC-005 US-001 FR-002 NFR-003
test("AC-005: sem rede nada aparece, e antes do login nem o /system é lido", async () => {
  const ui = mount("/", world({ system: { version: "2.0.0", update: update({ updateAvailable: false, latest: null, changelog: null, source: "offline" }) } }));
  await ui.findByRole("heading", { name: "Painel" });
  await ui.findByText("Ao vivo");
  expect(document.querySelector("[data-update-banner]")).toBeNull();
  reset();

  const w = world({ session: false, system: { version: "2.0.0", update: update() } });
  const login = mount("/login", w);
  await login.findByRole("button", { name: /Entrar/ });
  expect(document.querySelector("[data-update-banner]")).toBeNull();
  expect(w.calls.some((call) => call.path === "/api/v1/system")).toBe(false);
});

// SPECSFY: SPEC-0038 AC-009 US-002 FR-002 FR-004 NFR-001
test("AC-009: binário novo no disco pede o reinício no lugar da versão publicada", async () => {
  const installed = { version: "2.0.1", restartRequired: true, restartCommand: "sudo systemctl restart setupvibe", restartMode: "systemd" };
  const ui = mount("/doctor", world({ system: { version: "2.0.0", update: update({ installed }) } }));
  const region = await banner(ui, "SetupVibe 2.0.1 instalado; reinicie o serviço para usar a versão nova");
  expect(region.querySelector("code")!.textContent).toBe("sudo systemctl restart setupvibe");
  expect(ui.queryByText("Nova versão 2.0.1 disponível")).toBeNull();
  expect(region.querySelector('button[aria-label="Dispensar aviso"]')).not.toBeNull();
});

// SPECSFY: SPEC-0038 AC-011 US-003 FR-005 NFR-001
test("AC-011: a volta do WebSocket com outra versão pede Recarregar e nada recarrega sozinho", async () => {
  const reloads: number[] = [];
  const original = pageReload.run;
  pageReload.run = () => reloads.push(1);
  try {
    const w = world({ system: { version: "2.0.0", update: update({ updateAvailable: false, latest: "2.0.0" }) } });
    const ui = mount("/", w);
    await ui.findByRole("heading", { name: "Painel" });
    await ui.findByText("Ao vivo");
    w.system = { version: "2.0.1", update: update({ current: "2.0.1", updateAvailable: false, latest: "2.0.1" }) };
    await reconnect(w);
    const region = await banner(ui, "A interface foi atualizada para 2.0.1");
    expect(reloads.length).toBe(0);
    const button = [...region.querySelectorAll("button")].find((b) => b.textContent?.includes("Recarregar"))!;
    fireEvent.click(button);
    expect(reloads.length).toBe(1);
  } finally {
    pageReload.run = original;
  }
});

// SPECSFY: SPEC-0038 AC-012 US-003 FR-005 NFR-003
test("AC-012: a releitura com a mesma versão não mostra faixa e a faixa de recarga não tem descarte", async () => {
  expect(SYSTEM_REFRESH_MS).toBe(120_000);
  const w = world({ system: { version: "2.0.0", update: update({ updateAvailable: false, latest: "2.0.0" }) } });
  const ui = mount("/", w);
  await ui.findByRole("heading", { name: "Painel" });
  await ui.findByText("Ao vivo");
  await reconnect(w);
  await ui.findByText("Ao vivo");
  expect(document.querySelector("[data-update-banner]")).toBeNull();

  w.system = { version: "2.0.1", update: update({ current: "2.0.1", updateAvailable: false, latest: "2.0.1" }) };
  await reconnect(w);
  const region = await banner(ui, "A interface foi atualizada para 2.0.1");
  expect(region.querySelector('button[aria-label="Dispensar aviso"]')).toBeNull();
});

// SPECSFY: SPEC-0038 AC-013 US-003 FR-005 NFR-001
test("AC-013: a faixa é uma região de status, sem animação de altura, com quebra de linha e só tokens", async () => {
  const ui = mount("/", world({ system: { version: "2.0.0", update: update() } }));
  const region = await banner(ui, "Nova versão 2.0.1 disponível");
  expect(region.getAttribute("role")).toBe("status");
  expect(region.hasAttribute("data-update-banner")).toBe(true);
  for (const button of region.querySelectorAll("button")) expect(button.textContent?.trim() || button.getAttribute("aria-label")).toBeTruthy();
  const source = readFileSync(new URL("../src/components/update/UpdateBanner.tsx", import.meta.url), "utf8");
  expect(source).not.toMatch(/animate-|transition-\[?(height|all)|#[0-9a-fA-F]{3,8}\b/);
  expect(source).toContain("flex-wrap");
  // It lives inside the main region, not between the top bar and the sidebar.
  expect(region.closest("main")).not.toBeNull();
});
