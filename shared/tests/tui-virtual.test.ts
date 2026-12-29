/** `wsl` and `qemu` screens: list, actions, plan from --dry-run, confirmation, progress and result, without a real host. */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import type { Options, Result } from "../core/cli/registry.ts";
import { VIRTUAL_ACTIONS } from "../commands/virtualization.ts";
import { AppError } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import { selectEdition, withEdition, type EditionId } from "../core/app/edition.ts";
import { createTuiCommand } from "../core/cli/commands/tui.ts";
import { HOME_VARIABLE } from "../core/config/paths.ts";
import { SETTINGS_SCHEMA } from "../core/config/settings.ts";
import type { Screen } from "../core/tui/screen.ts";
import { mountTui } from "../core/tui/index.ts";
import { availableScreens, screens } from "../core/tui/screens/index.ts";
import { themes, type Theme } from "../core/tui/theme.ts";
import { bentoFor, moveInBento } from "../tui/home.ts";
import { resetTuiLanguage } from "../tui/i18n.ts";
import { createVirtualScreen, type VirtualExecute } from "../tui/virtual.ts";
import { commandLine, virtualActions, virtualRequest, type Provider } from "../tui/virtual-actions.ts";
import { detailText, planSteps, resultDetail } from "../tui/virtual-details.ts";
import { readFrame } from "./tui-frame.ts";

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

/** Isolated home and language, restored after the test. */
function environment(en: boolean) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-vm-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  resetTuiLanguage();
  cleanup.push(() => {
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key]; else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(dir, { recursive: true, force: true });
  });
}

async function fixture(provider: Provider, run: VirtualExecute, width = 100, height = 30, en = false, theme?: Theme) {
  environment(en);
  const screen = createVirtualScreen(provider, run);
  // The test screen joins the shared modules, so it opens in the Linux edition too.
  const registry = screens as Screen[];
  registry.push(screen);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: screen.id }, theme ?? (en ? themes.day : themes.night));
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    registry.splice(registry.indexOf(screen), 1);
  });
  const frame = () => readFrame(ui);
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await ui.renderOnce(); } };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y === -1) throw Error(text + "\n" + frame());
    await ui.mockMouse.click(lines[y]!.indexOf(text), y);
    await draw();
  };
  // A lone Escape is told apart from an escape sequence after a short wait of the input parser.
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  await draw();
  return { ui, frame, draw, click, key };
}

const data = { items: [{ name: "Debian-A", state: "running", version: 2 }, { name: "Debian-B", state: "stopped", version: 2 }] };
const plan = (action: string, target: string | undefined, steps: string[]) => ({ dryRun: true, provider: "wsl", action, target, steps: steps.map((description, i) => ({ id: "s" + i, description })) });

for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
  for (const provider of ["wsl", "qemu"] as const) {
    for (const en of [false, true]) test(`${provider} ${width}×${height} ${en ? "en" : "pt-BR"} fits with header, list, detail and key bar`, async () => {
      const { frame } = await fixture(provider, async (_p, path) => path[1] === "list" ?
        { data, text: "" } : { data: {}, text: "Debian 13" }, width, height, en);
      const lines = frame().split("\n");
      expect(lines[0]).toContain("SetupVibe");
      expect(frame()).toContain("Debian-B");
      expect(frame()).toContain("Debian 13");
      expect(frame()).toContain(en ? "stopped" : "parada");
      expect(lines[height - 1]).toContain(en ? "quit" : "sair");
      expect(lines[height - 1]).toContain("?");
    });
  }
}

for (const [width, height] of [[80, 24], [200, 60]] as const) {
  test(`terminal palette · ${width}×${height}: plan and result keep their colors from the theme tokens`, async () => {
    const { frame, key, click } = await fixture("qemu", async (_p, path, args, options) => {
      if (path[1] === "list") return { data: { items: [{ name: "dev", state: "stopped" }] }, text: "" };
      if (options?.["dry-run"]) return { data: plan("vm start", args?.[0], ["Start QEMU for dev"]), text: "" };
      return { data: { name: "dev", state: "running" }, text: "" };
    }, width, height, false, themes.terminal);
    await key("TAB");
    await click("Iniciar VM");
    expect(frame()).toContain("Start QEMU for dev");
    await key("s");
    expect(frame()).toContain("✓ Iniciar VM");
    expect(frame().split("\n")[height - 1]).toContain("sair");
  });
}

