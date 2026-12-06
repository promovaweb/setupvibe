import "../../main.ts";
import { describe, expect, spyOn, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { edition, withEdition } from "../core/app/edition.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Context, Options } from "../core/cli/registry.ts";
import type { Cmd, CmdResult, Runner } from "../exec/runner.ts";
import { applyRemote, inventoryItem, prepareEnvironment, workPath } from "../init/remote-environment.ts";
import { pairRemote } from "../init/remote-network.ts";
import { checkSshServer } from "../init/remote-packages.ts";
import type { Inventory } from "../inventory.ts";
import * as methods from "../install/methods.ts";
import * as execution from "../exec/runner.ts";
import { verifyRemoteBase } from "../ops/remote-doctor.ts";
import { readState, statePath } from "../state/store.ts";
import { detectSystem } from "../system/detect.ts";
import { currentUserName } from "../system/user.ts";
import type { LinuxAccount } from "../users/accounts.ts";
import { remoteInitCommand } from "../commands/remote-init.ts";

const ok = (stdout = ""): CmdResult => ({ code: 0, stdout, stderr: "" });
const fail = (code = 1): CmdResult => ({ code, stdout: "", stderr: "" });

function fake(respond: (cmd: Cmd) => CmdResult) {
  const calls: Cmd[] = [];
  const runner: Runner = { dryRun: false, async exec(cmd) { calls.push(cmd); return respond(cmd); } };
  return { runner, calls };
}

function ctx(options: Options = {}, interactive = false): Context {
  return { path: ["init"], args: [], options, json: true, interactive, stdout() {}, stderr() {} };
}

/** Cria um executável de apoio dentro de uma pasta temporária. */
function script(dir: string, name: string, body: string) {
  const path = join(dir, name);
  writeFileSync(path, body, { mode: 0o755 });
  chmodSync(path, 0o755);
  return path;
}

/** Preserva e restaura as variáveis de ambiente usadas por um teste. */
function sandboxEnv(values: Record<string, string>) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  Object.assign(process.env, values);
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

describe("Remote environment steps", () => {
  test("applyRemote nomeia a etapa que falhou e mantém a mensagem das etapas técnicas", async () => {
    const technical = { id: "remote-packages", description: "Install packages", commands: [{ argv: ["false"] }] };
    await expect(applyRemote([technical], fake(() => fail()).runner)).rejects.toMatchObject({
      code: ExitCode.PARTIAL, message: expect.stringContaining("Failed at remote-packages. false exited with 1"),
    });

    // As etapas de conta escondem a saída do sistema para não expor credenciais.
    const account = { id: "create-user", description: "Create user", commands: [{ argv: ["false"] }] };
    await expect(applyRemote([account], fake(() => fail()).runner)).rejects.toMatchObject({
      code: ExitCode.PARTIAL, message: "Failed at create-user.",
    });
    expect(await applyRemote([technical], fake(() => ok()).runner)).toBeUndefined();
  });

  test("inventoryItem recusa um item ausente e workPath monta os diretórios gerenciados", () => {
    const inventory = edition("remote").inventory as Inventory;
    expect(() => inventoryItem(inventory, "missing-item")).toThrow(/missing-item/);
    const home = "/home/devqa";
    // A edição Remote opera no convidado Linux, inclusive quando o runner é Windows.
    const miseShims = methods.miseShims;
    const shims = process.platform === "win32" ? spyOn(methods, "miseShims").mockImplementation(dir => miseShims(dir, false)) : undefined;
    try {
      const path = workPath(home).split(":");
      expect(path).toContain(join(home, ".local", "bin"));
      expect(path).toContain(join(home, ".local", "share", "mise", "shims"));
      expect(path).toContain("/usr/bin");
    } finally { shims?.mockRestore(); }
  });
});

describe("Remote environment preparation", () => {
  const account = (home: string): LinuxAccount => ({
    name: "devqa", uid: process.getuid?.() ?? 0, gid: process.getgid?.() ?? 0, gecos: "", home, shell: "/bin/bash",
  });

  const respond = (cmd: Cmd): CmdResult => {
    if (cmd.argv[0] === "test") return fail();
    if (cmd.argv[0] === "starship" && cmd.argv[1] === "preset") return ok("prompt = 'qa'\n");
    if (cmd.argv[0] === "git" && cmd.argv.includes("--get")) return fail();
    return ok();
  };

  test.skipIf(!process.getuid?.())("instala no HOME do usuário e registra o init sem tocar na máquina", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-remote-home-"));
    const state = mkdtempSync(join(tmpdir(), "sv-remote-state-"));
    const restore = sandboxEnv({ HOME: home, SETUPVIBE_HOME: state });
    const inventory = edition("remote").inventory as Inventory;
    try {
      const { runner, calls } = fake(respond);
      const result = await withEdition("remote", () => prepareEnvironment(ctx(), runner, inventory, account(home), "debian", { name: "QA", email: "qa@example.test" }));
      const record = readState<{ user?: string; edition?: string; system?: string; init?: { done?: boolean; version?: string; prerequisites?: string[] } }>("config.json", {});
      expect(record).toMatchObject({ user: "devqa", edition: "remote", system: "debian", init: { done: true } });
      expect(record.init?.prerequisites).toEqual(inventory.items.filter(item => item.initOnly).map(item => item.id));
      expect(existsSync(join(home, ".zshrc"))).toBe(true);
      expect(existsSync(join(home, ".zshenv"))).toBe(true);
      expect(existsSync(join(home, ".config", "starship.toml"))).toBe(true);
      expect(readFileSync(join(home, ".zshrc"), "utf8")).toContain("setupvibe");
      expect(calls.some(cmd => cmd.argv.join(" ") === "git config --global user.name QA")).toBe(true);
      expect(calls.some(cmd => cmd.argv.join(" ") === "git config --global user.email qa@example.test")).toBe(true);
      expect(result.data).toBeTruthy();
    } finally {
      restore();
      rmSync(home, { recursive: true, force: true });
      rmSync(state, { recursive: true, force: true });
    }
  });

  test.skipIf(!process.getuid?.())("não grava estado quando a identidade Git não pode ser lida, e libera o lock", async () => {
    const home = mkdtempSync(join(tmpdir(), "sv-remote-home-"));
    const state = mkdtempSync(join(tmpdir(), "sv-remote-state-"));
    const restore = sandboxEnv({ HOME: home, SETUPVIBE_HOME: state });
    const inventory = edition("remote").inventory as Inventory;
    try {
      const { runner } = fake(cmd => cmd.argv[0] === "git" && cmd.argv.includes("--get") ? fail(2) : ok());
      await expect(withEdition("remote", () => prepareEnvironment(ctx(), runner, inventory, account(home), "debian", {}))).rejects.toMatchObject({ code: ExitCode.CONFIG });
      expect(existsSync(statePath("config.json"))).toBe(false);
      expect(existsSync(statePath("run.lock"))).toBe(false);
    } finally {
      restore();
      rmSync(home, { recursive: true, force: true });
      rmSync(state, { recursive: true, force: true });
    }
  });
});

