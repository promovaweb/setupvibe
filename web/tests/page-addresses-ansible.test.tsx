/**
 * Clean page addresses and full-page details for Ansible (spec 0111, Lote U4):
 * - AC-012: the environment and the tab are in the path, and a machine and a
 *   secret open as full pages, never with the value of a secret.
 * - AC-013: changing the environment keeps the tab.
 * - AC-014: a project, an environment, a tab or an item that does not exist
 *   says so and leads back.
 * The tabs of every module are links (FR-003).
 * Spec 0113: the four tools are in one tab, each with its own address, and a
 * module and a template open as full pages.
 */
import { afterEach, expect, test } from "bun:test";
import { browserLeftovers, callsTo, fireEvent, mount, reset, waitFor, within, world } from "./harness.tsx";
import { ansibleInfra, ansibleSample, doctor, type AnsibleSample } from "./modules/fixtures.ts";

afterEach(reset);

const SLOW = { timeout: 4000 };
const LONG = 30_000;
const PRODUCTION = "/ansible/infra/producao";
const here = () => location.pathname + location.search;
const server = (sample: AnsibleSample = ansibleSample()) => world({ edition: "server", ansible: sample });
/** The content of the page, once something of it is on the screen. */
const main = () => {
  const content = document.querySelector<HTMLElement>("main");
  if (!content) throw new Error("The page is not on the screen yet.");
  return within(content);
};
const links = () => main().getAllByRole("link").map((link) => link.getAttribute("href"));
/** The entry of the history the page is on. */
const entry = () => ({ path: here(), state: structuredClone(history.state) as unknown });
/** What the browser does on the way back: the address and the state of that entry, then the event. The `back()` of the test browser loads a page instead. */
const backTo = ({ path, state }: ReturnType<typeof entry>) => {
  history.replaceState(state, "", path);
  window.dispatchEvent(new PopStateEvent("popstate", { state }));
};

/** The sample with one more secret called `db_password`, for one machine. */
function repeated(): AnsibleSample {
  const infra = ansibleInfra();
  const [production] = infra.environments;
  const known = production!.secrets.find((secret) => secret.name === "db_password")!;
  production!.secrets.push({ ...known, scope: { kind: "host", name: "db-01" }, file: "inventory/producao/host_vars/db-01/vault.yml", usedIn: [] });
  return ansibleSample({ projects: [infra] });
}
/** The sample with a machine and an environment whose names need encoding. */
function encoded(): AnsibleSample {
  const infra = ansibleInfra();
  const [production] = infra.environments;
  const name = "filial sul/a:1";
  infra.detail.environments[0]!.name = name;
  production!.name = name;
  production!.hosts.find((host) => host.name === "web-01")!.name = "rack 1/web:01";
  production!.secrets.find((secret) => secret.name === "api_token")!.name = "api/token:v 1";
  return ansibleSample({ projects: [infra] });
}

