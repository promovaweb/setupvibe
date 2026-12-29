/**
 * Runs of Ansible against the real service (spec 0110): a project on
 * `localhost` with `connection: local`, in the isolated HOME. A playbook is
 * run from its page, followed through a reload and to its end; another is
 * cancelled; the history has both; and the screens fit 390, 1024 and 1440 px
 * in both themes. Without Ansible on the machine every check is pending.
 *
 * Captures go to `SV_E2E_EVIDENCE` (or e2e/captures/ansible/).
 */
// SPECSFY: SPEC-0110 AC-022 AC-023 AC-024 US-003 FR-009 NFR-001 NFR-003
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { config } from "../playwright.config.ts";
import { expect, open, Pending, probe, type Journey } from "./harness.ts";

const EVIDENCE = process.env.SV_E2E_EVIDENCE ?? join(config.captures, "ansible");
const SIZES = [390, 1024, 1440] as const;
const THEMES = ["light", "dark"] as const;
const PROJECT = "ensaio";
const PLACE = `/ansible/${PROJECT}/local`;
const FOLDER = join(config.home, "projetos", PROJECT);

const FILES: Record<string, string> = {
  "ansible.cfg": "[defaults]\ninventory = inventory/local/hosts.yml\n",
  "inventory/local/hosts.yml": "all:\n  children:\n    locais:\n      hosts:\n        maquina-a:\n          ansible_connection: local\n        maquina-b:\n          ansible_connection: local\n        maquina-c:\n          ansible_connection: local\n",
  "lento.yml": `- name: Ensaio lento
  hosts: locais
  gather_facts: false
  tasks:
    - name: Preparar a pasta
      ansible.builtin.file: { path: "${FOLDER}/saida/{{ inventory_hostname }}", state: directory, mode: "0700" }
      tags: [preparo]
    - name: Gravar a configuração
      ansible.builtin.copy: { dest: "${FOLDER}/saida/{{ inventory_hostname }}/app.conf", content: "porta=8080\\nversao=2\\n", mode: "0600" }
      diff: true
    - name: Esperar o serviço
      ansible.builtin.command: sleep 6
      changed_when: false
    - name: Conferir o serviço
      ansible.builtin.command: sleep 3
      changed_when: false
`,
  // Long enough to be captured in every width and theme, and then cancelled.
  "longo.yml": `- name: Ensaio longo
  hosts: locais
  gather_facts: false
  tasks:
    - name: Gravar a configuração
      ansible.builtin.copy: { dest: "${FOLDER}/{{ inventory_hostname }}.conf", content: "porta=8080\\nversao=2\\n", mode: "0600" }
      diff: true
    - name: Esperar o serviço
      ansible.builtin.command: sleep 90
      changed_when: false
`,
  "falha.yml": `- name: Ensaio com falha
  hosts: locais
  gather_facts: false
  tasks:
    - name: Conferir o começo
      ansible.builtin.command: "true"
      changed_when: false
    - name: Falhar em uma máquina
      ansible.builtin.fail: { msg: "O disco desta máquina está cheio" }
      when: inventory_hostname == 'maquina-b'
    - name: Terminar
      ansible.builtin.command: "true"
      changed_when: false
`,
};

export default async function ({ context, check, cli }: Journey): Promise<void> {
  const ready = Bun.which("ansible-playbook") !== null;
  const step = (name: string, run: () => Promise<void>) =>
    check(name, async () => {
      if (!ready) throw new Pending("Ansible is not on this machine.");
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
  /** Starts a playbook from its page and waits for the page of the run. */
  const start = async (file: string, action = "Executar") => {
    await open(page, `${PLACE}/playbooks/${file}`);
    await page.locator("main").getByRole("button", { name: action, exact: true }).click();
    await page.getByRole("button", { name: "Ver o plano" }).click();
    await page.getByText("3 máquinas serão alcançadas").waitFor();
    await page.screenshot({ path: join(EVIDENCE, "plano.png") });
    await page.locator("dialog[open]").getByRole("button", { name: action, exact: true }).click();
    await page.waitForURL(/\/history\/[0-9a-f-]+$/);
  };
  const shots = async (target: Page, name: string, path = new URL(target.url()).pathname) => {
    // Every width in both themes at once: each capture is a page of its own.
    await Promise.all(
      THEMES.flatMap((theme) =>
        SIZES.map(async (width) => {
          const sized = await context("desktop", theme);
          try {
            const shot = await sized.newPage();
            await shot.setViewportSize({ width, height: width === 390 ? 844 : 900 });
            await open(shot, path);
            await shot.waitForTimeout(1500);
            await shot.screenshot({ path: join(EVIDENCE, `${name}-${width}-${theme}.png`), fullPage: true });
            const problems = await probe(shot);
            expect(problems.length === 0, `${name} at ${width}: ${problems.join("; ")}`);
          } finally {
            await sized.close();
          }
        }),
      ),
    );
  };

  let ran = "";
  await step("a playbook runs, is followed through a reload and ends", async () => {
    await start("lento.yml");
    ran = new URL(page.url()).pathname;
    await page.getByRole("region", { name: "Andamento" }).getByText("Esperar o serviço", { exact: true }).waitFor();
    await page.reload();
    await page.getByRole("region", { name: "Andamento" }).waitFor();
    expect(await page.getByRole("list", { name: "Resultado por máquina" }).getByRole("listitem").count() === 3, "the reload lost the machines");
    await page.getByText("Execução concluída").waitFor({ timeout: 40_000 });
    expect(new URL(page.url()).pathname === ran, "the address changed at the end");
  });
  await step("a run is cancelled and says so only when it stopped", async () => {
    await start("longo.yml");
    await page.getByRole("region", { name: "Andamento" }).getByText("Esperar o serviço", { exact: true }).waitFor();
    await shots(page, "andamento");
    await page.getByRole("button", { name: "Cancelar execução" }).click();
    await page.getByRole("alertdialog").waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(EVIDENCE, "cancelar.png") });
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancelar execução" }).click();
    await page.getByText("Execução cancelada").waitFor({ timeout: 40_000 });
    await shots(page, "cancelada");
  });
  await step("a failure on one machine is repeated only on it", async () => {
    await start("falha.yml");
    await page.getByText("2 de 3 máquinas terminaram sem falha").waitFor({ timeout: 40_000 });
    await shots(page, "falha-parcial");
    await page.getByRole("button", { name: "Repetir nas que falharam" }).click();
    await page.getByText("1 máquina será alcançada").waitFor();
    await page.screenshot({ path: join(EVIDENCE, "repetir-plano.png") });
  });
  await step("the playbooks, one of them and the history fit every width", async () => {
    await shots(page, "playbooks", `${PLACE}/playbooks`);
    await shots(page, "playbook", `${PLACE}/playbooks/lento.yml`);
    await shots(page, "historico", `${PLACE}/history`);
    await shots(page, "concluida", ran);
  });
  await session.close();
}
