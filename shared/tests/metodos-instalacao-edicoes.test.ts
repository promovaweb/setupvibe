import { describe, expect, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import desktopJson from "../../desktop/inventory.json";
import omarchyJson from "../../omarchy/inventory.json";
import serverJson from "../../server/inventory.json";
import type { Cmd, CmdResult, Runner } from "../exec/runner";
import {
  aptRepositorySteps, expandArg, expandHome, fetchWithRetries, itemSteps, miseSteps, nativeInstallCmd,
  usesPacman, verifyCmd, verifyOutputMatches,
} from "../install/methods";
import type { Inventory, Item, System } from "../inventory";
import { homedir } from "../system/home";
import { removePlan } from "../ops/inventory-ops";

const desktop = desktopJson as Inventory;
const omarchy = omarchyJson as Inventory;
const servidor = serverJson as Inventory;

function item(id: string, inventario = desktop): Item {
  const encontrado = inventario.items.find(i => i.id === id);
  if (!encontrado) throw Error(`Item ausente no catálogo: ${id}`);
  return encontrado;
}

function ambiente(chave: string, valor?: string) {
  const anterior = process.env[chave];
  if (valor === undefined) delete process.env[chave];
  else process.env[chave] = valor;
  return { [Symbol.dispose]() {
    if (anterior === undefined) delete process.env[chave];
    else process.env[chave] = anterior;
  } };
}

function perfil() {
  const home = mkdtempSync(join(tmpdir(), "setupvibe-metodos-"));
  const cache = ambiente("SETUPVIBE_CACHE_DIR", join(home, "cache"));
  return { home, [Symbol.dispose]() {
    cache[Symbol.dispose]();
    rmSync(home, { recursive: true, force: true });
  } };
}

const sucesso: CmdResult = { code: 0, stdout: "", stderr: "" };
function gravador(responder: (cmd: Cmd) => CmdResult = () => sucesso) {
  const comandos: Cmd[] = [];
  const runner: Runner = { dryRun: false, async exec(cmd) {
    comandos.push(cmd);
    return responder(cmd);
  } };
  return { comandos, runner };
}

function transporte(responder: (url: string) => Response) {
  const busca = async (url: Parameters<typeof fetch>[0]) => responder(String(url));
  return spyOn(globalThis, "fetch").mockImplementation(Object.assign(busca, { preconnect() {} }));
}

function etapas(alvo: Item, sistema: System, home: string, inventario = desktop) {
  return itemSteps(alvo, sistema, { home, inventory: inventario, arch: "x64" });
}

describe("planos por edição", () => {
  test.each([
    { host: "linux", sistema: "windows", id: "go", binario: "mise.exe", args: ["unuse", "--global", "--yes", "go"] },
    { host: "win32", sistema: "debian", id: "go", binario: "mise", args: ["unuse", "--global", "--yes", "go"] },
    { host: "win32", sistema: "debian", id: "rails", binario: "mise", args: ["exec", "--", "gem", "uninstall", "rails", "--all", "--executables", "--ignore-dependencies"] },
  ] as const)("a remoção de $id para $sistema usa o mise do destino mesmo em $host", ({ host, sistema, id, binario, args }) => {
    using pasta = perfil();
    const plataforma = Object.getOwnPropertyDescriptor(process, "platform")!;
    try {
      Object.defineProperty(process, "platform", { ...plataforma, value: host });
      const plano = removePlan([item(id)], sistema, { home: pasta.home });
      expect(plano.refused).toEqual([]);
      expect(plano.steps[0]!.commands).toEqual([{ argv: [join(pasta.home, ".local", "bin", binario), ...args] }]);
    } finally {
      Object.defineProperty(process, "platform", plataforma);
    }
  });

  test("Homebrew distingue cask e fórmula na instalação e na remoção", () => {
    using pasta = perfil();
    const itens = [item("docker"), item("media-tools")];
    const sufixos = [["--cask", "docker-desktop"], ["ffmpeg"]];
    const instalar = itens.flatMap(i => etapas(i, "macos", pasta.home)[0]!.commands);
    expect(instalar.map(c => c.argv)).toEqual(sufixos.map(s => ["brew", "install", ...s]));
    expect(instalar.every(c => c.env?.NONINTERACTIVE === "1")).toBe(true);
    const plano = removePlan(itens, "macos", { home: pasta.home, includeNative: true });
    expect(plano.refused).toEqual([]);
    expect(plano.steps.map(s => s.commands[0]!.argv)).toEqual(sufixos.map(s => ["brew", "uninstall", ...s]));
  });

  test("WinGet remove individualmente os pacotes do grupo e preserva o item indisponível", () => {
    using pasta = perfil();
    const plano = removePlan([item("network-tools", servidor), item("docker")], "windows", { home: pasta.home, includeNative: true });
    expect(plano.refused).toEqual([{ id: "docker", reason: "not available on windows" }]);
    expect(plano.steps[0]!.commands.map(c => c.argv)).toEqual(
      ["Insecure.Nmap", "Ookla.Speedtest.CLI", "aristocratos.btop4win"].map(id =>
        ["winget", "uninstall", "--exact", "--id", id, "--silent", "--disable-interactivity"]),
    );
    expect(() => nativeInstallCmd("windows", ["git"])).toThrow("No native package manager for windows");
  });

  test("Omarchy instala e remove o mesmo PHP no diretório isolado do mise", () => {
    using pasta = perfil();
    const php = item("php", omarchy);
    const spec = `php@${php.version}`;
    const env = { MISE_DATA_DIR: join(pasta.home, ".setupvibe", "omarchy", "mise"), MISE_LOCKFILE: "false" };
    expect(etapas(php, "omarchy", pasta.home, omarchy)[0]!.commands).toEqual([{ argv: ["mise", "install", "--yes", spec], env, retries: 3 }]);
    expect(removePlan([php], "omarchy", { home: pasta.home }).steps[0]!.commands).toEqual([{ argv: ["mise", "uninstall", spec], env }]);
    expect(usesPacman("omarchy")).toBe(true);
    expect(usesPacman("wsl")).toBe(false);
  });

  test("Laravel e Rails usam seus gerenciadores com a versão do catálogo", () => {
    using pasta = perfil();
    const laravel = item("laravel-installer");
    const rails = item("rails");
    expect(etapas(laravel, "debian", pasta.home)[0]!.commands[0]!.argv).toEqual([
      "composer", "global", "require", "--no-interaction", `laravel/installer:${laravel.version}`,
    ]);
    expect(etapas(rails, "macos", pasta.home)[0]!.commands[0]!.argv).toEqual([
      join(pasta.home, ".local", "bin", "mise"), "exec", "--", "gem", "install", "rails", "-v", rails.version, "--no-document",
    ]);
  });

  test("APT mantém conflitos, pacotes obrigatórios e complementos em comandos distintos", () => {
    using pasta = perfil();
    const docker = item("docker");
    const entrada = docker.install["debian-family"]!;
    const comOpcional: Item = { ...docker, install: { "debian-family": { ...entrada, optional: ["docker-ce-rootless-extras"] } } };
    const plano = itemSteps(comOpcional, "zorin", {
      home: pasta.home, arch: "arm64", inventory: desktop, distro: { distro: "ubuntu", codename: "noble" },
    });
    const [conflitos, obrigatorios, opcionais] = plano[1]!.commands;
    expect(conflitos).toEqual({ argv: ["apt-get", "remove", "-y", ...entrada.conflicts!], sudo: true, optional: true });
    expect(obrigatorios!.argv.slice(-entrada.packages!.length)).toEqual(entrada.packages!);
    expect(obrigatorios!.optional).toBeUndefined();
    expect(opcionais).toEqual({ ...obrigatorios, argv: [...obrigatorios!.argv.slice(0, -entrada.packages!.length), "docker-ce-rootless-extras"], optional: true });
  });

  test("o plano identifica sistema sem entrada, repositório desconhecido e distribuição ausente", () => {
    using pasta = perfil();
    const docker = item("docker");
    expect(() => etapas(item("php", omarchy), "wsl", pasta.home, omarchy)).toThrow("php has no install entry for wsl");
    expect(() => etapas(docker, "debian", pasta.home, { ...desktop, repositories: {} })).toThrow("docker uses the unknown repository docker");
    expect(() => etapas(docker, "debian", pasta.home)).toThrow("docker needs distribution information");
  });

  test("a versão mínima admite igualdade e segmentos zero e recusa saída sem versão", () => {
    const claude = item("claude-code");
    const minima = claude.verify.expect!.slice(2);
    expect(verifyOutputMatches(claude, `Claude Code ${minima}`)).toBe(true);
    expect(verifyOutputMatches(claude, `Claude Code ${minima}.0`)).toBe(true);
    expect(verifyOutputMatches(claude, minima.split(".").slice(0, 2).join("."))).toBe(false);
    expect(verifyOutputMatches(claude, "comando indisponível")).toBe(false);
  });
});

describe("assinatura do repositório APT", () => {
  const repo = desktop.repositories.docker!;
  const etapa = aptRepositorySteps("docker", repo, { distro: "debian", codename: "trixie" });
  const fpr = (valor: string) => `fpr:::::::::${valor}:`;
  const chave = "/etc/apt/keyrings/setupvibe-docker.gpg";
  const lista = "/etc/apt/sources.list.d/setupvibe-docker.list";

  test("só escreve a origem assinada depois de conferir a chave primária", async () => {
    const { runner, comandos } = gravador(() => ({ ...sucesso, stdout: ["pub:", fpr(repo.fingerprints[0]!), "sub:", fpr("ABCD")].join("\n") }));
    await etapa.action!(runner);
    expect(comandos).toEqual([
      { argv: ["gpg", "--show-keys", "--with-colons", "/tmp/setupvibe-docker.key"] },
      { argv: ["gpg", "--dearmor", "--yes", "-o", chave, "/tmp/setupvibe-docker.key"], sudo: true },
      { argv: ["chmod", "0644", chave], sudo: true },
      { argv: ["tee", lista], input: `deb [signed-by=${chave}] https://download.docker.com/linux/debian trixie stable\n`, sudo: true },
      { argv: ["apt-get", "update"], sudo: true },
    ]);
  });

  test.each([
    ["ausente", "pub:", "missing"],
    ["subchave permitida com primária divergente", [fpr("ABCD"), fpr(repo.fingerprints[0]!)].join("\n"), "ABCD"],
  ])("recusa impressão digital %s antes da primeira escrita", async (_caso, stdout, detalhe) => {
    const { runner, comandos } = gravador(() => ({ ...sucesso, stdout }));
    await expect(etapa.action!(runner)).rejects.toThrow(`Key fingerprint ${detalhe} for docker does not match`);
    expect(comandos).toHaveLength(1);
  });

  test("uma falha na escrita da lista interrompe a atualização do índice", async () => {
    const { runner, comandos } = gravador(c => c.argv[0] === "tee"
      ? { code: 1, stdout: "", stderr: "sem espaço\n" }
      : { ...sucesso, stdout: fpr(repo.fingerprints[0]!) });
    await expect(etapa.action!(runner)).rejects.toThrow(`tee ${lista} failed: sem espaço`);
    expect(comandos.at(-1)!.argv[0]).toBe("tee");
  });
});

describe("downloads com transporte local e executor simulado", () => {
  const conteudo = "conteúdo inerte da fixture\n";
  const sha256 = createHash("sha256").update(conteudo).digest("hex");
  const sha384 = createHash("sha384").update(conteudo).digest("hex");

  test("a fonte do macOS usa cache verificado e recusa cache corrompido antes do unzip", async () => {
    using pasta = perfil();
    const fontes = item("nerd-fonts");
    const entrada = fontes.install.macos!;
    const arquivo = entrada.files![0]!;
    const alvo: Item = { ...fontes, install: { macos: { ...entrada, files: [{ ...arquivo, sha256 }] } } };
    const url = arquivo.url.replace("{version}", fontes.version);
    using rede = transporte(endereco => {
      expect(endereco).toBe(url);
      return new Response(conteudo);
    });
    const etapa = etapas(alvo, "macos", pasta.home)[0]!;
    const zip = join(pasta.home, ".setupvibe", "tmp", "FiraCode.zip");
    const cache = join(pasta.home, "cache", "downloads", sha256);
    const { runner, comandos } = gravador();
    await etapa.action!(runner);
    expect(readFileSync(cache, "utf8")).toBe(conteudo);
    expect(comandos).toEqual([{ argv: ["unzip", "-o", "-q", zip, "-d", join(pasta.home, "Library", "Fonts")] }]);
    rmSync(zip);
    const falha = gravador(() => ({ code: 1, stdout: "", stderr: "arquivo inválido\n" }));
    await expect(etapa.action!(falha.runner)).rejects.toThrow("unzip failed for FiraCode.zip: arquivo inválido");
    expect(readFileSync(zip, "utf8")).toBe(conteudo);
    expect(falha.comandos).toEqual(comandos);
    rmSync(zip);
    writeFileSync(cache, "bytes divergentes");
    await expect(etapa.action!(runner)).rejects.toThrow(`Checksum mismatch for ${cache}`);
    expect(existsSync(zip)).toBe(false);
    expect(comandos).toHaveLength(1);
    expect(rede).toHaveBeenCalledTimes(1);
  });

  test("mise sem hash embutido exige o nome e o digest do binário na lista da release", async () => {
    using pasta = perfil();
    const mise = { ...item("mise"), version: "2099.1.0" };
    const nome = `mise-v${mise.version}-macos-arm64`;
    const base = `https://github.com/jdx/mise/releases/download/v${mise.version}`;
    const lista = base + "/SHASUMS256.txt";
    const destino = join(pasta.home, ".local", "bin", "mise");
    let somas = `${sha256}  outro-arquivo`;
    using rede = transporte(url => {
      if (url === lista) return new Response(somas);
      expect(url).toBe(`${base}/${nome}`);
      return new Response(conteudo);
    });
    const etapa = miseSteps(mise, "macos", "arm64", pasta.home)[0]!;
    const { runner, comandos } = gravador();
    await expect(etapa.action!(runner)).rejects.toThrow(`${nome} is not in ${lista}`);
    expect(existsSync(destino)).toBe(false);
    somas = `${sha256}  ./${nome}\n`;
    await etapa.action!(runner);
    expect(readFileSync(destino, "utf8")).toBe(conteudo);
    expect(comandos).toEqual([]);
    expect(rede.mock.calls.map(c => c[0])).toEqual([`${base}/${nome}`, lista, `${base}/${nome}`, lista]);
  });

  test("Composer valida SHA-384, expande os argumentos e informa a última linha de erro do PHP", async () => {
    using pasta = perfil();
    const composer = item("composer");
    const instalador = join(pasta.home, ".setupvibe", "tmp", "composer-installer");
    const php = join(pasta.home, ".local", "share", "mise", "shims", "php");
    let assinatura = "0".repeat(96);
    using rede = transporte(url => {
      if (url === "https://composer.github.io/installer.sig") return new Response(assinatura);
      expect(url).toBe("https://getcomposer.org/installer");
      return new Response(conteudo);
    });
    using busca = spyOn(Bun, "which").mockReturnValue(php);
    const etapa = etapas(composer, "debian", pasta.home)[0]!;
    const { runner, comandos } = gravador(() => ({ code: 2, stdout: "", stderr: "contexto\nfalha no PHP\n" }));
    await expect(etapa.action!(runner)).rejects.toThrow("Checksum mismatch");
    expect(existsSync(instalador)).toBe(false);
    expect(comandos).toHaveLength(0);
    assinatura = sha384 + "  instalador\n";
    await expect(etapa.action!(runner)).rejects.toThrow("Installer for composer exited with 2: falha no PHP");
    expect(comandos[0]!.argv).toEqual([php, instalador, `--version=${composer.version}`, `--install-dir=${pasta.home}/.local/bin`, "--filename=composer"]);
    const prefixo = [join(pasta.home, ".local", "bin"), join(pasta.home, ".local", "share", "mise", "shims")].join(":");
    expect(comandos[0]!.env!.PATH).toStartWith(prefixo);
    expect(busca).toHaveBeenCalledWith("php", { PATH: comandos[0]!.env!.PATH });
    expect(existsSync(join(pasta.home, "cache", "downloads", sha384))).toBe(false);
  });

  test("instalador Unix sem digest usa bash quando a busca do intérprete falha", async () => {
    using pasta = perfil();
    using semCache = ambiente("SETUPVIBE_CACHE_DIR");
    using semPath = ambiente("PATH");
    using rede = transporte(url => {
      expect(url).toBe("https://claude.ai/install.sh");
      return new Response(conteudo);
    });
    using busca = spyOn(Bun, "which").mockReturnValue(null);
    const { runner, comandos } = gravador();
    await etapas(item("claude-code"), "macos", pasta.home)[0]!.action!(runner);
    const script = join(pasta.home, ".setupvibe", "tmp", "claude-code-installer");
    expect(readFileSync(script, "utf8")).toBe(conteudo);
    expect(comandos[0]!.argv).toEqual(["bash", script]);
    expect(comandos[0]!.env!.PATH).toBe([join(pasta.home, ".local", "bin"), join(pasta.home, ".local", "share", "mise", "shims")].join(":"));
  });

  test.each([
    { shell: "pwsh", resultado: sucesso },
    { shell: "powershell", resultado: { code: 17, stderr: "", stdout: "ignorar\num\ndois\ntrês\n" } },
    { shell: "pwsh", resultado: { code: 9, stderr: "erro do instalador", stdout: "outro texto" } },
  ])("instalador Windows usa $shell e trata o código $resultado.code", async ({ shell, resultado }) => {
    using pasta = perfil();
    using busca = spyOn(Bun, "which").mockReturnValue(shell === "pwsh" ? join(pasta.home, "pwsh.exe") : null);
    using rede = transporte(url => {
      expect(url).toBe("https://claude.ai/install.ps1");
      return new Response(conteudo);
    });
    const etapa = etapas(item("claude-code"), "windows", pasta.home)[0]!;
    const { runner, comandos } = gravador(() => resultado);
    const execucao = etapa.action!(runner);
    if (resultado.code === 0) await execucao;
    else await expect(execucao).rejects.toThrow(`Installer for claude-code exited with ${resultado.code}: ${resultado.stderr || "um dois três"}`);
    const script = join(pasta.home, ".setupvibe", "tmp", "claude-code-installer.ps1");
    expect(readFileSync(script, "utf8")).toBe(conteudo);
    expect(comandos).toEqual([{ argv: [shell, "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script], unsetEnv: ["PSModulePath"] }]);
  });

  test("o download repete erro de transporte e HTTP 503 antes de devolver o conteúdo", async () => {
    const url = "https://example.invalid/pacote";
    let tentativas = 0;
    using espera = spyOn(Bun, "sleep").mockResolvedValue(undefined);
    using rede = transporte(() => {
      tentativas++;
      if (tentativas === 1) throw new TypeError("conexão interrompida");
      return tentativas === 2 ? new Response(null, { status: 503 }) : new Response(conteudo);
    });
    const resposta = await fetchWithRetries(url, 200, 3);
    expect(await resposta.text()).toBe(conteudo);
    expect(espera.mock.calls).toEqual([[2000], [4000]]);
    expect(rede.mock.calls.map(c => c[0])).toEqual([url, url, url]);
  });

  test("HTTP 404 termina de imediato e HTTP 502 preserva o status ao esgotar tentativas", async () => {
    const url = "https://example.invalid/instalador";
    let status = 404;
    using espera = spyOn(Bun, "sleep").mockResolvedValue(undefined);
    using rede = transporte(() => new Response(null, { status }));
    await expect(fetchWithRetries(url, 200, 2)).rejects.toThrow(`Download failed for ${url}: HTTP 404`);
    expect(espera).not.toHaveBeenCalled();
    status = 502;
    await expect(fetchWithRetries(url, 200, 2)).rejects.toThrow(`Download failed for ${url}: HTTP 502`);
    expect(rede).toHaveBeenCalledTimes(3);
    expect(espera.mock.calls).toEqual([[2000]]);
  });
});

test("a verificação Windows incorpora os PATHs de usuário e máquina e expande só variáveis conhecidas", () => {
  using pasta = perfil();
  using local = ambiente("LOCALAPPDATA");
  using raiz = ambiente("SETUPVIBE_TESTE_RAIZ", "C:\\Programas");
  using ausente = ambiente("SETUPVIBE_TESTE_AUSENTE");
  const consulta = (saida: string) => ({ stdout: Buffer.from(saida) } as ReturnType<typeof Bun.spawnSync>);
  using registro = spyOn(Bun, "spawnSync")
    .mockImplementation(() => { throw Error("Consulta ao registro fora do plano"); })
    .mockReturnValueOnce(consulta("Path  REG_EXPAND_SZ  %SETUPVIBE_TESTE_RAIZ%\\cli"))
    .mockReturnValueOnce(consulta("Path  REG_SZ  %SETUPVIBE_TESTE_AUSENTE%\\bin"))
    .mockReturnValueOnce(consulta("valor ausente"))
    .mockReturnValueOnce(consulta("Path  REG_SZ  C:\\Ferramentas"));
  const plataforma = Object.getOwnPropertyDescriptor(process, "platform")!;
  try {
    Object.defineProperty(process, "platform", { ...plataforma, value: "win32" });
    const conferir = () => verifyCmd(item("node"), pasta.home, true);
    const cmd = conferir();
    expect(cmd.env!.Path).toBe(cmd.env!.PATH!);
    expect(cmd.env!.PATH).toStartWith([join(pasta.home, ".local", "bin"), join(pasta.home, "AppData", "Local", "mise", "shims"), ""].join(";"));
    expect(cmd.env!.PATH).toEndWith(";C:\\Programas\\cli;%SETUPVIBE_TESTE_AUSENTE%\\bin");
    expect(conferir().env!.PATH).toEndWith(";C:\\Ferramentas");
    expect(registro.mock.calls.slice(0, 2).map(c => c[0])).toEqual([
      ["reg", "query", "HKCU\\Environment", "/v", "Path"],
      ["reg", "query", "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment", "/v", "Path"],
    ]);
  } finally {
    Object.defineProperty(process, "platform", plataforma);
  }
});

test("o plano usa o perfil da sessão para destinos padrão e preserva caminhos absolutos", () => {
  const home = homedir();
  expect(expandArg("--install-dir=~/.local/bin")).toBe(`--install-dir=${home}/.local/bin`);
  expect(expandHome("~/Library/Fonts")).toBe(join(home, "Library", "Fonts"));
  expect(expandHome(tmpdir())).toBe(tmpdir());
  const mise = item("mise");
  const plano = miseSteps(mise, "windows", "x64");
  expect(plano[0]!.description).toContain(join(home, ".local", "bin", "mise.exe"));
  const go: Item = { ...item("go"), install: { all: { method: "mise" } } };
  expect(itemSteps(go, "windows", { arch: "x64", inventory: desktop })[0]!.commands[0]!.argv).toEqual([
    join(home, ".local", "bin", "mise.exe"), "use", "--global", "--yes", `go@${go.version}`,
  ]);
});

test("o verificador Unix mantém os dois diretórios gerenciados mesmo sem PATH herdado", () => {
  using pasta = perfil();
  using semPath = ambiente("PATH");
  using semVariante = ambiente("Path");
  const prefixo = [join(pasta.home, ".local", "bin"), join(pasta.home, ".local", "share", "mise", "shims")];
  expect(verifyCmd(item("go"), pasta.home, false).env!.PATH).toBe(prefixo.join(":"));
  using caminhoAlternativo = ambiente("Path", "/bin");
  expect(verifyCmd(item("go"), pasta.home, false).env!.PATH).toBe([...prefixo, "/bin"].join(":"));
});

test("um arquivo sem destino próprio vai para a pasta compartilhada", () => {
  using pasta = perfil();
  const fontes = item("nerd-fonts");
  const { files } = fontes.install.unix!;
  const semDestino: Item = { ...fontes, install: { unix: { method: "archive", files } } };
  const arquivos = etapas(semDestino, "debian", pasta.home);
  expect(arquivos.map(e => e.id)).toEqual(["nerd-fonts", "nerd-fonts:JetBrainsMono.zip"]);
  expect(arquivos[0]!.actionDescription).toEndWith(join(pasta.home, ".local", "share", "setupvibe"));
});

test("uma gem sem nome explícito usa o ID de Bundler", () => {
  using pasta = perfil();
  const bundler: Item = { ...item("bundler"), install: { unix: { method: "gem" } } };
  expect(etapas(bundler, "debian", pasta.home)[0]!.commands[0]!.argv.slice(-6)).toEqual([
    "gem", "install", bundler.id, "-v", bundler.version, "--no-document",
  ]);
});

test("um manifesto de digest sem algoritmo explícito usa SHA-256", async () => {
  using pasta = perfil();
  const composer = item("composer");
  const entrada = { ...composer.install.unix!, checksum: "https://example.invalid/composer.sha256" };
  delete entrada.checksumAlgorithm;
  const alvo: Item = { ...composer, install: { unix: entrada } };
  const dados = "fixture do instalador com digest SHA-256";
  const hash = createHash("sha256").update(dados).digest("hex");
  using rede = transporte(url => {
    if (url === entrada.checksum) return new Response(hash);
    expect(url).toBe(entrada.url!);
    return new Response(dados);
  });
  using busca = spyOn(Bun, "which").mockReturnValue(null);
  const etapa = etapas(alvo, "ubuntu", pasta.home)[0]!;
  expect(etapa.actionDescription).toContain(`${entrada.checksum} (sha256)`);
  const { runner, comandos } = gravador();
  await etapa.action!(runner);
  expect(comandos[0]!.argv[0]).toBe("php");
  expect(readFileSync(join(pasta.home, "cache", "downloads", hash), "utf8")).toBe(dados);
});

test("o download identifica a URL se o transporte rejeitar sem objeto Error", async () => {
  const url = "https://example.invalid/pacote-indisponivel";
  using rede = transporte(() => { throw "transporte encerrado"; });
  await expect(fetchWithRetries(url, 200, 1)).rejects.toThrow(`Download failed for ${url}`);
  expect(rede).toHaveBeenCalledTimes(1);
});
