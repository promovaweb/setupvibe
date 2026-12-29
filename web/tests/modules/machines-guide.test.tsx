/**
 * Telas das Máquinas com mais informação e ajuda (spec 0122, lote 1, T002).
 *
 * AC-003 a AC-009 e AC-011 a AC-013 na web: a lista com uso, pendências e o
 * próximo passo vindo do núcleo, os quadros abaixo dela, o começo guiado, o
 * cadastro com o campo de colar e o guia, a edição e a importação.
 *
 * Tudo roda no mundo em memória do harness, com dados fictícios (staycloud,
 * 203.0.113.x, 198.51.100.x, 100.64.0.x): nenhuma rede, SSH ou ~/.ssh.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { fireEvent, mount, reset, waitFor, within, world, type World } from "../harness.tsx";

afterEach(reset);

const type = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const CLI = "setupvibe server machines";
const hrefs = () => [...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");

type Row = Record<string, any>;

function state(change: Row = {}): Row {
  return {
    status: "up",
    reason: null,
    message: null,
    hint: null,
    checkedAt: "2026-12-29T10:00:00.000Z",
    system: { id: "debian", version: "12", name: "Debian GNU/Linux 12 (bookworm)", codename: "bookworm" },
    kernel: "6.1.0-28-amd64",
    uptimeSeconds: 172_800,
    cpu: { cores: 4, load: [1, 0.8, 0.6] },
    memory: { totalKb: 8_388_608, availableKb: 4_194_304 },
    disk: { totalKb: 100_000_000, usedKb: 30_000_000, availableKb: 70_000_000 },
    updates: 0,
    docker: { installed: true, version: "27.3.1" },
    swarm: "active",
    tailscale: { installed: true, state: "Running", nodeId: "n", version: "1.104.6", ips: ["100.64.0.10"], dnsName: null, tailnet: null },
    missing: {},
    ...change,
  };
}

function m(name: string, address: string, change: Row = {}): Row {
  return {
    name,
    address,
    user: "deploy",
    port: 22,
    keyPath: null,
    sshAlias: null,
    tags: ["staycloud"],
    hostFingerprint: `SHA256:${name}Fingerprint0123456789`,
    previousAddress: null,
    lastState: state(),
    lastCheckedAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    createdAt: "2026-12-28T08:00:00.000Z",
    updatedAt: "2026-12-29T10:00:00.000Z",
    origins: [{ machine: name, kind: "manual", ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" }],
    links: [],
    warnings: [],
    nextStep: { id: "ok", level: "ok", command: `${CLI} status ${name}` },
    ...change,
  };
}

/** web-1 com 3 atualizações, db-1 em dia e new-1 nunca lida (Gherkin do AC-003). */
function three(): Row[] {
  return [
    m("web-1", "203.0.113.10", { lastState: state({ updates: 3 }), nextStep: { id: "updates", level: "warn", command: `${CLI} update web-1` } }),
    m("db-1", "198.51.100.20", { port: 2222, user: "ops" }),
    m("new-1", "203.0.113.30", {
      hostFingerprint: null,
      lastState: null,
      lastCheckedAt: null,
      nextStep: { id: "identity-unknown", level: "warn", command: `${CLI} trust new-1` },
    }),
  ];
}

const KEYS = [
  { name: "id_ed25519", privatePath: "/home/tester/.ssh/id_ed25519", publicPath: "/home/tester/.ssh/id_ed25519.pub", type: "ed25519", fingerprint: "SHA256:k1", comment: null, hasPassphrase: false, inAgent: true, publicOnly: false, machines: [] },
];
const ONLY_PUBLIC = [
  { name: "audit_pub", privatePath: null, publicPath: "/home/tester/.ssh/audit_pub.pub", type: "rsa", fingerprint: "SHA256:k2", comment: null, hasPassphrase: null, inAgent: false, publicOnly: true, machines: [] },
];

const RUNS = [
  { id: "r1", machine: "web-1", action: "update", origin: "web", startedAt: "2026-12-29T09:00:00.000Z", finishedAt: "2026-12-29T09:02:00.000Z", code: 0, state: "ok", summary: "12 pacotes atualizados." },
  { id: "r2", machine: "web-1", action: "reboot", origin: "cli", startedAt: "2026-12-29T08:00:00.000Z", finishedAt: "2026-12-29T08:01:00.000Z", code: 0, state: "ok", summary: "Reinício pedido." },
];