describe("Remote doctor", () => {
  test("o doctor executa o shim encontrado e distingue versão inválida de executável ausente", async () => {
    const lookup = spyOn(Bun, "which").mockImplementation(name => name === "mise" ? null : join("shims", name));
    const commands = fake(cmd => cmd.argv[0] === join("shims", "starship") ? fail() : ok("1"));
    const runner = spyOn(execution, "realRunner").mockReturnValue(commands.runner);
    try {
      const finding = await verifyRemoteBase();
      expect(finding).toMatchObject({ level: "fail", fix: "setupvibe remote init" });
      expect(finding.text).toContain("mise, starship");
      expect(commands.calls.map(c => c.argv)).toContainEqual([join("shims", "tailscale"), "version"]);
      expect(commands.calls.map(c => c.argv)).toContainEqual([join("shims", "starship"), "--version"]);
      expect(commands.calls).toHaveLength(4);
    } finally { runner.mockRestore(); lookup.mockRestore(); }
  });

  test.skipIf(process.platform === "win32")("verifyRemoteBase confirma o shim que responde e aponta o ausente e o quebrado", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sv-remote-shims-"));
    const home = mkdtempSync(join(tmpdir(), "sv-remote-doctor-"));
    const restore = sandboxEnv({ HOME: home, PATH: dir });
    try {
      for (const name of ["git", "zsh", "mise", "starship"]) script(dir, name, "#!/bin/sh\nexit 0\n");
      script(dir, "tailscale", '#!/bin/sh\ncase "$1" in\n  version) echo "1.0.0" ;;\n  status) echo \'{"BackendState":"Running"}\' ;;\n  serve) echo \'{}\' ;;\nesac\nexit 0\n');
      expect((await verifyRemoteBase()).level).toBe("ok");

      script(dir, "starship", "#!/bin/sh\nexit 1\n");
      rmSync(join(dir, "mise"));
      const finding = await verifyRemoteBase();
      expect(finding.level).toBe("fail");
      expect(finding.fix).toBe("setupvibe remote init");
      expect(finding.text).toContain("mise");
      expect(finding.text).toContain("starship");
    } finally {
      restore();
      rmSync(dir, { recursive: true, force: true });
      rmSync(home, { recursive: true, force: true });
    }
  });
});

