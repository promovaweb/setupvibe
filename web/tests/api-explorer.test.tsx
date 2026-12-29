/**
 * API screen of the web (spec 0050, FR-001 to FR-004 and FR-006): the
 * Swagger UI of the binary loaded only on /api-docs, the page header and the
 * access strip, the sidebar item in the Service group, the Petróleo theme,
 * the options (local document, no outside validator, same-origin session,
 * no stored key) and the confirmation before a call that writes.
 */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { navItems } from "../src/app/modules.ts";
import { swaggerAssets, swaggerOptions, writeGuard, SWAGGER_CONTRAST_PAIRS } from "../src/features/api/swagger.ts";
import { isServicePath } from "../../shared/service/web/serve.ts";

interface BundleCall {
  options: Record<string, any>;
}
let bundleCalls: BundleCall[] = [];

beforeEach(() => {
  bundleCalls = [];
  const bundle = (options: Record<string, any>) => {
    bundleCalls.push({ options });
    return {};
  };
  (window as any).SwaggerUIBundle = bundle;
});

afterEach(() => {
  reset();
  delete (window as any).SwaggerUIBundle;
  for (const element of document.querySelectorAll("[data-swagger-ui]")) element.remove();
});

const swaggerElements = () => [...document.querySelectorAll<HTMLElement>("script[data-swagger-ui], link[data-swagger-ui]")];

// SPECSFY: SPEC-0050 AC-001 US-001 FR-002 FR-003
test("AC-001 a tela API mostra o cabeçalho, a faixa de acesso e o Swagger UI no conteúdo", async () => {
  const ui = mount("/api-docs", world({ edition: "linux" }));
  await ui.findByRole("heading", { name: "API" });
  const strip = within(await ui.findByRole("region", { name: "Acesso à API" }));
  await strip.findByText("2.0.0-dev.50");
  strip.getByText("/api/v1");
  const download = strip.getByRole("link", { name: /openapi\.json/ });
  expect(download.getAttribute("href")).toBe("/api/v1/openapi.json");
  expect(download.hasAttribute("download")).toBe(true);
  strip.getByText(/sessão deste navegador/);
  strip.getByText(/Authorize/);
  const host = document.querySelector<HTMLElement>("[data-swagger-host]")!;
  expect(host).not.toBeNull();
  expect(host.className).toContain("sv-swagger");
  expect(host.className).not.toMatch(/max-w-/);
  await waitFor(() => expect(bundleCalls.length).toBe(1));
});

// SPECSFY: SPEC-0050 AC-002 US-001 FR-001 NFR-002
test("AC-002 o Swagger UI só carrega ao abrir a tela, dos arquivos do serviço", async () => {
  const ui = mount("/", world());
  await ui.findByRole("heading", { name: "Painel" });
  expect(swaggerElements()).toHaveLength(0);
  fireEvent.click(await ui.findByRole("link", { name: /^API/ }));
  await ui.findByRole("heading", { name: "API" });
  await waitFor(() => expect(swaggerElements()).toHaveLength(2));
  const script = document.querySelector<HTMLScriptElement>("script[data-swagger-ui]")!;
  const sheet = document.querySelector<HTMLLinkElement>("link[data-swagger-ui]")!;
  expect(script.getAttribute("src")).toMatch(/^\/assets\/swagger-ui-bundle[-.]/);
  expect(sheet.getAttribute("href")).toMatch(/^\/assets\/swagger-ui[-.]/);
  expect(swaggerAssets().js).toBe(script.getAttribute("src")!);
  await waitFor(() => expect(bundleCalls.length).toBe(1));
  const { options } = bundleCalls[0]!;
  expect(options.url).toBe("/api/v1/openapi.json");
  expect(options.domNode).toBe(document.querySelector("[data-swagger-host]"));
});

// SPECSFY: SPEC-0050 AC-005 US-001 FR-002
test("AC-005 o item API fica no grupo Serviço, depois de Configurações, sem tecla numérica", () => {
  const modules = ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about", "docker"].map((id) => ({ id, title: id, route: `/api/v1/${id}` }));
  const items = navItems(modules, true, false, "linux");
  const ids = items.map((item) => item.id);
  expect(ids.slice(-2)).toEqual(["settings", "api"]);
  const api = items.at(-1)!;
  expect(api).toMatchObject({ route: "/api-docs", group: "service", labelKey: "nav.api" });
  expect(api.key).not.toMatch(/^[0-9]$/);
  // Ansible (spec 0109) comes after ten items that already have a digit, and Machines (spec 0118) never takes one.
  expect(items.filter((item) => item.id !== "api" && item.id !== "ansible" && item.id !== "machines").map((item) => item.key)).toEqual(["Esc", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0"]);
  expect(isServicePath("/api-docs")).toBe(false);
});

const APP_CSS = readFileSync(new URL("../src/styles/app.css", import.meta.url), "utf8");
const THEME_CSS = readFileSync(new URL("../src/features/api/swagger-theme.css", import.meta.url), "utf8");

function tokens(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1]!, m[2]!]));
}
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

