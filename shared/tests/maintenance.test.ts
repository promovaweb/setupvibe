/** doctor, config export/import, upgrade, report, self uninstall, ssh copy-id, skill and the current user (spec sections 8, 16 and 17). */
import "../../desktop/src/edition.ts";
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import desktopJson from "../../desktop/inventory.json";
import type { Inventory } from "../inventory";
import { describeCmd } from "../exec/runner";
import {
  COPY_ID_REMOTE,
  copyIdArgv,
  defaultPublicKey,
  exportAnswers,
  legacyFindings,
  MANAGED_DATA,
  reportMarkdown,
  selfUninstallSteps,
  setupvibeFindings,
  SSH_TARGET,
  upgradeAsset,
} from "../ops/maintenance";
import { currentUserName } from "../system/user";
import { ExitCode } from "../core/app/exit-codes";
import { configSubcommands, doctorCommand, parseExposed, reportCommand, selfCommand, upgradeCommand, verifySignature } from "../commands/maintenance";
import { withEdition } from "../core/app/edition";
import { manifest } from "../core/app/manifest";
import type { Command, Context } from "../core/cli/registry";
import { RELEASES_BASE, VERSION_MANIFEST_URL } from "../repo";
import { digest } from "../state/checksum";
import * as runner from "../exec/runner";
import * as detection from "../system/detect";

const desktop = desktopJson as Inventory;

describe("doctor findings", () => {
  test("pending init fails; items, outdated and shell warn with their fix", () => {
    const f = setupvibeFindings({ inventory: desktop, supported: undefined, init: undefined, selection: [{ id: "go", version: "1.0.0", status: "fail" }], home: "/h", path: "/usr/bin", exists: () => false, rcHasBlock: false });
    const byId = Object.fromEntries(f.map((x) => [x.id, x]));
    expect(byId.init!.level).toBe("fail");
    expect(byId.items!.fix).toBe("setupvibe install go --force");
    expect(byId.outdated!.fix).toBe("setupvibe update");
    expect(byId["local-bin"]!.safe).toBe(true);
    expect(byId.shell).toBeUndefined();
  });

  test("after init, a missing shell block is a safe fix", () => {
    const init = { done: true, at: "", version: "2", system: "debian" as const, prerequisites: ["build-deps", "mise"] };
    const f = setupvibeFindings({ inventory: desktop, supported: undefined, init, selection: [], home: "/h", path: "/h/.local/bin", exists: () => true, rcHasBlock: false });
    expect(f.find((x) => x.id === "shell")).toMatchObject({ level: "warn", fix: "setupvibe shell apply", safe: true });
  });

  test("variant, both editions, exposed containers and other managers are reported", () => {
    const f = setupvibeFindings({
      inventory: desktop, supported: undefined, init: undefined, selection: [], home: "/h", path: "", exists: () => true, rcHasBlock: true,
      variant: "remote-exposed", otherEdition: "/usr/local/bin/setupvibe-server", exposedContainers: ["web 0.0.0.0:80->80/tcp"], elsewhere: [{ id: "node", path: "/usr/bin/node" }],
    });
    expect(f.find((x) => x.id === "system")!.text).toContain("remote-exposed");
    expect(f.find((x) => x.id === "edition")!.level).toBe("warn");
    expect(f.find((x) => x.id === "docker-exposed")!.text).toContain("web");
    expect(f.find((x) => x.id === "other-node")!.text).toContain("/usr/bin/node");
  });

  test("docker ps lines bound to every interface are exposed", () => {
    expect(parseExposed("web 0.0.0.0:80->80/tcp, :::80->80/tcp\ndb 127.0.0.1:5432->5432/tcp\nworker \napi [::]:8080->8080/tcp")).toEqual(["web 0.0.0.0:80->80/tcp, :::80->80/tcp", "api [::]:8080->8080/tcp"]);
  });

  test("SetupVibe 1 leftovers are reported (spec section 16)", () => {
    const present = new Set([join("/h", ".local", "go"), join("/h", ".npm-global")]);
    expect(legacyFindings((p) => present.has(p), "/h").map((x) => x.id)).toEqual(["legacy-go", "legacy-npm-global"]);
  });
});

describe("config export", () => {
  test("produces an answers file without secrets", () => {
    const a = exportAnswers({ edition: "desktop", user: "deploy", gitName: "Ana", gitEmail: "ana@example.com", selection: [{ id: "node", version: "1" }, { id: "go", version: "1" }] });
    expect(a).toEqual({ schemaVersion: 1, edition: "desktop", user: "deploy", git: { name: "Ana", email: "ana@example.com" }, profile: "none", only: ["go", "node"] });
  });
});

