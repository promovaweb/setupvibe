/**
 * Web screens of the single Tailscale credential (spec 0117, T026-T028, T040-T041).
 *
 * Covers AC-026 (credential view, connect form and removal), AC-027 (network
 * view, device detail, policy preparation, enroll and server key command),
 * AC-028 (states, query-free addresses, wording and token rules) and AC-015
 * (two ways to join explained in This machine and non-manager editions).
 */
import { afterEach, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world } from "../harness.tsx";
import { tailscale, tailscalePrefs } from "./fixtures.ts";
import { webMessages } from "../../src/i18n/web-messages.ts";
import type {
  TailscaleCredentialData,
  TailscaleEnrollRecordData,
  TailscaleNetworkData,
  TailscaleNetworkDevice,
  TailscaleNetworkKeyData,
  TailscaleNetworkPolicyData,
} from "../../src/lib/types.ts";

afterEach(reset);

const TAILNET = "exemplo.ts.net";
const FAKE_CLIENT_ID = "k12345EXAMPLE";
const FAKE_CLIENT_SECRET = "tskey-client-k12345EXAMPLE-SECRETVALUE999";
const FAKE_API_TOKEN = "tskey-api-k99999EXAMPLE-TOKENVALUE888";

const sampleCredential = (overrides: Partial<TailscaleCredentialData> = {}): TailscaleCredentialData => ({
  configured: true,
  kind: "oauth",
  tailnet: TAILNET,
  scopes: [
    { name: "auth_keys", status: "granted", enables: "entrar com a credencial e gerar chave para servidor novo" },
    { name: "policy_file:read", status: "granted", enables: "ler e validar a política da rede" },
    { name: "policy_file", status: "granted", enables: "gravar a etiqueta tag:setupvibe na política" },
    { name: "devices:core:read", status: "granted", enables: "listar as máquinas da rede" },
    { name: "devices:core", status: "granted", enables: "aprovar, mudar vencimento da chave e remover máquinas" },
  ],
  savedAt: "2026-12-28T10:00:00.000Z",
  checkedAt: "2026-12-29T08:00:00.000Z",
  page: "https://login.tailscale.com/admin/settings/trust-credentials",
  ...overrides,
});

const sampleDevices = (): TailscaleNetworkDevice[] => [
  {
    id: "dev-self-01",
    name: "srv-painel",
    tags: ["tag:setupvibe"],
    user: "tagged-devices",
    lastSeen: null,
    connected: true,
    keyExpiry: null,
    keyExpiryDisabled: true,
    updateAvailable: false,
    authorized: true,
    addresses: ["100.64.0.10", "fd7a:115c:a1e0::10"],
    os: "linux",
    clientVersion: "1.104.6",
    self: true,
  },
  {
    id: "dev-web-02",
    name: "srv-web-02",
    tags: ["tag:setupvibe"],
    user: "tagged-devices",
    lastSeen: "2026-12-29T07:50:00.000Z",
    connected: false,
    keyExpiry: "2027-01-05T12:00:00.000Z",
    keyExpiryDisabled: false,
    updateAvailable: true,
    authorized: false,
    addresses: ["100.64.0.22"],
    os: "linux",
    clientVersion: "1.98.0",
    self: false,
  },
];

const sampleNetwork = (overrides: Partial<TailscaleNetworkData> = {}): TailscaleNetworkData => {
  const devices = overrides.devices ?? sampleDevices();
  return {
    available: true,
    tailnet: TAILNET,
    devices,
    summary: {
      total: devices.length,
      approved: devices.filter((d) => d.authorized).length,
      waiting: devices.filter((d) => !d.authorized).length,
      expiringSoon: devices.filter((d) => !d.keyExpiryDisabled && Boolean(d.keyExpiry)).length,
    },
    ...overrides,
  };
};

const samplePolicy = (overrides: Partial<TailscaleNetworkPolicyData> = {}): TailscaleNetworkPolicyData => ({
  tailnet: TAILNET,
  tag: "tag:setupvibe",
  status: "missing",
  changed: true,
  diff: '  "tagOwners": {\n+   "tag:setupvibe": [],\n  }',
  snippet: '"tagOwners": {\n  "tag:setupvibe": []\n}',
  validation: { ok: true },
  written: false,
  dryRun: true,
  steps: [{ id: "tailscale-network-prepare", description: "Add tag:setupvibe to tagOwners of the tailnet policy", commands: [] }],
  ...overrides,
});