// SPECSFY: SPEC-0111 AC-012 US-002 FR-003 FR-006
test("AC-012: a project opens its first environment on the machines, and each tab has its own path", async () => {
  const ui = mount("/ansible/infra", server());
  await ui.findByRole("grid", { name: "Máquinas de producao" }, SLOW);
  expect(here()).toBe(`${PRODUCTION}/machines`);
  expect(ui.getAllByRole("tab").map((tab) => [tab.textContent, tab.getAttribute("href")])).toEqual([
    ["Máquinas", `${PRODUCTION}/machines`],
    ["Segredos", `${PRODUCTION}/secrets`],
    ["Chaves", `${PRODUCTION}/keys`],
    ["Diagnóstico", `${PRODUCTION}/doctor`],
    ["Playbooks", `${PRODUCTION}/playbooks`],
    ["Histórico", `${PRODUCTION}/history`],
    ["Ferramentas", `${PRODUCTION}/galaxy`],
  ]);
  for (const [name, tab] of [["Segredos", "secrets"], ["Chaves", "keys"], ["Diagnóstico", "doctor"], ["Playbooks", "playbooks"], ["Histórico", "history"]] as const) {
    fireEvent.click(ui.getByRole("tab", { name }));
    await ui.findByRole("tab", { name, selected: true }, SLOW);
    expect(here()).toBe(`${PRODUCTION}/${tab}`);
  }
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-003 FR-006
test("AC-012: a machine opens as a full page with every fact, variable and action", async () => {
  const w = server();
  const ui = mount(`${PRODUCTION}/machines`, w);
  const table = within(await ui.findByRole("grid", { name: "Máquinas de producao" }, SLOW));
  fireEvent.click(table.getByRole("link", { name: "web-01" }));
  await ui.findByRole("heading", { level: 1, name: "web-01" }, SLOW);
  expect(here()).toBe(`${PRODUCTION}/machines/web-01`);
  expect([ui.queryByRole("complementary", { name: "web-01" }) === null, ui.queryByRole("grid") === null]).toEqual([true, true]);
  await main().findByText("inventory/producao/group_vars/web/vars.yml:3", {}, SLOW);
  main().getByText("10.0.0.11");
  main().getByText("deploy");
  for (const name of ["Nova variável", "Editar", "Ler de novo", "Editar app_dir", "Remover app_dir"]) main().getByRole("button", { name });
  fireEvent.click(main().getByRole("button", { name: "Ações de web-01" }));
  expect(main().getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Testar conexão", "Ler dados da máquina", "Remover"]);
  expect(main().getByRole("link", { name: "Voltar" }).getAttribute("href")).toBe(`${PRODUCTION}/machines`);
  // The item of the sidebar stays marked on the detail.
  expect(ui.getByRole("link", { name: /^Ansible/ }).getAttribute("aria-current")).toBe("page");
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-003 FR-006 NFR-002
test("AC-012: a secret opens as a full page straight from its address, without its value anywhere", async () => {
  const w = server();
  const ui = mount(`${PRODUCTION}/secrets/db_password`, w);
  await ui.findByRole("heading", { level: 1, name: "db_password" }, SLOW);
  await main().findByText("roles/postgres/templates/app.env.j2:7", {}, SLOW);
  main().getByText("Grupo web");
  main().getByText("inventory/producao/group_vars/web/vault.yml");
  main().getByText(/ansible secret show db_password --project infra --env producao --group web --reveal/);
  for (const name of ["Trocar valor", "Remover", "Ler de novo"]) main().getByRole("button", { name });
  expect(main().getByRole("link", { name: "Voltar" }).getAttribute("href")).toBe(`${PRODUCTION}/secrets`);

  // A typed value stays out of the path and of the history.
  const typed = "Um-valor-que-ninguem-ve-71";
  fireEvent.click(main().getByRole("button", { name: "Trocar valor" }));
  const form = within(await waitFor(() => document.querySelector<HTMLElement>("dialog[open]")!, SLOW));
  fireEvent.click(form.getByRole("radio", { name: /^Digitar o valor/ }));
  fireEvent.change(form.getByLabelText("Valor do segredo"), { target: { value: typed } });
  fireEvent.click(form.getByRole("button", { name: "Ver o plano" }));
  await waitFor(() => expect(callsTo(w, "PUT", "/api/v1/ansible/projects/infra/secrets/db_password").length).toBe(1), SLOW);
  expect([location.href, JSON.stringify(history.state), browserLeftovers()].some((text) => text?.includes(typed))).toBe(false);
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-003 FR-006
test("AC-012: a missing secret keeps the way to create it in the other environment", async () => {
  const ui = mount(`${PRODUCTION}/secrets/api_token`, server());
  fireEvent.click(await ui.findByRole("button", { name: "Criar em homologacao" }, SLOW));
  const form = within(await waitFor(() => document.querySelector<HTMLElement>("dialog[open]")!, SLOW));
  expect((form.getByLabelText("Nome") as HTMLInputElement).value).toBe("api_token");
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-003 FR-006
test("AC-012: a name that is in more than one scope has the scope in the path, and the short address offers both", async () => {
  const ui = mount(`${PRODUCTION}/secrets`, server(repeated()));
  const table = within(await ui.findByRole("grid", { name: "Segredos de producao" }, SLOW));
  const web = `${PRODUCTION}/secrets/group%3Aweb/db_password`;
  const host = `${PRODUCTION}/secrets/host%3Adb-01/db_password`;
  expect(table.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([web, `${PRODUCTION}/secrets/api_token`, `${PRODUCTION}/secrets/ansible_become_password`, host]);
  reset();

  const opened = mount(host, server(repeated()));
  await opened.findByText("inventory/producao/host_vars/db-01/vault.yml", {}, SLOW);
  main().getByText("Máquina db-01");
  reset();

  const short = mount(`${PRODUCTION}/secrets/db_password`, server(repeated()));
  await short.findByText("Este nome está em mais de um lugar", {}, SLOW);
  expect(links().filter((href) => href === web || href === host)).toEqual([web, host]);
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-002 FR-006
test("AC-012: the group and the filter of the secrets stay out of the address, and going back brings the list as it was", async () => {
  const ui = mount(`${PRODUCTION}/machines`, server());
  await ui.findByRole("grid", { name: "Máquinas de producao" }, SLOW);
  const rows = () => within(ui.getByRole("grid", { name: "Máquinas de producao" })).getAllByRole("link").map((link) => link.textContent);
  fireEvent.click(within(ui.getByRole("navigation", { name: "Grupos de producao" })).getByRole("button", { name: /^web/ }));
  await waitFor(() => expect(rows()).toEqual(["web-01", "web-02"]), SLOW);
  expect(here()).toBe(`${PRODUCTION}/machines`);

  // By the button of the page.
  fireEvent.click(ui.getByRole("link", { name: "web-01" }));
  await ui.findByRole("heading", { level: 1, name: "web-01" }, SLOW);
  fireEvent.click(main().getByRole("link", { name: "Voltar" }));
  await ui.findByRole("grid", { name: "Máquinas de producao" }, SLOW);
  await waitFor(() => expect(rows()).toEqual(["web-01", "web-02"]), SLOW);

  // By the history of the browser.
  const list = entry();
  fireEvent.click(ui.getByRole("link", { name: "web-02" }));
  await ui.findByRole("heading", { level: 1, name: "web-02" }, SLOW);
  backTo(list);
  await ui.findByRole("grid", { name: "Máquinas de producao" }, SLOW);
  await waitFor(() => expect(rows()).toEqual(["web-01", "web-02"]), SLOW);
  reset();

  const secrets = mount(`${PRODUCTION}/secrets`, server());
  await secrets.findByRole("grid", { name: "Segredos de producao" }, SLOW);
  fireEvent.click(secrets.getByRole("button", { name: "Ver os que faltam em outro ambiente" }));
  await waitFor(() => expect(within(secrets.getByRole("grid", { name: "Segredos de producao" })).getAllByRole("link").map((link) => link.textContent)).toEqual(["api_token"]), SLOW);
  expect(here()).toBe(`${PRODUCTION}/secrets`);
  fireEvent.click(secrets.getByRole("button", { name: "Ver todos os segredos" }));
  await waitFor(() => expect(within(secrets.getByRole("grid", { name: "Segredos de producao" })).getAllByRole("link").length).toBe(3), SLOW);
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-006 NFR-002
test("AC-012: names with a slash, a colon or a space open straight from the encoded address", async () => {
  const at = `/ansible/infra/${encodeURIComponent("filial sul/a:1")}`;
  for (const [path, heading] of [[`machines/${encodeURIComponent("rack 1/web:01")}`, "rack 1/web:01"], [`secrets/${encodeURIComponent("api/token:v 1")}`, "api/token:v 1"]] as const) {
    const w = server(encoded());
    const ui = mount(`${at}/${path}`, w);
    await ui.findByRole("heading", { level: 1, name: heading }, SLOW);
    await main().findByText("Detalhes", {}, SLOW);
    expect(here()).toBe(`${at}/${path}`);
    expect(w.calls.some((call) => call.query.get("env") === "filial sul/a:1")).toBe(true);
    reset();
  }
  const list = mount(`${at}/machines`, server(encoded()));
  const table = within(await list.findByRole("grid", { name: "Máquinas de filial sul/a:1" }, SLOW));
  expect(table.getByRole("link", { name: "rack 1/web:01" }).getAttribute("href")).toBe(`${at}/machines/${encodeURIComponent("rack 1/web:01")}`);
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-006 NFR-002
test("AC-012: removing a machine or a secret from its page goes back to the list", async () => {
  for (const [path, button, list] of [["machines/web-01", "Remover web-01", "machines"], ["secrets/api_token", "Remover api_token", "secrets"]] as const) {
    const w = server();
    const ui = mount(`${PRODUCTION}/${path}`, w);
    await ui.findByText("Detalhes", {}, SLOW);
    if (list === "machines") {
      fireEvent.click(main().getByRole("button", { name: "Ações de web-01" }));
      fireEvent.click(main().getByRole("menuitem", { name: "Remover" }));
    } else fireEvent.click(main().getByRole("button", { name: "Remover" }));
    const box = within(await waitFor(() => document.querySelector<HTMLElement>("dialog[open]")!, SLOW));
    box.getByRole("heading", { name: button });
    await waitFor(() => expect((box.getByRole("button", { name: "Remover" }) as HTMLButtonElement).disabled).toBe(false), SLOW);
    fireEvent.click(box.getByRole("button", { name: "Remover" }));
    fireEvent.click(await box.findByRole("button", { name: "Fechar" }, SLOW));
    await waitFor(() => expect(here()).toBe(`${PRODUCTION}/${list}`), SLOW);
    reset();
  }
}, LONG);

// SPECSFY: SPEC-0111 AC-013 US-002 FR-006 NFR-002
test("AC-013: changing the environment keeps the tab, and going back returns to the one before", async () => {
  const ui = mount(`${PRODUCTION}/secrets`, server());
  await ui.findByRole("grid", { name: "Segredos de producao" }, SLOW);
  const before = entry();
  fireEvent.change(ui.getByRole("combobox", { name: "Ambiente" }), { target: { value: "homologacao" } });
  await ui.findByRole("grid", { name: "Segredos de homologacao" }, SLOW);
  expect(here()).toBe("/ansible/infra/homologacao/secrets");
  expect(ui.getByRole("tab", { name: "Máquinas" }).getAttribute("href")).toBe("/ansible/infra/homologacao/machines");
  backTo(before);
  await ui.findByRole("grid", { name: "Segredos de producao" }, SLOW);
  expect(here()).toBe(`${PRODUCTION}/secrets`);
}, LONG);

// SPECSFY: SPEC-0111 AC-014 US-002 FR-006 NFR-001
test("AC-014: an environment, a tab, a machine, a secret or a project that does not exist says so and leads back", async () => {
  const cases = [
    ["/ansible/infra/nada/machines", "Este ambiente não existe", "/ansible/infra"],
    ["/ansible/infra/nada/machines/web-01", "Este ambiente não existe", "/ansible/infra"],
    ["/ansible/infra/nada/secrets/api_token", "Este ambiente não existe", "/ansible/infra"],
    [`${PRODUCTION}/nada`, "Esta parte do projeto não existe", "/ansible/infra"],
    [`${PRODUCTION}/machines/nada`, "Máquina não encontrada", `${PRODUCTION}/machines`],
    [`${PRODUCTION}/secrets/nada`, "Segredo não encontrado", `${PRODUCTION}/secrets`],
    [`${PRODUCTION}/secrets/group%3Adb/db_password`, "Segredo não encontrado", `${PRODUCTION}/secrets`],
    [`${PRODUCTION}/machines/nada%2`, "Máquina não encontrada", `${PRODUCTION}/machines`],
    ["/ansible/outro/producao/machines/web-01", "Este projeto não está na lista", "/ansible"],
    ["/ansible/antigo/producao/machines/web-01", "A pasta deste projeto não está mais lá", "/ansible/antigo"],
  ] as const;
  for (const [path, text, way] of cases) {
    const ui = mount(path, server());
    await ui.findByText(text, {}, SLOW);
    expect([path, links().includes(way)]).toEqual([path, true]);
    reset();
  }
}, LONG);

// SPECSFY: SPEC-0111 AC-014 US-002 FR-006 NFR-001
test("AC-014: a machine page that fails to read offers to try again", async () => {
  const sample = ansibleSample({ fails: { inventory: { status: 500, code: "generic_error" } } });
  const ui = mount(`${PRODUCTION}/machines/web-01`, server(sample));
  await ui.findByText("Não foi possível ler as máquinas.", {}, SLOW);
  sample.fails = undefined;
  fireEvent.click(ui.getByRole("button", { name: "Tentar de novo" }));
  await main().findByText("10.0.0.11", {}, SLOW);
}, LONG);

// SPECSFY: SPEC-0111 AC-014 US-002 FR-006 NFR-001
test("AC-014: a project without an inventory still opens its diagnosis by path", async () => {
  const bare = ansibleInfra({ environments: [] });
  bare.detail = { ...bare.detail, environments: [] };
  const sample = ansibleSample({ projects: [bare] });
  const ui = mount("/ansible/infra", server(sample));
  await ui.findByText("Este projeto não tem inventário", {}, SLOW);
  fireEvent.click(ui.getByRole("tab", { name: "Diagnóstico" }));
  await ui.findByRole("list", { name: "Conferências de infra" }, SLOW);
  expect(here()).toBe("/ansible/infra/-/doctor");
  // Once there is an environment, the same address opens it.
  reset();
  mount("/ansible/infra/-/doctor", server());
  await waitFor(() => expect(here()).toBe(`${PRODUCTION}/doctor`), SLOW);
}, LONG);

// SPECSFY: SPEC-0111 AC-012 US-002 FR-003 NFR-001
test("AC-012: the tabs are links: a modified click is left to the browser and the space bar opens the tab", async () => {
  const ui = mount("/doctor", world({ edition: "server", doctor: doctor() }));
  const tab = await ui.findByRole("tab", { name: /Em ordem/ }, SLOW);
  expect([tab.tagName, tab.getAttribute("href")]).toEqual(["A", "/doctor/ok"]);
  // Whether the last click was left to the browser.
  let left = false;
  const watch = (event: Event) => {
    left = !event.defaultPrevented;
    event.preventDefault();
  };
  window.addEventListener("click", watch);
  try {
    for (const held of [{ ctrlKey: true }, { metaKey: true }]) {
      left = false;
      fireEvent.click(tab, held);
      expect({ left, at: here() }).toEqual({ left: true, at: "/doctor" });
    }
  } finally {
    window.removeEventListener("click", watch);
  }
  expect(fireEvent.keyDown(tab, { key: " " })).toBe(false);
  await waitFor(() => expect(here()).toBe("/doctor/ok"), SLOW);
  // The arrows of the browser history are not taken by the tabs.
  expect(fireEvent.keyDown(ui.getByRole("tab", { name: /Em ordem/ }), { key: "ArrowLeft", altKey: true })).toBe(true);
  expect(here()).toBe("/doctor/ok");
}, LONG);

// SPECSFY: AC-026
// SPECSFY: SPEC-0113 AC-026 US-006
test("AC-026: every address of the tools opens by itself, keeps the environment and never has a query string", async () => {
  for (const [path, name] of [["galaxy", "Galaxy"], ["modules", "Módulos"], ["lint", "Conferência"], ["templates", "Modelos"]] as const) {
    const ui = mount(`/ansible/infra/homologacao/${path}`, server());
    await ui.findByRole("tab", { name, selected: true }, SLOW);
    expect(here()).toBe(`/ansible/infra/homologacao/${path}`);
    expect(ui.getByRole("tab", { name: "Máquinas" }).getAttribute("href")).toBe("/ansible/infra/homologacao/machines");
    reset();
  }
  for (const [path, title] of [["modules/ansible.builtin.copy", "ansible.builtin.copy"], ["templates/docker-host", "Servidor com Docker"]] as const) {
    const ui = mount(`${PRODUCTION}/${path}`, server());
    await ui.findByRole("heading", { level: 1, name: title }, SLOW);
    expect(here()).toBe(`${PRODUCTION}/${path}`);
    expect(links()).toContain(`${PRODUCTION}/${path.split("/")[0]}`);
    expect(links().some((href) => href?.startsWith("/") && href.includes("?"))).toBe(false);
    reset();
  }
}, LONG);