describe("upgrade assets", () => {
  test("match the release names", () => {
    expect(upgradeAsset("setupvibe", "linux", "x64")).toBe("setupvibe-linux-x64");
    expect(upgradeAsset("setupvibe", "darwin", "arm64")).toBe("setupvibe-darwin-arm64");
    expect(upgradeAsset("setupvibe", "win32", "x64")).toBe("setupvibe-windows-x64.exe");
    expect(upgradeAsset("setupvibe-server", "darwin", "arm64")).toBeUndefined();
    expect(upgradeAsset("setupvibe", "linux", "ia32")).toBeUndefined();
  });
});

describe("report", () => {
  test("Markdown with doctor, items and the last run, secrets masked", () => {
    process.env.GH_TOKEN = "ghp_secret_value";
    const md = reportMarkdown({
      bin: "setupvibe",
      version: "2.0.0",
      system: { name: "Debian 13", system: "debian", arch: "x64", variant: "local" },
      init: undefined,
      selection: [{ id: "node", version: "24.22.3", status: "ok" }],
      external: [{ tool: "terraform", version: "1.13.4" }],
      findings: [{ id: "init", level: "fail", text: "prerequisites pending", fix: "setupvibe init" }],
      lastRun: { finishedAt: "t", results: [{ id: "tpm", status: "fail", message: "token ghp_secret_value refused" }] },
      logTail: [],
    });
    delete process.env.GH_TOKEN;
    expect(md).toContain("# SetupVibe report");
    expect(md).toContain("- node 24.22.3 · ok");
    expect(md).toContain("terraform@1.13.4");
    expect(md).toContain("✗ tpm: token *** refused");
    expect(md).not.toContain("ghp_secret_value");
  });
});

describe("self uninstall", () => {
  test("removes only SetupVibe state, never backups or Portainer data", () => {
    const steps = selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: ["/h/.local/bin/setupvibe", "/usr/local/bin/setupvibe"], keepData: false, user: "u", sudoersExists: true });
    const cmds = steps.map((s) => describeCmd(s.commands[0]!));
    expect(cmds[0]).toBe("sudo rm -f /etc/sudoers.d/90-setupvibe-u");
    expect(cmds[1]).toBe("rm -f /h/.local/bin/setupvibe");
    expect(cmds[2]).toBe("sudo rm -f /usr/local/bin/setupvibe");
    const data = steps.at(-1)!.commands[0]!.argv;
    expect(data.slice(2)).toEqual(MANAGED_DATA.map((p) => join("/h/.setupvibe", p)));
    expect(data).not.toContain("/h/.setupvibe");
    for (const kept of ["backups", "portainer", "bin", "portainer_data"]) expect(MANAGED_DATA).not.toContain(kept);
  });

  test("--keep-data removes only the shell files", () => {
    const steps = selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: [], keepData: true, user: "u", sudoersExists: false });
    expect(steps.map((s) => s.commands[0]!.argv)).toEqual([["rm", "-rf", join("/h/.setupvibe", "shell")]]);
  });
});

describe("ssh copy-id", () => {
  test("targets, key choice and the remote script that never sees the key in argv", () => {
    for (const ok of ["deploy@203.0.113.10", "host.example.com", "root@[2001:db8::1]"]) expect(SSH_TARGET.test(ok), ok).toBe(true);
    for (const bad of ["bad@@x", "a b", "$(rm)"]) expect(SSH_TARGET.test(bad), bad).toBe(false);
    const key = join("/h", ".ssh", "id_rsa.pub");
    expect(defaultPublicKey("/h", (p) => p === key)).toBe(key);
    const argv = copyIdArgv("deploy@host", 2222, false);
    expect(argv.slice(0, 3)).toEqual(["ssh", "-p", "2222"]);
    expect(argv.at(-1)).toBe(COPY_ID_REMOTE);
    expect(COPY_ID_REMOTE).toContain('grep -qxF "$k"');
    expect(copyIdArgv("deploy@host", 22, true).slice(0, 2)).toEqual(["sshpass", "-e"]);
  });
});

describe("current user", () => {
  test("uses the Windows account or id -un on Unix", () => {
    if (process.platform === "win32") {
      expect(currentUserName({ USERNAME: "test-account" })).toBe("test-account");
      return;
    }
    const real = Bun.spawnSync(["id", "-un"]).stdout.toString().trim();
    expect(currentUserName({ USER: "root-from-runuser" })).toBe(real);
  });
});