function w(machines: Row[] = three(), overrides: Partial<World> = {}): World {
  return world({ edition: "server", machines: { machines }, machinesKeys: { keys: KEYS }, machinesRuns: { runs: RUNS }, ...overrides } as Partial<World>);
}

const ops = (status: "succeeded" | "failed" = "succeeded") => ({ steps: [], hold: false, events: [], outcome: { status, exit_code: status === "succeeded" ? 0 : 1, result: { ok: status === "succeeded", data: {} } }, count: 0 });

async function list(world: World) {
  const ui = mount("/machines", world);
  await ui.findByRole("heading", { name: "Máquinas", level: 1 });
  const grid = await ui.findByRole("grid");
  return { ui, grid };
}

async function form(world: World = w(), path = "/machines/new") {
  const ui = mount(path, world);
  await ui.findByRole("heading", { level: 1 });
  await ui.findByLabelText("Colar comando ou endereço");
  return ui;
}

const rowOf = (grid: HTMLElement, name: string) => within(grid).getByRole("link", { name: new RegExp(`^${name}\\b`) }).closest("tr") as HTMLElement;

/* ----------------------------------------------------------------- AC-003 */

describe("AC-003: lista com uso e pendências", () => {
  // SPECSFY: SPEC-0122 US-001 FR-003 NFR-001 NFR-003 AC-003
  test("mostra sistema, uso, pendências e o próximo passo de cada máquina", async () => {
    const { grid } = await list(w());
    for (const header of ["ID", "Estado e sistema", "Uso", "Pendências", "Próximo passo"]) expect(within(grid).getByRole("columnheader", { name: new RegExp(header) })).toBeTruthy();
    const web = rowOf(grid, "web-1");
    expect(web.textContent).toContain("Debian 12");
    expect(web.textContent).toContain("3 atualizações");
    expect(within(web).getByRole("meter", { name: "CPU de web-1" }).getAttribute("aria-valuenow")).toBe("25");
    expect(within(web).getByRole("meter", { name: "Memória de web-1" }).getAttribute("aria-valuenow")).toBe("50");
    expect(within(web).getByRole("meter", { name: "Disco de web-1" }).getAttribute("aria-valuenow")).toBe("30");
    expect(within(web).getByRole("button", { name: /Atualizar/ })).toBeTruthy();
    expect(within(rowOf(grid, "db-1")).getByText("Em dia")).toBeTruthy();
  });

  // SPECSFY: SPEC-0122 US-001 FR-003 NFR-001 NFR-003 AC-003
  test("new-1, nunca lida, mostra — no uso e nunca 0%", async () => {
    const { grid } = await list(w());
    const fresh = rowOf(grid, "new-1");
    expect(within(fresh).queryAllByRole("meter")).toHaveLength(0);
    expect(fresh.textContent).toContain("—");
    expect(fresh.textContent).not.toContain("0%");
    expect(fresh.textContent).toContain("Nunca lida");
    // Leitura parcial: o medidor sem dado diz o motivo.
    reset();
    const partial = m("half-1", "203.0.113.40", { lastState: state({ disk: null, missing: { disk: "df did not answer for /" } }) });
    const { grid: g2 } = await list(w([partial]));
    const row = rowOf(g2, "half-1");
    expect(within(row).queryByRole("meter", { name: "Disco de half-1" })).toBeNull();
    expect(row.querySelector('[title="df did not answer for /"]')).not.toBeNull();
  });

  // SPECSFY: SPEC-0122 US-001 FR-003 NFR-001 NFR-003 AC-003
  test("a linha inteira abre a máquina, com o ID como link, o endereço na mesma célula e a leitura relativa", async () => {
    const { grid } = await list(w());
    const link = within(grid).getByRole("link", { name: /^web-1\b/ });
    expect(link.getAttribute("href")).toBe("/machines/web-1");
    expect(link.closest("td")!.textContent).toContain("deploy@203.0.113.10");
    expect(within(grid).queryByRole("columnheader", { name: /Endereço/ })).toBeNull();
    fireEvent.click(rowOf(grid, "db-1").querySelector("td:last-child")!.parentElement!.children[2]!);
    await waitFor(() => expect(location.pathname).toBe("/machines/db-1"));
    reset();
    const { grid: g2 } = await list(w());
    const when = within(rowOf(g2, "web-1")).getByText(/^há /);
    expect(when.getAttribute("title")).toMatch(/2026|20\d\d/);
    expect(hrefs().every((href) => !href.includes("?"))).toBe(true);
  });

  // SPECSFY: SPEC-0122 US-001 FR-003 NFR-001 NFR-003 AC-003
  test("abaixo de lg os cartões têm os mesmos dados e a faixa de resumo não quebra em 3 mais 1", async () => {
    await list(w());
    const cards = document.querySelector("[data-machine-cards]") as HTMLElement;
    expect(cards).not.toBeNull();
    expect(cards.textContent).toContain("3 atualizações");
    expect(within(cards).getAllByRole("button", { name: /Atualizar|Confirmar identidade/ }).length).toBeGreaterThanOrEqual(2);
    const strip = document.querySelector("[data-strip]") as HTMLElement;
    expect(strip.querySelectorAll("[data-strip-figure]").length).toBe(4);
    // A distribuição fica embaixo das quatro figuras, não ao lado.
    expect(strip.className).not.toContain("xl:grid-cols-2");
  });

  // SPECSFY: SPEC-0122 US-001 FR-003 NFR-001 NFR-003 AC-003
  test("a tabela usa container query e 5 colunas de dados para não esconder o próximo passo; cartão sem leitura evita traços soltos", async () => {
    const { grid } = await list(w());
    const panel = grid.closest("section") as HTMLElement;
    expect(panel.className).toContain("@container");
    const gridWrap = grid.parentElement?.parentElement as HTMLElement;
    expect(gridWrap.className).toContain("@4xl:block");
    // 1 coluna de seleção + 5 colunas de dados (ID, Estado e sistema, Uso, Pendências, Próximo passo)
    expect(within(grid).getAllByRole("columnheader")).toHaveLength(6);
    const cards = document.querySelector("[data-machine-cards]") as HTMLElement;
    expect(cards.className).toContain("@4xl:hidden");
    const freshCard = [...cards.querySelectorAll("li")].find((li) => li.textContent?.includes("new-1")) as HTMLElement;
    expect(freshCard.textContent).toContain("Sem leitura ainda");
    expect(freshCard.textContent).not.toContain("—");
  });
});

