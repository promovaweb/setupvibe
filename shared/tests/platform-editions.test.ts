/** Exercita a seleção compartilhada, os limites do host e a compatibilidade das preferências. */
import "../../main.ts";
import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EDITIONS, edition, withEdition, type EditionId } from "../core/app/edition.ts";
import { desktopSuccessor, editionRefusal } from "../commands/edition.ts";
import { detectSystem, type DetectedSystem } from "../system/detect.ts";
import { ALL_SYSTEMS, resolveInstall, type Inventory } from "../inventory.ts";
import { root } from "../core/cli/commands.ts";
import { describeServer } from "../core/mcp/server.ts";
import { editionInput, mcpEdition } from "../mcp/tools.ts";
import { statePath } from "../state/store.ts";
import { jsonSchemaFor } from "../state/schemas.ts";

const debian: DetectedSystem = {
  system: "debian", id: "debian", name: "Debian", version: "13", arch: "x64",
  headless: true, publicIp: false, variant: "remote-headless", wsl: false,
};
const windows: DetectedSystem = { ...debian, system: "windows", id: "windows", name: "Windows", version: "22621", windowsProduct: "WinNT" };
const mac: DetectedSystem = { ...debian, system: "macos", id: "darwin", name: "macOS", version: "12" };

test("Windows e WSL requerem Windows cliente x64 mesmo quando o convidado é Debian", () => {
  for (const id of ["windows", "wsl"] as const) {
    expect(editionRefusal(id, windows, "win32")).toBeUndefined();
    expect(editionRefusal(id, { ...windows, windowsProduct: "ServerNT" }, "win32")).toContain("cliente");
    expect(editionRefusal(id, { ...windows, windowsProduct: undefined }, "win32")).toContain("cliente");
    expect(editionRefusal(id, { ...debian, system: "wsl", wsl: true }, "linux")).toContain("Windows x64");
    expect(editionRefusal(id, { ...windows, version: "19045" }, "win32")).toBeTruthy();
    expect(editionRefusal(id, { ...windows, arch: "arm64" }, "win32")).toBeTruthy();
  }
  expect(editionRefusal("macos", mac, "darwin")).toBeUndefined();
  expect(editionRefusal("macos", debian, "linux")).toContain("Debian");
});

test("a prévia da migração identifica a plataforma do Desktop e preserva distribuições legadas", () => {
  expect(desktopSuccessor(windows, "win32")).toBe("windows");
  expect(desktopSuccessor(mac, "darwin")).toBe("macos");
  expect(desktopSuccessor({ ...debian, system: "wsl", wsl: true }, "linux")).toBe("remote");
  expect(desktopSuccessor({ ...debian, id: "arch", system: "omarchy" }, "linux")).toBe("omarchy");
  for (const id of ["linuxmint", "zorin", "arch"]) expect(desktopSuccessor({ ...debian, id }, "linux")).toBeUndefined();
});

test("os perfis e dependências dos catálogos filtrados só referenciam itens disponíveis", () => {
  for (const id of ["macos", "windows", "remote", "wsl"] as const) {
    const inventory = edition(id).inventory as Inventory;
    const ids = inventory.items.map(item => item.id);
    expect(inventory.edition).toBe(id);
    for (const item of inventory.items) {
      expect(inventory.systems.some(system => resolveInstall(item, system))).toBe(true);
      for (const dep of item.requires ?? []) expect(ids).toContain(dep);
    }
    for (const profile of Object.values(inventory.profiles)) {
      for (const member of profile.items) expect(ids).toContain(member);
    }
    if (id === "windows") {
      expect(ids).toEqual(expect.arrayContaining(["node", "typescript", "tailscale"]));
      expect(ids).not.toContain("openssh-server");
      expect(ids).not.toContain("wsl");
    }
    if (id === "macos") expect(ids).toEqual(expect.arrayContaining(["php", "node"]));
    if (id === "wsl") expect(ids).toEqual(["wsl"]);
  }
});

test("MCP, schemas e comandos compartilham a edição por requisição concorrente", async () => {
  const schema = JSON.stringify(jsonSchemaFor("edition.json"));
  const reads = (id: EditionId) => withEdition(mcpEdition(editionInput.parse(id), "server"), async () => {
    await Bun.sleep(1);
    return { id: edition().id, path: statePath("selection.json"), commands: root.subcommands!.map(cmd => cmd.name) };
  });
  const [host, native] = await Promise.all([reads("wsl"), reads("windows")]);
  expect(native.id).toBe("windows");
  expect(host.id).toBe("wsl");
  expect(host.path).not.toBe(native.path);
  expect(host.commands).not.toContain("install");
  expect(native.commands).toContain("install");
  expect(native.commands).not.toContain("swarm");
  for (const id of EDITIONS) expect(schema).toContain(JSON.stringify(id));
});