describe("commands", () => {
  const root = join(import.meta.dir, "../..");
  const home = mkdtempSync(join(tmpdir(), "sv-maint-"));
  const run = (args: string[], stdin?: string) => {
    const p = Bun.spawnSync(["bun", "run", "desktop/src/main.ts", ...args], { cwd: root, env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: home, HOME: home, USERPROFILE: home, GIT_CONFIG_GLOBAL: join(home, ".gitconfig"), XDG_CONFIG_HOME: home }, stdin: stdin === undefined ? "ignore" : new Response(stdin) });
    return { code: p.exitCode, stdout: p.stdout.toString() };
  };

  test("docs replaces the old skill command for the embedded documentation", () => {
    const r = run(["docs", "exit-codes"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("UNSUPPORTED_SYSTEM");
  });

  test("doctor --json reports runtime and SetupVibe findings", () => {
    const r = run(["doctor", "--json"]);
    expect(r.code).toBe(ExitCode.CONFIG);
    const data = JSON.parse(r.stdout).data;
    expect(data.runtime.length).toBeGreaterThan(0);
    expect(data.findings.map((f: { id: string }) => f.id)).toContain("init");
  });

  test("config export writes an answers file that config import accepts", () => {
    const file = join(home, "answers.json");
    expect(run(["config", "export", file]).code).toBe(0);
    expect(JSON.parse(readFileSync(file, "utf8")).schemaVersion).toBe(1);
    expect(run(["config", "import", file, "--dry-run"]).code).toBe(ExitCode.CONFIG);
  });

  test("report prints Markdown", () => {
    const r = run(["report"]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain("# SetupVibe report");
  });

  test("self uninstall needs --yes without a terminal and previews with --dry-run", () => {
    expect(run(["self", "uninstall"]).code).toBe(ExitCode.USAGE);
    const r = run(["self", "uninstall", "--dry-run", "--json"]);
    expect(r.code).toBe(0);
    const steps = JSON.parse(r.stdout).data.steps as { id: string; commands: string[] }[];
    expect(steps.find(step => step.id === "data")?.commands[0]).toContain(join(home, "config.json"));
  });

  test("ssh copy-id rejects invalid targets", () => {
    expect(run(["ssh", "copy-id", "bad@@x"]).code).toBe(ExitCode.USAGE);
  });

  test("skill passes its arguments to the installed skills CLI", () => {
    // A fake skills in the user's ~/.local/bin keeps the test off the network
    // (the npx fallback downloaded the package and timed out on CI).
    const fakeHome = mkdtempSync(join(tmpdir(), "sv-skill-"));
    mkdirSync(join(fakeHome, ".local", "bin"), { recursive: true });
    const windows = process.platform === "win32";
    const executable = join(fakeHome, ".local", "bin", windows ? "skills.cmd" : "skills");
    writeFileSync(executable, windows ? "@echo fake skills %*\r\n" : '#!/bin/sh\necho "fake skills $*"\n', { mode: 0o755 });
    const p = Bun.spawnSync([process.execPath, "run", "desktop/src/main.ts", "skill", "--json", "--", "--version"], {
      cwd: root,
      env: { ...process.env, NO_COLOR: "1", SETUPVIBE_HOME: home, HOME: fakeHome, USERPROFILE: fakeHome, PATH: windows ? process.env.SystemRoot + "\\System32" : "/usr/bin:/bin" },
      stdin: "ignore",
    });
    expect(p.exitCode).toBe(0);
    const data = JSON.parse(p.stdout.toString()).data;
    expect(data.command).toEqual([executable, "--version"]);
    expect(data.output).toContain("fake skills --version");
    rmSync(fakeHome, { recursive: true, force: true });
  });

  test("cleanup", () => rmSync(home, { recursive: true, force: true }));
});

describe("documentation languages", () => {
  test("SETUPVIBE_LANG wins, then a pt* LANG means Portuguese, anything else English", async () => {
    const { docsLanguage } = await import("../core/app/edition");
    expect(docsLanguage({ SETUPVIBE_LANG: "en", LANG: "pt_BR.UTF-8" })).toBe("en");
    expect(docsLanguage({ LANG: "pt_BR.UTF-8" })).toBe("pt-BR");
    expect(docsLanguage({ LANG: "en_US.UTF-8" })).toBe("en");
    expect(docsLanguage({})).toBe("en");
  });

  test("both editions embed Portuguese and English with the same sections", async () => {
    const { edition } = await import("../core/app/edition");
    const docs = edition().docs;
    for (const lang of ["pt-BR", "en"] as const) {
      for (const key of ["overview", "cli", "tui", "mcp", "config", "exitCodes"] as const) expect(docs[lang][key].length, `${lang}.${key}`).toBeGreaterThan(200);
    }
    expect(docs.en.overview).toContain("# {{title}} documentation");
    expect(docs["pt-BR"].overview).toContain("# Documentação do {{title}}");
  });
});

describe("windows and migration details", () => {
  const { WSL_CONFIG } = require("../auto/plan") as typeof import("../auto/plan");

  test("the WSL block turns on mirrored networking and keeps the Hyper-V firewall", () => {
    expect(WSL_CONFIG).toContain("networkingMode=mirrored");
    expect(WSL_CONFIG).toContain("firewall=true");
    expect(WSL_CONFIG).toContain("sparseVhd=true");
  });

  test("self uninstall drops the .wslconfig block when given", () => {
    const steps = selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: [], keepData: true, user: "u", sudoersExists: false, wslconfig: "C:\\Users\\u\\.wslconfig" });
    expect(steps.some((s) => s.id === "wslconfig")).toBe(true);
    expect(selfUninstallSteps({ dataDir: "/h/.setupvibe", binaries: [], keepData: true, user: "u", sudoersExists: false }).some((s) => s.id === "wslconfig")).toBe(false);
  });

  test("doctor reports a pending restart and the WSL firewall", () => {
    const f = setupvibeFindings({ inventory: desktop, supported: undefined, init: undefined, selection: [], home: "/h", path: "", exists: () => true, rcHasBlock: true, rebootPending: true, wslOnWindows: true });
    expect(f.find((x) => x.id === "reboot")!.level).toBe("warn");
    expect(f.find((x) => x.id === "wsl-firewall")!.fix).toContain("New-NetFirewallHyperVRule");
  });
});

