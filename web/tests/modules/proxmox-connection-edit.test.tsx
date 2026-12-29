/** Editing a Proxmox server on the web (spec 0120, AC-007): the page of its own, the form filled in, the failed test with "Salvar assim mesmo", nothing changed, saved, and the states. */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { webMessages } from "../../src/i18n/web-messages.ts";
import { editBody, failureKey } from "../../src/modules/proxmox/model.ts";
import { proxmox, proxmoxConnection } from "./fixtures.ts";

const SECRET = "7c1d9f2e-5b3a-4c8d-9e6f-0a1b2c3d4e5f";
const PAGE = "/proxmox/casa/connection/edit";

afterEach(() => reset());

const linux = (overrides: Partial<World> = {}) => world({ edition: "linux", proxmox: proxmox(), ...overrides });
const edits = (w: World) => callsTo(w, "PATCH", "/api/v1/proxmox/connections/casa").map((call) => call.body);
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const saved = (body: any) => ({ status: 200, data: { changed: true, tested: body.test === false ? null : { version: "9.1.2", nodes: 2 }, connection: { name: "casa", mode: "api", url: body.url ?? "https://pve.casa.lan:8006", tokenId: body.tokenId ?? "root@pam!setupvibe", tlsVerify: !body.insecure, testedAt: null, version: null } } });

// SPECSFY: SPEC-0120 US-003 FR-003 FR-006 NFR-002 NFR-003 AC-007
test("AC-007: Editar in the menu of the card opens the page of its own, filled in, with the secret empty", async () => {
  const ui = mount("/proxmox", linux());
  // Spec 0121: on the card, editing sits in the menu of the server; the page of the server keeps its Editar button.
  const card = within(await ui.findByRole("article", { name: "casa" }));
  fireEvent.click(card.getByRole("button", { name: "Ações de casa" }));
  fireEvent.click(within(await ui.findByRole("menu", { name: "Ações de casa" })).getByRole("menuitem", { name: "Editar conexão" }));
  await ui.findByRole("heading", { level: 1, name: "Editar casa" });
  expect(location.pathname + location.search).toBe(PAGE);
  const form = within(await ui.findByRole("form", { name: "Editar servidor" }));
  expect((form.getByLabelText("Endereço") as HTMLInputElement).value).toBe("https://pve.casa.lan:8006");
  expect((form.getByLabelText("Identificador do token") as HTMLInputElement).value).toBe("root@pam!setupvibe");
  expect((form.getByLabelText("Segredo do token") as HTMLInputElement).value).toBe("");
  form.getByText("Deixe vazio para manter o segredo atual.");
  expect(form.queryByLabelText("Nome")).toBeNull();
  expect(form.queryByRole("radio", { name: "Nesta máquina" })).toBeNull();
});

// SPECSFY: SPEC-0120 US-003 FR-003 FR-006 NFR-002 NFR-003 AC-007
test("AC-007: Editar on the page of the server leads there too, and nothing changed sends nothing", async () => {
  const w = linux();
  const ui = mount("/proxmox/casa", w);
  fireEvent.click(await ui.findByRole("link", { name: "Editar servidor casa" }));
  const form = within(await ui.findByRole("form", { name: "Editar servidor" }));
  fireEvent.click(form.getByRole("button", { name: "Salvar" }));
  await form.findByText("Nada mudou. Altere um campo para salvar.");
  expect(edits(w)).toEqual([]);
});

// SPECSFY: SPEC-0120 US-003 FR-002 FR-003 FR-006 NFR-002 AC-012
test("AC-012: a new address is reviewed, a failed test shows the cause and Salvar assim mesmo saves without the test", async () => {
  const w = linux();
  w.onEditProxmox = (_name, body) => (body.test === false ? saved(body) : { status: 502, code: "network_or_api", details: { kind: "unreachable", saved: false } });
  const ui = mount(PAGE, w);
  const form = within(await ui.findByRole("form", { name: "Editar servidor" }));
  type(form.getByLabelText("Endereço"), "https://novo.casa.lan:8006");
  await form.findByText("O token guardado passa a ser enviado para https://novo.casa.lan:8006.");
  fireEvent.click(form.getByRole("button", { name: "Salvar" }));
  await form.findByText("O servidor não respondeu neste endereço.");
  form.getByText("Nada foi salvo.");
  fireEvent.click(form.getByRole("button", { name: "Salvar assim mesmo" }));
  await ui.findByRole("heading", { level: 1, name: "casa" });
  expect(location.pathname).toBe("/proxmox/casa");
  expect(edits(w)).toEqual([{ url: "https://novo.casa.lan:8006" }, { url: "https://novo.casa.lan:8006", test: false }]);
  // Back on the server, the page reads the data again.
  expect(callsTo(w, "GET", "/api/v1/proxmox").length).toBeGreaterThan(1);
});