const sampleKey = (): TailscaleNetworkKeyData => ({
  dryRun: true,
  key: { reusable: false, preauthorized: true, ephemeral: false, tags: ["tag:setupvibe"] },
  expirySeconds: 3600,
  command: "setupvibe server tailscale key create --reveal",
  steps: [{ id: "tailscale-key-create", description: "Create a single use, pre-approved entry key with tag:setupvibe that expires in 1 h", commands: [] }],
});

const sampleEnrollRecord = (overrides: Partial<TailscaleEnrollRecordData> = {}): TailscaleEnrollRecordData => ({
  available: true,
  ok: true,
  at: "2026-12-29T08:15:00.000Z",
  keyId: "k-entry-01",
  state: "Running",
  keyDeleted: false,
  message: "Esta máquina entrou na rede exemplo.ts.net com a etiqueta tag:setupvibe.",
  ...overrides,
});

const ops = (w: ReturnType<typeof world>) => callsTo(w, "POST", "/api/v1/operations");

/* ------------------------------------------------------------------ AC-026 */

// SPECSFY: SPEC-0117 US-007 FR-012 FR-003 NFR-006 AC-026
test("AC-026.1: /tailscale/credential shows kind, tailnet, permissions with what each enables, expiry and actions", async () => {
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential({
      kind: "api-token",
      expiresAt: "2027-01-06",
      expiresSoon: true,
      scopes: [
        { name: "auth_keys", status: "granted", enables: "entrar com a credencial e gerar chave para servidor novo" },
        { name: "policy_file", status: "missing", enables: "gravar a etiqueta tag:setupvibe na política" },
        { name: "devices:core", status: "unchecked", enables: "aprovar, mudar vencimento da chave e remover máquinas" },
      ],
    }),
  });
  const ui = mount("/tailscale/credential", w);
  await ui.findByRole("heading", { level: 1, name: "Tailscale" });
  await ui.findByText(TAILNET);
  expect(document.body.textContent).toContain("Token de API");
  expect(document.body.textContent).toContain("auth_keys");
  expect(document.body.textContent).toContain("entrar com a credencial e gerar chave para servidor novo");
  expect(document.body.textContent).toContain("policy_file");
  expect(document.body.textContent).toContain("2027-01-06");
  const connectLink = ui.getByRole("link", { name: /Conectar|Trocar credencial/i });
  expect(connectLink.getAttribute("href")).toBe("/tailscale/credential/connect");
  const removeLink = ui.getByRole("link", { name: /Remover/i });
  expect(removeLink.getAttribute("href")).toBe("/tailscale/credential/remove");
});

// SPECSFY: SPEC-0117 US-007 FR-012 FR-003 NFR-006 AC-026
test("AC-026.2: /tailscale/credential/connect shows steps, link, OAuth/token choice, hidden inputs and wipes value after submit", async () => {
  const posted: unknown[] = [];
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: { configured: false, next: "setupvibe server tailscale credential connect" },
    onConnectTailscaleCredential: (body) => {
      posted.push(body);
      return {
        status: 201,
        data: {
          kind: body.kind,
          tailnet: TAILNET,
          tailnetKnown: true,
          scopes: sampleCredential().scopes!,
          devices: 2,
          warnings: [],
          saved: true,
          dryRun: false,
        },
      };
    },
  });
  const ui = mount("/tailscale/credential/connect", w);
  await ui.findByRole("heading", { level: 1, name: /Conectar credencial/i });
  const adminLink = ui.getByRole("link", { name: /página de credenciais|Tailscale/i });
  expect(adminLink.getAttribute("href")).toContain("tailscale.com/admin/settings/");

  // OAuth client is the default recommended option with hidden inputs.
  const idInput = ui.getByLabelText(/ID do cliente/i) as HTMLInputElement;
  const secretInput = ui.getByLabelText(/Segredo do cliente/i) as HTMLInputElement;
  expect(secretInput.type).toBe("password");
  expect(secretInput.autocomplete).toBe("off");

  fireEvent.change(idInput, { target: { value: FAKE_CLIENT_ID } });
  fireEvent.change(secretInput, { target: { value: FAKE_CLIENT_SECRET } });
  fireEvent.click(ui.getByRole("button", { name: /Testar e guardar/i }));

  await ui.findAllByText(new RegExp(TAILNET.replace(".", "\\.")));
  expect(posted.length).toBe(1);
  expect(posted[0]).toEqual({ kind: "oauth", clientId: FAKE_CLIENT_ID, secret: FAKE_CLIENT_SECRET, dryRun: false });
  // Value must never remain in DOM, URL, localStorage or sessionStorage.
  const leftovers = `${browserLeftovers()}\n${location.href}`;
  expect(leftovers).not.toContain(FAKE_CLIENT_SECRET);
  for (let i = 0; i < localStorage.length; i++) {
    expect(["sv.theme", "sv.lang", "sv.groups"]).toContain(localStorage.key(i)!);
  }
  expect(sessionStorage.length).toBe(0);

  // Also test switching to API token asks for expiry date.
  reset();
  const ui2 = mount("/tailscale/credential/connect", w);
  await ui2.findByRole("heading", { level: 1, name: /Conectar credencial/i });
  fireEvent.click(ui2.getByRole("radio", { name: /Token de API/i }));
  const tokenInput = await ui2.findByLabelText(/Valor do token de API/i) as HTMLInputElement;
  expect(tokenInput.type).toBe("password");
  const expiresInput = ui2.getByLabelText(/Vencimento/i) as HTMLInputElement;
  fireEvent.change(tokenInput, { target: { value: FAKE_API_TOKEN } });
  fireEvent.change(expiresInput, { target: { value: "2027-02-01" } });
  fireEvent.click(ui2.getByRole("button", { name: /Testar e guardar/i }));
  await ui2.findAllByText(new RegExp(TAILNET.replace(".", "\\.")));
  expect(posted.at(-1)).toEqual({ kind: "api-token", secret: FAKE_API_TOKEN, expires: "2027-02-01", dryRun: false });
  expect(`${browserLeftovers()}\n${location.href}`).not.toContain(FAKE_API_TOKEN);
});

