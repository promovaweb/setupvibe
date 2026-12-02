/** Processo Bun isolado para dirigir uma edição e salvar os quadros intermediários. */
import { spyOn } from "bun:test";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { createTestRenderer } from "@opentui/core/testing";
import { isEdition, edition } from "../shared/core/app/edition.ts";
import type { Inventory } from "../shared/inventory.ts";
import { prepareMachine } from "./screenshot-fixtures.ts";
import { cliFrame, terminalSvg } from "./screenshot-svg.ts";

const [choice, folder] = process.argv.slice(2);
if (!isEdition(choice) || !folder) throw new Error("Informe a edição e a pasta temporária.");
const id = choice;
const dir = folder;
const data = await prepareMachine(id, dir);
const { readState, writeState } = await import("../shared/state/store.ts");
const { manifest } = await import("../shared/core/app/manifest.ts");
const { mountTui } = await import("../shared/core/tui/index.ts");
const { runCli } = await import("../shared/core/cli/index.ts");
const { autoPlan } = await import("../shared/auto/plan.ts");
const { resolveAnswers } = await import("../shared/auto/answers.ts");
const { selectItems } = await import("../shared/auto/selection.ts");
const editionName = id[0]!.toUpperCase() + id.slice(1);
const entries: { file: string; edition: string; screen: string; cols: number; rows: number; version: string }[] = [];
const inventory = edition().inventory as Inventory;
const filename = (slug: string) => id + "-" + slug;

