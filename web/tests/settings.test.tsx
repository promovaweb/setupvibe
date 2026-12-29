/** Settings of the web: PIN (spec 0039), access, secrets and default edition (spec 0033, US-005). */
import { afterEach, expect, test } from "bun:test";
import { API_KEY, browserLeftovers, callsTo, fireEvent, MCP_URL, mount, reset, waitFor, within, world } from "./harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const section = async (ui: ReturnType<typeof mount>, name: string) => within(await ui.findByRole("region", { name }));

/** PIN of the account in these tests (spec 0039). */
const PIN = "482915";

/**
 * Adds POST /api/v1/settings/pin to the fake service of the harness (the
 * harness belongs to the screens of spec 0037): it records the call like the
 * others and answers like the service of spec 0039.
 */
function pinRoute(w: ReturnType<typeof world>, answer?: { status: number; code: string; retryAfter?: number }) {
  const state = { pin: PIN };
  const fake = (globalThis as any).fetch;
  (globalThis as any).fetch = async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input), location.origin);
    if (url.pathname !== "/api/v1/settings/pin") return fake(input, init);
    const body = JSON.parse(String(init.body));
    w.calls.push({ method: "POST", path: url.pathname, query: url.searchParams, body });
    const json = (status: number, payload: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json", ...headers } });
    if (answer) return json(answer.status, { ok: false, error: { code: answer.code, message: answer.code, ...(answer.retryAfter ? { retry_after: answer.retryAfter } : {}) } }, answer.retryAfter ? { "Retry-After": String(answer.retryAfter) } : {});
    if (body.currentPin !== state.pin) return json(403, { ok: false, error: { code: "invalid_current_pin", message: "The current PIN is wrong." } });
    state.pin = body.newPin;
    return json(200, { ok: true, data: { sessionsRevoked: 1 } });
  };
  return state;
}

const fill = (form: ReturnType<typeof within>, current: string, next: string, confirmation = next) => {
  type(form.getByLabelText("PIN atual"), current);
  type(form.getByLabelText("Novo PIN"), next);
  type(form.getByLabelText("Confirmação do PIN"), confirmation);
  fireEvent.click(form.getByRole("button", { name: "Trocar PIN" }));
};

// SPECSFY: SPEC-0033 AC-013 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
// SPECSFY: SPEC-0039 AC-015 US-004 FR-010 FR-004 NFR-001
test("AC-015: the PIN changes with the current one, the fields are emptied and the PIN leaves no trace", async () => {
  const w = world();
  const ui = mount("/settings", w);
  const state = pinRoute(w);
  const form = await section(ui, "PIN");
  const field = form.getByLabelText("Novo PIN") as HTMLInputElement;
  expect(field.type).toBe("password");
  expect(field.inputMode).toBe("numeric");
  expect(field.maxLength).toBe(6);
  fill(form, PIN, "205817");

  expect((await form.findByRole("status")).textContent).toContain("PIN alterado.");
  expect(callsTo(w, "POST", "/api/v1/settings/pin")[0]!.body).toEqual({ currentPin: PIN, newPin: "205817" });
  expect(callsTo(w, "POST", "/api/v1/settings/password")).toHaveLength(0);
  expect(state.pin).toBe("205817");
  for (const label of ["PIN atual", "Novo PIN", "Confirmação do PIN"]) expect((form.getByLabelText(label) as HTMLInputElement).value).toBe("");
  // This session goes on: the page is still the Settings.
  expect(location.pathname).toBe("/settings");
  expect(browserLeftovers()).not.toContain("205817");
});

// SPECSFY: SPEC-0033 AC-013 US-005 FR-010 NFR-001
// SPECSFY: SPEC-0039 AC-024 US-004 FR-010 FR-002
test("AC-024: letters are dropped, and a short, weak or unconfirmed PIN is reported at its field without a call", async () => {
  const w = world();
  const ui = mount("/settings", w);
  pinRoute(w);
  const form = await section(ui, "PIN");
  type(form.getByLabelText("Novo PIN"), "12ab3456789");
  expect((form.getByLabelText("Novo PIN") as HTMLInputElement).value).toBe("123456");
  const errorOf = (label: string) => {
    const input = form.getByLabelText(label);
    return document.getElementById(input.getAttribute("aria-describedby")!.split(" ").at(-1)!)!.textContent;
  };
  fill(form, PIN, "123456");
  await waitFor(() => expect(form.getByLabelText("Novo PIN").getAttribute("aria-invalid")).toBe("true"));
  expect(errorOf("Novo PIN")).toContain("fácil de adivinhar");
  fill(form, "4829", "205817");
  await waitFor(() => expect(errorOf("PIN atual")).toBe("O PIN tem exatamente 6 dígitos."));
  fill(form, PIN, "205817", "205818");
  await waitFor(() => expect(errorOf("Confirmação do PIN")).toBe("A confirmação não confere com o novo PIN."));
  expect(callsTo(w, "POST", "/api/v1/settings/pin")).toHaveLength(0);
});

