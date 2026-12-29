/**
 * The tools of Ansible against the real service (spec 0113): a project in the
 * isolated HOME asks for a role that is missing, has points to correct and
 * gains the playbook of a template, which is then opened. Nothing connects to
 * another machine; the installation downloads one small role by Git.
 * Every state is captured at 390, 1024 and 1440 px in both themes.
 *
 * Without Ansible every check is pending. Without ansible-lint the check
 * shows how to install it, and the correction is pending; `PATH` may point at
 * one in a folder of its own.
 *
 * Captures go to `SV_E2E_EVIDENCE` (or e2e/captures/ansible-tools/).
 */
// SPECSFY: SPEC-0113 AC-026 AC-027 AC-028 US-006
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { config } from "../playwright.config.ts";
import { expect, open, Pending, probe, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "ansible-tools");
const SIZES = [390, 1024, 1440] as const;
const THEMES = ["light", "dark"] as const;
const PROJECT = "ferramentas";
const PLACE = `/ansible/${PROJECT}/local`;
const FOLDER = join(config.home, "projetos", PROJECT);
const ROLE = "geerlingguy.pip";
/** The same role, from an address that answers. */
const ANSWERS = `roles:\n  - name: ${ROLE}\n    src: https://github.com/geerlingguy/ansible-role-pip\n    scm: git\n    version: 3.1.0\n`;
const CREATED = "playbooks/server-check.yml";

const FILES: Record<string, string> = {
  "ansible.cfg": "[defaults]\ninventory = inventory/local/hosts.yml\n",
  "inventory/local/hosts.yml": "all:\n  children:\n    web:\n      hosts:\n        maquina-a:\n          ansible_connection: local\n    banco:\n      hosts:\n        maquina-b:\n          ansible_connection: local\n",
  // An address where nothing answers: the first installation fails by the network.
  "requirements.yml": `roles:\n  - name: ${ROLE}\n    src: https://127.0.0.1:9/nada.tar.gz\n`,
  "site.yml": "- hosts: web\n  gather_facts: no\n  tasks:\n    - name: preparar a pasta\n      file: path=/tmp/ensaio state=directory mode=0700\n    - shell: echo pronto\n",
};

