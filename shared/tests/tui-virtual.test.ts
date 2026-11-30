/** Testa o fluxo de instâncias pelo teclado e mouse sem operar o sistema hospedeiro. */
import "../../desktop/src/edition.ts";
import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withEdition } from "../core/app/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import { resultText } from "../tui/virtual-details.ts";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import type { Screen } from "../core/tui/screen.ts";
import { mountTui } from "../core/tui/index.ts";
import { availableScreens, screens } from "../core/tui/screens/index.ts";
import { themes } from "../core/tui/theme.ts";
import { createVirtualScreen } from "../tui/virtual.ts";
import { preview, virtualActions, virtualRequest, type Provider } from "../tui/virtual-actions.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });
async function fixture(provider: Provider, run: NonNullable<Parameters<typeof createVirtualScreen>[1]>, width = 100, height = 30, en = false) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-vm-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  const screen = createVirtualScreen(provider, run);
  const registry = screens as Screen[];
  registry.push(screen);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: screen.id }, en ? themes.day : themes.night);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    registry.splice(registry.indexOf(screen), 1);
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key]; else process.env[key] = before[i];
    });
    rmSync(dir, { recursive: true, force: true });
  });
  const frame = () => ui.captureCharFrame();
  const draw = async () => { await Bun.sleep(1); await ui.renderOnce(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y === -1) throw Error(text + "\n" + frame());
    await ui.mockMouse.click(lines[y]!.indexOf(text), y);
    await draw();
  };
  const key = async (name: string) => { ui.mockInput.pressKey(name); await draw(); };
  await draw();
  return { ui, frame, draw, click, key };
}

const data = { items: [{ name: "Debian-A", state: "running" }, { name: "Debian-B", state: "stopped" }] };
for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
  for (const provider of ["wsl", "qemu"] as const) {
    for (const en of [false, true]) test(`${provider} ${width}×${height} ${en ? "en" : "pt-BR"}`, async () => {
      const { frame } = await fixture(provider, async (_p, path) => path[1] === "list" ?
        { data, text: "" } : { data: {}, text: "Debian 13" }, width, height, en);
      expect(frame().split("\n")[0]).toContain("SetupVibe");
      expect(frame()).toContain("Debian-B");
      expect(frame()).toContain("Debian 13");
      expect(frame().split("\n")[height - 1]).toContain(en ? "quit" : "sair");
      expect(frame().split("\n")[height - 1]).toContain("?");
    });
  }
}

test("WSL mantém o alvo da seleção à confirmação e atualiza a lista depois da remoção", async () => {
  const calls: Array<[string, string[] | undefined, unknown]> = [];
  let removed = false;
  const { click, frame, key, ui } = await fixture("wsl", async (_p, path, args, options) => {
    calls.push([path.join(" "), args, options]);
    if (path[1] === "remove") removed = true;
    return { data: path[1] === "list" ? { items: data.items.filter((item) => !removed || item.name !== "Debian-B") } : {},
      text: path[1] === "status" ? "Detalhe de " + args?.[0] : "Concluído" };
  });
  await key("/");
  await ui.mockInput.typeText("Debian-B");
  await key("RETURN");
  expect(frame()).toContain("1/2");
  await key("TAB");
  await click("Remover instância");
  expect(frame()).toContain("apaga");
  expect(frame()).toContain("--confirm Debian-B");
  await key("ESCAPE");
  expect(calls.some(([name]) => name === "distro remove")).toBe(false);
  await click("Remover instância");
  await click("[s] Confirmar");
  expect(calls.filter(([name]) => name === "distro remove")).toEqual([["distro remove", ["Debian-B"], { confirm: "Debian-B" }]]);
  expect(calls.at(-1)?.[0]).toBe("distro list");
  expect(frame()).toContain("Concluído");
});

test("VM aceita parâmetros editáveis e só executa depois de confirmar", async () => {
  const calls: unknown[] = [];
  const { ui, click, frame, key } = await fixture("qemu", async (_p, path, args, options) => {
    if (path[1] === "create") calls.push({ args, options });
    return { data: { items: [] }, text: "VM criada" };
  });
  await key("TAB");
  await click("Criar VM");
  await ui.mockInput.typeText("dev-QE1");
  for (let i = 0; i < 5; i++) await key("RETURN");
  expect(frame()).toContain("dev-QE1");
  expect(calls).toHaveLength(0);
  await key("s");
  expect(calls).toEqual([{ args: ["dev-QE1"], options: { iso: "debian", cpus: "2", memory: "4G", disk: "30G" } }]);
});