// SPECSFY: SPEC-0117 US-007 FR-012 FR-003 NFR-006 AC-026
test("AC-026.3: /tailscale/credential/remove requires typed tailnet name and reminds to revoke in Tailscale", async () => {
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
  });
  w.ops.steps = [{ id: "tailscale-credential-remove", description: `Remove the Tailscale credential of ${TAILNET} from the vault` }];
  w.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { removed: true, tailnet: TAILNET, devicesStayConnected: true } } };
  const ui = mount("/tailscale/credential/remove", w);
  await ui.findByRole("heading", { level: 1, name: /Remover credencial/i });
  await ui.findByText(/revog/i);
  const removeBtn = ui.getByRole("button", { name: /Remover credencial/i }) as HTMLButtonElement;
  expect(removeBtn.disabled).toBe(true);

  const confirmInput = ui.getByLabelText(new RegExp(TAILNET.replace(".", "\\.")));
  fireEvent.change(confirmInput, { target: { value: "outra.ts.net" } });
  expect(removeBtn.disabled).toBe(true);

  fireEvent.change(confirmInput, { target: { value: TAILNET } });
  expect(removeBtn.disabled).toBe(false);
  fireEvent.click(removeBtn);

  await waitFor(() =>
    expect(ops(w)[0]?.body).toEqual({
      command: ["tailscale", "credential", "remove"],
      args: [],
      options: { "confirm-name": TAILNET },
      dry_run: true,
    }),
  );
});

/* ------------------------------------------------------------------ AC-027 */

// SPECSFY: SPEC-0117 US-007 FR-012 FR-008 NFR-006 AC-027
test("AC-027.1: /tailscale/network lists devices with ID column and opens /tailscale/network/devices/<id> with actions", async () => {
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
    tailscaleNetwork: sampleNetwork(),
  });
  w.ops.steps = [{ id: "tailscale-device-approve", description: "Approve srv-web-02 in the tailnet" }];
  const ui = mount("/tailscale/network", w);
  await ui.findByRole("heading", { level: 1, name: "Tailscale" });
  const grid = within(await ui.findByRole("grid", { name: /Máquinas da rede/i }));
  grid.getByRole("columnheader", { name: /ID/ });
  const link = grid.getByRole("link", { name: "srv-web-02" });
  expect(link.getAttribute("href")).toBe("/tailscale/network/devices/dev-web-02");

  // Header links to prepare and key pages.
  expect(ui.getByRole("link", { name: /Preparar a rede/i }).getAttribute("href")).toBe("/tailscale/network/prepare");
  expect(ui.getByRole("link", { name: /Chave para servidor novo/i }).getAttribute("href")).toBe("/tailscale/network/key");

  // Navigate to device detail page and check approve + key expiry actions.
  fireEvent.click(link);
  await ui.findByRole("heading", { level: 1, name: "srv-web-02" });
  expect(location.pathname).toBe("/tailscale/network/devices/dev-web-02");
  fireEvent.click(ui.getByRole("button", { name: /Aprovar/i }));
  await waitFor(() =>
    expect(ops(w)[0]?.body).toEqual({
      command: ["tailscale", "device", "approve"],
      args: ["dev-web-02"],
      options: {},
      dry_run: true,
    }),
  );
});