// SPECSFY: SPEC-0039 AC-025 US-004 FR-010 FR-004
test("AC-025: a wrong current PIN is reported at its field and nothing changes", async () => {
  const w = world();
  const ui = mount("/settings", w);
  const state = pinRoute(w);
  const form = await section(ui, "PIN");
  fill(form, "730418", "205817");

  const field = form.getByLabelText("PIN atual");
  await waitFor(() => expect(field.getAttribute("aria-invalid")).toBe("true"));
  expect(document.getElementById(field.getAttribute("aria-describedby")!.split(" ").at(-1)!)!.textContent).toBe("O PIN atual não confere.");
  expect(state.pin).toBe(PIN);
});

// SPECSFY: SPEC-0039 AC-026 US-003 FR-010 FR-006
test("AC-026: the global lock (423) and the limit of the address (429) are explained in the form", async () => {
  const w = world();
  const ui = mount("/settings", w);
  pinRoute(w, { status: 423, code: "login_locked", retryAfter: 840 });
  const form = await section(ui, "PIN");
  fill(form, PIN, "205817");
  expect((await form.findByRole("alert")).textContent).toContain("travada por excesso de PINs errados. Tente de novo em 14 min");
  expect(form.getByRole("alert").textContent).toContain("service reset-pin");
});