/* ----------------------------------------------------------------- AC-004 */

describe("AC-004: agir pelo próximo passo", () => {
  const twoUpdates = () => [
    m("web-1", "203.0.113.10", { lastState: state({ updates: 3 }), nextStep: { id: "updates", level: "warn", command: `${CLI} update web-1` } }),
    m("web-2", "203.0.113.11", { lastState: state({ updates: 1 }), nextStep: { id: "updates", level: "warn", command: `${CLI} update web-2` } }),
    m("new-1", "203.0.113.30", { hostFingerprint: null, lastState: null, lastCheckedAt: null, nextStep: { id: "identity-unknown", level: "warn", command: `${CLI} trust new-1` } }),
  ];

  // SPECSFY: SPEC-0122 US-001 FR-003 FR-004 AC-004
  test("o botão da linha sem identidade abre a confirmação da identidade, sem rodar nada", async () => {
    const world = w(twoUpdates());
    const { grid } = await list(world);
    fireEvent.click(within(rowOf(grid, "new-1")).getByRole("button", { name: /Confirmar identidade/ }));
    await waitFor(() => expect(location.pathname).toBe("/machines/new-1/trust"));
    expect(world.calls.some((c) => c.method === "POST" && c.path === "/api/v1/operations" && c.body?.dry_run !== true)).toBe(false);
  });

  // SPECSFY: SPEC-0122 US-001 FR-003 FR-004 AC-004
  test("O que fazer agora agrupa as atualizações e abre a tela com as duas marcadas", async () => {
    const world = w(twoUpdates());
    const { ui } = await list(world);
    const todo = ui.getByRole("region", { name: "O que fazer agora" });
    expect(todo.textContent).toContain("web-1");
    expect(todo.textContent).toContain("web-2");
    fireEvent.click(within(todo).getByRole("button", { name: /Atualizar 2 máquinas/ }));
    await waitFor(() => expect(location.pathname).toBe("/machines/update"));
    expect((history.state as { selected?: string[] }).selected).toEqual(["web-1", "web-2"]);
    expect(world.calls.some((c) => c.method === "POST" && c.path === "/api/v1/operations" && c.body?.confirm === true)).toBe(false);
  });

  // SPECSFY: SPEC-0122 US-001 FR-003 FR-004 AC-004
  test("dezenas de máquinas: o grupo mostra três nomes e a quantidade restante; nunca lida pede o plano antes de ler", async () => {
    const many = Array.from({ length: 30 }, (_, i) => m(`vps-${i + 1}`, `198.51.100.${i + 1}`, { address: `198.51.100.${i + 1}`, nextStep: { id: "tailscale", level: "info", command: `${CLI} tailscale install vps-${i + 1}` }, lastState: state({ tailscale: null }) }));
    const { ui } = await list(w(many));
    const todo = ui.getByRole("region", { name: "O que fazer agora" });
    expect(todo.textContent).toContain("vps-1");
    expect(todo.textContent).toContain("e mais 27");
    expect(todo.textContent).not.toContain("vps-4,");
    fireEvent.click(within(todo).getByRole("button", { name: /Instalar Tailscale em 30 máquinas/ }));
    await waitFor(() => expect(location.pathname).toBe("/machines/tailscale"));
    expect((history.state as { selected?: string[] }).selected).toHaveLength(30);
    reset();
    const world = w([m("never-1", "203.0.113.50", { lastState: null, lastCheckedAt: null, nextStep: { id: "never-read", level: "info", command: `${CLI} status never-1` } })]);
    const { grid } = await list(world);
    fireEvent.click(within(rowOf(grid, "never-1")).getByRole("button", { name: /Ler o estado/ }));
    await ui.findByRole("dialog");
    await waitFor(() => expect(world.calls.some((c) => c.path === "/api/v1/operations" && c.body?.command?.join(" ") === "machines status" && !c.body?.confirm)).toBe(true));
  });
});