describe("manutenção com estado temporário", () => {
  let pasta: string;
  let estado: string;
  let ambiente: Record<string, string | undefined>;

  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), "sv-manutencao-"));
    estado = join(pasta, ".setupvibe");
    ambiente = {};
    for (const [chave, valor] of Object.entries({
      HOME: pasta, USERPROFILE: pasta, SETUPVIBE_HOME: estado,
      SETUPVIBE_MASTER_KEY: "", XDG_CONFIG_HOME: join(pasta, ".config"),
    })) {
      ambiente[chave] = process.env[chave];
      process.env[chave] = valor;
    }
    mkdirSync(estado, { mode: 0o700 });
  });

  afterEach(() => {
    for (const [chave, valor] of Object.entries(ambiente)) {
      if (valor === undefined) delete process.env[chave];
      else process.env[chave] = valor;
    }
    rmSync(pasta, { recursive: true, force: true });
  });

  function executar(comando: Command, options: Context["options"] = {}, args: string[] = []) {
    return withEdition("desktop", () => comando.run!({
      path: [comando.name], args, options, interactive: false, json: false,
      stdout: () => {}, stderr: () => {},
    }));
  }

  function debianLocal() {
    return spyOn(detection, "detectSystem").mockReturnValue({
      id: "debian", system: "debian", name: "Debian", version: "13", arch: "x64",
      variant: "local", headless: false, publicIp: false, wsl: false,
    });
  }

  test.skipIf(process.platform === "win32")("prévia de doctor planeja a migração do shell antes de aplicar o bloco", async () => {
    using host = debianLocal();
    using busca = spyOn(Bun, "which").mockImplementation(nome => nome === "zsh" ? "/bin/zsh" : null);
    using execucao = spyOn(runner, "realRunner").mockImplementation(() => { throw Error("executor de mutação chamado"); });
    const rc = join(pasta, ".zshrc");
    const legado = "# 1. PATH CONFIGURATION (Must come first!)\n# ajuste local\n";
    writeFileSync(rc, legado);
    const init = { done: true, prerequisites: desktop.items.filter(item => item.initOnly).map(item => item.id) };
    writeFileSync(join(estado, "config.json"), JSON.stringify({ schemaVersion: 1, init }));
    chmodSync(estado, 0o755);

    const resultado = await executar(doctorCommand, { fix: true, "dry-run": true });
    expect(resultado.code).toBe(ExitCode.CONFIG);
    expect(resultado.data).toMatchObject({ dryRun: true, applied: [], ok: false });
    const ids = (resultado.data as { steps: { id: string }[] }).steps.map(step => step.id);
    expect(ids).toContain("migrate-zshrc");
    expect(ids.indexOf("shell-block")).toBeGreaterThan(ids.indexOf("migrate-zshrc"));
    expect(execucao).not.toHaveBeenCalled();
    expect(statSync(estado).mode & 0o777).toBe(0o755);
    expect(readdirSync(estado)).toEqual(["config.json"]);
    expect(readFileSync(rc, "utf8")).toBe(legado);
    expect(existsSync(join(pasta, ".zshrc.local"))).toBe(false);
    expect(existsSync(join(pasta, ".local"))).toBe(false);
  });

  test("CLI mostra o plano em JSON com o perfil vazio e dá precedência ao reparo Windows", () => {
    rmSync(estado, { recursive: true });
    function doctor(...flags: string[]) {
      const proc = Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), "desktop", "doctor", ...flags, "--dry-run", "--json"], { env: { ...process.env } });
      return { code: proc.exitCode, data: JSON.parse(proc.stdout.toString()).data };
    }
    const fix = doctor("--fix");
    expect(fix.code).toBe(ExitCode.CONFIG);
    expect(fix.data).toMatchObject({ dryRun: true, applied: [], ok: false, steps: [
      expect.objectContaining({ id: "state-directories", action: expect.stringContaining(estado) }),
      expect.objectContaining({ id: "local-bin" }),
    ] });
    const repair = doctor("--repair-windows");
    expect(repair.code).toBe(ExitCode.SUCCESS);
    expect(repair.data).toMatchObject({ dryRun: true, steps: [
      expect.objectContaining({ id: "dism-restorehealth" }), expect.objectContaining({ id: "sfc-scannow" }),
    ] });
    expect(doctor("--repair-windows", "--fix")).toEqual(repair);
    expect(doctor("--fix", "--repair-windows")).toEqual(repair);
    expect(existsSync(estado)).toBe(false);
    expect(existsSync(join(pasta, ".local", "bin"))).toBe(false);
  });

  test.skipIf(process.platform === "win32")("CLI em TTY mostra a prévia sem popular o cache de atualização", async () => {
    rmSync(estado, { recursive: true });
    const fixture = join(pasta, "versao.ts");
    writeFileSync(fixture, 'globalThis.fetch = async () => Response.json({channels:{stable:{version:"99.0.0",minimum:"1.0.0"}}})');
    async function doctor(...flags: string[]) {
      const partes: Buffer[] = [];
      const proc = Bun.spawn([process.execPath, "--preload", fixture, join(import.meta.dir, "../../main.ts"), "desktop", "doctor", ...flags], {
        env: { ...process.env, NO_COLOR: "1" },
        terminal: { data: (_tty, dados) => partes.push(Buffer.from(dados)) },
      });
      try {
        expect(await proc.exited).toBe(ExitCode.CONFIG);
        return Buffer.concat(partes).toString();
      } finally { proc.terminal?.close(); }
    }
    const previa = await doctor("--fix", "--dry-run");
    expect(previa).toContain("doctor --fix (dry run)");
    expect(previa).toContain("0700");
    expect(previa).toContain(join(pasta, ".local", "bin"));
    expect(existsSync(estado)).toBe(false);
    expect(existsSync(join(pasta, ".local", "bin"))).toBe(false);
    await doctor();
    const cache = JSON.parse(readFileSync(join(estado, "state", "update-check.json"), "utf8"));
    expect(cache.manifest.channels.stable.version).toBe("99.0.0");
  });

  test("CLI usa a edição e o init migrados em memória e guarda os originais na execução normal", () => {
    const fixture = join(pasta, "migracoes.ts");
    const store = pathToFileURL(join(import.meta.dir, "../state/store.ts")).href;
    const init = { done: true, system: "debian", prerequisites: desktop.items.filter(item => item.initOnly).map(item => item.id) };
    writeFileSync(fixture, [
      `import { registerMigration } from ${JSON.stringify(store)};`,
      'registerMigration("edition.json", 0, d => ({ edition: d.edicao }));',
      'registerMigration("config.json", 0, d => ({ init: d.inicializacao }));',
    ].join("\n"));
    const originais = { "edition.json": JSON.stringify({ edicao: "desktop" }), "config.json": JSON.stringify({ inicializacao: init }) };
    for (const [nome, dados] of Object.entries(originais)) writeFileSync(join(estado, nome), dados);
    function diagnosticar(...flags: string[]) {
      return Bun.spawnSync([process.execPath, "--preload", fixture, join(import.meta.dir, "../../main.ts"), "doctor", "--json", ...flags], { env: { ...process.env } });
    }
    const previa = diagnosticar("--fix", "--dry-run");
    expect(JSON.parse(previa.stdout.toString()).data).toMatchObject({
      applied: [], dryRun: true, findings: expect.arrayContaining([expect.objectContaining({ id: "init", level: "ok" })]),
    });
    expect(readdirSync(estado).sort()).toEqual(Object.keys(originais).sort());
    for (const [nome, dados] of Object.entries(originais)) expect(readFileSync(join(estado, nome), "utf8")).toBe(dados);
    const normal = diagnosticar();
    expect(JSON.parse(normal.stdout.toString()).data.findings).toContainEqual(expect.objectContaining({ id: "init", level: "ok" }));
    const backups = readdirSync(join(estado, "backups"));
    expect(backups).toHaveLength(2);
    for (const [nome, dados] of Object.entries(originais)) {
      expect(JSON.parse(readFileSync(join(estado, nome), "utf8")).schemaVersion).toBe(1);
      const copia = backups.find(arquivo => arquivo.startsWith(nome + ".schema-0."));
      expect(copia).toBeDefined();
      expect(readFileSync(join(estado, "backups", copia!), "utf8")).toBe(dados);
    }
  });

  test("CLI recusa schema antigo sem migração e preserva o original e os backups na prévia", () => {
    const original = JSON.stringify({ schemaVersion: 0, item: "histórico" });
    for (const file of ["config.json", "edition.json"]) {
      const arquivo = join(estado, file);
      writeFileSync(arquivo, original);
      // Sem edição explícita, a leitura de edition.json ocorre antes de startup.
      const edicao = file === "edition.json" ? [] : ["desktop"];
      const proc = Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), ...edicao, "doctor", "--fix", "--dry-run", "--json"], { env: { ...process.env } });
      expect(proc.exitCode).toBe(file === "edition.json" ? ExitCode.CONFIG : ExitCode.GENERIC_ERROR);
      expect(JSON.parse(proc.stdout.toString()).error.message).toContain("No migration for " + file + " from schema 0");
      expect(readFileSync(arquivo, "utf8")).toBe(original);
      expect(readdirSync(estado)).toEqual([file]);
      rmSync(arquivo);
    }
  });

  test.skipIf(process.platform === "win32")("doctor --fix corrige as permissões e reavalia o que ainda exige init", async () => {
    using host = debianLocal();
    chmodSync(estado, 0o755);
    const localBin = join(pasta, ".local", "bin");
    const rc = join(pasta, ".zshrc");
    writeFileSync(rc, "# configuração da fixture\n");
    const antes = await executar(doctorCommand);
    expect(antes.data).toMatchObject({ runtime: expect.arrayContaining([{ name: "directory", status: "fail", detail: expect.any(String) }]) });
    const depois = await executar(doctorCommand, { fix: true });
    expect(depois.code).toBe(ExitCode.CONFIG);
    expect(depois.data).toMatchObject({
      applied: expect.arrayContaining(["~/.setupvibe mode 700", "local-bin"]),
      runtime: expect.arrayContaining([expect.objectContaining({ name: "directory", status: "ok" })]),
      findings: expect.arrayContaining([
        expect.objectContaining({ id: "init", level: "fail" }),
        expect.objectContaining({ id: "local-bin", level: "ok" }),
      ]),
    });
    expect(statSync(estado).mode & 0o777).toBe(0o700);
    expect(statSync(localBin).isDirectory()).toBe(true);
    expect(readFileSync(rc, "utf8")).toBe("# configuração da fixture\n");
    expect(typeof depois.text === "function" ? depois.text() : depois.text).toContain("Applied");
  });

  test.skipIf(process.platform === "win32")("doctor distingue init completo de falha na configuração do runtime", async () => {
    using host = debianLocal();
    const init = { done: true, at: "2026-01-02", version: manifest.version, system: "debian",
      prerequisites: desktop.items.filter(item => item.initOnly).map(item => item.id) };
    writeFileSync(join(estado, "config.json"), JSON.stringify({ schemaVersion: 1, init }));
    writeFileSync(join(pasta, ".zshrc"), "# >>> setupvibe >>>\n# <<< setupvibe <<<\n");
    const saudavel = await executar(doctorCommand);
    expect(saudavel.code).toBe(ExitCode.SUCCESS);
    expect(saudavel.data).toMatchObject({ ok: true, findings: expect.arrayContaining([
      expect.objectContaining({ id: "init", level: "ok" }),
      expect.objectContaining({ id: "shell", level: "ok" }),
    ]) });
    const arquivo = join(estado, "settings.json");
    writeFileSync(arquivo, "json inválido");
    const invalido = await executar(doctorCommand);
    expect(invalido.code).toBe(ExitCode.CONFIG);
    expect(invalido.data).toMatchObject({ ok: false, runtime: expect.arrayContaining([
      expect.objectContaining({ name: "settings", status: "fail" }),
    ]) });
    expect(readFileSync(arquivo, "utf8")).toBe("json inválido");
  });

  test.skipIf(process.platform === "win32")("doctor recusa o reparo Windows fora do Windows antes de criar um log", async () => {
    const resultado = await executar(doctorCommand, { "repair-windows": true });
    expect(resultado.code).toBe(ExitCode.UNSUPPORTED_SYSTEM);
    expect((await executar(doctorCommand, { fix: true, "repair-windows": true })).code).toBe(ExitCode.UNSUPPORTED_SYSTEM);
    expect(readdirSync(estado)).toEqual([]);
  });

  test("importação recusa segredo na entrada antes de alterar a seleção", async () => {
    const arquivo = join(pasta, "answers.json");
    writeFileSync(arquivo, JSON.stringify({ ghToken: "segredo-ficticio", only: ["go"] }));
    const selecao = join(estado, "selection.json");
    const anterior = JSON.stringify({ schemaVersion: 1, items: [] });
    writeFileSync(selecao, anterior);
    const resultado = await executar(configSubcommands.find(c => c.name === "import")!, {}, [arquivo]);
    expect(resultado.code).toBe(ExitCode.USAGE);
    expect(resultado.text).toContain("must not contain secrets (ghToken)");
    expect(JSON.stringify(resultado)).not.toContain("segredo-ficticio");
    expect(readFileSync(selecao, "utf8")).toBe(anterior);
    expect(readdirSync(estado)).toEqual(["selection.json"]);
  });

  test("report --output inclui a última falha e os eventos do log mais recente", async () => {
    using host = debianLocal();
    mkdirSync(join(estado, "logs"));
    writeFileSync(join(estado, "logs", "01.log"), "evento antigo");
    writeFileSync(join(estado, "logs", "02.log"), "evento recente");
    writeFileSync(join(estado, "last-run.json"), JSON.stringify({
      finishedAt: "2026-01-02", results: [{ id: "go", status: "fail", message: "falha da fixture" }],
    }));
    const arquivo = join(pasta, "relatorio.md");
    const resultado = await executar(reportCommand, { output: arquivo });
    const gravado = readFileSync(arquivo, "utf8");
    expect(resultado.data).toEqual({ markdown: gravado });
    expect(gravado).toContain("✗ go: falha da fixture");
    expect(gravado).toContain("evento recente");
    expect(gravado).not.toContain("evento antigo");
  });

  test("prévia de desinstalação preserva o executável, o backup e a seleção", async () => {
    using host = debianLocal();
    const bin = join(pasta, ".local", "bin");
    mkdirSync(bin, { recursive: true });
    const alvo = join(bin, "setupvibe");
    writeFileSync(alvo, "binário anterior");
    mkdirSync(join(estado, "backups"));
    const backup = join(estado, "backups", "original");
    writeFileSync(backup, "backup original");
    const selecao = JSON.stringify({ schemaVersion: 1, items: [{ id: "go", version: "1", status: "ok" }] });
    writeFileSync(join(estado, "selection.json"), selecao);
    const resultado = await executar(selfCommand.subcommands![0]!, { items: true, "keep-data": true, "dry-run": true });
    expect(resultado.data).toMatchObject({ dryRun: true, steps: expect.arrayContaining([
      expect.objectContaining({ id: "go" }),
      expect.objectContaining({ id: "binary:" + alvo }),
      expect.objectContaining({ id: "data", commands: [expect.stringContaining(join(estado, "shell"))] }),
    ]) });
    expect(readFileSync(alvo, "utf8")).toBe("binário anterior");
    expect(readFileSync(backup, "utf8")).toBe("backup original");
    expect(readFileSync(join(estado, "selection.json"), "utf8")).toBe(selecao);
  });

  describe("upgrade", () => {
    const nova = "99.0.0";
    const publicado = "binário da release\n";
    const asset = upgradeAsset("setupvibe", process.platform, process.arch)!;
    const base = RELEASES_BASE + "/v" + nova;
    let alvo: string;
    let respostas: Map<string, string>;
    let consultas: string[];
    let argvOriginal: string[];
    let execOriginal: string;
    let cosign: string | null;
    let restaurarBusca: () => void;

    beforeEach(() => {
      alvo = join(pasta, "setupvibe");
      writeFileSync(alvo, "versão instalada");
      // O destino que selfArgv resolve é sempre um arquivo descartável.
      argvOriginal = process.argv;
      execOriginal = process.execPath;
      process.argv = ["bun", "setupvibe"];
      process.execPath = alvo;
      cosign = null;
      const busca = spyOn(Bun, "which").mockImplementation(nome => nome === "cosign" ? cosign : null);
      restaurarBusca = () => busca.mockRestore();
      consultas = [];
      respostas = new Map([
        [VERSION_MANIFEST_URL, JSON.stringify({ channels: {
          stable: { version: manifest.version, minimum: manifest.version },
          beta: { version: nova, minimum: manifest.version },
        } })],
        [base + "/" + asset, publicado],
        [base + "/SHA256SUMS", digest(publicado) + "  " + asset + "\n"],
      ]);
    });

    afterEach(() => {
      restaurarBusca();
      process.argv = argvOriginal;
      process.execPath = execOriginal;
    });

    function redeSimulada() {
      const responder = async (entrada: Parameters<typeof fetch>[0]) => {
        const url = String(entrada);
        consultas.push(url);
        const corpo = respostas.get(url);
        return corpo === undefined ? new Response(null, { status: 404 }) : new Response(corpo);
      };
      return spyOn(globalThis, "fetch").mockImplementation(Object.assign(responder, { preconnect: () => {} }));
    }

    test("manifesto indisponível preserva o cache e o executável", async () => {
      using rede = redeSimulada();
      respostas.delete(VERSION_MANIFEST_URL);
      mkdirSync(join(estado, "state"));
      const cache = join(estado, "state", "update-check.json");
      writeFileSync(cache, "cache anterior");
      const resultado = await executar(upgradeCommand);
      expect(resultado.code).toBe(ExitCode.NETWORK_OR_API);
      expect(resultado.data).toMatchObject({ source: "offline" });
      expect(consultas).toEqual([VERSION_MANIFEST_URL]);
      expect(readFileSync(cache, "utf8")).toBe("cache anterior");
      expect(readFileSync(alvo, "utf8")).toBe("versão instalada");
    });

    test("consulta usa o canal salvo, aceita o canal explícito e recusa instalar pelo fonte", async () => {
      using rede = redeSimulada();
      writeFileSync(join(estado, "config.json"), JSON.stringify({ schemaVersion: 1, channel: "beta" }));
      expect((await executar(upgradeCommand, { check: true })).data).toMatchObject({ latest: nova, updateAvailable: true });
      expect((await executar(upgradeCommand, { channel: "stable" })).data).toMatchObject({ latest: manifest.version, updateAvailable: false });
      process.argv = ["bun", "main.ts"];
      expect((await executar(upgradeCommand)).code).toBe(ExitCode.USAGE);
      expect(consultas).toEqual(Array(3).fill(VERSION_MANIFEST_URL));
      expect(readFileSync(alvo, "utf8")).toBe("versão instalada");
    });

    test("rejeita soma ausente ou divergente e só substitui o executável com o hash correto", async () => {
      using rede = redeSimulada();
      const lista = base + "/SHA256SUMS";
      respostas.set(lista, digest(publicado) + "  outro-arquivo\n");
      const ausente = await executar(upgradeCommand, { channel: "beta" });
      expect(ausente.code).toBe(ExitCode.NETWORK_OR_API);
      expect(ausente.text).toContain(asset + " is not listed");
      expect(readFileSync(alvo, "utf8")).toBe("versão instalada");

      respostas.set(lista, digest("outro conteúdo") + "  " + asset);
      await expect(executar(upgradeCommand, { channel: "beta" })).rejects.toThrow("Checksum mismatch for " + asset);
      expect(readFileSync(alvo, "utf8")).toBe("versão instalada");

      respostas.set(lista, digest(publicado) + "  " + asset);
      const atualizado = await executar(upgradeCommand, { channel: "beta" });
      expect(atualizado.data).toMatchObject({ upgraded: true, path: alvo, signature: "skipped" });
      expect(readFileSync(alvo, "utf8")).toBe(publicado);
    });

    test("falha ao substituir o destino remove o temporário e preserva o diretório", async () => {
      using rede = redeSimulada();
      process.execPath = estado;
      const resultado = await executar(upgradeCommand, { channel: "beta" });
      expect(resultado.code).toBe(ExitCode.PERMISSION);
      expect(resultado.text).toContain(estado);
      expect(statSync(estado).isDirectory()).toBe(true);
      expect(existsSync(join(pasta, ".setupvibe.upgrade-" + process.pid))).toBe(false);
    });

    test("a última tag legada dispensa o bundle e a primeira assinada exige o arquivo", async () => {
      using rede = redeSimulada();
      const cosign = join(pasta, "cosign");
      expect(await verifySignature(base, "", "2.0.0-dev.12", cosign)).toBe("skipped");
      expect(consultas).toEqual([]);
      expect(await verifySignature(base, "", "2.0.0-dev.13", cosign)).toBe("invalid");
      expect(consultas).toEqual([base + "/SHA256SUMS.sigstore.json"]);
    });

    test.skipIf(process.platform === "win32")("cosign recebe a soma e o bundle e seu veredito controla a substituição", async () => {
      using rede = redeSimulada();
      cosign = join(pasta, "cosign");
      writeFileSync(cosign, [
        "#!/bin/sh", 'test "$1" = verify-blob || exit 1',
        'IFS= read -r bundle < "$3" || exit 1', 'IFS= read -r soma < "$8" || exit 1',
        'test "$bundle" = "bundle aceito" && test "$soma" = "' + digest(publicado) + "  " + asset + '"',
      ].join("\n") + "\n", { mode: 0o755 });
      const url = base + "/SHA256SUMS.sigstore.json";
      respostas.set(url, "bundle recusado\n");
      const rejeitado = await executar(upgradeCommand, { channel: "beta" });
      expect(rejeitado.code).toBe(ExitCode.NETWORK_OR_API);
      expect(rejeitado.data).toMatchObject({ signature: "invalid" });
      expect(readFileSync(alvo, "utf8")).toBe("versão instalada");
      respostas.set(url, "bundle aceito\n");
      const aceito = await executar(upgradeCommand, { channel: "beta" });
      expect(aceito.data).toMatchObject({ upgraded: true, signature: "verified" });
      expect(readFileSync(alvo, "utf8")).toBe(publicado);
    });
  });
});
