/**
 * Web module tests for managed SSH machines (spec 0118, T036, T037, T038).
 *
 * Covers AC-030 (module links), AC-036 (list, detail, add, edit, remove),
 * AC-037 (keys, import, host trust, Tailscale batch and single), and
 * AC-038 (query-free URLs, wording rules, mockup and Storybook coverage).
 *
 * All tests run against the in-memory harness world with fictitious
 * staycloud / RFC 5737 data; no network, SSH, ~/.ssh or vault is touched.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { webMessages } from "../../src/i18n/web-messages.ts";

afterEach(reset);

const root = join(import.meta.dir, "../../..");
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

const FP_WEB1 = "SHA256:staycloudWeb1Fingerprint0123456789abcdef";
const FP_KEY1 = "SHA256:staycloudDeployKey0123456789abcdef";
const FP_KEY2 = "SHA256:staycloudBackupKey0123456789abcdef";

function sampleMachines() {
  return [
    {
      name: "web-1",
      address: "203.0.113.10",
      user: "deploy",
      port: 22,
      keyPath: "/home/tester/.ssh/id_ed25519",
      sshAlias: "web-1",
      tags: ["prod", "staycloud"],
      hostFingerprint: FP_WEB1,
      previousAddress: null,
      lastState: {
        machine: "web-1",
        status: "up",
        reason: null,
        message: null,
        hint: null,
        checkedAt: "2026-12-29T10:00:00.000Z",
        system: { id: "debian", version: "12", name: "Debian GNU/Linux 12 (bookworm)", codename: "bookworm" },
        kernel: "6.1.0-28-amd64",
        uptimeSeconds: 172800,
        cpu: { cores: 4, load: [0.35, 0.42, 0.38] },
        memory: { totalKb: 8_388_608, availableKb: 5_242_880 },
        disk: { totalKb: 83_886_080, usedKb: 25_165_824, availableKb: 58_720_256 },
        updates: 3,
        docker: { installed: true, version: "Docker version 27.3.1" },
        swarm: "active",
        tailscale: {
          installed: true,
          state: "Running",
          nodeId: "node-web-1",
          version: "1.104.6",
          ips: ["100.64.0.10"],
          dnsName: "web-1.staycloud.ts.net",
          tailnet: "staycloud.ts.net",
        },
        missing: {},
      },
      lastCheckedAt: "2026-12-29T10:00:00.000Z",
      createdAt: "2026-12-28T08:00:00.000Z",
      updatedAt: "2026-12-29T10:00:00.000Z",
      origins: [
        { machine: "web-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" },
        { machine: "web-1", kind: "swarm", ref: "node-sw-1", importedAt: "2026-12-28T09:00:00.000Z" },
        { machine: "web-1", kind: "ansible", ref: "infra/prod/web-1", importedAt: "2026-12-28T09:05:00.000Z" },
        { machine: "web-1", kind: "proxmox", ref: "staycloud/pve1/101", importedAt: "2026-12-28T09:10:00.000Z" },
        { machine: "web-1", kind: "tailscale", ref: "node-web-1", importedAt: "2026-12-28T09:15:00.000Z" },
      ],
      links: [
        { kind: "swarm", ref: "node-sw-1", nodeId: "node-sw-1", webPath: "/docker/nodes/node-sw-1" },
        { kind: "ansible", ref: "infra/prod/web-1", project: "infra", environment: "prod", host: "web-1", webPath: "/ansible/infra/prod/machines/web-1" },
        { kind: "proxmox", ref: "staycloud/pve1/101", connection: "staycloud", node: "pve1", vmid: 101, webPath: "/proxmox/staycloud/guests/101" },
        { kind: "tailscale", ref: "node-web-1", nodeId: "node-web-1", webPath: "/tailscale/network/devices/node-web-1" },
      ],
      warnings: [],
    },
    {
      name: "db-1",
      address: "198.51.100.20",
      user: "ops",
      port: 2222,
      keyPath: null,
      sshAlias: null,
      tags: ["prod"],
      hostFingerprint: null,
      previousAddress: null,
      lastState: {
        machine: "db-1",
        status: "down",
        reason: "unreachable",
        message: "Connection timed out after 15 s.",
        hint: "Check address and SSH port.",
        checkedAt: "2026-12-29T10:01:00.000Z",
        system: null,
        kernel: null,
        uptimeSeconds: null,
        cpu: null,
        memory: null,
        disk: null,
        updates: null,
        docker: null,
        swarm: null,
        tailscale: null,
        missing: {},
      },
      lastCheckedAt: "2026-12-29T10:01:00.000Z",
      createdAt: "2026-12-28T08:10:00.000Z",
      updatedAt: "2026-12-29T10:01:00.000Z",
      origins: [{ machine: "db-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:10:00.000Z" }],
      links: [],
      warnings: [],
    },
  ];
}

function sampleKeys() {
  return [
    {
      name: "id_ed25519",
      privatePath: "/home/tester/.ssh/id_ed25519",
      publicPath: "/home/tester/.ssh/id_ed25519.pub",
      type: "ed25519",
      fingerprint: FP_KEY1,
      comment: "ops@staycloud",
      hasPassphrase: false,
      inAgent: true,
      publicOnly: false,
      machines: ["web-1"],
    },
    {
      name: "backup_ed25519",
      privatePath: "/home/tester/.ssh/backup_ed25519",
      publicPath: "/home/tester/.ssh/backup_ed25519.pub",
      type: "ed25519",
      fingerprint: FP_KEY2,
      comment: "backup@staycloud",
      hasPassphrase: true,
      inAgent: false,
      publicOnly: false,
      machines: [],
    },
    {
      name: "readonly_pub",
      privatePath: null,
      publicPath: "/home/tester/.ssh/readonly_pub.pub",
      type: "rsa",
      fingerprint: "SHA256:staycloudReadOnlyPub0123456789abcdef",
      comment: "audit@staycloud",
      hasPassphrase: null,
      inAgent: false,
      publicOnly: true,
      machines: [],
    },
  ];
}

function machinesWorld(overrides: Partial<World> = {}): World {
  return world({
    edition: "server",
    machines: { machines: sampleMachines() },
    machinesKeys: { keys: sampleKeys() },
    machinesImport: {
      ansible: {
        source: "ansible",
        available: true,
        reason: null,
        warnings: [],
        candidates: [
          {
            name: "app-1",
            originalName: "app-1",
            address: "203.0.113.30",
            user: "deploy",
            port: 22,
            keyPath: null,
            sshAlias: null,
            originKind: "ansible",
            originRef: "infra/prod/app-1",
            warnings: [],
            status: "new",
          },
          {
            name: "web-1",
            originalName: "web-1",
            address: "203.0.113.10",
            user: "deploy",
            port: 22,
            keyPath: null,
            sshAlias: null,
            originKind: "ansible",
            originRef: "infra/prod/web-1",
            warnings: [],
            status: "existing",
            matchedMachine: "web-1",
          },
          {
            name: "worker-1",
            originalName: "worker-1",
            address: null,
            user: "deploy",
            port: 22,
            keyPath: null,
            sshAlias: null,
            originKind: "ansible",
            originRef: "infra/prod/worker-1",
            warnings: [],
            status: "no-address",
          },
        ],
      },
      swarm: {
        source: "swarm",
        available: false,
        reason: "Esta máquina não é manager do Swarm.",
        warnings: [],
        candidates: [],
      },
    },
    ...overrides,
  } as Partial<World>);
}

describe("Web: Machines list, detail and CRUD (AC-036)", () => {
  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-007 AC-036
  test("AC-036: /machines shows full-width DataGrid with ID column, summary strip, selection switches and empty state", async () => {
    const w = machinesWorld();
    const ui = mount("/machines", w);
    await ui.findByRole("heading", { name: "Máquinas", level: 1 });

    // Summary strip figures
    expect(document.body.textContent).toContain("Respondem");
    expect(document.body.textContent).toContain("Não respondem");
    expect(document.body.textContent).toContain("Sem identidade");
    expect(document.body.textContent).toContain("Com Tailscale");

    // Table with ID column and full-row links
    const grid = await ui.findByRole("grid");
    expect(within(grid).getByText("ID")).toBeTruthy();
    expect(within(grid).getByRole("link", { name: /^web-1\b/ }).getAttribute("href")).toBe("/machines/web-1");
    expect(within(grid).getByRole("link", { name: /^db-1\b/ }).getAttribute("href")).toBe("/machines/db-1");

    // Selection uses Switch (never checkbox)
    expect(document.querySelectorAll('input[type="checkbox"]').length).toBe(0);
    const switches = within(grid).getAllByRole("switch");
    expect(switches.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(switches[1]!);

    // Empty state offers Adicionar and Importar
    reset();
    const emptyUi = mount("/machines", machinesWorld({ machines: { machines: [] } } as Partial<World>));
    await emptyUi.findByRole("heading", { name: "Máquinas", level: 1 });
    expect(emptyUi.getAllByRole("link", { name: /Adicionar/i }).some((el) => el.getAttribute("href") === "/machines/new")).toBe(true);
    expect(emptyUi.getAllByRole("link", { name: /Importar/i }).some((el) => el.getAttribute("href") === "/machines/import")).toBe(true);
  });

  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-007 AC-036
  test("AC-036: /machines/web-1 shows facts, meters, actions and distinguishes 403/503 from 404", async () => {
    const ui = mount("/machines/web-1", machinesWorld());
    await ui.findByRole("heading", { name: "web-1", level: 1 });

    expect(document.body.textContent).toContain("203.0.113.10");
    expect(document.body.textContent).toContain("Debian GNU/Linux 12");
    expect(document.body.textContent).toContain(FP_WEB1);
    expect(document.body.textContent).toContain("ssh web-1");
    expect(ui.getAllByRole("meter").length).toBeGreaterThanOrEqual(2);
    expect(ui.getByRole("link", { name: "Editar" }).getAttribute("href")).toBe("/machines/web-1/edit");
    expect(ui.getByRole("link", { name: "Remover" }).getAttribute("href")).toBe("/machines/web-1/remove");

    // 403 forbidden MUST NOT show as "não encontrada"
    reset();
    const forbiddenUi = mount(
      "/machines/web-1",
      machinesWorld({ machinesDetailError: { "web-1": { status: 403, code: "forbidden", message: "Sem permissão" } } } as Partial<World>),
    );
    await waitFor(() => expect(document.body.textContent).toMatch(/permissão|autorização/i));
    expect(document.body.textContent).not.toMatch(/não encontrada/i);

    // 503 unavailable MUST NOT show as "não encontrada"
    reset();
    const unavailUi = mount(
      "/machines/web-1",
      machinesWorld({ machinesDetailError: { "web-1": { status: 503, code: "unavailable", message: "Indisponível" } } } as Partial<World>),
    );
    await waitFor(() => expect(document.body.textContent).toMatch(/indisponível|não respondeu|erro/i));
    expect(document.body.textContent).not.toMatch(/não encontrada/i);
  });

  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-007 AC-036
  test("AC-036: /machines/new validates fields and /machines/web-1/edit submits updates", async () => {
    const w = machinesWorld();
    const ui = mount("/machines/new", w);
    await ui.findByRole("heading", { name: /Nova máquina|Adicionar máquina/i, level: 1 });

    // Submit empty shows field error
    fireEvent.click(ui.getByRole("button", { name: /Salvar|Adicionar/i }));
    await waitFor(() => expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull());

    // Valid submit triggers machines add operation
    type(ui.getByLabelText(/Nome/i), "app-2");
    type(ui.getByLabelText("Endereço"), "203.0.113.55");
    type(ui.getByLabelText(/Usuário/i), "deploy");
    fireEvent.click(ui.getByRole("button", { name: /Salvar|Adicionar/i }));
    await ui.findByRole("dialog");
    expect(w.calls.some((c) => c.path === "/api/v1/operations" && c.body?.command?.join(" ") === "machines add")).toBe(true);

    // Edit page loads current values
    reset();
    const wEdit = machinesWorld();
    const editUi = mount("/machines/web-1/edit", wEdit);
    await editUi.findByRole("heading", { name: /Editar/i, level: 1 });
    await waitFor(() => expect((editUi.getByLabelText("Endereço") as HTMLInputElement).value).toBe("203.0.113.10"));
    type(editUi.getByLabelText(/Porta/i), "2200");
    fireEvent.click(editUi.getByRole("button", { name: /Salvar/i }));
    await editUi.findByRole("dialog");
    expect(wEdit.calls.some((c) => c.path === "/api/v1/operations" && c.body?.command?.join(" ") === "machines edit")).toBe(true);
  });

  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-007 AC-036
  test("AC-036: /machines/web-1/remove requires typed name and explains remote host is untouched", async () => {
    const w = machinesWorld();
    const ui = mount("/machines/web-1/remove", w);
    await ui.findByRole("heading", { name: /Remover/i, level: 1 });

    expect(document.body.textContent).toMatch(/não muda nada|não altera/i);
    const removeBtn = ui.getByRole("button", { name: /Remover/i }) as HTMLButtonElement;
    expect(removeBtn.disabled).toBe(true);

    type(ui.getByLabelText(/Digite web-1/i), "wrong-name");
    expect(removeBtn.disabled).toBe(true);

    type(ui.getByLabelText(/Digite web-1/i), "web-1");
    expect(removeBtn.disabled).toBe(false);

    fireEvent.click(removeBtn);
    await ui.findByRole("alertdialog");
    expect(
      w.calls.some(
        (c) =>
          c.path === "/api/v1/operations" &&
          c.body?.command?.join(" ") === "machines remove" &&
          c.body?.options?.["confirm-name"] === "web-1",
      ),
    ).toBe(true);
  });
});

describe("Web: Module links on machine page (AC-030)", () => {
  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030: /machines/web-1 shows links to Swarm, Ansible, Proxmox and Tailscale using server webPath", async () => {
    const ui = mount("/machines/web-1", machinesWorld());
    await ui.findByRole("heading", { name: "web-1", level: 1 });

    const hrefs = ui.getAllByRole("link").map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/docker/nodes/node-sw-1");
    expect(hrefs).toContain("/ansible/infra/prod/machines/web-1");
    expect(hrefs).toContain("/proxmox/staycloud/guests/101");
    expect(hrefs).toContain("/tailscale/network/devices/node-web-1");
  });

  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030: machine without links shows empty links state cleanly", async () => {
    const ui = mount("/machines/db-1", machinesWorld());
    await ui.findByRole("heading", { name: "db-1", level: 1 });
    expect(document.body.textContent).toMatch(/Nenhum vínculo|Sem vínculos/i);
  });

  // SPECSFY: SPEC-0118 US-008 FR-014 FR-016 FR-018 FR-019 AC-030
  test("AC-030: all rendered module link hrefs have no query strings", async () => {
    const ui = mount("/machines/web-1", machinesWorld());
    await ui.findByRole("heading", { name: "web-1", level: 1 });
    for (const link of ui.getAllByRole("link")) {
      expect(link.getAttribute("href") ?? "").not.toContain("?");
    }
  });
});

describe("Web: Keys, import, trust and Tailscale pages (AC-037)", () => {
  // SPECSFY: SPEC-0118 US-009 FR-006 FR-007 FR-018 NFR-007 AC-037
  test("AC-037: /machines/keys lists local keys and /machines/keys/new shows CLI command with Copy", async () => {
    const ui = mount("/machines/keys", machinesWorld());
    await ui.findByRole("heading", { name: /Chaves/i, level: 1 });
    expect(document.body.textContent).toContain("id_ed25519");
    expect(document.body.textContent).toContain(FP_KEY1);
    expect(document.body.textContent).toContain("readonly_pub");
    expect(ui.getByRole("link", { name: /Nova chave/i }).getAttribute("href")).toBe("/machines/keys/new");

    reset();
    const newKeyUi = mount("/machines/keys/new", machinesWorld());
    await newKeyUi.findByRole("heading", { name: /Nova chave/i, level: 1 });
    expect(document.body.textContent).toContain("setupvibe server machines keys create");
    expect(newKeyUi.getByRole("button", { name: /Copiar/i })).toBeTruthy();
  });

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-007 FR-018 NFR-007 AC-037
  test("AC-037: /machines/web-1/keys/install and /machines/web-1/keys/remove run plan/confirm and require typed name", async () => {
    const w = machinesWorld();
    const installUi = mount("/machines/web-1/keys/install", w);
    await installUi.findByRole("heading", { name: /Instalar chave/i, level: 1 });
    const installBtn = (await installUi.findByRole("button", { name: /Instalar chave/i })) as HTMLButtonElement;
    await waitFor(() => expect(installBtn.disabled).toBe(false));
    fireEvent.click(installBtn);
    await installUi.findByRole("dialog");
    expect(w.calls.some((c) => c.path === "/api/v1/operations" && c.body?.command?.join(" ") === "machines keys install")).toBe(true);

    reset();
    const wRem = machinesWorld();
    const removeUi = mount("/machines/web-1/keys/remove", wRem);
    await removeUi.findByRole("heading", { name: /Remover chave|Tirar chave/i, level: 1 });
    const btn = (await removeUi.findByRole("button", { name: /Remover chave|Tirar chave/i })) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    type(removeUi.getByLabelText(/Digite web-1/i), "web-1");
    await waitFor(() => expect(btn.disabled).toBe(false));
    fireEvent.click(btn);
    await removeUi.findByRole("alertdialog");
    expect(
      wRem.calls.some(
        (c) =>
          c.path === "/api/v1/operations" &&
          c.body?.command?.join(" ") === "machines keys remove" &&
          c.body?.options?.["confirm-name"] === "web-1",
      ),
    ).toBe(true);
  });

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-007 FR-018 NFR-007 AC-037
  test("AC-037: /machines/import chooses origin and /machines/import/ansible shows passive preview with switches", async () => {
    const ui = mount("/machines/import", machinesWorld());
    await ui.findByRole("heading", { name: /Importar/i, level: 1 });
    const main = within(ui.getByRole("main"));
    expect(main.getByRole("link", { name: /Ansible/i }).getAttribute("href")).toBe("/machines/import/ansible");
    expect(main.getByRole("link", { name: /SSH/i }).getAttribute("href")).toBe("/machines/import/ssh-config");
    expect(main.getByRole("link", { name: /Tailscale/i }).getAttribute("href")).toBe("/machines/import/tailscale");
    expect(main.getByRole("link", { name: /Swarm/i }).getAttribute("href")).toBe("/machines/import/swarm");
    expect(main.getByRole("link", { name: /Proxmox/i }).getAttribute("href")).toBe("/machines/import/proxmox");

    reset();
    const wPrev = machinesWorld();
    const prevUi = mount("/machines/import/ansible", wPrev);
    await prevUi.findByRole("heading", { name: /Importar/i, level: 1 });
    await waitFor(() => expect(document.body.textContent).toContain("app-1"));
    expect(document.body.textContent).toContain("worker-1");
    expect(document.querySelectorAll('input[type="checkbox"]').length).toBe(0);
    expect(prevUi.getAllByRole("switch").length).toBeGreaterThanOrEqual(1);

    // Unavailable source shows clear reason
    reset();
    mount("/machines/import/swarm", machinesWorld());
    await waitFor(() => expect(document.body.textContent).toContain("não é manager do Swarm"));

    // More than one project, environment or connection: each choice is a page of its own, without a query string
    const several = () =>
      machinesWorld({
        machinesImport: {
          ansible: { status: 400, code: "invalid_argument", details: { projects: ["infra", "lab"] } },
          "ansible?project=infra": { status: 400, code: "invalid_argument", details: { project: "infra", environments: ["prod", "homolog"] } },
          "ansible?project=infra&environment=prod": machinesWorld().machinesImport!.ansible!,
          proxmox: { status: 400, code: "invalid_argument", details: { connections: ["casa", "staycloud"] } },
        },
      } as Partial<World>);
    reset();
    const project = mount("/machines/import/ansible", several());
    expect((await project.findByRole("link", { name: "infra" })).getAttribute("href")).toBe("/machines/import/ansible/infra");
    reset();
    const environment = mount("/machines/import/ansible/infra", several());
    expect((await environment.findByRole("link", { name: "prod" })).getAttribute("href")).toBe("/machines/import/ansible/infra/prod");
    reset();
    const connection = mount("/machines/import/proxmox", several());
    expect((await connection.findByRole("link", { name: "casa" })).getAttribute("href")).toBe("/machines/import/proxmox/casa");
    reset();
    const wScoped = several();
    const scoped = mount("/machines/import/ansible/infra/prod", wScoped);
    await waitFor(() => expect(document.body.textContent).toContain("app-1"));
    fireEvent.click(scoped.getAllByRole("switch", { name: /app-1/ })[0]!);
    fireEvent.click(scoped.getByRole("button", { name: /Importar selecionadas/i }));
    await waitFor(() => expect(wScoped.calls.find((c) => c.path === "/api/v1/operations")?.body?.options).toMatchObject({ project: "infra", environment: "prod", pick: "app-1" }));
  });

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-007 FR-018 NFR-007 AC-037
  test("AC-037: /machines/db-1/trust shows scanned fingerprint and confirms; identity-changed stops without ignore button", async () => {
    const w = machinesWorld({
      ops: {
        steps: [],
        planPayload: {
          alreadyTrusted: false,
          fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef",
          keys: [{ type: "ssh-ed25519", fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef", line: "198.51.100.20 ssh-ed25519 AAAA..." }],
        },
        hold: false,
        events: [],
        outcome: { status: "succeeded", exit_code: 0, result: { ok: true, data: { trusted: true, fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef" } } },
        count: 0,
      },
    });
    const ui = mount("/machines/db-1/trust", w);
    await ui.findByRole("heading", { name: /Identidade/i, level: 1 });
    await waitFor(() => expect(document.body.textContent).toContain("SHA256:staycloudDb1ScannedKey0123456789abcdef"));
    fireEvent.click(ui.getByRole("button", { name: /Confirmar/i }));
    await waitFor(() =>
      expect(
        w.calls.some(
          (c) =>
            c.path === "/api/v1/operations" &&
            c.body?.confirm === true &&
            c.body?.command?.join(" ") === "machines trust" &&
            c.body?.options?.fingerprint === "SHA256:staycloudDb1ScannedKey0123456789abcdef",
        ),
      ).toBe(true),
    );
    // The run was accepted, so its plan was made with the same fingerprint, and the page goes back to the machine.
    await waitFor(() => expect(location.pathname).toBe("/machines/db-1"));

    // A run that fails after the plan says so and stays on the page
    reset();
    const wFailed = machinesWorld({
      ops: {
        steps: [],
        planPayload: { alreadyTrusted: false, fingerprint: null, keys: [{ type: "ssh-ed25519", fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef", line: "x" }] },
        hold: false,
        events: [],
        outcome: { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, message: "The host stopped answering." } } },
        count: 0,
      },
    });
    const failedUi = mount("/machines/db-1/trust", wFailed);
    fireEvent.click(await failedUi.findByRole("button", { name: /Confirmar/i }));
    await waitFor(() => expect(document.body.textContent).toContain("The host stopped answering."));
    expect(location.pathname).toBe("/machines/db-1/trust");

    // Identity changed: stops with explanation, NO ignore button
    reset();
    const wChanged = machinesWorld({
      ops: {
        steps: [],
        refuse: {
          ok: false,
          error: {
            code: 5,
            message: "Host identity changed for db-1.",
            details: { reason: "identity-changed", hint: "ssh-keygen -R '[198.51.100.20]:2222'" },
          } as any,
        },
        hold: false,
        events: [],
        outcome: { status: "failed", exit_code: 5, result: null },
        count: 0,
      },
    });
    const changedUi = mount("/machines/db-1/trust", wChanged);
    await waitFor(() => expect(document.body.textContent).toMatch(/identidade.*mudou|identidade trocada/i));
    expect(changedUi.queryByRole("button", { name: /Ignorar|Confirmar/i })).toBeNull();
  });

  // SPECSFY: SPEC-0118 US-009 FR-006 FR-007 FR-018 NFR-007 AC-037
  test("AC-037: /machines/tailscale plans multi-machine install with sudo-terminal refusal and /machines/web-1/tailscale switches address", async () => {
    const w = machinesWorld({
      ops: {
        steps: [],
        planPayload: {
          applied: false,
          plan: {
            credential: { available: true, tailnet: "staycloud.ts.net", reason: null, next: null },
            machines: [
              {
                machine: "web-1",
                address: "203.0.113.10",
                action: "install",
                reason: null,
                message: "Install Tailscale on web-1 and enter the tailnet.",
                hint: null,
                system: { id: "debian", codename: "bookworm", name: "Debian 12" },
                method: "APT repository pkgs.tailscale.com",
                sudo: "nopasswd",
                tag: "tag:setupvibe",
                keyExpiry: "1 hour, single use",
                nodeId: null,
                steps: ["Add APT repository", "Install tailscale", "tailscale up"],
                probe: null,
              },
              {
                machine: "db-1",
                address: "198.51.100.20",
                action: "refuse",
                reason: "sudo",
                message: "db-1 requires sudo confirmation in a terminal.",
                hint: "setupvibe server machines tailscale install db-1",
                system: { id: "ubuntu", codename: "noble", name: "Ubuntu 24.04" },
                method: null,
                sudo: "password",
                tag: "tag:setupvibe",
                keyExpiry: "1 hour, single use",
                nodeId: null,
                steps: [],
                probe: null,
              },
            ],
            untouched: ["No port is closed and no firewall rule changes."],
          },
        },
        hold: false,
        events: [],
        outcome: {
          status: "failed",
          exit_code: 10,
          result: {
            ok: false,
            data: {
              applied: true,
              results: [
                { machine: "web-1", address: "203.0.113.10", status: "failed", reason: "apt", message: "APT did not answer on web-1.", hint: null, nodeId: null, ips: [], dnsName: null },
                { machine: "db-1", address: "198.51.100.20", status: "refused", reason: "sudo", message: "db-1 requires sudo confirmation in a terminal.", hint: null, nodeId: null, ips: [], dnsName: null },
              ],
            },
          } as any,
        },
        count: 0,
      },
    });
    const ui = mount("/machines/tailscale", w);
    await ui.findByRole("heading", { name: /Tailscale/i, level: 1 });
    await waitFor(() => expect(document.body.textContent).toContain("web-1"));
    expect(document.body.textContent).toContain("db-1");
    expect(document.body.textContent).toContain("setupvibe server machines tailscale install db-1");

    // The page follows the run to its end and never says it finished well when a machine failed
    w.ops.hold = true;
    fireEvent.click(ui.getByRole("button", { name: /Confirmar instalação/i }));
    await waitFor(() => expect(document.body.textContent).toContain("Instalando"));
    await waitFor(() => expect(w.calls.some((c) => c.method === "GET" && c.path.startsWith("/api/v1/operations/run-"))).toBe(true));
    w.ops.hold = false;
    await waitFor(() => expect(document.body.textContent).toContain("APT did not answer on web-1."));
    expect(document.body.textContent).toContain("nem todas as máquinas entraram na rede");
    expect(document.body.textContent).not.toContain("Instalação do Tailscale concluída.");
    expect(ui.queryByRole("button", { name: /Confirmar instalação/i })).toBeNull();

    // Single machine Tailscale page offers use-address
    reset();
    const wSingle = machinesWorld();
    const singleUi = mount("/machines/web-1/tailscale", wSingle);
    await singleUi.findByRole("heading", { name: /Tailscale/i, level: 1 });
    fireEvent.click(singleUi.getByRole("button", { name: /Usar endereço da rede/i }));
    await singleUi.findByRole("dialog");
    expect(wSingle.calls.some((c) => c.path === "/api/v1/operations" && c.body?.command?.join(" ") === "machines tailscale use-address")).toBe(true);
  });
});

describe("Web: Routes, wording, mockup and Storybook (AC-038)", () => {
  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-006 NFR-007 AC-038
  test("AC-038: no /machines route uses query strings and browser storage stays limited to sv.theme, sv.lang, sv.groups", async () => {
    const appSource = readFileSync(join(root, "web/src/app/App.tsx"), "utf8");
    const machineRoutes = [...appSource.matchAll(/["'](\/machines[^"']*)["']/g)].map((m) => m[1]!);
    expect(machineRoutes.length).toBeGreaterThanOrEqual(14);
    for (const r of machineRoutes) expect(r).not.toContain("?");

    mount("/machines", machinesWorld());
    await waitFor(() => expect(document.body.textContent).toContain("web-1"));
    for (let i = 0; i < localStorage.length; i++) {
      expect(["sv.theme", "sv.lang", "sv.groups"]).toContain(localStorage.key(i)!);
    }
    expect(sessionStorage.length).toBe(0);
  });

  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-006 NFR-007 AC-038
  test("AC-038: machines messages forbid senha/password/o que falta and source forbids hex colors, rounded-[, tracking-[ and checkbox", async () => {
    // Load machines messages dynamically if present
    await import("../../src/modules/machines/messages.ts");
    const bad: string[] = [];
    for (const [lang, table] of Object.entries(webMessages)) {
      for (const [k, v] of Object.entries(table)) {
        if (!k.startsWith("mach.") && !k.startsWith("view.machines.") && k !== "tab.machines" && k !== "sub.machines") continue;
        if (k.startsWith("mach.help.")) continue;
        const text = String(v);
        if (/\b(senha|password)\b/i.test(text) || /o que falta|what is missing/i.test(text)) {
          bad.push(`${lang}:${k}=${text}`);
        }
      }
    }
    expect(bad).toEqual([]);

    for (const dir of ["web/src/modules/machines", "web/src/components/machines"]) {
      const full = join(root, dir);
      expect(existsSync(full), dir).toBe(true);
      for (const file of readdirSync(full).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"))) {
        const src = readFileSync(join(full, file), "utf8");
        expect(src, `${file} hex`).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(src, `${file} rounded-[`).not.toContain("rounded-[");
        expect(src, `${file} tracking-[`).not.toContain("tracking-[");
        expect(src, `${file} checkbox`).not.toMatch(/type=["']checkbox["']|role=["']checkbox["']/);
      }
    }
  });

  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-006 NFR-007 AC-038
  test("AC-038: every /machines page has mockup route (default/empty/error), mockup data and Inertia page", () => {
    const routesFile = JSON.parse(readFileSync(join(root, "mockup/routes.json"), "utf8")) as {
      routes: Array<{ path: string; page: string; data: string; variants: string[] }>;
    };
    const machineMockRoutes = routesFile.routes.filter((r) => r.path === "/machines" || r.path.startsWith("/machines/"));
    expect(machineMockRoutes.length).toBeGreaterThanOrEqual(14);
    for (const r of machineMockRoutes) {
      expect(r.path).not.toContain("?");
      expect(r.variants).toEqual(expect.arrayContaining(["default", "empty", "error"]));
      expect(existsSync(join(root, `resources/js/pages/${r.page}.tsx`)), r.page).toBe(true);
    }
    expect(existsSync(join(root, "mockup/data/machines.ts"))).toBe(true);
  });

  // SPECSFY: SPEC-0118 US-009 FR-018 NFR-006 NFR-007 AC-038
  test("AC-038: every component in web/src/components/machines has a story, is in INTERFACE.md, and unsupported editions hide module", async () => {
    const compDir = join(root, "web/src/components/machines");
    expect(existsSync(compDir)).toBe(true);
    const components = readdirSync(compDir).filter((f) => f.endsWith(".tsx") && !f.endsWith(".stories.tsx"));
    expect(components.length).toBeGreaterThanOrEqual(7);
    const iface = readFileSync(join(root, "INTERFACE.md"), "utf8");
    for (const comp of components) {
      const base = comp.replace(/\.tsx$/, "");
      expect(existsSync(join(compDir, `${base}.stories.tsx`)), `${base}.stories.tsx`).toBe(true);
      expect(iface, `INTERFACE.md mentions ${base}`).toContain(base);
    }

    // Editions without machines (macos) show missing module
    const ui = mount("/machines", machinesWorld({ edition: "macos" }));
    await waitFor(() => expect(document.body.textContent).not.toContain("203.0.113.10"));
  });
});