// SPECSFY: SPEC-0117 US-007 FR-012 FR-008 NFR-006 AC-027
test("AC-027.2: /tailscale/network/prepare shows policy diff and /tailscale/enroll shows plan, sends --after 5 and reads enroll record", async () => {
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
    tailscaleNetworkPolicy: samplePolicy(),
    tailscaleEnrollRecord: sampleEnrollRecord(),
  });
  w.ops.steps = [{ id: "tailscale-network-prepare", description: "Add tag:setupvibe to tagOwners" }];
  const ui = mount("/tailscale/network/prepare", w);
  await ui.findByRole("heading", { level: 1, name: /Preparar a rede/i });
  const writeBtn = await ui.findByRole("button", { name: /Gravar/i });
  expect(document.body.textContent).toContain('"tag:setupvibe": []');
  fireEvent.click(writeBtn);
  await waitFor(() =>
    expect(ops(w)[0]?.body).toEqual({
      command: ["tailscale", "network", "prepare"],
      args: [],
      options: {},
      dry_run: true,
    }),
  );

  // Enroll page: warns about disconnect, sends --after 5 and reads GET /api/v1/tailscale/enroll.
  reset();
  const needsLogin = { ...tailscale(), state: "NeedsLogin", tailnet: undefined };
  const w2 = world({
    tailscale: needsLogin,
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
    tailscaleEnrollRecord: sampleEnrollRecord(),
  });
  w2.ops.steps = [{ id: "tailscale-enroll", description: "Enroll this machine in exemplo.ts.net with tag:setupvibe" }];
  w2.ops.outcome = { status: "succeeded", exit_code: 0, result: { ok: true, data: { scheduled: true, after: 5, keyId: "k-entry-01" } } };
  const ui2 = mount("/tailscale/enroll", w2);
  await ui2.findByRole("heading", { level: 1, name: /Entrar com a credencial/i });
  await ui2.findAllByText(/tag:setupvibe/);
  fireEvent.click(ui2.getByRole("button", { name: /Entrar na rede/i }));
  await waitFor(() =>
    expect(ops(w2)[0]?.body).toEqual({
      command: ["tailscale", "enroll"],
      args: [],
      options: { after: "5" },
      dry_run: true,
    }),
  );
  // Enroll record endpoint was read.
  expect(callsTo(w2, "GET", "/api/v1/tailscale/enroll").length).toBeGreaterThanOrEqual(1);
});

// SPECSFY: SPEC-0117 US-007 FR-012 FR-008 NFR-006 AC-027
test("AC-027.3: /tailscale/network/key shows CLI command with Copy and never displays an entry key", async () => {
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
    tailscaleNetworkKey: sampleKey(),
  });
  const ui = mount("/tailscale/network/key", w);
  await ui.findByRole("heading", { level: 1, name: /Chave para servidor novo/i });
  await ui.findByText("setupvibe server tailscale key create --reveal");
  ui.getByRole("button", { name: /Copiar/i });
  expect(document.body.textContent).not.toMatch(/tskey-auth-/);
});

/* ------------------------------------------------------------------ AC-028 */