test("WSL keeps the selected target up to the confirmation, shows the real --dry-run plan and reloads after removing", async () => {
  const calls: Array<[string, string[] | undefined, Options | undefined]> = [];
  let removed = false;
  const { click, frame, key, ui } = await fixture("wsl", async (_p, path, args, options) => {
    calls.push([path.join(" "), args, options]);
    if (path[1] === "remove" && options?.["dry-run"]) return { data: plan("distro remove", args?.[0], ["Unregister " + args?.[0] + " and erase its disk"]), text: "" };
    if (path[1] === "remove") removed = true;
    return { data: path[1] === "list" ? { items: data.items.filter((item) => !removed || item.name !== "Debian-B") } : path[1] === "remove" ? { name: args?.[0], removed: true } : {},
      text: path[1] === "status" ? "Detalhe de " + args?.[0] : "Concluído" };
  });
  await key("/");
  await ui.mockInput.typeText("Debian-B");
  await key("RETURN");
  expect(frame()).toContain("1/2");
  expect(frame()).toContain("/Debian-B");
  await key("TAB");
  await click("Remover distro");
  expect(frame()).toContain("Plano");
  expect(frame()).toContain("Unregister Debian-B and erase its disk");
  expect(frame()).toContain("apaga");
  expect(frame()).toContain("--confirm");
  expect(calls.filter(([name]) => name === "distro remove")).toEqual([["distro remove", ["Debian-B"], { confirm: "Debian-B", "dry-run": true }]]);
  await key("ESCAPE");
  expect(frame()).toContain("Ação cancelada");
  expect(calls.filter(([name, , options]) => name === "distro remove" && !options?.["dry-run"])).toHaveLength(0);
  // The cancelled action stays selected: Enter opens its plan again.
  await key("RETURN");
  await click("[s] Confirmar");
  expect(calls.filter(([name, , options]) => name === "distro remove" && !options?.["dry-run"])).toEqual([["distro remove", ["Debian-B"], { confirm: "Debian-B" }]]);
  expect(calls.at(-1)?.[0]).toBe("distro list");
  expect(frame()).toContain("Resultado");
  expect(frame()).toContain("✓ Remover distro");
  expect(frame()).toContain("Debian-B");
});

// SPECSFY: SPEC-0023 AC-011 US-004 FR-004
test("VM takes editable parameters, shows the preview and runs only after the confirmation", async () => {
  const calls: unknown[] = [];
  const { ui, frame, key } = await fixture("qemu", async (_p, path, args, options) => {
    if (path[1] === "create" && options?.["dry-run"]) return { data: plan("vm create", args?.[0], ["Create disk.qcow2 of 30G for " + args?.[0]]), text: "" };
    if (path[1] === "create") calls.push({ args, options });
    return { data: { items: [] }, text: "VM criada" };
  });
  expect(frame()).toContain("Nenhuma VM criada");
  await key("TAB");
  const index = virtualActions("qemu").findIndex((action) => action.id === "create");
  for (let i = 0; i < index; i++) await key("ARROW_DOWN");
  await key("RETURN");
  expect(frame()).toContain("Campo 1 de 5");
  await ui.mockInput.typeText("dev-QE1");
  for (let i = 0; i < 5; i++) await key("RETURN");
  expect(frame()).toContain("Create disk.qcow2 of 30G for dev-QE1");
  expect(frame()).toContain("dev-QE1");
  expect(calls).toHaveLength(0);
  await key("s");
  expect(calls).toEqual([{ args: ["dev-QE1"], options: { iso: "debian", cpus: "2", memory: "4G", disk: "30G" } }]);
});

test("a refused preview shows the reason and the confirmation key runs nothing", async () => {
  const calls: string[] = [];
  const { click, frame, key } = await fixture("wsl", async (_p, path, _args, options) => {
    if (path[1] === "list") return { data, text: "" };
    if (path[1] === "status" || path[0] === "doctor") return { data: {}, text: "" };
    calls.push(path.join(" ") + (options?.["dry-run"] ? " --dry-run" : ""));
    throw new AppError(ExitCode.LOCKED, "Another SetupVibe virtualization operation is running.");
  });
  await key("TAB");
  await click("Remover distro");
  expect(frame()).toContain("A prévia recusou a ação");
  expect(frame()).toContain("Outra operação em andamento");
  expect(frame()).not.toContain("[s] Confirmar");
  await key("s");
  expect(calls).toEqual(["distro remove --dry-run"]);
});