/* ----------------------------------------------------------------- AC-005 */

describe("AC-005: ajuda e atividade abaixo da lista", () => {
  const one = () => [m("web-1", "203.0.113.10")];

  // SPECSFY: SPEC-0122 US-001 US-003 FR-004 FR-009 NFR-003 AC-005
  test("Atividade recente mostra as duas ações com link para o histórico", async () => {
    const world = w(one());
    const { ui } = await list(world);
    const recent = ui.getByRole("region", { name: "Atividade recente" });
    await waitFor(() => expect(recent.textContent).toContain("12 pacotes atualizados."));
    expect(recent.textContent).toContain("Reinício pedido.");
    expect(within(recent).getByRole("link", { name: /Ver histórico/ }).getAttribute("href")).toBe("/machines/runs");
    expect(world.calls.some((c) => c.path === "/api/v1/machines/runs" && c.query.get("limit") === "5")).toBe(true);
  });

  // SPECSFY: SPEC-0122 US-001 US-003 FR-004 FR-009 NFR-003 AC-005
  test("Como funciona marca os passos já feitos e responde as perguntas comuns", async () => {
    const { ui } = await list(w(one()));
    const how = ui.getByRole("region", { name: "Como funciona" });
    await waitFor(() => expect(how.querySelectorAll('[data-step-state="done"]').length).toBe(4));
    const summaries = [...how.querySelectorAll("details > summary")].map((s) => s.textContent);
    expect(summaries).toEqual(["O SetupVibe guarda minha senha?", "O que é a identidade?", "E se a máquina estiver em casa, sem IP público?", "Remover da lista apaga algo no servidor?"]);
    expect(how.textContent).toContain("Tailscale");
    // Uma máquina sem identidade deixa o segundo passo por fazer.
    reset();
    const { ui: u2 } = await list(w([m("new-1", "203.0.113.30", { hostFingerprint: null, lastState: null, lastCheckedAt: null })], { machinesRuns: { runs: [] } } as Partial<World>));
    const how2 = u2.getByRole("region", { name: "Como funciona" });
    await waitFor(() => expect(how2.querySelectorAll('[data-step-state="done"]').length).toBe(1));
  });

  // SPECSFY: SPEC-0122 US-001 US-003 FR-004 FR-009 NFR-003 AC-005
  test("Como funciona só marca identidade e leitura como feitos quando vale para todas as máquinas", async () => {
    const { ui } = await list(w(three()));
    const how = ui.getByRole("region", { name: "Como funciona" });
    await waitFor(() => expect(how.querySelectorAll('[data-step-state="done"]').length).toBe(2));
    expect(how.querySelectorAll('[data-step-state="progress"]').length).toBe(2);
    expect(how.textContent).toContain("2 de 3");
  });

  // SPECSFY: SPEC-0122 US-001 US-003 FR-004 FR-009 NFR-003 AC-005
  test("se o histórico falhar, só esse quadro mostra o erro; com tudo em dia o que fazer agora não fica vazio", async () => {
    const { ui, grid } = await list(w(one(), { machinesRuns: { status: 503, code: "unavailable", message: "Indisponível" } } as Partial<World>));
    const recent = ui.getByRole("region", { name: "Atividade recente" });
    await waitFor(() => expect(within(recent).getByRole("button", { name: /Tentar de novo/ })).toBeTruthy());
    expect(grid).toBeTruthy();
    const todo = ui.getByRole("region", { name: "O que fazer agora" });
    expect(todo.textContent).toContain("Tudo em dia");
    expect(within(todo).getByRole("button", { name: /Ler o estado/ })).toBeTruthy();
    expect(ui.getByRole("region", { name: "Como funciona" }).textContent).not.toMatch(/erro/i);
  });
});