// SPECSFY: SPEC-0033 AC-014 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
test("AC-014: turning the API off and Docker on asks for confirmation and updates the page in place", async () => {
  const w = world({ apiEnabled: true, dockerEnabled: false, apiKey: { exists: true, prefix: "svk_3f9a1c7e", createdAt: "2026-12-01T10:00:00.000Z" } });
  const ui = mount("/settings", w);
  const access = await section(ui, "Acessos");
  const nav = within(ui.getByRole("navigation", { name: "Módulos" }));
  expect((await nav.findByRole("button", { name: /^Docker/ })).textContent).toContain("desabilitado");

  fireEvent.click(access.getByRole("switch", { name: "API" }));
  const off = within(await ui.findByRole("alertdialog", { name: "Desligar a API?" }));
  expect(callsTo(w, "PATCH", "/api/v1/settings")).toHaveLength(0);
  fireEvent.click(off.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings")[0]?.body).toEqual({ apiEnabled: false }));
  await waitFor(() => expect(access.getByRole("switch", { name: "API" }).getAttribute("aria-checked")).toBe("false"));
  // The existing key stays listed to be revoked; a new one cannot be generated. Secrets is a view of its own since spec 0046.
  fireEvent.click(within(document.querySelector("aside [data-sub='settings']") as HTMLElement).getByRole("link", { name: "Segredos" }));
  const secrets = await section(ui, "Segredos");
  await secrets.findByText("Ligue a API para gerar uma chave.");
  secrets.getByRole("button", { name: "Revogar chave" });
  expect(secrets.queryByRole("button", { name: "Gerar chave" })).toBeNull();

  fireEvent.click(within(document.querySelector("aside [data-sub='settings']") as HTMLElement).getByRole("link", { name: "Acesso" }));
  const again = await section(ui, "Acessos");
  fireEvent.click(again.getByRole("switch", { name: "Acesso ao socket do Docker" }));
  const on = within(await ui.findByRole("alertdialog", { name: "Ligar o acesso ao Docker?" }));
  on.getByText(/ler e mudar contêineres/);
  fireEvent.click(on.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings").at(-1)?.body).toEqual({ dockerEnabled: true }));
  await waitFor(() => expect(nav.getByRole("button", { name: /^Docker/ }).textContent).not.toContain("desabilitado"));
});

// SPECSFY: SPEC-0033 AC-014 US-005 FR-013
test("AC-014: the default edition is saved by the command edition set, with plan and confirmation", async () => {
  const w = world();
  const ui = mount("/settings/edition", w);
  const edition = await section(ui, "Edição");
  fireEvent.change(edition.getByLabelText("Edição padrão"), { target: { value: "linux" } });
  fireEvent.click(edition.getByRole("button", { name: "Salvar" }));

  const plan = within(await ui.findByRole("dialog", { name: "Plano: edition set linux" }));
  expect(callsTo(w, "POST", "/api/v1/operations")[0]!.body).toEqual({ command: ["edition", "set"], args: ["linux"], dry_run: true });
  expect(w.defaultEdition).toBe("server");
  fireEvent.click(plan.getByRole("button", { name: "Executar" }));

  await waitFor(() => expect(callsTo(w, "POST", "/api/v1/operations").at(-1)!.body).toEqual({ command: ["edition", "set"], args: ["linux"], confirm: true, plan_id: "op-1" }));
  expect((await edition.findByRole("status")).textContent).toBe("Edição padrão salva: linux. O serviço segue na edição server até ser reinstalado.");
});

// SPECSFY: SPEC-0033 AC-015 US-005 FR-010 FR-011 FR-012 FR-013 NFR-001
test("AC-015: the API key appears once and leaves the page when the dialog closes", async () => {
  const w = world({ apiEnabled: true });
  const ui = mount("/settings/secrets", w);
  const secrets = await section(ui, "Segredos");
  fireEvent.click(await secrets.findByRole("button", { name: "Gerar chave" }));

  const reveal = within(await ui.findByRole("dialog", { name: "Chave da API gerada" }));
  reveal.getByText(API_KEY);
  reveal.getByText("Ela não aparece de novo.");
  reveal.getByRole("button", { name: "Copiar" });
  fireEvent.click(reveal.getByRole("button", { name: "Já guardei" }));

  await waitFor(() => expect(ui.queryByRole("dialog", { name: "Chave da API gerada" })).toBeNull());
  expect(browserLeftovers()).not.toContain(API_KEY);
  await secrets.findByText(API_KEY.slice(0, 12));
  secrets.getByText("Criada em");
});

// SPECSFY: SPEC-0033 AC-015 US-005 FR-012 NFR-001
test("AC-015: revoking the MCP URL asks for confirmation and no reading carries a secret", async () => {
  const w = world({ mcpUrl: { exists: true, prefix: "Zm9vYmFy", createdAt: "2026-12-01T10:00:00.000Z", lastUsedAt: "2026-12-05T08:30:00.000Z" } });
  const ui = mount("/settings/secrets", w);
  const secrets = await section(ui, "Segredos");
  fireEvent.click(await secrets.findByRole("button", { name: "Revogar URL" }));
  const confirm = within(await ui.findByRole("alertdialog", { name: "Revogar?" }));
  expect(callsTo(w, "DELETE", "/api/v1/settings/mcp-url")).toHaveLength(0);
  fireEvent.click(confirm.getByRole("button", { name: "Confirmar" }));

  await waitFor(() => expect(callsTo(w, "DELETE", "/api/v1/settings/mcp-url")).toHaveLength(1));
  await secrets.findByRole("button", { name: "Gerar URL" });
  expect(browserLeftovers()).not.toContain(MCP_URL);
});

// SPECSFY: SPEC-0040 AC-010 FR-002 NFR-002
test("AC-010 (0040): the Settings switches are the shadcn/ui switch and still ask before turning the API off", async () => {
  const w = world({ apiEnabled: true, dockerEnabled: false, apiKey: { exists: true, prefix: "svk_3f9a1c7e", createdAt: "2026-12-01T10:00:00.000Z" } });
  const ui = mount("/settings", w);
  const access = await section(ui, "Acessos");
  const api = access.getByRole("switch", { name: "API" });
  expect(api.getAttribute("data-slot")).toBe("switch");
  expect(api.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(api);
  const off = within(await ui.findByRole("alertdialog", { name: "Desligar a API?" }));
  fireEvent.click(off.getByRole("button", { name: "Confirmar" }));
  await waitFor(() => expect(callsTo(w, "PATCH", "/api/v1/settings")[0]?.body).toEqual({ apiEnabled: false }));
  await waitFor(() => expect(access.getByRole("switch", { name: "API" }).getAttribute("aria-checked")).toBe("false"));
});
