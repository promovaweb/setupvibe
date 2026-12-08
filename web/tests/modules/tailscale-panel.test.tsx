/** Visão Painel do Tailscale na web (spec 0054): Switch, endereço, porta, impedimentos, conflito e a jornada. */
import { afterEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { tailscale, tailscalePrefs } from "./fixtures.ts";

afterEach(reset);

const HOST = "vps-01.tail1234.ts.net";
const ops = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations");

/** Estado do Painel como a rota GET /api/v1/tailscale/panel devolve. */
function panelState(over: Record<string, unknown> = {}) {
  return { enabled: false, url: `https://${HOST}`, host: HOST, target: "http://127.0.0.1:7650", port: 7650, aligned: true, impediments: [], ...over };
}

function panelWorld(state: Record<string, unknown>) {
  return world({ tailscale: tailscale(), tailscalePrefs: tailscalePrefs(), tailscalePanel: state } as never);
}

// SPECSFY: SPEC-0054 AC-013 US-001 FR-003 FR-005 FR-006 NFR-002
test("AC-013 a web tem a visão Painel com Switch, endereço e impedimentos", async () => {
  const w = panelWorld(panelState());
  w.ops.steps = [{ id: "tailscale-panel-on", description: `Publicar o painel em https://${HOST}` }];
  const ui = mount("/tailscale/panel", w);
  await ui.findByRole("heading", { level: 1, name: "Tailscale" });
  const toggle = await ui.findByRole("switch", { name: "Publicar o painel na tailnet" });
  expect(toggle.getAttribute("aria-checked")).toBe("false");
  expect(toggle.getAttribute("aria-describedby")).toBeTruthy();
  ui.getAllByText(`https://${HOST}`);
  ui.getByRole("button", { name: /Copiar/ });
  const open = ui.getByRole("link", { name: /Abrir/ });
  expect(open.getAttribute("href")).toBe(`https://${HOST}`);
  ui.getAllByText(/7650/);
  expect(document.querySelector('main input[type="checkbox"]')).toBeNull();
  fireEvent.click(toggle);
  await ui.findByRole("dialog", { name: /Painel/ });
  await waitFor(() => expect(ops(w)[0]?.body).toEqual({ command: ["tailscale", "panel", "on"], args: [], options: {}, dry_run: true }));

  reset();
  const w2 = panelWorld(panelState({ enabled: true, entry: { listen: 443, path: "/", target: "http://127.0.0.1:7650" } }));
  const ui2 = mount("/tailscale/panel", w2);
  const on = await ui2.findByRole("switch", { name: "Publicar o painel na tailnet" });
  expect(on.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(on);
  await waitFor(() => expect(ops(w2)[0]?.body).toEqual({ command: ["tailscale", "panel", "off"], args: [], options: {}, dry_run: true }));

  reset();
  const conflict = { code: "conflict", message: "O endereço já atende outro destino: http://127.0.0.1:3000.", next: "Substitua o destino ou libere o endereço." };
  const w3 = panelWorld(panelState({ impediments: [conflict], conflict: { target: "http://127.0.0.1:3000" } }));
  const ui3 = mount("/tailscale/panel", w3);
  await ui3.findByText(/outro destino/);
  ui3.getByText(/Substitua o destino/);
  fireEvent.click(await ui3.findByRole("switch", { name: "Publicar o painel na tailnet" }));
  const alert = within(await ui3.findByRole("alertdialog", { name: /Substituir/ }));
  alert.getByText(/127\.0\.0\.1:3000/);
  await waitFor(() => expect(ops(w3)[0]?.body).toEqual({ command: ["tailscale", "panel", "on"], args: [], options: { replace: true }, dry_run: true }));

  reset();
  const down = { code: "not_connected", message: "O Tailscale não está conectado.", next: "Conecte com setupvibe server tailscale login." };
  const ui4 = mount("/tailscale/panel", panelWorld(panelState({ impediments: [down] })));
  await ui4.findByText("O Tailscale não está conectado.");
  const blocked = await ui4.findByRole("switch", { name: "Publicar o painel na tailnet" });
  expect(blocked.hasAttribute("disabled") || blocked.getAttribute("aria-disabled") === "true").toBe(true);
});

// SPECSFY: SPEC-0054 AC-016 US-001 FR-006 NFR-002
test("AC-016 a jornada no navegador cobre desligado, ligado e impedimento", () => {
  const journey = readFileSync(join(import.meta.dir, "../../e2e/tailscale.e2e.ts"), "utf8");
  expect(journey).toContain("/tailscale/panel");
  expect(journey).toContain("SPEC-0054");
  for (const word of ["tailscale-painel", "Publicar o painel na tailnet", "390", "1366", "dark", "light"]) expect(journey, word).toContain(word);
  expect(journey).toMatch(/impediment|impedimento/i);
});
