/** Contrato do pack de menu com homes descartáveis e arquivos reais no Linux. */
import { afterEach, expect, test } from "bun:test";
import {
  chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
  statSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { noHome } from "../../omarchy/packs/arquivos.ts";
import { conteudoDo } from "../../omarchy/packs/manifest.ts";
import type { AcaoPack, OpcoesPack } from "../../omarchy/packs/operacao.ts";
import { omarchyPackCommand, operarPackOmarchy, packOmarchy } from "../commands/omarchy-pack.ts";
import type { Context } from "../core/cli/registry.ts";
import { digest } from "../state/checksum.ts";

const criados: string[] = [];
function novoHome() {
  const pasta = mkdtempSync(join(tmpdir(), "sv-pack-"));
  criados.push(pasta);
  return pasta;
}

afterEach(() => { for (const pasta of criados.splice(0)) rmSync(pasta, { recursive: true, force: true }); });
const linux = test.skipIf(process.platform !== "linux");
const [atalhos, portal] = packOmarchy.componentes;
const primeiro = atalhos!;
const segundo = portal!;
const aplicar = (home: string, acao: AcaoPack, opcoes: Partial<OpcoesPack> = {}) =>
  operarPackOmarchy(acao, { home, disponivel: () => true, ...opcoes });
const recibo = (pasta: string) => join(pasta, ".setupvibe/omarchy/packs/promovaweb/atalhos.json");
const soAtalhos = { componentes: ["atalhos"] };

function colocar(caminho: string, bytes: string | Buffer, modo = 0o644) {
  mkdirSync(dirname(caminho), { recursive: true });
  writeFileSync(caminho, bytes);
  chmodSync(caminho, modo);
}

test("o registro publica os cinco verbos e os arquivos do manifesto estão incorporados", async () => {
  expect(omarchyPackCommand.subcommands?.map(s => s.name)).toEqual(["list", "show", "install", "update", "remove"]);
  const show = omarchyPackCommand.subcommands!.find(s => s.name === "show")!;
  expect((await show.run!({ args: ["promovaweb"] } as Context)).data).toEqual(packOmarchy);
  expect(() => show.run!({ args: ["outro"] } as Context)).toThrow();
  for (const item of packOmarchy.componentes) {
    expect(digest(conteudoDo(item))).toBe(item.sha256);
    if (item.tipo === "atalho de menu") expect(conteudoDo(item)).toContain(`TryExec=${item.dependencia}\n`);
  }
});

linux("o plano não grava e a reexecução conserva os arquivos, seus recibos e o segundo home", () => {
  const pasta = novoHome(), outro = novoHome();
  expect(aplicar(pasta, "install", { dryRun: true, componentes: ["atalhos", "portal"] }).passos.map(p => p.etapa)).toEqual(["criar", "criar"]);
  expect(readdirSync(pasta)).toEqual([]);
  expect(aplicar(pasta, "install", soAtalhos).bloqueado).toBe(false);
  const destino = join(pasta, primeiro.destino);
  expect(readFileSync(destino, "utf8")).toBe(conteudoDo(primeiro).toString());
  const inode = statSync(recibo(pasta)).ino;
  expect(aplicar(pasta, "install", soAtalhos).passos[0]!.etapa).toBe("já instalado");
  expect(aplicar(pasta, "update", { componentes: ["atalhos", "portal"] }).passos.map(p => p.etapa)).toEqual(["já instalado", "fora da seleção instalada"]);
  expect(statSync(recibo(pasta)).ino).toBe(inode);
  expect(aplicar(outro, "remove").passos[0]!.etapa).toBe("fora da seleção instalada");
  expect(readdirSync(outro)).toEqual([]);
  expect(aplicar(pasta, "remove").passos[0]!.etapa).toBe("excluir");
  expect(existsSync(destino)).toBe(false);
  expect(existsSync(recibo(pasta))).toBe(false);
  expect(aplicar(pasta, "remove").bloqueado).toBe(false);
});

linux("uma colisão barra toda a seleção e a opção explícita preserva bytes e modo originais", () => {
  const pasta = novoHome(), destino = join(pasta, segundo.destino);
  const original = Buffer.from([0, 255, 13, 10]);
  colocar(destino, original, 0o640);
  const plano = aplicar(pasta, "install");
  expect(plano.passos[1]!.etapa).toBe("colisão");
  expect(existsSync(join(pasta, primeiro.destino))).toBe(false);
  expect(aplicar(pasta, "install", { backupExisting: true }).passos[1]!.etapa).toBe("substituir com backup");
  expect(aplicar(pasta, "remove", { disponivel: () => false }).passos[1]!.etapa).toBe("restaurar");
  expect(readFileSync(destino)).toEqual(original);
  expect(statSync(destino).mode & 0o777).toBe(0o640);
});

linux("arquivo idêntico de outro dono lógico fica fora do recibo", () => {
  const pasta = novoHome(), destino = join(pasta, primeiro.destino);
  colocar(destino, conteudoDo(primeiro));
  expect(aplicar(pasta, "install", soAtalhos).passos[0]!.etapa).toBe("arquivo externo idêntico");
  aplicar(pasta, "remove", soAtalhos);
  expect(existsSync(recibo(pasta))).toBe(false);
  expect(readFileSync(destino, "utf8")).toBe(conteudoDo(primeiro).toString());
});

linux("conteúdo, modo e exclusão local divergentes sobrevivem às três operações", () => {
  const pasta = novoHome(), destino = join(pasta, primeiro.destino);
  aplicar(pasta, "install");
  for (const alterar of [() => chmodSync(destino, 0o600), () => colocar(destino, "pessoal"), () => unlinkSync(destino)]) {
    alterar();
    for (const acao of ["install", "update", "remove"] as const) {
      expect(aplicar(pasta, acao, { backupExisting: true }).passos[0]!.etapa).toBe("divergente");
    }
  }
  expect(existsSync(recibo(pasta))).toBe(true);
  expect(existsSync(join(pasta, segundo.destino))).toBe(true);
});

linux("atualização parte do hash instalado e conserva o backup da primeira instalação", () => {
  const pasta = novoHome(), destino = join(pasta, primeiro.destino);
  colocar(destino, "original");
  aplicar(pasta, "install", { ...soAtalhos, backupExisting: true });
  const caminho = recibo(pasta), r = JSON.parse(readFileSync(caminho, "utf8"));
  colocar(destino, "versão anterior");
  r.instalado.sha256 = digest("versão anterior");
  colocar(caminho, JSON.stringify(r), 0o600);
  expect(aplicar(pasta, "update", soAtalhos).passos[0]!.etapa).toBe("atualizar");
  expect(readFileSync(destino, "utf8")).toBe(conteudoDo(primeiro).toString());
  aplicar(pasta, "remove");
  expect(readFileSync(destino, "utf8")).toBe("original");
});

linux("dependência ausente e ID inválido deixam o home vazio", () => {
  const pasta = novoHome();
  expect(aplicar(pasta, "install", { disponivel: () => false }).passos[0]!.etapa).toBe("dependência ausente");
  expect(() => aplicar(pasta, "install", { componentes: ["../atalhos"] })).toThrow();
  expect(readdirSync(pasta)).toEqual([]);
});

linux("links no home, no destino, na árvore de estado e em diretórios pais são recusados", () => {
  const fora = novoHome();
  for (const relativo of [".local", ".local/share/applications", ".setupvibe", primeiro.destino, ".setupvibe/omarchy/packs/promovaweb/atalhos.json"]) {
    const pasta = novoHome(), caminho = join(pasta, relativo);
    mkdirSync(dirname(caminho), { recursive: true });
    symlinkSync(fora, caminho);
    expect(() => aplicar(pasta, "install", { backupExisting: true })).toThrow();
  }
  const alias = join(novoHome(), "home");
  symlinkSync(fora, alias);
  expect(() => aplicar(alias, "install")).toThrow();
  expect(readdirSync(fora)).toEqual([]);
});

linux("diretório, symlink quebrado e hardlink no lugar do lançador são recusados", () => {
  const pasta = novoHome(), caminho = join(pasta, primeiro.destino);
  mkdirSync(caminho, { recursive: true });
  expect(() => aplicar(pasta, "install")).toThrow();
  rmSync(caminho, { recursive: true });
  symlinkSync(join(pasta, "ausente"), caminho);
  expect(() => aplicar(pasta, "install")).toThrow();
  unlinkSync(caminho);
  const externo = join(novoHome(), "pessoal");
  colocar(externo, "pessoal");
  linkSync(externo, caminho);
  expect(() => aplicar(pasta, "install", { backupExisting: true })).toThrow();
  expect(readFileSync(externo, "utf8")).toBe("pessoal");
});

linux("recibo de outra versão e backup corrompido bloqueiam a remoção", () => {
  const pasta = novoHome(), destino = join(pasta, primeiro.destino);
  colocar(destino, "original");
  aplicar(pasta, "install", { backupExisting: true });
  const caminho = recibo(pasta), r = JSON.parse(readFileSync(caminho, "utf8"));
  for (const alterado of [{ ...r, schema: 2 }, { ...r, original: { ...r.original, base64: "eA==" } }]) {
    colocar(caminho, JSON.stringify(alterado), 0o600);
    expect(() => aplicar(pasta, "remove")).toThrow();
    expect(readFileSync(destino, "utf8")).toBe(conteudoDo(primeiro).toString());
  }
});

linux("uma interrupção em qualquer lado do rename permite retomar e remover", () => {
  for (const gravado of [true, false]) {
    const pasta = novoHome(), destino = join(pasta, primeiro.destino);
    aplicar(pasta, "install", soAtalhos);
    const caminho = recibo(pasta), r = JSON.parse(readFileSync(caminho, "utf8"));
    colocar(caminho, JSON.stringify({ ...r, instalado: null, pendente: r.instalado }), 0o600);
    if (!gravado) unlinkSync(destino);
    expect(aplicar(pasta, "install", soAtalhos).passos[0]!.recuperar).toBe(true);
    expect(readFileSync(destino, "utf8")).toBe(conteudoDo(primeiro).toString());
    colocar(caminho, JSON.stringify({ ...r, pendente: null }), 0o600);
    if (gravado) unlinkSync(destino);
    expect(aplicar(pasta, "remove", soAtalhos).passos[0]!.recuperar).toBe(true);
    expect(existsSync(destino)).toBe(false);
    expect(existsSync(caminho)).toBe(false);
  }
});

linux("a exclusão mútua é por home e não deixa bloqueio residual", () => {
  const pasta = novoHome(), outro = novoHome();
  noHome(pasta, true, () => {
    expect(() => aplicar(pasta, "install")).toThrow("Outra operação");
    expect(aplicar(outro, "install").bloqueado).toBe(false);
  });
  expect(aplicar(pasta, "install").bloqueado).toBe(false);
});

linux("o parser e o handler da CLI aplicam a seleção, o dry-run e o home do processo", () => {
  const pasta = novoHome(), bin = join(novoHome(), "bin");
  mkdirSync(bin);
  symlinkSync(process.execPath, join(bin, primeiro.dependencia));
  const raiz = join(import.meta.dir, "../..");
  const programa = `
    import { parse } from "./shared/core/cli/parser.ts";
    import { omarchyPackCommand } from "./shared/commands/omarchy-pack.ts";
    process.env.HOME = process.env.PACK_TEST_HOME;
    const parsed = parse({ name: "omarchy", subcommands: [omarchyPackCommand] }, process.argv.slice(1));
    const result = await parsed.command.run(parsed);
    console.log(JSON.stringify(result.data));
    process.exitCode = result.code;
  `;
  function cli(...args: string[]) {
    const resultado = Bun.spawnSync([process.execPath, "-e", programa, "--", "pack", ...args], {
      cwd: raiz, env: { ...process.env, HOME: dirname(bin), PACK_TEST_HOME: pasta,
        XDG_CONFIG_HOME: "", XDG_DATA_HOME: args[0] === "remove" ? dirname(bin) : "", PATH: bin },
    });
    expect(resultado.stderr.toString()).toBe("");
    return { codigo: resultado.exitCode, data: JSON.parse(resultado.stdout.toString()) };
  }
  expect(cli("install", "promovaweb", "--dry-run").codigo).toBe(3);
  expect(cli("install", "promovaweb", "--component=atalhos", "--dry-run").data.dryRun).toBe(true);
  expect(readdirSync(pasta)).toEqual([]);
  expect(cli("install", "promovaweb", "--component", "atalhos").codigo).toBe(0);
  expect(readFileSync(join(pasta, primeiro.destino), "utf8")).toBe(conteudoDo(primeiro).toString());
  expect(existsSync(join(pasta, segundo.destino))).toBe(false);
  expect(cli("remove", "promovaweb").codigo).toBe(0);
  expect(existsSync(join(pasta, primeiro.destino))).toBe(false);
});

const novos = ["tema", "wallpaper", "plugin", "tmux"];
const componente = (id: string) => packOmarchy.componentes.find(c => c.id === id)!;

linux("novos componentes são independentes e a instalação preserva a configuração ativa", () => {
  const pessoais = [
    [".config/omarchy/shell.json", '{"bar":{"layout":{"right":[{"id":"omarchy.clock"}]}}}'],
    [".local/state/omarchy/current/theme.name", "tokyo-night\n"],
    [".config/hypr/bindings.lua", "-- pessoal\n"],
    [".tmux.conf", "set -g prefix C-a\n"],
  ] as const;
  for (const id of novos) {
    const pasta = novoHome(), escolhido = componente(id);
    for (const [nome, bytes] of pessoais) colocar(join(pasta, nome), bytes);
    const opcoes = { componentes: [id] };
    expect(aplicar(pasta, "install", { ...opcoes, disponivel: () => false }).passos.every(p => p.etapa === "dependência ausente")).toBe(true);
    expect(aplicar(pasta, "install", { ...opcoes, dryRun: true }).passos.every(p => p.etapa === "criar")).toBe(true);
    expect(existsSync(join(pasta, escolhido.destino))).toBe(false);
    expect(aplicar(pasta, "install", opcoes).bloqueado).toBe(false);
    for (const f of escolhido.arquivos) expect(digest(readFileSync(join(pasta, f.destino)))).toBe(f.sha256);
    for (const outro of novos.filter(n => n !== id)) expect(existsSync(join(pasta, componente(outro).destino))).toBe(false);
    expect(aplicar(pasta, "update", opcoes).passos.every(p => p.etapa === "já instalado")).toBe(true);
    expect(aplicar(pasta, "remove", { ...opcoes, disponivel: () => false }).bloqueado).toBe(false);
    for (const f of escolhido.arquivos) expect(existsSync(join(pasta, f.destino))).toBe(false);
    expect(existsSync(dirname(join(pasta, escolhido.destino)))).toBe(false);
    for (const [nome, bytes] of pessoais) expect(readFileSync(join(pasta, nome), "utf8")).toBe(bytes);
  }
});

linux("tema, fundo e widget em uso bloqueiam a remoção até o usuário mudar a seleção", () => {
  const pasta = novoHome();
  aplicar(pasta, "install");
  const nomeTema = join(pasta, ".local/state/omarchy/current/theme.name");
  colocar(nomeTema, "promovaweb-marinho\n");
  const link = join(dirname(nomeTema), "background");
  symlinkSync(join(pasta, componente("wallpaper").destino), link);
  const shell = join(pasta, ".config/omarchy/shell.json");
  colocar(shell, JSON.stringify({ bar: { layout: { right: [{ id: "promovaweb.utc" }] } } }));
  const plano = aplicar(pasta, "remove");
  expect(plano.bloqueado).toBe(true);
  for (const id of ["tema", "wallpaper", "plugin"]) {
    expect(plano.passos.filter(p => p.id === id).every(p => p.etapa === "em uso")).toBe(true);
    expect(existsSync(join(pasta, componente(id).destino))).toBe(true);
  }
  colocar(nomeTema, "tokyo-night\n");
  colocar(shell, "{}");
  unlinkSync(link);
  expect(aplicar(pasta, "remove").bloqueado).toBe(false);
});

linux("divergência no QML protege o manifesto e pastas preexistentes ou com conteúdo pessoal sobrevivem", () => {
  const pasta = novoHome(), plugin = componente("plugin");
  const caminho = join(pasta, plugin.arquivos[0]!.destino);
  mkdirSync(dirname(caminho), { recursive: true });
  aplicar(pasta, "install");
  colocar(caminho, "// alteração pessoal");
  expect(aplicar(pasta, "remove", { componentes: ["plugin"] }).bloqueado).toBe(true);
  expect(existsSync(join(pasta, plugin.destino))).toBe(true);
  colocar(caminho, conteudoDo(plugin.arquivos[0]!));
  const pessoal = join(dirname(join(pasta, componente("tema").destino)), "pessoal.txt");
  colocar(pessoal, "preservar");
  aplicar(pasta, "remove");
  expect(readFileSync(pessoal, "utf8")).toBe("preservar");
  expect(readdirSync(dirname(caminho))).toEqual([]);
});

test("paleta nomeada, manifesto do widget e atribuição da imagem conferem com os ativos instaláveis", () => {
  const cores = Bun.TOML.parse(String(conteudoDo(componente("tema")))) as Record<string, unknown>;
  expect(cores.mode).toBe("dark");
  for (const chave of ["accent", "selection", "muted", "background", "dark_background", "darker_background",
    "lighter_background", "foreground", "dark_foreground", "light_foreground", "bright_foreground",
    "red", "yellow", "orange", "green", "cyan", "blue", "magenta", "brown",
    "bright_red", "bright_yellow", "bright_green", "bright_cyan", "bright_blue", "bright_magenta"]) {
    expect(String(cores[chave])).toMatch(/^#[0-9a-f]{6}$/);
  }
  const plugin = componente("plugin"), widget = JSON.parse(String(conteudoDo(plugin)));
  expect(widget.id).toBe("promovaweb.utc");
  expect(widget.kinds).toEqual(["bar-widget"]);
  expect(plugin.arquivos.some(f => f.destino.endsWith("/" + widget.entryPoints.barWidget))).toBe(true);
  const fundo = componente("wallpaper");
  const dados = Buffer.from(conteudoDo(fundo));
  expect(dados.toString("ascii", 8, 12)).toBe("WEBP");
  expect(digest(dados)).toBe("3a157e39a7d7537f8e0d91dc7cd7a6130d144bd857b4b7ec938afe7c5ac8f777");
  expect(String(conteudoDo(fundo.arquivos[0]!))).toContain("Copyright (c) 2026 Massimo Della Rovere");
});