async function capture(cols: number, rows: number) {
  const setup = await createTestRenderer({ width: cols, height: rows });
  const closed = mountTui(setup.renderer, { initialTab: cols === 80 ? "logs" : "overview" });
  async function render() {
    await setup.renderOnce();
    await setup.renderOnce();
  }
  async function key(key: string) {
    if (key === "enter") setup.mockInput.pressEnter();
    else if (key === "escape") { setup.mockInput.pressEscape(); await Bun.sleep(60); }
    else setup.mockInput.pressKey(key);
    await render();
  }
  function save(slug: string, title: string, required: string) {
    const text = setup.captureCharFrame();
    if (!text.includes(required)) throw new Error(`Quadro ${id}/${slug} sem "${required}":\n${text}`);
    writeFileSync(join(dir, filename(slug) + ".svg"), terminalSvg(setup.captureSpans(), `SetupVibe ${editionName} · ${title} · ${cols}×${rows}`));
    entries.push({ file: filename(slug) + ".png", edition: id, screen: title, cols, rows, version: manifest.version });
  }
  try {
    await render();
    if (cols === 80) { save("80x24", "Logs", "09:00"); return; }
    save("inicio", "Início", "oficina-" + id);
    await key("1");
    const categories = inventory.categories.filter(c => inventory.items.some(item => item.category === c.id));
    let categoryIndex = 0;
    async function category(name: string) {
      const target = categories.findIndex(c => c.id === name);
      if (target < 0) throw new Error("Categoria ausente: " + name);
      while (categoryIndex !== target) {
        await key("l");
        categoryIndex = (categoryIndex + 1) % categories.length;
      }
    }
    await category("shell");
    save("shell", "Ferramentas de shell", "Shell");
    if (id === "desktop" || id === "server") {
      await category("security");
      save("seguranca", "Ferramentas de segurança", "Segurança");
    }
    await category("languages");
    await key("s");
    await key(" ");

    save("inventario", "Inventário", "marcado");
    await key("?");
    save("ajuda", "Ajuda do Inventário", "Teclas");
    await key("?");
    // A TUI recebe o mesmo envelope e acompanha o mesmo formato de log do CLI.
    // Só o subprocesso é substituído. Nenhuma instalação é iniciada.
    let finish: (() => void) | undefined;
    const log = join(data, "logs", "2026-06-15T10-15-00-000Z-install.log");
    let stepIds: string[] = [];
    let installed: string[] = [];
    const event = (item: string) => JSON.stringify({ time: "2026-06-15T10:15:01Z", item, action: "install", status: "ok" });
    const spawn = spyOn(Bun, "spawn").mockImplementation(((argv: string[]) => {
      const pos = argv.indexOf("install");
      if (pos < 0 || !argv.includes("--json")) throw new Error("Subprocesso inesperado: " + argv.join(" "));
      const selected = argv.slice(pos + 1).filter(s => !s.startsWith("--"));
      const system = id === "omarchy" ? "omarchy" : "debian";
      const headless = id === "server" || id === "remote";
      const { steps } = autoPlan({ edition: id, inventory, system, arch: "x64", variant: headless ? "remote-headless" : "local",
        user: "ana", userHasKey: true, home: "/home/ana", initDone: true, memoryGb: 8, shell: false, createdNopasswd: false,
        answers: resolveAnswers({}, {}), selection: selectItems({ inventory, system, headless, ids: selected }) });
      stepIds = steps.map(step => step.id);
      installed = selected;
      const preview = argv.includes("--dry-run");
      const exited = preview ? Promise.resolve(0) : new Promise<number>(resolve => { finish = () => resolve(0); });
      if (!preview) writeFileSync(log, event(stepIds[0]!) + "\n");
      return { stdout: new Response(JSON.stringify({ data: { steps: steps.map(({ id, description }) => ({ id, description })) } })).body, exited };
    }) as typeof Bun.spawn);
    try {
      await key("i");
      save("plano", "Plano de instalação", "de novo");
      await key("i");
      await Bun.sleep(550);
      await render();
      save("progresso", "Instalação em andamento", "executando");
      writeFileSync(log, stepIds.map(event).join("\n") + "\n");
      if (!finish) throw new Error("A TUI não confirmou o plano.");
      const previous = readState<{ items: { id: string; version: string }[] }>("selection.json", { items: [] });
      const added = inventory.items.filter(item => installed.includes(item.id)).map(({ id, version }) => ({ id, version }));
      writeState("selection.json", { items: [...previous.items.filter(item => !installed.includes(item.id)), ...added] });
      finish();
      await render();
      save("resultado", "Resultado da instalação", "concluído");
    } finally { spawn.mockRestore(); }
    await key("2");
    save("usuarios", "Usuários", "deploy");
    await key("enter");
    save("ficha", "Detalhes da conta", "/home/ana");
    await key("escape");
    await key("n");
    save("criar-usuario", "Criar usuário", "Criar usuário");
    await key("escape");
    for (const [k, slug, title, marker] of [
      ["3", "doctor", "Doctor", "shell"], ["4", "logs", "Logs", "install"], ["5", "tailscale", "Tailscale", "100.64.0."],
      ["6", "maquina", "Máquina", "oficina-"], ["7", "sobre", "Sobre", "/usr/local/bin/setupvibe"],
    ] as const) {
      await key(k);
      save(slug, title, marker);
    }
  } finally {
    setup.renderer.destroy();
    await closed;
  }
}

await capture(130, 40);
if (id === "desktop") await capture(80, 24);
const commands = [["help", "--help"], ["list", "list"], ["doctor", "doctor"], ["user-list", "user list"]];
if (id === "desktop") commands.push(["shell", "shell --help"], ["config", "config get tui.theme"]);
if (id === "desktop" || id === "server") commands.push(["security", "security apply --help"]);
if (id === "server") commands.push(["swarm", "swarm token --help"]);
for (const [slug, command] of commands) {
  let output = "";
  const write = spyOn(process.stdout, "write").mockImplementation(chunk => { output += String(chunk); return true; });
  let code: number;
  try { code = await runCli(command!.split(" ")); } finally { write.mockRestore(); }
  if (code || !output.trim()) throw new Error(`CLI ${id} ${command} terminou com código ${code}.`);
  writeFileSync(join(dir, "cli-" + filename(slug!) + ".svg"), cliFrame(`setupvibe ${id} ${command}`, output));
}
writeFileSync(join(dir, "frames.json"), JSON.stringify(entries));