test("permission, progress, partial run and reload stay visible", async () => {
  const deferred = Promise.withResolvers<void>();
  const { frame, key, click, draw } = await fixture("qemu", async (_p, path, _args, options) => {
    if (path[1] === "list") throw new AppError(ExitCode.PERMISSION, "KVM");
    if (path[0] === "doctor") return { data: { kvm: false, ready: false }, text: "" };
    if (options?.["dry-run"]) return { data: plan("init", null as never, ["Install qemu-full"]), text: "" };
    await deferred.promise;
    throw new AppError(ExitCode.PARTIAL, "Preparação incompleta");
  });
  expect(frame()).toContain("Permissão insuficiente");
  expect(frame()).toContain("KVM");
  expect(frame()).toContain("/dev/kvm");
  await key("TAB");
  await click("Preparar host");
  expect(frame()).toContain("Install qemu-full");
  await key("s");
  expect(frame()).toContain("Em andamento");
  expect(frame()).toContain("… Preparar host");
  deferred.resolve();
  await draw();
  expect(frame()).toContain("Execução parcial");
  expect(frame()).toContain("✗ Preparar host");
});

test("reads run at once and a shell suspends the TUI without a plan", async () => {
  const calls: Array<[string, boolean | undefined]> = [];
  const { frame, key, click } = await fixture("wsl", async (_p, path, _args, _options, context) => {
    calls.push([path.join(" "), context?.interactive]);
    if (path[1] === "list" && !_options?.available) return { data, text: "" };
    if (path[1] === "list") return { data: { items: [{ name: "Debian", description: "Debian GNU/Linux" }], source: "online" }, text: "" };
    return { data: {}, text: "" };
  });
  await key("TAB");
  await click("Listar imagens online");
  expect(frame()).toContain("Debian GNU/Linux");
  expect(frame()).toContain("Resultado");
  await key("RETURN");
  await key("TAB");
  // A shell goes straight to the terminal: no plan, the TUI suspends while it runs.
  await click("Abrir shell");
  expect(frame()).not.toContain("Plano");
  // The test renderer cannot hand the terminal over, so the attempt ends in the result panel.
  expect(frame()).toContain("Resultado · Abrir shell");
});

test("the model separates the disk removal and keeps paths as single arguments", () => {
  const remove = virtualActions("qemu", "dev").filter(({ path }) => path[1] === "remove");
  expect(remove.map((action) => virtualRequest(action, []).options)).toEqual([{ confirm: "dev" }, { confirm: "dev", "delete-disk": true }]);
  const restore = virtualActions("wsl").find(({ path }) => path[1] === "import")!;
  const args = ["Debian B", "D:\\backup antigo.tar", "D:\\dados da VM"];
  expect(virtualRequest(restore, args)).toEqual({ path: ["distro", "import"], args: args.slice(0, 2), options: { dir: args[2]! } });
  expect(commandLine("wsl", restore, args)).toContain('"Debian B"');
  expect(commandLine("qemu", remove[1]!, [], true)).toBe("setupvibe omarchy qemu vm remove dev --confirm dev --delete-disk --dry-run");
});

test("every action of the screens exists in VIRTUAL_ACTIONS and carries its flags", () => {
  for (const provider of ["wsl", "qemu"] as const) {
    for (const action of virtualActions(provider, "x")) {
      const spec = VIRTUAL_ACTIONS[provider][action.path.join(" ")];
      expect(spec, action.path.join(" ")).toBeDefined();
      expect(action.dryRun).toBe(spec!.dryRun === true);
      expect(action.interactive).toBe(spec!.tty === true);
      // A write never skips the plan; a read never asks for confirmation.
      expect(action.readOnly).toBe(!spec!.tty && !spec!.exitCodes.includes(ExitCode.LOCKED));
      for (const key of spec!.required ?? []) {
        const request = virtualRequest(action, (action.fields ?? []).map(() => "v"));
        expect(request.options[key], `${provider} ${action.id} --${key}`).toBeDefined();
      }
    }
  }
});

// SPECSFY: SPEC-0023 AC-011 US-004 FR-004
test("the registry offers the screen per edition and shares the WSL manager", () => {
  const windows = withEdition("windows", availableScreens);
  expect(windows[7]?.id).toBe("wsl");
  // The WSL edition keeps Logs, Tailscale, Machine and About before the same WSL manager (spec 0027).
  expect(withEdition("wsl", availableScreens)[4]).toBe(windows[7]);
  expect(withEdition("omarchy", availableScreens)[7]?.id).toBe("qemu");
  expect(withEdition("macos", availableScreens).map((s) => s.id).slice(6)).toEqual(["about", "ansible"]);
  // Remote, Linux and Server have Proxmox (spec 0090) as module 8, Docker (spec 0034) as module 9 and end with Service (spec 0033), opened with the key 0.
  // Machines (spec 0118) follows Ansible in the four editions with the service.
  for (const id of ["remote", "linux", "server"] as const) expect(withEdition(id, availableScreens).map((s) => s.id).slice(-5)).toEqual(["proxmox", "ansible", "machines", "docker", "service"]);
  for (const id of ["remote", "linux", "server"] as const) expect(withEdition(id, availableScreens)).toHaveLength(12);
  // Omarchy has thirteen: QEMU, Proxmox, Ansible (spec 0109), Machines (spec 0118), Docker and Service.
  expect(withEdition("omarchy", availableScreens).map((s) => s.id).slice(-6)).toEqual(["qemu", "proxmox", "ansible", "machines", "docker", "service"]);
});

