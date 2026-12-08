/**
 * The modules against the real service (spec 0034): each screen reads the
 * real machine, and every action goes through the plan of
 * `POST /api/v1/operations`. Nothing is installed, removed or changed: a
 * plan is read and cancelled. The one confirmed run is `doctor --fix`, whose
 * effects stay in the isolated HOME of the service.
 */
// SPECSFY: SPEC-0034 AC-002 AC-005 AC-020 AC-023 US-001 US-002 US-007 US-008 FR-001 FR-002 FR-003 FR-004 FR-010 FR-011 FR-012 FR-013 FR-017 NFR-001 NFR-002
// SPECSFY: SPEC-0042 AC-010 AC-011 AC-012 AC-013 US-003 FR-003 FR-005 FR-006 FR-007 NFR-002
import { BASE, expect, open, type Journey } from "./harness.ts";

export default async function modules(journey: Journey): Promise<void> {
  const context = await journey.context();
  const page = await context.newPage();
  const failures: string[] = [];
  const posts: Array<{ body: any; status: number }> = [];
  page.on("pageerror", (error) => failures.push(`page error: ${error.message}`));
  page.on("response", async (response) => {
    const url = response.url();
    if (!url.includes("/api/v1/")) return;
    if (response.request().method() === "POST" && url.endsWith("/operations")) posts.push({ body: response.request().postDataJSON(), status: response.status() });
    else if (response.status() >= 500 && response.status() !== 503) failures.push(`${response.status()} ${url}`);
  });

  await journey.check("AC-001: the Inventory lists the real catalog with its categories", async () => {
    // Spec 0051: the list is the tab Todos; /inventory opens on the bundles.
    await open(page, "/inventory?status=all");
    const grid = page.getByRole("grid", { name: "Itens" });
    await grid.waitFor();
    expect((await grid.locator("tr[data-row]").count()) > 5, "fewer than six items in the inventory");
    // The categories are one select in the header of the list since spec 0046.
    expect((await page.getByRole("combobox", { name: "Categorias" }).locator("option").count()) > 2, "fewer than two categories");
  });

  await journey.check("AC-002: installing shows the plan of the real command and cancelling runs nothing", async () => {
    // The status filter is a set of tabs since spec 0046.
    await page.getByRole("tab", { name: /^Para instalar/ }).click();
    const row = page.getByRole("grid", { name: "Itens" }).locator("tr[data-row]").first();
    const id = await row.getAttribute("data-row");
    // Rows are marked with a toggle since spec 0044.
    await row.getByRole("switch").click();
    await page.getByRole("region", { name: "Seleção" }).getByRole("button", { name: /^Instalar \(\d+\)$/ }).click();
    const dialog = page.getByRole("dialog", { name: `Instalar ${id}` });
    // In the isolated HOME `init` never ran, so the real command may refuse to plan: the dialog then shows its reason.
    const confirm = dialog.getByRole("button", { name: "Confirmar" });
    const refusal = dialog.getByText(/init has not been completed/);
    await confirm.or(refusal).first().waitFor();
    expect((await dialog.innerText()).includes(`install ${id}`), "the dialog does not show the command");
    if (await confirm.isVisible()) {
      expect((await dialog.getByRole("listitem").count()) > 0, "the plan has no step");
      await dialog.getByRole("button", { name: "Cancelar" }).click();
    } else {
      await dialog.getByRole("button", { name: "Fechar" }).first().click();
    }
    await dialog.waitFor({ state: "hidden" });
    const sent = posts.filter((post) => post.body?.command?.[0] === "install");
    expect(sent.length === 1 && sent[0]!.body.dry_run === true && sent[0]!.status === 201, `install requests: ${JSON.stringify(sent)}`);
  });

  await journey.check("AC-010 to AC-013 (0042), drawer since 0052: See details opens the sheet over the list, asks for the plan only on click, and handles unknown ids", async () => {
    const before = posts.length;
    const row = page.getByRole("grid", { name: "Itens" }).locator("tr[data-row]").first();
    const id = await row.getAttribute("data-row");
    expect(Boolean(id), "first row has no data-row id");
    await row.getByRole("link", { name: /^Ver detalhes/ }).click();
    await page.waitForURL(new RegExp(`[?&]item=${id}$`));
    const drawer = page.locator("dialog[data-item-drawer]");
    await drawer.locator("[data-item-details]").waitFor();
    // The list stays behind the drawer, and opening the sheet asks for no plan on its own.
    expect((await page.getByRole("grid", { name: "Itens", includeHidden: true }).count()) === 1, "the list left the page");
    expect(posts.length === before, `opening the drawer of ${id} triggered ${posts.length - before} operation call(s)`);

    const askPlan = drawer.getByRole("button", { name: "Ver o plano" });
    if (await askPlan.isVisible()) {
      await askPlan.click();
      const planRegion = drawer.getByRole("region", { name: /^O que a (instalação|atualização|remoção) faz$/ });
      await planRegion.getByRole("button", { name: /^Ver o que a (instalação|atualização|remoção) faz$/ }).click();
      await planRegion.getByRole("listitem").first().or(planRegion.getByRole("alert")).or(planRegion.locator("code")).first().waitFor();
      expect(posts.length === before + 1 && posts.at(-1)!.body.dry_run === true && !posts.at(-1)!.body.confirm, "item plan must send a single dry_run request");
    }
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "detached" });

    // The old address of the item screen leads to the drawer (spec 0052, DEC-001).
    await open(page, "/inventory/nao-existe");
    await page.waitForURL(/\/inventory\?status=all&item=nao-existe$/);
    await page.locator("dialog[data-item-drawer] [data-item-missing]").waitFor();
    await page.keyboard.press("Escape");
  });

  await journey.check("AC-004: Users shows the accounts, the checklist and the details of an account", async () => {
    await open(page, "/users");
    await page.getByRole("region", { name: "Usuário de trabalho" }).waitFor();
    // The accounts are their own tab since spec 0046.
    await page.getByRole("tab", { name: /^Contas/ }).click();
    const grid = page.getByRole("grid", { name: "Contas" });
    const row = grid.locator("tr[data-row]").first();
    const name = await row.getAttribute("data-row");
    await row.getByRole("link").click();
    const detail = page.getByRole("complementary", { name: name! });
    await detail.getByText("Regras sudo").waitFor();
  });

  await journey.check("AC-005: a new account reaches the plan without the password and is cancelled", async () => {
    await page.getByRole("button", { name: "Criar usuário" }).click();
    const form = page.getByRole("dialog", { name: "Criar usuário" });
    await form.getByLabel("Nome").fill("Jornada!");
    await form.getByRole("button", { name: "Revisar plano" }).click();
    await form.getByText("nome de conta Linux inválido").waitFor();
    await form.getByLabel("Nome").fill("svjornada");
    await form.getByLabel("Senha", { exact: true }).fill("senha-da-jornada-e2e");
    await form.getByLabel("Confirmação").fill("senha-da-jornada-e2e");
    await form.getByRole("button", { name: "Revisar plano" }).click();
    const dialog = page.getByRole("dialog", { name: "Criar usuário svjornada" });
    await dialog.getByRole("button", { name: /Confirmar|Fechar/ }).first().waitFor();
    const sent = posts.filter((post) => post.body?.command?.join(" ") === "user create");
    expect(sent.length === 1 && sent[0]!.body.dry_run === true, `user create requests: ${JSON.stringify(sent.map((post) => post.status))}`);
    expect(!JSON.stringify(sent[0]!.body).includes("senha-da-jornada-e2e"), "the plan request carries the password");
    expect(!(await page.content()).includes("senha-da-jornada-e2e"), "the password is in the page");
    await dialog.getByRole("button", { name: /Cancelar|Fechar/ }).first().click();
    const accounts = await (await context.request.get(`${BASE}/api/v1/users`)).json();
    expect(!JSON.stringify(accounts).includes("svjornada"), "the account was created");
  });

  await journey.check("AC-007 and AC-008: the Doctor groups the findings and applies the safe fixes for real", async () => {
    await open(page, "/doctor");
    // The findings are split in the tabs "A corrigir" and "Em ordem" since spec 0046.
    await page.getByRole("tab", { name: /^A corrigir/ }).waitFor();
    await page.getByRole("tab", { name: /^Em ordem/ }).waitFor();
    const apply = page.getByRole("button", { name: "Aplicar correções seguras" });
    if (await apply.isEnabled()) {
      await apply.click();
      const dialog = page.getByRole("dialog", { name: "Aplicar correções seguras" });
      await dialog.getByRole("button", { name: "Confirmar" }).click();
      const result = dialog.getByRole("status");
      await result.waitFor({ timeout: 30_000 });
      expect((await result.getAttribute("data-result")) === "ok", `the fixes ended with: ${await result.innerText()}`);
      await dialog.getByRole("button", { name: "Fechar" }).first().click();
    }
  });

  await journey.check("AC-010: the Logs show the run that just ended, with its events", async () => {
    await open(page, "/logs");
    const runs = page.getByRole("navigation", { name: "Execuções" }).getByRole("link");
    const none = page.getByText("Nenhuma execução ainda.");
    await runs.first().or(none).first().waitFor();
    if (await none.isVisible()) return;
    await runs.first().click();
    await page.getByRole("grid", { name: "Eventos" }).or(page.getByText("Esta execução não registrou eventos.")).first().waitFor();
  });

  await journey.check("AC-013: Tailscale reads the client of this machine or offers to install it", async () => {
    await open(page, "/tailscale");
    await page.getByRole("region", { name: "Esta máquina" }).or(page.getByText(/Tailscale não está instalado/)).first().waitFor();
  });

  await journey.check("AC-016: the Machine follows the live reading and About shows the binary", async () => {
    // The Machine is five views since spec 0046: the readings of the moment are the strip of the Summary.
    await open(page, "/machine");
    await page.getByRole("region", { name: "Resumo de Máquina" }).getByText(/\d+%/).first().waitFor();
    for (const view of ["/machine", "/machine/cpu", "/machine/processes"]) {
      await open(page, view);
      if (view === "/machine/cpu") await page.getByRole("region", { name: "Núcleos" }).getByRole("meter").first().waitFor();
      if (view === "/machine/processes") await page.getByRole("grid", { name: "Processos" }).waitFor();
      const text = await page.locator("main").innerText();
      expect(!text.includes("NaN") && !text.includes("undefined"), `a broken figure in ${view}`);
    }
    await open(page, "/about");
    const binary = page.getByRole("region", { name: "Binário" });
    await binary.getByText(/^2\.\d+\.\d+/).waitFor();
    await page.getByRole("region", { name: "Padrões" }).waitFor();
  });

  await journey.check("AC-021: an edition without QEMU answers with the missing-module page", async () => {
    await open(page, "/qemu");
    await page.getByRole("heading", { level: 1, name: "Este módulo não existe nesta edição" }).waitFor();
  });

  await journey.check("AC-022 and AC-023: Docker lists the real collections and stopping a container stays at the plan", async () => {
    await open(page, "/docker");
    const empty = page.getByText("Docker não encontrado nesta máquina.");
    // Each collection is a view of Docker in the sidebar since spec 0046.
    const tabs = page.locator("aside [data-sub='docker']");
    await tabs.or(empty).first().waitFor();
    if (await empty.isVisible()) return;
    for (const tab of ["Serviços", "Redes", "Volumes", "Imagens", "Contêineres"]) {
      await tabs.getByRole("link", { name: tab }).click();
      await page.getByRole("grid", { name: tab }).or(page.getByText("Nada nesta coleção.")).first().waitFor();
    }
    const grid = page.getByRole("grid", { name: "Contêineres" });
    if (!(await grid.isVisible())) return;
    const running = grid.locator("tr[data-row]").filter({ hasText: "running" }).first();
    if ((await running.count()) === 0) return;
    await running.getByRole("button", { name: /^Ações de / }).click();
    await page.getByRole("menuitem", { name: "Parar" }).click();
    const dialog = page.getByRole("dialog", { name: /^Parar / });
    await dialog.getByRole("button", { name: "Confirmar" }).waitFor();
    expect((await dialog.getByLabel("Comando equivalente").innerText()).includes("docker container stop"), "the plan does not show the docker command");
    await dialog.getByRole("button", { name: "Cancelar" }).click();
    const sent = posts.filter((post) => post.body?.command?.[0] === "docker");
    expect(sent.length === 1 && sent[0]!.body.dry_run === true && sent[0]!.status === 201, `docker requests: ${JSON.stringify(sent.map((post) => [post.status, post.body]))}`);
  });

  await journey.check("no confirmed run other than doctor --fix left the browser", async () => {
    const confirmed = posts.filter((post) => post.body?.confirm).map((post) => post.body.command.join(" "));
    expect(confirmed.every((command) => command === "doctor"), `confirmed: ${confirmed.join(", ")}`);
    expect(failures.length === 0, failures.join("; "));
  });
  await context.close();
}