describe("Remote package and enrollment branches", () => {
  test("checkSshServer inicia só o servidor recém-instalado e confirma o listener", async () => {
    let probes = 0;
    const systemd = fake(cmd => {
      if (cmd.argv[0] === "pgrep") return ++probes === 1 ? fail() : ok();
      if (cmd.argv[0] === "systemctl" && cmd.argv[1] === "is-active") return fail();
      return ok();
    });
    expect(await checkSshServer(true, true, systemd.runner)).toEqual({ state: "active" });
    expect(systemd.calls.some(cmd => cmd.argv[0] === "systemctl" && cmd.argv[1] === "enable")).toBe(true);

    let probesInit = 0;
    const init = fake(cmd => {
      if (cmd.argv[0] === "pgrep") return ++probesInit === 1 ? fail() : ok();
      return ok();
    });
    expect(await checkSshServer(true, false, init.runner)).toEqual({ state: "active" });
    expect(probesInit).toBe(2);
    expect(init.calls.some(cmd => cmd.argv[0] === "/etc/init.d/ssh" && cmd.argv[1] === "start")).toBe(existsSync("/etc/init.d/ssh"));
    expect(await checkSshServer(true, false, fake(() => fail()).runner)).toMatchObject({ state: "activation-pending" });
  });

  // SPECSFY: SPEC-0017 AC-009 US-003 FR-003
  test("pairRemote espera o daemon sair de Starting antes de declarar conexão", async () => {
    let statuses = 0;
    const { runner } = fake(cmd => {
      if (cmd.argv[0] === "tailscale" && cmd.argv[1] === "status") {
        return ok(JSON.stringify({ BackendState: ++statuses === 1 ? "Starting" : "Running" }));
      }
      return ok();
    });
    expect(await pairRemote(runner, false)).toEqual({ state: "connected" });
    expect(statuses).toBe(2);
  });
});

describe("Remote init command", () => {
  // SPECSFY: SPEC-0017 AC-001 US-001 FR-001 NFR-001
  test("recusa uma edição que não é Remote antes de detectar ou alterar a máquina", async () => {
    await expect(withEdition("server", () => remoteInitCommand.run!(ctx()))).rejects.toMatchObject({ code: ExitCode.UNSUPPORTED_SYSTEM });
  });

  const supported = detectSystem(["debian", "ubuntu", "wsl"]);
  const local = process.getuid?.() !== 0 && !supported.unsupportedReason && supported.headless;

  test.skipIf(!local)("a fase interna exige a sessão do próprio usuário", async () => {
    const user = currentUserName();
    await expect(withEdition("remote", () => remoteInitCommand.run!(ctx({ user, "work-environment": true, "dry-run": true })))).rejects.toMatchObject({ code: ExitCode.USAGE });
  });

});