// SPECSFY: SPEC-0023 AC-011 US-004 FR-004
test("tui --tab and tui.initialTab accept wsl and qemu only where the screen exists", () => {
  const tabs = (id: EditionId) => createTuiCommand(id).options![0]!.argument!.values;
  expect(tabs("omarchy")).toContain("qemu");
  expect(tabs("omarchy")).not.toContain("wsl");
  expect(tabs("windows")).toContain("wsl");
  expect(tabs("wsl")).toContain("wsl");
  expect(tabs("linux")).not.toContain("wsl");
  expect(tabs("remote")).not.toContain("qemu");
  expect(createTuiCommand("omarchy").exitCodes).toEqual([ExitCode.NO_TTY]);
  expect(SETTINGS_SCHEMA.find((def) => def.key === "tui.initialTab")?.values).toEqual(expect.arrayContaining(["wsl", "qemu", "overview"]));
});

// SPECSFY: SPEC-0118 US-009 FR-020 NFR-006 AC-041
test("tui --tab opens every screen the edition has, Machines among them", () => {
  for (const id of ["remote", "server", "linux", "omarchy", "macos", "windows"] as EditionId[]) {
    const tabs = createTuiCommand(id).options![0]!.argument!.values!;
    const shown = withEdition(id, () => availableScreens().map((screen) => screen.id));
    expect({ id, refused: shown.filter((screen) => !tabs.includes(screen)) }).toEqual({ id, refused: [] });
  }
  expect(createTuiCommand("server").options![0]!.argument!.values).toContain("machines");
});

test("the Home grid puts the edition card in the first row and keeps the arrows inside it", () => {
  const grid = withEdition("omarchy", () => bentoFor(availableScreens()));
  expect(grid[0]!.map((cell) => cell.id)).toEqual(["inventory", "doctor", "machine", "qemu"]);
  expect(grid[0]!.at(-1)!.grow).toBe(2);
  // Proxmox (spec 0090) opens the third row. The Service card (spec 0033) closes it on Omarchy and closes the first row where no edition card sits there.
  expect(grid[2]!.map((cell) => cell.id)).toEqual(["proxmox", "ansible", "machines", "docker", "service"]);
  expect(moveInBento(0, 2, "right", grid)).toEqual([0, 3]);
  expect(moveInBento(0, 3, "right", grid)).toEqual([0, 3]);
  expect(moveInBento(0, 3, "down", grid)[0]).toBe(1);
  expect(withEdition("linux", () => bentoFor(availableScreens()))[0]!.map((cell) => cell.id)).toEqual(["inventory", "doctor", "machine", "service"]);
  expect(withEdition("macos", () => bentoFor(availableScreens()))[0]!.map((cell) => cell.id)).toEqual(["inventory", "doctor", "machine", "ansible"]);
});

test("the Home of Omarchy shows the QEMU card as module 8 and opens it with Enter", async () => {
  environment(false);
  selectEdition("omarchy");
  const ui = await createTestRenderer({ width: 130, height: 40 });
  const closed = mountTui(ui.renderer, { initialTab: "overview" }, themes.night);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    selectEdition("linux");
  });
  await Bun.sleep(5);
  await ui.renderOnce();
  expect(ui.captureCharFrame()).toContain("8 QEMU");
  expect(ui.captureCharFrame()).toContain("Omarchy · QEMU");
  for (const key of ["ARROW_RIGHT", "ARROW_RIGHT", "ARROW_RIGHT", "RETURN"]) ui.mockInput.pressKey(key);
  await Bun.sleep(5);
  await ui.renderOnce();
  expect(ui.captureCharFrame()).toContain("VMs");
  // The Home screen is one instance per process and keeps its selection: give the first card back to later tests.
  ui.mockInput.pressKey("ESCAPE");
  await Bun.sleep(40);
  for (const key of ["ARROW_LEFT", "ARROW_LEFT", "ARROW_LEFT"]) ui.mockInput.pressKey(key);
  await ui.renderOnce();
});