test("CLI recusa edição incompatível antes de tocar a preferência e preserva a edição Server salva", () => {
  const home = mkdtempSync(join(tmpdir(), "sv-plataforma-"));
  try {
    const file = join(home, "edition.json");
    const saved = '{"schemaVersion":1,"edition":"server"}\n';
    writeFileSync(file, saved);
    const incompatible = process.platform === "darwin" ? "windows" : "macos";
    const run = (args: string[]) => Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), ...args, "--json"], {
      env: { ...process.env, SETUPVIBE_HOME: home }, stdin: "ignore",
    });
    for (const args of [[incompatible, "system"], ["edition", "set", incompatible]]) {
      expect(run(args).exitCode).toBe(11);
      expect(readFileSync(file, "utf8")).toBe(saved);
    }
    const result = run([incompatible, "system"]);
    expect(JSON.parse(result.stdout.toString()).error.details.system).toBe(detectSystem(ALL_SYSTEMS).id);
    expect(run([incompatible, "--help"]).exitCode).toBe(0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("CLI, MCP e completion registram os recursos de virtualização da edição escolhida", () => {
  const commands = (id: EditionId) => withEdition(id, () => root.subcommands!.map(c => c.name));
  expect(commands("omarchy")).toContain("qemu");
  expect(commands("remote")).not.toContain("qemu");
  expect(commands("wsl")).toEqual(expect.arrayContaining(["doctor", "init", "list", "check", "distro"]));
  expect(describeServer("wsl").tools.map(tool => tool.name)).toContain("wsl_distro");
  const run = Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), "completion", "bash"], { stdin: "ignore" });
  expect(run.exitCode).toBe(0);
  const result = Bun.spawnSync(["bash"], { stdin: Buffer.from(run.stdout.toString() +
    '\nCOMP_WORDS=(setupvibe wsl ""); COMP_CWORD=2; _complete_setupvibe; printf "%s\\n" "${COMPREPLY[@]}"') });
  expect(result.exitCode).toBe(0);
  const names = result.stdout.toString().trim().split("\n");
  expect(names).toContain("distro");
  expect(names).not.toContain("install");
  expect(names).not.toContain("qemu");
});

test.skipIf(process.platform === "win32")("install.sh confere host e prefixo antes do download e encaminha argumentos literais", () => {
  const temp = mkdtempSync(join(tmpdir(), "sv-install-edicao-"));
  const bin = join(temp, "bin");
  const target = join(temp, "destino");
  mkdirSync(bin);
  const script = join(import.meta.dir, "../../install.sh");
  const fake = (name: string, lines: string[]) => writeFileSync(join(bin, name), ["#!/bin/sh", ...lines].join("\n") + "\n", { mode: 0o755 });
  try {
    fake("uname", ['case "$1" in -s) echo Darwin;; -m) echo arm64;; esac']);
    fake("sw_vers", ['echo 13.2']);
    fake("curl", [
      'while [ "$#" -gt 1 ] && [ "$1" != -o ]; do shift; done',
      `if [ "$1" != -o ]; then echo '{"channels":{"stable":{"version":"2.0.0"}}}'; exit; fi`,
      'case "$3" in',
      '  *.sigstore.json) printf "%s\\n" bundle >"$2";;',
      '  */SHA256SUMS) (cd "$(dirname "$2")" && shasum -a 256 setupvibe-darwin-arm64) >"$2";;',
      `  *) printf '%s\\n' '#!/bin/sh' 'printf "%s\\n" "$@"' >"$2";;`,
      'esac',
    ]);
    // A cosign present on the host would make the signed 2.0.0 tag demand the
    // bundle; the fixture keeps the edition assertions independent of it.
    fake("cosign", ["exit 0"]);
    const run = (...args: string[]) => Bun.spawnSync(["sh", script, ...args], {
      env: { ...process.env, SETUPVIBE_INSTALL_DIR: target, SETUPVIBE_CHANNEL: "stable", SETUPVIBE_EDITION: "", SETUPVIBE_INSTALL_DRY_RUN: "", PATH: bin + ":" + process.env.PATH },
    });
    for (const input of [["windows", "init"], ["--edition", "wsl"], ["server", "auto"]]) expect(run(...input).exitCode).toBe(11);
    expect(run("--edition").exitCode).toBe(2);
    const installed = run("--edition", "macos", "list", "dois termos");
    expect(installed.exitCode).toBe(0);
    expect(installed.stdout.toString().trim().split("\n")).toEqual(["macos", "list", "dois termos"]);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
