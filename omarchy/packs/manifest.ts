/// <reference path="./assets.d.ts" />
/** Catálogo embarcado. Um componente pode instalar vários arquivos com recibos independentes. */
import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";
import atalhos from "./promovaweb/atalhos.desktop" with { type: "text" };
import portal from "./promovaweb/portal.desktop" with { type: "text" };
import paleta from "./promovaweb/tema/colors.toml" with { type: "text" };
import relogio from "./promovaweb/plugin/Relogio.qml" with { type: "text" };
import widget from "./promovaweb/plugin/manifest.json" with { type: "json" };
import imagem from "./promovaweb/wallpaper/brasil.webp" with { type: "file" };
import mit from "./promovaweb/wallpaper/LICENSE.txt" with { type: "text" };
import tmux from "./promovaweb/tmux/paineis.conf" with { type: "text" };
import { digest, verify } from "../../shared/state/checksum.ts";

const raiz = "omarchy/packs/promovaweb/";
const apps = ".local/share/applications/com.promovaweb.Omarchy.";
export const temaId = "promovaweb-marinho";
const temas = ".config/omarchy/themes/" + temaId;
const fundos = ".config/omarchy/backgrounds/" + temaId;
export const pluginId = widget.id;
const plugins = ".config/omarchy/plugins/" + pluginId;
const autoria = "Promovaweb";
const licenca = "GPL-3.0";

type Binario = { caminho: string; sha256: string };
function arquivo(id: string, origem: string, destino: string, conteudo: string | Binario, pastaExclusiva = false) {
  const sha256 = typeof conteudo === "string" ? digest(conteudo) : conteudo.sha256;
  return { id, origem: raiz + origem, destino, conteudo, sha256, pastaExclusiva };
}

const catalogo = [
  { id: "atalhos", titulo: "Consultar atalhos do Omarchy", tipo: "atalho de menu", dependencia: "omarchy-menu-keybindings",
    autoria, licenca, referencia: "content/omarchy/configurar-teclado-e-atalhos.md", uso: "Abrir pelo menu de aplicativos.",
    arquivos: [arquivo("atalhos", "atalhos.desktop", apps + "atalhos.desktop", atalhos)] },
  { id: "portal", titulo: "Abrir o portal Omarchy da Promovaweb", tipo: "atalho de menu", dependencia: "omarchy-launch-webapp",
    autoria, licenca, referencia: "content/omarchy/app-microsoft-365.md", uso: "Abrir pelo menu de aplicativos.",
    arquivos: [arquivo("portal", "portal.desktop", apps + "portal.desktop", portal)] },
  { id: "tema", titulo: "Promovaweb Marinho", tipo: "tema", dependencia: "omarchy-theme-set", autoria, licenca,
    referencia: "brand/global.css", uso: "Anote o tema atual. Selecione Promovaweb Marinho no menu de temas e volte ao anterior antes de remover.",
    arquivos: [arquivo("tema", "tema/colors.toml", temas + "/colors.toml", paleta, true)] },
  { id: "wallpaper", titulo: "Brasil", tipo: "wallpaper", dependencia: "omarchy-theme-set", autoria: "Massimo Della Rovere (emkcloud)", licenca: "MIT",
    referencia: "content/omarchy/wallpapers/wallpapers.json#emkcloud-country-br-brazil",
    uso: "Disponível no seletor de fundos do tema Promovaweb Marinho. Selecione outro fundo ou tema antes de remover.",
    arquivos: [
      arquivo("wallpaper-licenca", "wallpaper/LICENSE.txt", fundos + "/LICENSE-Brasil.txt", mit, true),
      arquivo("wallpaper", "wallpaper/brasil.webp", fundos + "/brasil.webp", {
        caminho: imagem, sha256: "3a157e39a7d7537f8e0d91dc7cd7a6130d144bd857b4b7ec938afe7c5ac8f777",
      }),
    ] },
  { id: "plugin", titulo: "Relógio UTC", tipo: "plugin de barra", dependencia: "omarchy-shell", autoria, licenca,
    referencia: "Omarchy 4.5.0 · manual/32-shell-plugins.md",
    uso: "Ative com omarchy plugin enable promovaweb.utc. Desative com omarchy plugin disable promovaweb.utc antes de remover.",
    arquivos: [
      arquivo("plugin-qml", "plugin/Relogio.qml", plugins + "/Relogio.qml", relogio, true),
      arquivo("plugin", "plugin/manifest.json", plugins + "/manifest.json", JSON.stringify(widget, null, 2) + "\n"),
    ] },
  { id: "tmux", titulo: "Listar painéis da sessão", tipo: "extensão de terminal", dependencia: "tmux", autoria, licenca,
    referencia: "content/omarchy/app-tmux.md", uso: "Execute tmux source-file ~/.local/share/setupvibe/tmux/paineis.conf em uma sessão.",
    arquivos: [arquivo("tmux", "tmux/paineis.conf", ".local/share/setupvibe/tmux/paineis.conf", tmux, true)] },
];

export const arquivosPack = catalogo.flatMap(c => c.arquivos.map(({ conteudo, ...f }) => ({
  ...f, componente: c.id, dependencia: c.dependencia,
})));
export type ArquivoPack = typeof arquivosPack[number];

/** Mantém o destino principal no formato do catálogo 1.0 e expõe todos os destinos em arquivos. */
export const componentes = catalogo.map(({ arquivos, ...c }) => {
  const principal = arquivos.find(f => f.id === c.id)!;
  return { ...c, teclas: [], origem: principal.origem, destino: principal.destino, sha256: principal.sha256,
    arquivos: arquivosPack.filter(f => f.componente === c.id) };
});

export const packOmarchy = { id: "promovaweb", versao: "1.1.0", autoria, licenca, componentes };

/** Aceita o componente principal ou um dos arquivos adicionais declarados no catálogo. */
export function conteudoDo(item: { id: string }) {
  for (const c of catalogo) {
    const entrada = c.arquivos.find(f => f.id === item.id);
    if (!entrada) continue;
    if (typeof entrada.conteudo === "string") return entrada.conteudo;
    const { caminho, sha256 } = entrada.conteudo;
    const bytes = readFileSync(isAbsolute(caminho) ? caminho : new URL(caminho, import.meta.url));
    verify(bytes, sha256, "sha256", entrada.origem);
    return bytes;
  }
  throw new Error("Arquivo ausente no manifesto do pack.");
}