// SPECSFY: SPEC-0027 AC-007 US-003 FR-003 NFR-001
test("the Home of the WSL edition has only its six modules, with WSL as module 5 and the next step pointing at it (spec 0027)", async () => {
  expect(withEdition("wsl", () => bentoFor(availableScreens())).map((row) => row.map((cell) => cell.id))).toEqual([["machine", "wsl", "ansible"], ["tailscale", "logs", "about"]]);
  environment(true);
  selectEdition("wsl");
  const ui = await createTestRenderer({ width: 130, height: 40 });
  const closed = mountTui(ui.renderer, { initialTab: "overview" }, themes.night);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    selectEdition("linux");
  });
  await Bun.sleep(5);
  await ui.renderOnce();
  const frame = ui.captureCharFrame();
  expect(frame).toContain("5 WSL");
  expect(frame).toContain("Open the WSL module");
  expect(frame).not.toMatch(/Inventory|Doctor/);
});

test("a late status answer does not replace the selected detail", async () => {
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

test("the help takes the keys and gives the focus back to the field when it closes", async () => {
  const { ui, frame, key } = await fixture("wsl", async (_p, path) => ({ data: path[1] === "list" ? data : {}, text: "" }));
  await key("/");
  await ui.mockInput.typeText("Deb");
  ui.mockInput.pressKey("ESCAPE");
  await key("/");
  expect(frame()).toContain("Nome ou parte do nome");
  // The bar click on ? opens the help even with the field focused.
  const lines = frame().split("\n");
  const y = lines.findLastIndex((line) => line.includes("ajuda"));
  await ui.mockMouse.click(lines[y]!.indexOf("?"), y);
  await Bun.sleep(1);
  await ui.renderOnce();
  expect(frame()).toContain("Teclas");
  await key("?");
  expect(frame()).not.toContain("Teclas desta tela");
  await ui.mockInput.typeText("ian-B");
  await key("RETURN");
  expect(frame()).toContain("1/2");
});

test("details show media, KVM, user and plan steps received from the host", () => {
  expect(detailText(resultDetail("qemu", { data: { kvm: false, missing: ["qemu-img"] }, text: "" }))).toContain("/dev/kvm");
  expect(detailText(resultDetail("wsl", { data: { state: "stopped", name: "Debian", defaultUid: 1000 }, text: "" }))).toContain("UID 1000");
  expect(detailText(resultDetail("qemu", { data: { items: [{ name: "debian-13", bytes: 2 ** 30 }] }, text: "" }))).toContain("1024 MiB");
  expect(detailText(resultDetail("wsl", { data: { name: "\x1b[31mDebian\x07", removed: true }, text: "" }))).not.toContain("\x1b");
  expect(planSteps(plan("init", undefined, ["a", "b"]))).toEqual(["a", "b"]);
  expect(planSteps({ items: [] })).toBeUndefined();
  const failed: Result = { code: ExitCode.PARTIAL, data: null, text: "partial" };
  expect(detailText(resultDetail("wsl", failed))).toBe("partial");
});

for (const provider of ["qemu", "wsl"] as const) {
  for (const [width, height] of [[80, 24], [100, 30]] as const) {
    test(`reference frame · ${provider} · ${width}×${height}`, async () => {
      const vm = { name: "Debian-A", state: "running", phase: "disk-boot", cpus: 2, memoryMiB: 4096,
        iso: "debian-13-netinst", attached: false, diskGiB: 30, disk: "/vm/dev/disk.qcow2", pid: 3721, port: 2222 };
      const distro = { name: "Debian-A", state: "running", version: 2, defaultUser: "dev", distro: "debian",
        osRelease: 'PRETTY_NAME="Debian GNU/Linux 13 (trixie)"', remote: "2.0.0", init: "systemd", networkMode: "mirrored" };
      const items = provider === "qemu" ? [{ ...vm }, { ...vm, name: "Debian-B", state: "stopped", cpus: 4, memoryMiB: 8192 }] : data.items;
      const { frame } = await fixture(provider, async (_provider, path) => ({
        data: path[1] === "list" ? { items } : path[0] === "doctor" ? { ready: true, kvm: true } : provider === "qemu" ? vm : distro, text: "",
      }), width, height);
      // Header and status carry the clock, the hostname and the real system; the frame pins the panels.
      const panels = frame().split("\n").slice(5, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
      const file = Bun.file(new URL(`./tui-frames/${provider}-${width}x${height}.txt`, import.meta.url));
      if (process.env.SETUPVIBE_UPDATE_VM_FRAMES === "1") await Bun.write(file, panels);
      expect(panels).toBe(await file.text());
    });
  }
}