export default async function ({ context, check, cli }: Journey): Promise<void> {
  const ready = Bun.which("ansible-galaxy") !== null;
  const lint = Bun.which("ansible-lint") !== null;
  const step = (name: string, run: () => Promise<void>, needs = true) =>
    check(name, async () => {
      if (!ready) throw new Pending("Ansible is not on this machine.");
      if (!needs) throw new Pending("ansible-lint is not on this machine.");
      await run();
    });
  if (ready) {
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(join(FOLDER, file, ".."), { recursive: true });
      writeFileSync(join(FOLDER, file), text);
    }
    mkdirSync(EVIDENCE, { recursive: true });
    // The events come before the envelope, so the answer is not one JSON: the list says whether it worked.
    await cli("ansible", "project", "add", FOLDER, "--yes").catch(() => undefined);
    const { projects } = await cli("ansible", "project", "list");
    expect(projects.some((entry: { name: string }) => entry.name === PROJECT), "the project was not registered");
  }
  const session = await context("desktop", "light");
  const page = await session.newPage();
  const main = page.locator("main");
  const dialog = page.locator("dialog[open]");
  const button = (scope: typeof main, name: string) => scope.getByRole("button", { name, exact: true });

  /** The page as it is, in every width and theme, without losing what is open. */
  const shots = async (target: Page, name: string) => {
    const problems: string[] = [];
    const touch = await target.context().newCDPSession(target);
    for (const theme of THEMES) {
      await target.evaluate((value) => (document.documentElement.dataset.theme = value), theme);
      for (const width of SIZES) {
        await target.setViewportSize({ width, height: width === 390 ? 844 : 900 });
        // A phone is touched, so its controls have the size of a finger.
        const phone = width === 390;
        await touch.send("Emulation.setTouchEmulationEnabled", { enabled: phone, maxTouchPoints: phone ? 5 : 1 });
        await target.waitForTimeout(700);
        const open = await target.locator("dialog[open]").count();
        // The hidden twin of a switch is for forms only: it has no focus and no reader sees it.
        problems.push(...(await probe(target)).filter((problem) => !problem.includes('<input aria-hidden="true" tabindex="-1"')).map((problem) => `${name} at ${width}: ${problem}`));
        if (phone) problems.push(...(await small(target)).map((problem) => `${name}: ${problem}`));
        // Last: a capture of the whole page turns the touch off.
        await target.screenshot({ path: join(EVIDENCE, `${name}-${width}-${theme}.png`), fullPage: !open });
      }
    }
    await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    await touch.detach();
    await target.evaluate(() => (document.documentElement.dataset.theme = "light"));
    await target.setViewportSize({ width: 1440, height: 900 });
    expect(problems.length === 0, [...new Set(problems)].join("; "));
  };

  await step("Galaxy shows what is missing, installs it after the plan and lists it", async () => {
    await open(page, `${PLACE}/galaxy`);
    await page.getByText("Falta instalar").first().waitFor();
    await shots(page, "galaxy");
    await button(main, "Instalar o que o projeto pede").click();
    await dialog.getByRole("list", { name: "O que vai mudar" }).waitFor();
    await button(dialog, "Instalar").click();
    await dialog.getByText("A rede falhou").waitFor({ timeout: 60_000 });
    await shots(page, "galaxy-sem-rede");
    await button(dialog, "Fechar").click();
    writeFileSync(join(FOLDER, "requirements.yml"), ANSWERS);
    await button(main, "Ler de novo").click();
    await button(main, "Instalar o que o projeto pede").click();
    await dialog.getByText("3.1.0").first().waitFor();
    await shots(page, "galaxy-plano");
    expect(!existsSync(join(config.home, ".ansible/roles", ROLE)), "the plan already installed the role");
    await button(dialog, "Instalar").click();
    await dialog.getByText("Pronto: 1 item entrou").waitFor({ timeout: 60_000 });
    await shots(page, "galaxy-pronto");
    await button(dialog, "Fechar").click();
    await page.getByText("Falta instalar").waitFor({ state: "detached" });
    expect(existsSync(join(config.home, ".ansible/roles", ROLE)), "the role is not in the folder of roles");
    await main.getByRole("button", { name: `Ações de ${ROLE}` }).click();
    await page.getByRole("menuitem", { name: "Remover" }).click();
    await button(dialog, "Remover").waitFor();
    await shots(page, "galaxy-remover");
    await button(dialog, "Cancelar").click();
  });

  await step("the modules are searched and one opens with its options and the way back", async () => {
    await open(page, `${PLACE}/modules`);
    await main.getByRole("link", { name: "ansible.builtin.add_host" }).waitFor();
    await page.getByText("Ainda lendo as outras coleções").waitFor({ state: "detached", timeout: 60_000 });
    await shots(page, "modulos");
    await main.getByRole("searchbox").fill("authorized_key");
    await main.getByRole("link", { name: "ansible.posix.authorized_key" }).waitFor();
    expect(new URL(page.url()).search === "", "the search is in the address");
    await main.getByRole("link", { name: "ansible.posix.authorized_key" }).click();
    await main.getByRole("heading", { name: "Opções" }).waitFor();
    await shots(page, "modulo");
    await main.getByRole("link", { name: "Voltar" }).click();
    await main.getByRole("link", { name: "ansible.posix.authorized_key" }).waitFor();
    expect((await main.getByRole("searchbox").inputValue()) === "authorized_key", "the way back lost the search");
    await open(page, `${PLACE}/modules/colecao.ausente.modulo`);
    await page.getByText("A coleção colecao.ausente não está instalada").waitFor();
    await shots(page, "modulo-sem-colecao");
  });

  await step("the check says what it found or how to install ansible-lint", async () => {
    await open(page, `${PLACE}/lint`);
    await button(main, "Conferir").click();
    if (lint) await main.getByRole("region", { name: "site.yml", exact: true }).waitFor({ timeout: 60_000 });
    else await page.getByText("O ansible-lint não está instalado nesta máquina").waitFor();
    await shots(page, lint ? "conferencia" : "conferencia-sem-lint");
  });
  await step("the correction shows the difference and writes only after the confirmation", async () => {
    const file = join(FOLDER, "site.yml");
    await button(main, "Corrigir").click();
    await shots(page, "corrigir-regras");
    await button(dialog, "Ver o plano").click();
    await dialog.getByRole("region", { name: "Diferença em site.yml" }).waitFor({ timeout: 60_000 });
    expect(readFileSync(file, "utf8") === FILES["site.yml"], "the plan already wrote the file");
    await shots(page, "corrigir-plano");
    await button(dialog, "Corrigir").click();
    await dialog.getByText("Correção gravada").waitFor({ timeout: 60_000 });
    expect(readFileSync(file, "utf8").includes("ansible.builtin."), "the correction is not in the file");
    await button(dialog, "Fechar").click();
    await shots(page, "conferencia-depois");
  }, lint);

  await step("a template becomes a playbook, which opens at the end", async () => {
    await open(page, `${PLACE}/templates`);
    await main.getByRole("list", { name: "Modelos de playbook" }).waitFor();
    await shots(page, "modelos");
    await open(page, `${PLACE}/templates/vps-setup`);
    await main.getByLabel("Onde vai rodar").waitFor();
    await shots(page, "modelo-vps");
    await main.getByLabel("Onde vai rodar").selectOption("web");
    await main.locator("[name=admin_public_key]").fill("-----BEGIN OPENSSH PRIVATE KEY----- um-valor-de-ensaio");
    await button(main, "Ver o plano").click();
    await dialog.getByText("Um campo tem um segredo ou uma chave privada").waitFor();
    await shots(page, "modelo-segredo");
    expect(!(await page.content()).includes("um-valor-de-ensaio") || !(await dialog.textContent())?.includes("um-valor-de-ensaio"), "the refusal repeats the value");
    await button(dialog, "Voltar ao formulário").click();
    expect((await main.locator("[name=admin_public_key]").inputValue()) === "", "the private key is still in the field");
    await open(page, `${PLACE}/templates/team-access`);
    await button(main, "Adicionar pessoa").click();
    await shots(page, "modelo-equipe");
    await open(page, `${PLACE}/templates/server-check`);
    await main.getByLabel("Onde vai rodar").selectOption("web");
    await main.locator("[name=disk_warn_percent]").fill("70");
    await button(main, "Ver o plano").click();
    await dialog.getByRole("region", { name: `Diferença em ${CREATED}` }).waitFor();
    expect(!existsSync(join(FOLDER, CREATED)), "the plan already wrote the playbook");
    await shots(page, "modelo-plano");
    await button(dialog, "Criar playbook").click();
    await dialog.getByRole("link", { name: "Abrir o playbook" }).waitFor();
    await shots(page, "modelo-pronto");
    await dialog.getByRole("link", { name: "Abrir o playbook" }).click();
    await main.getByRole("list", { name: "Tarefas em ordem" }).waitFor();
    expect(new URL(page.url()).pathname === `${PLACE}/playbooks/${encodeURIComponent(CREATED)}`, "another playbook was opened");
    await shots(page, "playbook-criado");
  });
  await session.close();
}

/** Controls of the page or of the open dialog that a finger would miss on a phone: under 44 px. The row of a switch is what is touched, not the switch. */
function small(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    if (!matchMedia("(pointer: coarse)").matches) return ["the phone of this capture has no touch"];
    const scope = document.querySelector("dialog[open]") ?? document.querySelector("main")!;
    return [...scope.querySelectorAll("button, select, input:not([type=hidden])")].flatMap((control) => {
      const { width, height } = control.getBoundingClientRect();
      return width && height && height < 43.5 && control.getAttribute("role") !== "switch" ? [`${control.tagName} "${(control.getAttribute("aria-label") ?? control.textContent ?? "").slice(0, 40)}" has ${Math.round(height)}px`] : [];
    });
  });
}