/* ----------------------------------------------------------------- AC-006 */

describe("AC-006: colar o comando ssh", () => {
  // SPECSFY: SPEC-0122 US-002 FR-005 FR-006 FR-007 NFR-001 NFR-002 AC-006
  test("colar ssh deploy@203.0.113.10 -p 2222 preenche usuário, endereço e porta e diz o que entendeu", async () => {
    const ui = await form();
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh deploy@203.0.113.10 -p 2222");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    await waitFor(() => expect((ui.getByLabelText("Endereço") as HTMLInputElement).value).toBe("203.0.113.10"));
    expect((ui.getByLabelText("Usuário SSH") as HTMLInputElement).value).toBe("deploy");
    expect((ui.getByLabelText("Porta") as HTMLInputElement).value).toBe("2222");
    expect(document.querySelector("[data-paste-result]")!.textContent).toMatch(/Entendi.*deploy.*203\.0\.113\.10.*2222/);
  });

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-006 FR-007 NFR-001 NFR-002 AC-006
  test("o guia mostra o comando ssh equivalente com Copiar", async () => {
    const ui = await form();
    const guide = ui.getByRole("complementary", { name: "Guia do cadastro" });
    expect(guide.textContent).toMatch(/Preencha o endereço/);
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh deploy@203.0.113.10 -p 2222");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    await waitFor(() => expect(guide.textContent).toContain("ssh -p 2222 deploy@203.0.113.10"));
    expect(within(guide).getByRole("button", { name: /Copiar/ })).toBeTruthy();
    type(ui.getByLabelText("Porta"), "22");
    await waitFor(() => expect(guide.textContent).toContain("ssh deploy@203.0.113.10"));
  });

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-006 FR-007 NFR-001 NFR-002 AC-006
  test("colar não abre conexão nem guarda nada no navegador", async () => {
    const world = w();
    const ui = await form(world);
    const before = world.calls.length;
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh deploy@203.0.113.10 -p 2222");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    fireEvent.paste(ui.getByLabelText("Colar comando ou endereço"), { clipboardData: { getData: () => "ops@198.51.100.20:2200" } });
    await waitFor(() => expect((ui.getByLabelText("Endereço") as HTMLInputElement).value).toBe("198.51.100.20"));
    expect(world.calls.slice(before)).toEqual([]);
    const stored = Object.keys(localStorage).filter((key) => !["sv.theme", "sv.lang", "sv.groups"].includes(key));
    expect(stored).toEqual([]);
  });
});

/* ----------------------------------------------------------------- AC-007 */