// SPECSFY: SPEC-0117 US-007 FR-012 NFR-006 NFR-004 AC-028
test("AC-028.1: pages cover no credential, missing permission, empty network, expired credential and read error with retry", async () => {
  // No credential on /tailscale/network
  const uiNoCred = mount(
    "/tailscale/network",
    world({
      tailscale: tailscale(),
      tailscalePrefs: tailscalePrefs(),
      tailscaleNetwork: { available: false, reason: "Nenhuma credencial do Tailscale guardada." },
    }),
  );
  await uiNoCred.findByText(/Nenhuma credencial/i);
  expect(uiNoCred.getByRole("link", { name: /Conectar credencial/i }).getAttribute("href")).toBe("/tailscale/credential/connect");
  reset();

  // Missing permission names the scope
  const uiNoScope = mount(
    "/tailscale/network",
    world({
      tailscale: tailscale(),
      tailscalePrefs: tailscalePrefs(),
      tailscaleNetwork: { available: false, reason: "A credencial não tem a permissão devices:core:read.", scope: "devices:core:read" },
    }),
  );
  await uiNoScope.findByText(/devices:core:read/);
  reset();

  // Empty network (0 devices)
  const uiEmpty = mount(
    "/tailscale/network",
    world({
      tailscale: tailscale(),
      tailscalePrefs: tailscalePrefs(),
      tailscaleNetwork: sampleNetwork({ devices: [] }),
    }),
  );
  await uiEmpty.findByText(/Nenhuma máquina na rede/i);
  reset();

  // Expired credential
  const uiExpired = mount(
    "/tailscale/credential",
    world({
      tailscale: tailscale(),
      tailscalePrefs: tailscalePrefs(),
      tailscaleCredential: sampleCredential({ kind: "api-token", expiresAt: "2026-12-20", expired: true }),
    }),
  );
  await uiExpired.findByText(/venceu/i);
  reset();

  // Read error with retry
  const uiErr = mount(
    "/tailscale/network",
    world({
      tailscale: tailscale(),
      tailscalePrefs: tailscalePrefs(),
      tailscaleNetwork: { status: 503, code: "network", message: "Não alcançou api.tailscale.com." },
    }),
  );
  await uiErr.findByRole("button", { name: /Tentar de novo/i });
});

// SPECSFY: SPEC-0117 US-007 FR-012 NFR-006 NFR-004 AC-028
test("AC-028.2: no query string in any new route, and /tailscale/network/devices/:id/remove requires name and refuses self", async () => {
  const w = world({
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
    tailscaleNetwork: sampleNetwork(),
  });
  w.ops.steps = [{ id: "tailscale-device-remove", description: "Remove srv-web-02 from the tailnet" }];

  // Device detail links to dedicated remove page without query string.
  const uiDetail = mount("/tailscale/network/devices/dev-web-02", w);
  await uiDetail.findByRole("heading", { level: 1, name: "srv-web-02" });
  const removeLink = uiDetail.getByRole("link", { name: /Remover máquina/i });
  expect(removeLink.getAttribute("href")).toBe("/tailscale/network/devices/dev-web-02/remove");
  expect(location.search).toBe("");

  // Dedicated remove page requires typing the exact machine name.
  fireEvent.click(removeLink);
  await uiDetail.findByRole("heading", { level: 1, name: /Remover máquina/i });
  expect(location.pathname).toBe("/tailscale/network/devices/dev-web-02/remove");
  expect(location.search).toBe("");
  const removeBtn = uiDetail.getByRole("button", { name: /Remover máquina/i }) as HTMLButtonElement;
  expect(removeBtn.disabled).toBe(true);
  fireEvent.change(uiDetail.getByLabelText(/Digite srv-web-02/), { target: { value: "srv-web-02" } });
  expect(removeBtn.disabled).toBe(false);
  fireEvent.click(removeBtn);
  await waitFor(() =>
    expect(ops(w)[0]?.body).toEqual({
      command: ["tailscale", "device", "remove"],
      args: ["dev-web-02"],
      options: { "confirm-name": "srv-web-02" },
      dry_run: true,
    }),
  );

  // Removing this machine (self: true) is always refused with explanation and tailscale logout.
  reset();
  const uiSelf = mount("/tailscale/network/devices/dev-self-01/remove", w);
  await uiSelf.findByRole("heading", { level: 1, name: /Remover máquina/i });
  await uiSelf.findByText(/Esta máquina não pode ser removida/i);
  await uiSelf.findByText(/tailscale logout/);
  expect(uiSelf.queryByRole("button", { name: /^Remover máquina$/i })).toBeNull();
});

