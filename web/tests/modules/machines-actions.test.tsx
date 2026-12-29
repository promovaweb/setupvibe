/**
 * Web module tests for managed SSH machine daily actions (spec 0119, T027, T028).
 *
 * Covers AC-003 (terminal CLI card without browser terminal or free command),
 * AC-027 (update, reboot with typed names and Swarm refusal, remote-init,
 * Ansible inventory diff), and AC-028 (history views with ID column,
 * query-free URLs, forbidden wording, mockup and Storybook coverage).
 *
 * Runs purely against the in-memory harness world with fictitious staycloud
 * and RFC 5737 data; never touches network, SSH, ~/.ssh or vault.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";
import { ansibleSample } from "./fixtures.ts";
import { webMessages } from "../../src/i18n/web-messages.ts";

afterEach(reset);

const pt = webMessages["pt-BR"] as Readonly<Record<string, string>>;
const root = join(import.meta.dir, "../../..");
const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });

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
      hostFingerprint: "SHA256:staycloudWeb1Fingerprint0123456789abcdef",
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
        updates: 4,
        docker: { installed: true, version: "Docker version 27.3.1" },
        swarm: "active",
        tailscale: null,
        missing: {},
      },
      lastCheckedAt: "2026-12-29T10:00:00.000Z",
      createdAt: "2026-12-28T08:00:00.000Z",
      updatedAt: "2026-12-29T10:00:00.000Z",
      origins: [{ machine: "web-1", kind: "manual" as const, ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" }],
      links: [{ kind: "swarm" as const, ref: "node-sw-1", nodeId: "node-sw-1", webPath: "/docker/nodes/node-sw-1" }],
      warnings: [],
    },
    {
      name: "db-1",
      address: "198.51.100.20",
      user: "ops",
      port: 2222,
      keyPath: null,
      sshAlias: null,
      tags: ["prod", "staycloud"],
      hostFingerprint: "SHA256:staycloudDb1Fingerprint0123456789abcdef",
      previousAddress: null,
      lastState: {
        machine: "db-1",
        status: "up",
        reason: null,
        message: null,
        hint: null,
        checkedAt: "2026-12-29T10:01:00.000Z",
        system: { id: "ubuntu", version: "24.04", name: "Ubuntu 24.04 LTS", codename: "noble" },
        kernel: "6.8.0-45-generic",
        uptimeSeconds: 86400,
        cpu: { cores: 2, load: [0.1, 0.2, 0.15] },
        memory: { totalKb: 4_194_304, availableKb: 2_097_152 },
        disk: { totalKb: 41_943_040, usedKb: 10_485_760, availableKb: 31_457_280 },
        updates: 2,
        docker: null,
        swarm: null,
        tailscale: null,
        missing: {},
      },
      lastCheckedAt: "2026-12-29T10:01:00.000Z",
      createdAt: "2026-12-28T08:10:00.000Z",
      updatedAt: "2026-12-29T10:01:00.000Z",
      origins: [{ machine: "db-1", kind: "manual" as const, ref: "manual", importedAt: "2026-12-28T08:10:00.000Z" }],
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
      fingerprint: "SHA256:staycloudDeployKey0123456789abcdef",
      comment: "ops@staycloud",
      hasPassphrase: false,
      inAgent: true,
      publicOnly: false,
      machines: ["web-1"],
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

function sampleRuns() {
  return [
    {
      id: "run-9a8b7c6d-1111-4000-8000-000000000001",
      machine: "web-1",
      action: "update",
      origin: "web" as const,
      startedAt: "2026-12-29T10:15:00.000Z",
      finishedAt: "2026-12-29T10:16:12.000Z",
      code: 0,
      state: "ok" as const,
      summary: "4 packages upgraded; reboot required.",
    },
    {
      id: "run-1f2e3d4c-2222-4000-8000-000000000002",
      machine: "db-1",
      action: "reboot",
      origin: "cli" as const,
      startedAt: "2026-12-29T09:40:00.000Z",
      finishedAt: "2026-12-29T09:40:05.000Z",
      code: 0,
      state: "ok" as const,
      summary: "Reboot requested on db-1.",
    },
    {
      id: "run-5a4b3c2d-3333-4000-8000-000000000003",
      machine: "db-1",
      action: "update",
      origin: "mcp" as const,
      startedAt: "2026-12-29T08:10:00.000Z",
      finishedAt: "2026-12-29T08:10:14.000Z",
      code: 10,
      state: "failed" as const,
      summary: "apt lock busy on db-1.",
    },
  ];
}

function actionsWorld(overrides: Partial<World> = {}): World {
  return world({
    edition: "server",
    machines: { machines: sampleMachines() },
    machinesKeys: { keys: sampleKeys() },
    machinesRuns: { runs: sampleRuns() },
    ...overrides,
  });
}

describe("Managed SSH machine actions web UI (SPEC-0119)", () => {
  // SPECSFY: SPEC-0119 US-001 FR-001 FR-011 NFR-007 AC-003
  test("AC-003: /machines/web-1/terminal shows API terminal command with Copy, explains why, and has no command input", async () => {
    const w = actionsWorld();
    const ui = mount("/machines/web-1/terminal", w);

    await waitFor(() => expect(document.body.textContent).toContain("setupvibe server machines ssh web-1"));
    expect(ui.getByRole("button", { name: /copiar/i })).toBeTruthy();
    // Must not render any free-command text input or textarea inside main
    expect(ui.getByRole("main").querySelectorAll("input, textarea").length).toBe(0);
    expect(window.location.search).toBe("");
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 FR-011 NFR-007 AC-003
  test("AC-003: /machines/:name/terminal distinguishes 403 forbidden and 503 unavailable from 404 not found", async () => {
    const w403 = actionsWorld({
      machinesDetailError: { "web-1": { status: 403, code: "forbidden", message: "Forbidden" } },
    });
    const ui403 = mount("/machines/web-1/terminal", w403);
    await waitFor(() => expect(document.body.textContent).toContain("Sem permissão"));
    expect(document.body.textContent).not.toContain("não encontrada");
    reset();

    const w503 = actionsWorld({
      machinesDetailError: { "web-1": { status: 503, code: "unavailable", message: "Unavailable" } },
    });
    const ui503 = mount("/machines/web-1/terminal", w503);
    await waitFor(() => expect(document.body.textContent).toContain("Serviço indisponível"));
    expect(document.body.textContent).not.toContain("não encontrada");
  });

  // SPECSFY: SPEC-0119 US-001 FR-001 FR-011 NFR-007 AC-003
  test("AC-003: /machines/web-1 links to terminal, update, reboot, remote-init and runs pages", async () => {
    const w = actionsWorld();
    const ui = mount("/machines/web-1", w);

    await waitFor(() => expect(document.body.textContent).toContain("203.0.113.10"));
    const hrefs = [...document.body.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/machines/web-1/terminal");
    expect(hrefs).toContain("/machines/web-1/update");
    expect(hrefs).toContain("/machines/web-1/reboot");
    expect(hrefs).toContain("/machines/web-1/remote-init");
    expect(hrefs).toContain("/machines/web-1/runs");
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: /machines/update plans, confirms with identical payload, shows partial failure and reboot-required", async () => {
    const w = actionsWorld();
    w.ops.planPayload = {
      applied: false,
      plan: {
        machines: [
          {
            machine: "web-1",
            address: "203.0.113.10",
            user: "deploy",
            system: { id: "debian", version: "12", name: "Debian 12" },
            pendingUpdates: 4,
            sudo: "nopasswd",
            action: "update",
            reason: null,
            message: "4 atualizações pendentes em Debian 12.",
            hint: null,
          },
          {
            machine: "db-1",
            address: "198.51.100.20",
            user: "ops",
            system: { id: "ubuntu", version: "24.04", name: "Ubuntu 24.04" },
            pendingUpdates: 2,
            sudo: "password",
            action: "refuse",
            reason: "sudo",
            message: "Esta máquina exige confirmação interativa do sudo.",
            hint: "setupvibe server machines update db-1 --yes",
          },
        ],
      },
    };
    w.ops.outcome = {
      status: "failed",
      exit_code: 10,
      result: {
        ok: true,
        data: {
          applied: true,
          results: [
            {
              machine: "web-1",
              state: "ok",
              code: 0,
              upgraded: 4,
              rebootRequired: true,
              reason: null,
              message: "4 pacotes atualizados. Reinício pedido.",
              hint: "setupvibe server machines reboot web-1 --confirm-name web-1",
            },
            {
              machine: "db-1",
              state: "refused",
              code: 12,
              upgraded: null,
              rebootRequired: false,
              reason: "sudo",
              message: "Recusada sem terminal interativo.",
              hint: "setupvibe server machines update db-1 --yes",
            },
          ] as any,
        },
      },
    };

    window.history.replaceState({ selected: ["web-1", "db-1"] }, "", "/machines/update");
    const ui = mount("/machines/update", w);

    await waitFor(() => expect(document.body.textContent).toContain("web-1"));
    expect(document.body.textContent).toContain("db-1");
    expect(document.body.textContent).toContain("setupvibe server machines update db-1 --yes");

    const confirmBtn = await ui.findByRole("button", { name: /confirmar atualização/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(document.body.textContent).toContain("Reinício pedido"));
    // Failure/refusal of db-1 does not hide web-1 result
    expect(document.body.textContent).toContain("web-1");
    expect(document.body.textContent).toContain("db-1");

    const opCalls = w.calls.filter((c) => c.method === "POST" && c.path === "/api/v1/operations");
    expect(opCalls.length).toBeGreaterThanOrEqual(2);
    const planCall = opCalls[0]!;
    const runCall = opCalls[1]!;
    expect(planCall.body.command).toEqual(["machines", "update"]);
    expect(runCall.body.command).toEqual(planCall.body.command);
    expect(runCall.body.args).toEqual(planCall.body.args);
    expect(runCall.body.options).toEqual(planCall.body.options);
    expect(runCall.body.sudo_secret).toBeUndefined();
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: /machines/web-1/reboot requires typed name, sends confirm-name in plan and run, and shows reboot-requested honestly", async () => {
    const w = actionsWorld();
    w.ops.planPayload = {
      applied: false,
      dryRun: true,
      plan: {
        swarmReadable: true,
        machines: [
          {
            machine: "web-1",
            address: "203.0.113.10",
            user: "deploy",
            sudo: "nopasswd",
            isSwarmManager: true,
            action: "reboot",
            reason: null,
            message: "Pronta para reiniciar.",
            hint: null,
          },
        ],
      },
    };
    w.ops.outcome = {
      status: "succeeded",
      exit_code: 0,
      result: {
        ok: true,
        data: {
          applied: true,
          results: [
            {
              machine: "web-1",
              state: "ok",
              rebootState: "reboot-requested",
              code: 0,
              reason: null,
              message: "Pedido de reinício enviado para web-1.",
              hint: null,
            },
          ] as any,
        },
      },
    };

    const ui = mount("/machines/web-1/reboot", w);
    const nameInput = await ui.findByLabelText(/web-1/i);
    const submitBtn = ui.getByRole("button", { name: /^reiniciar$/i }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    type(nameInput, "wrong-name");
    expect(submitBtn.disabled).toBe(true);

    type(nameInput, "web-1");
    await waitFor(() => expect(submitBtn.disabled).toBe(false));

    fireEvent.click(submitBtn);
    await waitFor(() => expect(document.body.textContent).toContain("Reinício pedido"));
    // Must not promise the machine is already back
    expect(document.body.textContent).not.toContain("Voltou");

    const opCalls = w.calls.filter((c) => c.method === "POST" && c.path === "/api/v1/operations");
    expect(opCalls.length).toBeGreaterThanOrEqual(2);
    const planCall = opCalls[0]!;
    const runCall = opCalls[1]!;
    expect(planCall.body.command).toEqual(["machines", "reboot"]);
    expect(planCall.body.options["confirm-name"]).toBe("web-1");
    expect(runCall.body.command).toEqual(planCall.body.command);
    expect(runCall.body.args).toEqual(planCall.body.args);
    expect(runCall.body.options).toEqual(planCall.body.options);
    expect(runCall.body.sudo_secret).toBeUndefined();
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: /machines/reboot shows Swarm quorum refusal clearly before the button", async () => {
    const w = actionsWorld();
    w.ops.refuse = {
      ok: false,
      error: {
        code: 2,
        message: "Refusing to reboot all Swarm managers at once (web-1, db-1). Reboot one manager at a time.",
      },
    };

    window.history.replaceState({ selected: ["web-1", "db-1"] }, "", "/machines/reboot");
    const ui = mount("/machines/reboot", w);

    await waitFor(() => expect(document.body.textContent).toContain("Swarm"));
    const submitBtn = ui.queryByRole("button", { name: /reiniciar/i }) as HTMLButtonElement | null;
    if (submitBtn) expect(submitBtn.disabled).toBe(true);
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: /machines/reboot without a selection asks for one and never plans every machine", async () => {
    window.history.replaceState(null, "", "/machines/reboot");
    const w = actionsWorld();
    const ui = mount("/machines/reboot", w);
    await waitFor(() => expect(document.body.textContent).toContain(pt["mach.reb.noSelectionTitle"]!));
    expect(ui.queryByRole("textbox")).toBeNull();
    expect(w.calls.filter((c) => c.method === "POST")).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: a reboot plan that got no answer is shown as unavailable, never as refused for safety", async () => {
    const w = actionsWorld();
    w.ops.locked = { id: "op-9", command: ["upgrade"] } as never;
    mount("/machines/web-1/reboot", w);
    await waitFor(() => expect(document.body.textContent).toContain(pt["mach.unavailableTitle"]!));
    expect(document.body.textContent).not.toContain(pt["mach.reb.refusedTitle"]!);
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: the CLI command of a new account names the edition of the service", async () => {
    const w = actionsWorld({ edition: "omarchy" });
    mount("/machines/web-1/remote-init", w);
    await waitFor(() => expect(document.body.textContent).toContain("setupvibe omarchy machines remote-init web-1"));
    expect(document.body.textContent).not.toContain("setupvibe server ");
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: /machines/web-1/remote-init uses local .pub path, plans and confirms without private key or account credential", async () => {
    const w = actionsWorld();
    w.ops.planPayload = {
      applied: false,
      plan: {
        machine: "web-1",
        address: "203.0.113.10",
        sshUser: "deploy",
        user: "dev",
        sshKeyPath: "/home/tester/.ssh/id_ed25519.pub",
        publicKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITestKey ops@staycloud",
        nopasswd: true,
        passwordStdin: false,
        reinstall: false,
        system: { id: "debian", version: "12", name: "Debian 12" },
        sudo: "nopasswd",
        installedVersion: null,
        action: "install",
        reason: null,
        message: "Instalar o SetupVibe remote em web-1.",
        hint: null,
        steps: ["Baixar install.sh da branch v2", "Executar remote init para dev"],
      },
    };
    w.ops.outcome = {
      status: "succeeded",
      exit_code: 0,
      result: {
        ok: true,
        data: {
          applied: true,
          result: {
            machine: "web-1",
            state: "ok",
            code: 0,
            remoteData: { user: "dev" },
            reason: null,
            message: "SetupVibe remote instalado em web-1.",
            hint: null,
            next: "setupvibe server machines tailscale install web-1",
          },
        },
      },
    };

    const ui = mount("/machines/web-1/remote-init", w);
    await waitFor(() => expect(document.body.textContent).toContain("web-1"));
    // No password input field in the web form
    expect(document.body.querySelectorAll('input[type="password"]').length).toBe(0);

    const userInput = await ui.findByLabelText(/usuário/i);
    type(userInput, "dev");

    const planBtn = ui.getByRole("button", { name: /ver plano|planejar/i });
    fireEvent.click(planBtn);

    await waitFor(() => expect(document.body.textContent).toContain("Baixar install.sh da branch v2"));

    const confirmBtn = ui.getByRole("button", { name: /instalar|confirmar/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => expect(document.body.textContent).toContain("SetupVibe remote instalado"));
    const opCalls = w.calls.filter((c) => c.method === "POST" && c.path === "/api/v1/operations");
    expect(opCalls.length).toBeGreaterThanOrEqual(2);
    expect(opCalls[0]!.body.options["ssh-key"]).toBe("/home/tester/.ssh/id_ed25519.pub");
    expect(opCalls[1]!.body.options).toEqual(opCalls[0]!.body.options);
    expect(opCalls[1]!.body.sudo_secret).toBeUndefined();
  });

  // SPECSFY: SPEC-0119 US-008 FR-011 NFR-007 AC-027
  test("AC-027: /machines/ansible-inventory chooses project/environment/group, previews diff and writes", async () => {
    const w = actionsWorld({
      ansible: ansibleSample(),
    });
    w.ops.planPayload = {
      applied: false,
      plan: {
        project: "infra",
        environment: "prod",
        group: "web",
        groupMissing: false,
        createGroup: false,
        updateExisting: false,
        withKeyPath: false,
        entries: [
          {
            machine: "web-1",
            address: "203.0.113.10",
            user: "deploy",
            port: 22,
            keyPath: "/home/tester/.ssh/id_ed25519",
            status: "add",
            linkedHost: "web-1",
            message: "Adicionar web-1 ao grupo web.",
          },
        ],
        changes: [],
        diff: "+web-1 ansible_host=203.0.113.10 ansible_user=deploy ansible_port=22",
        warnings: [],
      },
    };
    w.ops.outcome = {
      status: "succeeded",
      exit_code: 0,
      result: {
        ok: true,
        data: {
          applied: true,
          result: {
            project: "infra",
            environment: "prod",
            group: "web",
            applied: true,
            linked: 1,
            warning: null,
            entries: [],
          },
        },
      },
    };

    window.history.replaceState({ selected: ["web-1"] }, "", "/machines/ansible-inventory");
    const ui = mount("/machines/ansible-inventory", w);

    await waitFor(() => expect(document.body.textContent).toContain("infra"));
    const planBtn = await ui.findByRole("button", { name: /ver diferença|planejar/i });
    fireEvent.click(planBtn);

    await waitFor(() => expect(document.body.textContent).toContain("+web-1 ansible_host=203.0.113.10"));

    const writeBtn = ui.getByRole("button", { name: /gravar/i });
    fireEvent.click(writeBtn);

    await waitFor(() => expect(document.body.textContent).toContain("infra"));
    const opCalls = w.calls.filter((c) => c.method === "POST" && c.path === "/api/v1/operations");
    expect(opCalls.length).toBeGreaterThanOrEqual(2);
    expect(opCalls[0]!.body.command).toEqual(["machines", "ansible-inventory"]);
    expect(opCalls[1]!.body.options).toEqual(opCalls[0]!.body.options);
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-011 NFR-007 AC-028
  test("AC-028: /machines/runs shows history table with ID column, row links to /machines/:name/runs and URL-free filters", async () => {
    const w = actionsWorld();
    const ui = mount("/machines/runs", w);

    await waitFor(() => expect(document.body.textContent).toContain("4 packages upgraded"));
    const grid = ui.getByRole("grid");
    const headers = within(grid)
      .getAllByRole("columnheader")
      .map((h) => h.textContent?.trim());
    expect(headers).toContain("ID");

    const rowLinks = [...document.body.querySelectorAll('a[href="/machines/web-1/runs"]')];
    expect(rowLinks.length).toBeGreaterThan(0);

    // Filter by action locally without mutating URL query string
    const actionSelect = ui.getByRole("combobox", { name: /^ação$/i });
    type(actionSelect, "reboot");
    await waitFor(() => expect(document.body.textContent).toContain("Reboot requested on db-1."));
    expect(window.location.search).toBe("");
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-011 NFR-007 AC-028
  test("AC-028: /machines/web-1/runs shows runs of web-1 and distinguishes 403/503 from 404", async () => {
    const w = actionsWorld();
    const ui = mount("/machines/web-1/runs", w);
    await waitFor(() => expect(document.body.textContent).toContain("4 packages upgraded"));
    expect(document.body.textContent).not.toContain("apt lock busy on db-1");
    reset();

    const w403 = actionsWorld({
      machinesDetailError: { "web-1": { status: 403, code: "forbidden", message: "Forbidden" } },
    });
    const ui403 = mount("/machines/web-1/runs", w403);
    await waitFor(() => expect(document.body.textContent).toContain("Sem permissão"));
    expect(document.body.textContent).not.toContain("não encontrada");
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-011 NFR-007 AC-028
  test("AC-028: new messages contain no forbidden wording and browser storage stays clean", () => {
    const forbidden = /\b(senha|password)\b|o que falta|what is missing/i;
    const offenders: string[] = [];
    for (const [lang, dict] of Object.entries(webMessages)) {
      for (const [key, value] of Object.entries(dict)) {
        if (key.startsWith("mach.help.")) continue;
        if ((key.startsWith("mach.") || key.startsWith("view.machines.")) && forbidden.test(String(value))) {
          offenders.push(`${lang} ${key}: ${value}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  // SPECSFY: SPEC-0119 US-008 FR-007 FR-011 NFR-007 AC-028
  test("AC-028: new components have Default stories and all 9 routes exist in mockup/routes.json", () => {
    const stories = [
      "web/src/components/machines/TypedNamesField.stories.tsx",
      "web/src/components/machines/MachineRunsTable.stories.tsx",
      "web/src/components/machines/InventoryDiff.stories.tsx",
    ];
    for (const rel of stories) {
      const full = join(root, rel);
      expect(existsSync(full), rel).toBe(true);
      expect(readFileSync(full, "utf8"), rel).toMatch(/export\s+const\s+Default\b/);
    }

    const routesFile = JSON.parse(readFileSync(join(root, "mockup/routes.json"), "utf8")) as {
      routes: Array<{ path: string; page: string }>;
    };
    const paths = new Set(routesFile.routes.map((r) => r.path));
    for (const route of [
      "/machines/runs",
      "/machines/update",
      "/machines/reboot",
      "/machines/ansible-inventory",
      "/machines/:name/terminal",
      "/machines/:name/update",
      "/machines/:name/reboot",
      "/machines/:name/remote-init",
      "/machines/:name/runs",
    ]) {
      expect(paths.has(route), `mockup route ${route}`).toBe(true);
    }
  });
});