// SPECSFY: SPEC-0120 US-003 FR-003 FR-006 NFR-002 NFR-003 AC-007
test("AC-007: a new secret is sent once and leaves the page, and turning the check off warns", async () => {
  const w = linux();
  w.onEditProxmox = (_name, body) => saved(body);
  const ui = mount(PAGE, w);
  const form = within(await ui.findByRole("form", { name: "Editar servidor" }));
  const secret = form.getByLabelText("Segredo do token") as HTMLInputElement;
  type(secret, SECRET);
  fireEvent.click(form.getByRole("switch", { name: "Aceitar certificado sem verificação" }));
  await form.findByText(/O certificado deste servidor não é verificado/);
  fireEvent.click(form.getByRole("button", { name: "Salvar" }));
  expect(secret.value).toBe("");
  await ui.findByRole("heading", { level: 1, name: "casa" });
  expect(edits(w)).toEqual([{ tokenSecret: SECRET, insecure: true }]);
  expect(browserLeftovers()).not.toContain(SECRET);
  expect(location.href).not.toContain(SECRET);
});

// SPECSFY: SPEC-0120 US-003 FR-002 FR-003 FR-006 NFR-002 AC-012
test("AC-012: Salvar assim mesmo keeps the new secret of the failed test", async () => {
  const w = linux();
  w.onEditProxmox = (_name, body) => (body.test === false ? saved(body) : { status: 502, code: "network_or_api", details: { kind: "unauthorized", saved: false } });
  const ui = mount(PAGE, w);
  const form = within(await ui.findByRole("form", { name: "Editar servidor" }));
  type(form.getByLabelText("Segredo do token"), SECRET);
  fireEvent.click(form.getByRole("button", { name: "Salvar" }));
  fireEvent.click(await form.findByRole("button", { name: "Salvar assim mesmo" }));
  await ui.findByRole("heading", { level: 1, name: "casa" });
  expect(edits(w)).toEqual([{ tokenSecret: SECRET }, { tokenSecret: SECRET, test: false }]);
  expect(browserLeftovers()).not.toContain(SECRET);
});

// SPECSFY: SPEC-0120 US-003 FR-003 FR-006 NFR-002 NFR-003 AC-007
test("AC-007: the port 443 is kept apart from the default 8006", () => {
  const values = { name: "casa", mode: "api" as const, url: "https://pve.casa.lan:443", tokenId: "root@pam!setupvibe", tokenSecret: "", insecure: false };
  const kept = { tokenId: values.tokenId, tlsVerify: true };
  expect(editBody({ ...kept, url: "https://pve.casa.lan:443" }, values)).toEqual({ body: {} });
  expect(editBody({ ...kept, url: "https://pve.casa.lan:8006" }, values)).toEqual({ body: { url: values.url }, goesTo: values.url });
  expect(editBody({ ...kept, url: "https://pve.casa.lan:8006" }, { ...values, url: "https://pve.casa.lan" })).toEqual({ body: {} });
});

// SPECSFY: SPEC-0120 US-003 FR-006 FR-008 AC-013
test("AC-013: an expired certificate is named, and the states of a missing or local server", async () => {
  const w = linux({ proxmox: proxmox(proxmoxConnection({ error: { kind: "tls", reason: "expired", message: "expired" } as never, nodes: [], guests: [], storage: [] })) });
  const ui = mount("/proxmox", w);
  await waitFor(() => expect(ui.getAllByText("O certificado do servidor venceu.").length).toBeGreaterThan(0));
  reset();
  const missing = mount("/proxmox/outro/connection/edit", linux());
  await missing.findByText("Servidor não encontrado");
  reset();
  const local = mount("/proxmox/no/connection/edit", linux({ proxmox: proxmox(proxmoxConnection({ name: "no", mode: "local", url: null, tokenId: null })) }));
  await local.findByText("Um servidor local não tem o que editar.");
  expect(local.queryByRole("form", { name: "Editar servidor" })).toBeNull();
});

// SPECSFY: SPEC-0120 US-003 FR-008 NFR-003 AC-017
test("AC-017: the web names the expired certificate in Portuguese and English", () => {
  const web = webMessages as unknown as Record<"pt-BR" | "en", Record<string, string>>;
  expect(web["pt-BR"]["pve.err.tls-expired"]).toMatch(/venceu/);
  expect(web.en["pve.err.tls-expired"]).toMatch(/expired/);
  expect(web["pt-BR"]["pve.err.tls-expired.fix"]).toMatch(/edite/i);
  expect(failureKey("tls", "expired")).toBe("pve.err.tls-expired");
  expect(failureKey("tls")).toBe("pve.err.tls");
});