// SPECSFY: SPEC-0050 AC-006 US-001 FR-003 NFR-003
test("AC-006 o tema do Swagger UI usa só tokens Petróleo, esconde a barra e passa AA nos dois temas", () => {
  expect(APP_CSS).toMatch(/@import\s+["']\.\.\/features\/api\/swagger-theme\.css["']/);
  const rules = THEME_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
  expect(rules).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  expect(rules).not.toMatch(/\brgba?\(|\bhsla?\(|\boklch\(/);
  for (const token of ["var(--font-body)", "var(--font-mono)", "var(--radius-md)", "var(--color-paper)", "var(--color-ink)"]) expect(rules).toContain(token);
  expect(rules).toMatch(/\.topbar[^{]*\{[^}]*display:\s*none/);
  expect(rules).toMatch(/\.sv-swagger\s+\.swagger-ui/);
  const themeStart = APP_CSS.indexOf("@theme {");
  const lightStart = APP_CSS.indexOf(':root[data-theme="light"] {');
  const dark = tokens(APP_CSS.slice(themeStart, APP_CSS.indexOf("}", themeStart)));
  const light = { ...dark, ...tokens(APP_CSS.slice(lightStart, APP_CSS.indexOf("}", lightStart))) };
  expect(SWAGGER_CONTRAST_PAIRS.length).toBeGreaterThanOrEqual(6);
  expect(SWAGGER_CONTRAST_PAIRS).toContainEqual(["accent-ink", "accent-fill"]);
  for (const [ink, ground] of SWAGGER_CONTRAST_PAIRS) {
    expect(rules, `${ink} on ${ground} is used`).toContain(`var(--color-${ink})`);
    expect(rules, `${ink} on ${ground} is used`).toContain(`var(--color-${ground})`);
    for (const [name, table] of [["dark", dark], ["light", light]] as const) {
      expect(contrast(table[ink]!, table[ground]!), `${name}: ${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5);
    }
  }
  expect(swaggerOptions(document.createElement("div")).layout).toBe("BaseLayout");
});

// SPECSFY: SPEC-0050 AC-007 FR-001 FR-004 NFR-001
test("AC-007 as opções usam o documento local, sem validador externo, com a sessão e sem guardar a chave", async () => {
  const options = swaggerOptions(document.createElement("div"));
  expect(options.url).toBe("/api/v1/openapi.json");
  expect(options.validatorUrl).toBeNull();
  expect(options.persistAuthorization).toBe(false);
  expect(options.withCredentials).toBe(false);
  const request = await options.requestInterceptor({ url: "/api/v1/system", method: "GET", headers: {} });
  expect(request.credentials).toBe("same-origin");
  expect(new URL(request.url, location.origin).origin).toBe(location.origin);
  const outside = options.requestInterceptor({ url: "https://example.com/x", method: "GET", headers: {} });
  await expect(Promise.resolve(outside)).rejects.toThrow();
});

// SPECSFY: SPEC-0050 AC-008 US-002 FR-004 NFR-001
test("AC-008 uma chamada que escreve pede confirmação; recusar não envia; GET passa direto", async () => {
  const asked: string[] = [];
  let answer = false;
  const guard = writeGuard((message) => {
    asked.push(message);
    return answer;
  });
  await expect(guard({ url: "/api/v1/settings/api-key", method: "DELETE", headers: {} })).rejects.toThrow();
  expect(asked[0]).toContain("DELETE");
  expect(asked[0]).toContain("/api/v1/settings/api-key");
  expect(asked[0]).toMatch(/altera esta máquina de verdade/);
  answer = true;
  const sent = await guard({ url: "/api/v1/operations", method: "POST", headers: {}, body: "{}" });
  expect(sent.method).toBe("POST");
  const read = await guard({ url: "/api/v1/system", method: "GET", headers: {} });
  expect(read.method).toBe("GET");
  expect(asked).toHaveLength(2);
});

// SPECSFY: SPEC-0050 AC-020 US-001 FR-002 FR-006
test("AC-020 sem sessão a tela API leva ao login, sem carregar o Swagger nem pedir o documento", async () => {
  const w = world({ session: false });
  const ui = mount("/api-docs", w);
  await ui.findByRole("button", { name: /Entrar/ });
  expect(location.pathname).toBe("/login");
  expect(location.search).toBe("");
  expect((history.state as { next?: string } | null)?.next).toBe("/api-docs");
  expect(swaggerElements()).toHaveLength(0);
  expect(callsTo(w, "GET", "/api/v1/openapi.json")).toHaveLength(0);
  expect(bundleCalls).toHaveLength(0);
});