describe("AC-007: repetidos e campo em foco", () => {
  // SPECSFY: SPEC-0122 US-002 FR-005 FR-006 FR-008 AC-007
  test("o mesmo endereço de web-1 avisa com link para ela e ainda deixa salvar", async () => {
    const world = w();
    const ui = await form(world);
    type(ui.getByLabelText("Endereço"), "203.0.113.10");
    const note = await ui.findByText(/já está na lista/);
    expect(within(note.closest("[data-duplicate]") as HTMLElement).getByRole("link", { name: "web-1" }).getAttribute("href")).toBe("/machines/web-1");
    type(ui.getByLabelText("Nome"), "web-9");
    type(ui.getByLabelText("Usuário SSH"), "deploy");
    fireEvent.click(ui.getByRole("button", { name: /Salvar/ }));
    await ui.findByRole("dialog");
    expect(world.calls.some((c) => c.path === "/api/v1/operations" && c.body?.command?.join(" ") === "machines add")).toBe(true);
  });

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-006 FR-008 AC-007
  test("com o nome web-1 o Salvar é recusado no campo", async () => {
    const world = w();
    const ui = await form(world);
    type(ui.getByLabelText("Nome"), "web-1");
    await ui.findByText(/Já existe uma máquina com este nome/);
    type(ui.getByLabelText("Endereço"), "203.0.113.99");
    type(ui.getByLabelText("Usuário SSH"), "deploy");
    fireEvent.click(ui.getByRole("button", { name: /Salvar/ }));
    await waitFor(() => expect(ui.getByLabelText("Nome").getAttribute("aria-invalid")).toBe("true"));
    expect(document.activeElement).toBe(ui.getByLabelText("Nome"));
    expect(world.calls.some((c) => c.path === "/api/v1/operations")).toBe(false);
  });

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-006 FR-008 AC-007
  test("o guia explica o campo em foco e volta à visão geral sem foco", async () => {
    const ui = await form();
    const guide = ui.getByRole("complementary", { name: "Guia do cadastro" });
    expect(guide.textContent).toContain("Como cadastrar");
    fireEvent.focus(ui.getByLabelText("Porta"));
    await waitFor(() => expect(guide.textContent).toContain("Onde achar"));
    expect(guide.textContent).toContain("22");
    expect(guide.textContent).toContain("Erro comum");
    fireEvent.focus(ui.getByLabelText("Usuário SSH"));
    await waitFor(() => expect(guide.textContent).toContain("root"));
    fireEvent.blur(ui.getByLabelText("Usuário SSH"));
    await waitFor(() => expect(guide.textContent).toContain("Como cadastrar"));
  });
});

/* ----------------------------------------------------------------- AC-008 */