// SPECSFY: SPEC-0117 US-007 FR-012 NFR-006 NFR-004 AC-028
test("AC-028.3: new Tailscale texts forbid senha/password and forbidden phrases, and sources avoid raw hex or arbitrary classes", () => {
  const forbiddenWords = /\b(senha|password)\b|o que falta|what is missing/i;
  for (const [lang, dict] of Object.entries(webMessages)) {
    for (const [key, value] of Object.entries(dict)) {
      if (!key.startsWith("tsn.")) continue;
      expect(forbiddenWords.test(String(value)), `${lang} ${key}: ${value}`).toBe(false);
    }
  }
  const srcRoot = new URL("../../src/", import.meta.url).pathname;
  const dirs = ["modules/tailscale", "components/tailscale"];
  for (const dir of dirs) {
    const fullDir = join(srcRoot, dir);
    let entries: string[] = [];
    try {
      entries = readdirSync(fullDir);
    } catch {
      continue;
    }
    for (const file of entries) {
      if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
      const source = readFileSync(join(fullDir, file), "utf8");
      expect(/#[0-9a-fA-F]{3,8}\b/.test(source), `${dir}/${file} hex color`).toBe(false);
      expect(/rounded-\[|tracking-\[/.test(source), `${dir}/${file} arbitrary rounded/tracking`).toBe(false);
    }
  }
});

/* ------------------------------------------------------------------ AC-015 */

// SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
test("AC-015.1: This machine keeps login by QR intact and explains the two ways to join with link to /tailscale/enroll", async () => {
  const loggedOut = { ...tailscale(), state: "NeedsLogin", tailnet: undefined, self: undefined, peers: [] };
  const w = world({
    edition: "server",
    tailscale: loggedOut,
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential(),
  });
  const ui = mount("/tailscale", w);
  await ui.findByRole("button", { name: "Entrar na tailnet" });
  expect(document.body.textContent).toMatch(/notebook/i);
  expect(document.body.textContent).toMatch(/servidor/i);
  expect(ui.getByRole("link", { name: /Entrar com a credencial/i }).getAttribute("href")).toBe("/tailscale/enroll");
});

// SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
test("AC-015.2: /tailscale/enroll explains the two ways to join and warns when already connected", async () => {
  const w = world({
    edition: "server",
    tailscale: tailscale(),
    tailscalePrefs: tailscalePrefs(),
    tailscaleCredential: sampleCredential({ tailnet: "outra-rede.ts.net" }),
  });
  const ui = mount("/tailscale/enroll", w);
  await ui.findByRole("heading", { level: 1, name: /Entrar com a credencial/i });
  // Already connected to another tailnet -> asks disconnect confirmation switch before enabling enroll.
  const disconnectSwitch = await ui.findByRole("switch", { name: /Confirmar queda|desconexão/i });
  expect(disconnectSwitch.getAttribute("aria-checked")).toBe("false");
  expect(document.body.textContent).toMatch(/notebook/i);
  expect(document.body.textContent).toMatch(/servidor/i);
});

// SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
test("AC-015.4: the same tailnet is recognized by its DNS suffix, as the CLI does, never by the name of the account", async () => {
  const connected = { ...tailscale(), state: "Running", tailnet: { name: "pessoa@exemplo.com", magicDNSSuffix: "exemplo.ts.net", magicDNSEnabled: true } };
  const w = world({ edition: "server", tailscale: connected, tailscalePrefs: tailscalePrefs(), tailscaleCredential: sampleCredential({ tailnet: "exemplo.ts.net" }) });
  const ui = mount("/tailscale/enroll", w);
  await ui.findByRole("heading", { level: 1, name: /Entrar com a credencial/i });
  await ui.findByRole("switch", { name: /etiqueta tag:setupvibe/i });
  expect(ui.queryByRole("switch", { name: /Confirmar queda/i })).toBeNull();
  expect((ui.getByRole("button", { name: /Entrar na rede/i }) as HTMLButtonElement).disabled).toBe(true);
});

// SPECSFY: SPEC-0117 US-007 FR-012 NFR-006 NFR-004 AC-028
test("AC-028.4: the remove page names the missing permission instead of saying the machine does not exist", async () => {
  const w = world({ edition: "server", tailscale: tailscale(), tailscalePrefs: tailscalePrefs(), tailscaleCredential: sampleCredential(), tailscaleNetworkDevices: { "dev-web-02": { available: false, scope: "devices:core:read", reason: "Sem permissão." } } });
  const ui = mount("/tailscale/network/devices/dev-web-02/remove", w);
  await waitFor(() => expect(document.body.textContent).toContain("devices:core:read"));
  expect(ui.queryByText("Máquina não encontrada")).toBeNull();
});

// SPECSFY: SPEC-0117 US-004 FR-006 FR-012 FR-013 FR-014 AC-015
test("AC-015.3: non-manager editions do not include Credential or Network views in Tailscale navigation", async () => {
  const { viewsOf } = await import("../../src/app/modules.ts");
  const macViews = (viewsOf("tailscale", "/tailscale", "macos") ?? []).map((v) => v.route);
  expect(macViews).not.toContain("/tailscale/credential");
  expect(macViews).not.toContain("/tailscale/network");
  const serverViews = (viewsOf("tailscale", "/tailscale", "server") ?? []).map((v) => v.route);
  expect(serverViews).toContain("/tailscale/credential");
  expect(serverViews).toContain("/tailscale/network");
});