test("permissão, progresso, execução parcial e recarga continuam visíveis", async () => {
  const deferred = Promise.withResolvers<void>();
  const { frame, key, click, draw } = await fixture("qemu", async (_p, path) => {
    if (path[1] === "list") throw new AppError(ExitCode.PERMISSION, "KVM");
    await deferred.promise;
    throw new AppError(ExitCode.PARTIAL, "Preparação incompleta");
  });
  expect(frame()).toContain("Permissão");
  expect(frame()).toContain("KVM");
  await key("TAB");
  await click("Preparar host");
  await key("s");
  expect(frame()).toContain("… Preparar host");
  deferred.resolve();
  await draw();
  expect(frame()).toContain("Execução parcial");
});

test("modelo distingue remoção de disco e mantém caminhos como argumentos individuais", () => {
  const remove = virtualActions("qemu", "dev").filter(({ path }) => path[1] === "remove");
  expect(remove.map((action) => virtualRequest(action, []).options)).toEqual([{ confirm: "dev" }, { confirm: "dev", "delete-disk": true }]);
  const restore = virtualActions("wsl").find(({ path }) => path[1] === "import")!;
  const args = ["Debian B", "D:\\backup antigo.tar", "D:\\dados da VM"];
  expect(virtualRequest(restore, args)).toEqual({ path: ["distro", "import"], args: args.slice(0, 2), options: { dir: args[2]! } });
  expect(preview("wsl", restore, args)).toContain('"Debian B"');
});

test("registro oferece a tela por edição e compartilha o gerenciador WSL", () => {
  const windows = withEdition("windows", availableScreens);
  expect(windows[7]?.id).toBe("wsl");
  expect(withEdition("wsl", availableScreens)[7]).toBe(windows[7]);
  expect(withEdition("omarchy", availableScreens)[7]?.id).toBe("qemu");
  for (const id of ["macos", "remote", "desktop"] as const) expect(withEdition(id, availableScreens)).toHaveLength(7);
});

test("uma resposta de status atrasada não substitui o detalhe selecionado", async () => {
  const first = Promise.withResolvers<void>();
  const { click, draw, frame } = await fixture("wsl", async (_provider, path, args) => {
    if (path[1] === "list") return { data, text: "" };
    if (args?.[0] === "Debian-A") await first.promise;
    return { data: {}, text: "Detalhes de " + args?.[0] };
  });
  await click("Debian-B");
  first.resolve();
  await draw();
  expect(frame()).toContain("Detalhes de Debian-B");
  expect(frame()).not.toContain("Detalhes de Debian-A");
});

test("estado e diagnóstico apresentam dados de mídia, KVM e usuário recebido do host", () => {
  expect(resultText("qemu", { data: { kvm: false, missing: ["qemu-img"] }, text: "" })).toContain("/dev/kvm");
  expect(resultText("wsl", { data: { state: "stopped", name: "Debian", defaultUid: 1000 }, text: "" })).toContain("UID 1000");
  expect(resultText("qemu", { data: { items: [{ name: "debian-13", bytes: 2 ** 30 }] }, text: "" })).toContain("1024 MiB");
});

for (const provider of ["qemu", "wsl"] as const) {
  for (const [width, height] of [[80, 24], [100, 30]] as const) {
    test(`quadro de referência · ${provider} · ${width}×${height}`, async () => {
      const vm = { name: "Debian-A", state: "running", phase: "disk-boot", cpus: 2, memoryMiB: 4096,
        iso: "debian-13-netinst", attached: false, diskGiB: 30, disk: "/vm/dev/disk.qcow2", pid: 3721, port: 2222 };
      const distro = { name: "Debian-A", state: "running", defaultUser: "dev", distro: "Debian 13", version: 2, remote: "2.0", init: "systemd" };
      const { frame } = await fixture(provider, async (_provider, path) => ({
        data: path[1] === "list" ? data : provider === "qemu" ? vm : distro, text: "",
      }), width, height);
      // Cabeçalho e status contêm relógio, hostname e SO reais. O quadro fixa os painéis.
      const panels = frame().split("\n").slice(5, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/${provider}-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_VM_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    });
  }
}