describe("AC-008: depois de salvar", () => {
  async function save(world: World) {
    const ui = await form(world);
    type(ui.getByLabelText("Nome"), "app-2");
    type(ui.getByLabelText("Endereço"), "203.0.113.55");
    type(ui.getByLabelText("Usuário SSH"), "deploy");
    fireEvent.click(ui.getByRole("button", { name: /Salvar/ }));
    const dialog = await ui.findByRole("dialog");
    fireEvent.click(await within(dialog).findByRole("button", { name: "Confirmar" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Fechar" }));
    return ui;
  }

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-007 FR-008 NFR-002 AC-008
  test("salvar uma máquina nova segue para confirmar a identidade", async () => {
    const world = w(three(), { ops: ops() } as Partial<World>);
    await save(world);
    await waitFor(() => expect(location.pathname).toBe("/machines/app-2/trust"));
    expect(world.calls.find((c) => c.body?.confirm === true)?.body?.options).toEqual({ address: "203.0.113.55", user: "deploy" });
  });

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-007 FR-008 NFR-002 AC-008
  test("uma operação que falhou fica no cadastro", async () => {
    const world = w(three(), { ops: ops("failed") } as Partial<World>);
    await save(world);
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
    expect(location.pathname).toBe("/machines/new");
  });

  // SPECSFY: SPEC-0122 US-002 FR-005 FR-007 FR-008 NFR-002 AC-008
  test("a edição usa o mesmo formulário e o guia, e volta para a máquina", async () => {
    const world = w(three(), { ops: ops() } as Partial<World>);
    const ui = await form(world, "/machines/web-1/edit");
    await waitFor(() => expect((ui.getByLabelText("Endereço") as HTMLInputElement).value).toBe("203.0.113.10"));
    for (const legend of ["Identificação", "Conexão", "Acesso"]) expect(ui.getByRole("group", { name: legend })).toBeTruthy();
    expect((ui.getByLabelText("Nome") as HTMLInputElement).readOnly).toBe(true);
    const guide = ui.getByRole("complementary", { name: "Guia do cadastro" });
    expect(guide.textContent).toMatch(/volta para a máquina/);
    type(ui.getByLabelText("Porta"), "2200");
    fireEvent.click(ui.getByRole("button", { name: /Salvar/ }));
    const dialog = await ui.findByRole("dialog");
    fireEvent.click(await within(dialog).findByRole("button", { name: "Confirmar" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Fechar" }));
    await waitFor(() => expect(location.pathname).toBe("/machines/web-1"));
  });
});

/* ----------------------------------------------------------------- AC-009 */

describe("AC-009: lista vazia e importação", () => {
  const SOURCES = ["ssh-config", "tailscale", "swarm", "ansible", "proxmox"];

  // SPECSFY: SPEC-0122 US-003 FR-003 FR-004 FR-009 FR-010 NFR-001 AC-009
  test("sem máquinas, a lista vira um começo guiado com o que ter em mãos e os dois caminhos", async () => {
    const ui = mount("/machines", w([]));
    const start = await ui.findByRole("region", { name: /Comece pela primeira máquina/ });
    expect(start.textContent).toMatch(/Tenha em mãos/);
    for (const word of ["Endereço", "Usuário", "Chave"]) expect(start.textContent).toContain(word);
    expect(within(start).getByRole("link", { name: /Adicionar à mão/ }).getAttribute("href")).toBe("/machines/new");
    expect(within(start).getAllByRole("link", { name: /Importar/ }).some((a) => a.getAttribute("href") === "/machines/import")).toBe(true);
    expect(document.querySelector('[role="grid"]')).toBeNull();
  });

  // SPECSFY: SPEC-0122 US-003 FR-003 FR-004 FR-009 FR-010 NFR-001 AC-009
  test("o começo guiado traz as cinco origens ali mesmo", async () => {
    const ui = mount("/machines", w([]));
    const start = await ui.findByRole("region", { name: /Comece pela primeira máquina/ });
    const links = within(start).getAllByRole("link").map((a) => a.getAttribute("href"));
    for (const source of SOURCES) expect(links).toContain(`/machines/import/${source}`);
    expect(start.textContent).toContain("Tailscale");
    expect(start.textContent).toContain("Proxmox");
  });

  // SPECSFY: SPEC-0122 US-003 FR-003 FR-004 FR-009 FR-010 NFR-001 AC-009
  test("a importação diz por origem quando usar, o que traz e do que precisa, e fecha com Adicionar à mão", async () => {
    const ui = mount("/machines/import", w());
    await ui.findByRole("heading", { name: "Importar máquinas", level: 1 });
    const cards = [...document.querySelectorAll("[data-import-card]")] as HTMLElement[];
    expect(cards).toHaveLength(6);
    for (const card of cards.slice(0, 5)) {
      for (const label of ["Quando usar", "O que traz", "Precisa de"]) expect(card.textContent).toContain(label);
    }
    expect(within(cards[5]!).getByRole("link", { name: /Adicionar à mão/ }).getAttribute("href")).toBe("/machines/new");
    expect(cards.slice(0, 5).map((card) => within(card).getByRole("link").getAttribute("href"))).toEqual(SOURCES.map((s) => `/machines/import/${s}`));
  });
});

/* ----------------------------------------------------------------- AC-011 */

describe("AC-011: endereço colado que não serve", () => {
  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("um texto com ; não preenche nada e diz por quê", async () => {
    const ui = await form();
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh deploy@203.0.113.10; rm -rf ~");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    await waitFor(() => expect(document.querySelector("[data-paste-result]")!.textContent).toMatch(/não foi usado/));
    expect((ui.getByLabelText("Endereço") as HTMLInputElement).value).toBe("");
    expect((ui.getByLabelText("Usuário SSH") as HTMLInputElement).value).toBe("");
  });

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("a opção ignorada aparece no aviso e o resto é preenchido", async () => {
    const ui = await form();
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh -o StrictHostKeyChecking=no deploy@203.0.113.10");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    await waitFor(() => expect(document.querySelector("[data-paste-result]")!.textContent).toContain("-o StrictHostKeyChecking=no"));
    expect((ui.getByLabelText("Endereço") as HTMLInputElement).value).toBe("203.0.113.10");
  });

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("uma porta inválida ou um texto sem endereço não chegam aos campos", async () => {
    const ui = await form();
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh -p 70000 deploy@203.0.113.10");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    await waitFor(() => expect(document.querySelector("[data-paste-result]")!.textContent).toMatch(/porta/i));
    expect((ui.getByLabelText("Porta") as HTMLInputElement).value).toBe("22");
    expect((ui.getByLabelText("Endereço") as HTMLInputElement).value).toBe("");
    type(ui.getByLabelText("Colar comando ou endereço"), "ssh -p 2222");
    fireEvent.click(ui.getByRole("button", { name: "Preencher" }));
    await waitFor(() => expect(document.querySelector("[data-paste-result]")!.textContent).toMatch(/endereço/i));
  });
});

/* ----------------------------------------------------------------- AC-012 */

describe("AC-012: sem chave na máquina", () => {
  // SPECSFY: SPEC-0122 US-002 US-003 FR-008 FR-009 FR-010 AC-012
  test("sem par completo, o campo da chave explica e leva a criar a chave e a importar", async () => {
    const ui = await form(w(three(), { machinesKeys: { keys: ONLY_PUBLIC } } as Partial<World>));
    const access = ui.getByRole("group", { name: "Acesso" });
    await waitFor(() => expect(access.textContent).toMatch(/Nenhuma chave completa/));
    expect(access.textContent).toMatch(/terminal/);
    const links = within(access).getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(links).toContain("/machines/keys/new");
    expect(links).toContain("/machines/import");
  });

  // SPECSFY: SPEC-0122 US-002 US-003 FR-008 FR-009 FR-010 AC-012
  test("com uma chave completa, ela entra na escolha e o aviso some", async () => {
    const ui = await form();
    const access = ui.getByRole("group", { name: "Acesso" });
    await waitFor(() => expect(within(access).getByRole("option", { name: /id_ed25519/ })).toBeTruthy());
    expect(access.textContent).not.toMatch(/Nenhuma chave completa/);
  });

  // SPECSFY: SPEC-0122 US-002 US-003 FR-008 FR-009 FR-010 AC-012
  test("a tela lê só a lista de chaves, nunca a chave privada", async () => {
    const world = w(three(), { machinesKeys: { keys: ONLY_PUBLIC } } as Partial<World>);
    const ui = await form(world);
    fireEvent.focus(ui.getByLabelText("Chave SSH"));
    const guide = ui.getByRole("complementary", { name: "Guia do cadastro" });
    await waitFor(() => expect(guide.textContent).toContain("~/.ssh"));
    expect(world.calls.map((c) => `${c.method} ${c.path}`).filter((c) => c.includes("/machines"))).toEqual(expect.arrayContaining(["GET /api/v1/machines/keys"]));
    expect(world.calls.every((c) => c.method === "GET")).toBe(true);
    expect(document.body.textContent).not.toContain("PRIVATE KEY");
  });
});

/* ----------------------------------------------------------------- AC-013 */

describe("AC-013: ajuda pelo teclado e em inglês", () => {
  const english = () => localStorage.setItem("sv.lang", "en");

  // SPECSFY: SPEC-0122 US-002 US-003 FR-010 FR-011 NFR-003 AC-013
  test("em inglês, a ajuda do campo acompanha o foco e é lida pelo leitor de tela", async () => {
    english();
    const ui = mount("/machines/new", w());
    const paste = await ui.findByLabelText("Paste a command or address");
    const guide = ui.getByRole("complementary", { name: "Sign-up guide" });
    expect(guide.querySelector('[aria-live="polite"]')).not.toBeNull();
    fireEvent.focus(ui.getByLabelText("Port"));
    await waitFor(() => expect(guide.textContent).toContain("Where to find it"));
    fireEvent.focus(paste);
    await waitFor(() => expect(guide.textContent).toContain("ssh deploy@203.0.113.10 -p 2222"));
  });

  // SPECSFY: SPEC-0122 US-002 US-003 FR-010 FR-011 NFR-003 AC-013
  test("cada campo aponta a própria ajuda por aria-describedby", async () => {
    const ui = await form();
    for (const label of ["Colar comando ou endereço", "Nome", "Etiquetas", "Endereço", "Porta", "Usuário SSH", "Chave SSH"]) {
      const field = ui.getByLabelText(label);
      const ids = (field.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean);
      expect([label, ids.length > 0]).toEqual([label, true]);
      expect([label, ids.every((id) => (document.getElementById(id)?.textContent ?? "").trim().length > 0)]).toEqual([label, true]);
    }
  });

  // SPECSFY: SPEC-0122 US-002 US-003 FR-010 FR-011 NFR-003 AC-013
  test("em inglês, nenhuma das quatro telas fica em português nem com a chave crua", async () => {
    for (const [path, machines] of [["/machines", three()], ["/machines", []], ["/machines/new", three()], ["/machines/import", three()]] as const) {
      english();
      const ui = mount(path, w([...machines]));
      await ui.findByRole("heading", { level: 1 });
      await waitFor(() => expect(document.querySelector("main [aria-busy='true'], main .skeleton")).toBeNull());
      const text = document.querySelector("main")!.textContent ?? "";
      expect([path, text.match(/\bmach\.[a-z]/)?.[0]]).toEqual([path, undefined]);
      expect([path, text.match(/Máquina|Endereço|Próximo passo|Como funciona|Tenha em mãos|Colar comando|Quando usar/)?.[0]]).toEqual([path, undefined]);
      reset();
    }
  });
});
