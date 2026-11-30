/** Registro CLI do pack autoral do Omarchy. O dispatcher da edição verifica o host e o usuário. */
import { join, resolve } from "node:path";
import { packOmarchy } from "../../omarchy/packs/manifest.ts";
import { operarPackOmarchy, type AcaoPack } from "../../omarchy/packs/operacao.ts";
import { error } from "../core/app/errors.ts";
import { ExitCode } from "../core/app/exit-codes.ts";
import type { Command, Context } from "../core/cli/registry.ts";
import { homedir } from "../system/home.ts";

export { operarPackOmarchy, packOmarchy };
const alvo = [{ name: "pack", required: true, description: "Identificador do pack." }];

function conferirPack(ctx: Context) {
  if (ctx.args[0] !== packOmarchy.id) throw error.notFound("O pack disponível é promovaweb.");
}

const descricoes = {
  install: "Instalar os componentes selecionados.",
  update: "Atualizar arquivos gerenciados que conservam o conteúdo instalado.",
  remove: "Remover os componentes selecionados e restaurar os backups.",
};

function comandoDeAcao(acao: AcaoPack): Command {
  return {
    name: acao, arguments: alvo, description: descricoes[acao],
    options: [
      { name: "--component", argument: { name: "ids" }, description: "IDs de componentes separados por vírgula." },
      { name: "--dry-run", description: "Mostrar o plano e os conflitos antes de gravar." },
      ...(acao === "install" ? [{ name: "--backup-existing", description: "Guardar e substituir arquivos preexistentes no destino." }] : []),
    ],
    run(ctx) {
      conferirPack(ctx);
      const home = homedir();
      const selecao = ctx.options.component;
      const ids = typeof selecao === "string" ? selecao.split(",").map(id => id.trim()) : undefined;
      const selecionados = packOmarchy.componentes.filter(c => !ids || ids.includes(c.id));
      const usaDados = selecionados.some(c => c.destino.startsWith(".local/share/"));
      const usaConfig = selecionados.some(c => c.destino.startsWith(".config/"));
      const dataHome = process.env.XDG_DATA_HOME;
      const configHome = process.env.XDG_CONFIG_HOME;
      if (acao !== "remove" && usaConfig && configHome && resolve(configHome) !== join(home, ".config")) {
        throw error.config("O pack usa a localização padrão ~/.config do Omarchy. Confira XDG_CONFIG_HOME.");
      }
      if (acao !== "remove" && usaDados && dataHome && resolve(dataHome) !== join(home, ".local/share")) {
        throw error.config("O pack usa o diretório padrão ~/.local/share do Omarchy. Confira XDG_DATA_HOME.");
      }
      const data = operarPackOmarchy(acao, {
        home, componentes: ids,
        dryRun: ctx.options["dry-run"] === true, backupExisting: ctx.options["backup-existing"] === true,
      });
      const linhas = data.passos.map(p => `${p.id} · ${p.etapa} · ~/${p.destino} · ${p.dependencia}`);
      for (const c of selecionados) {
        if (data.passos.some(p => p.id === c.id && p.etapa === "em uso")) linhas.push(c.uso);
      }
      if (data.bloqueado) linhas.push("Seleção bloqueada. Confira os destinos e as dependências antes de repetir.");
      return { data, text: linhas.join("\n"), code: data.bloqueado ? ExitCode.CONFIG : ExitCode.SUCCESS };
    },
  };
}

export const omarchyPackCommand: Command = {
  name: "pack", description: "Consultar e gerenciar o pack Promovaweb para Omarchy.",
  subcommands: [
    { name: "list", description: "Listar os packs e seus componentes.", run: () => ({
      data: [packOmarchy], text: `promovaweb ${packOmarchy.versao} · ${packOmarchy.componentes.map(c => c.id).join(", ")}`,
    }) },
    { name: "show", arguments: alvo, description: "Conferir arquivos, dependências, autoria e licença.", run(ctx) {
      conferirPack(ctx);
      const { autoria, licenca, versao, componentes } = packOmarchy;
      const detalhes = componentes.map(c => `${c.id} · ${c.titulo} · ${c.tipo} · ${c.autoria} · ${c.licenca} · requer ${c.dependencia}\n  ${c.arquivos.map(f => f.origem + " → ~/" + f.destino).join("\n  ")}\n  ${c.uso}`);
      return { data: packOmarchy, text: [`promovaweb ${versao} · ${autoria} · ${licenca}`, ...detalhes,
        "A ativação do tema, do wallpaper e do plugin é manual."].join("\n") };
    } },
    comandoDeAcao("install"), comandoDeAcao("update"), comandoDeAcao("remove"),
  ],
};
