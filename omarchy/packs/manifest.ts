/// <reference path="./assets.d.ts" />

import { readFileSync } from "node:fs";
import { isAbsolute } from "node:path";
import shortcuts from "./promovaweb/atalhos.desktop" with { type: "text" };
import portal from "./promovaweb/portal.desktop" with { type: "text" };
import palette from "./promovaweb/tema/colors.toml" with { type: "text" };
import clock from "./promovaweb/plugin/Relogio.qml" with { type: "text" };
import widget from "./promovaweb/plugin/manifest.json" with { type: "json" };
import image from "./promovaweb/wallpaper/brasil.webp" with { type: "file" };
import mit from "./promovaweb/wallpaper/LICENSE.txt" with { type: "text" };
import tmux from "./promovaweb/tmux/paineis.conf" with { type: "text" };
import { digest, verify } from "../../shared/state/checksum.ts";

const root = "omarchy/packs/promovaweb/";
const apps = ".local/share/applications/com.promovaweb.Omarchy.";
export const themeId = "promovaweb-marinho";
const themes = ".config/omarchy/themes/" + themeId;
const backgrounds = ".config/omarchy/backgrounds/" + themeId;
export const pluginId = widget.id;
const plugins = ".config/omarchy/plugins/" + pluginId;
const author = "Promovaweb";
const license = "GPL-3.0";

type Binary = { path: string; sha256: string };
function file(id: string, source: string, destination: string, contents: string | Binary, exclusiveDirectory = false) {
  const sha256 = typeof contents === "string" ? digest(contents) : contents.sha256;
  return { id, source: root + source, destination, contents, sha256, exclusiveDirectory };
}

const catalog = [
  { id: "shortcuts", title: "View Omarchy shortcuts", type: "menu shortcut", dependency: "omarchy-menu-keybindings",
    author, license, reference: "content/omarchy/configurar-teclado-e-atalhos.md", usage: "Open from the applications menu.",
    files: [file("shortcuts", "atalhos.desktop", apps + "atalhos.desktop", shortcuts)] },
  { id: "portal", title: "Open Promovaweb's Omarchy portal", type: "menu shortcut", dependency: "omarchy-launch-webapp",
    author, license, reference: "content/omarchy/app-microsoft-365.md", usage: "Open from the applications menu.",
    files: [file("portal", "portal.desktop", apps + "portal.desktop", portal)] },
  { id: "theme", title: "Promovaweb Marinho", type: "theme", dependency: "omarchy-theme-set", author, license,
    reference: "brand/global.css", usage: "Record your current theme. Select Promovaweb Marinho in the theme menu and restore the previous theme before removal.",
    files: [file("theme", "tema/colors.toml", themes + "/colors.toml", palette, true)] },
  { id: "wallpaper", title: "Brasil", type: "wallpaper", dependency: "omarchy-theme-set", author: "Massimo Della Rovere (emkcloud)", license: "MIT",
    reference: "content/omarchy/wallpapers/wallpapers.json#emkcloud-country-br-brazil",
    usage: "Available in the Promovaweb Marinho background selector. Select another background or theme before removal.",
    files: [
      file("wallpaper-license", "wallpaper/LICENSE.txt", backgrounds + "/LICENSE-Brasil.txt", mit, true),
      file("wallpaper", "wallpaper/brasil.webp", backgrounds + "/brasil.webp", {
        path: image, sha256: "3a157e39a7d7537f8e0d91dc7cd7a6130d144bd857b4b7ec938afe7c5ac8f777",
      }),
    ] },
  { id: "plugin", title: "UTC clock", type: "bar plugin", dependency: "omarchy-shell", author, license,
    reference: "Omarchy 4.5.0 · manual/32-shell-plugins.md",
    usage: "Enable with omarchy plugin enable promovaweb.utc. Disable with omarchy plugin disable promovaweb.utc before removal.",
    files: [
      file("plugin-qml", "plugin/Relogio.qml", plugins + "/Relogio.qml", clock, true),
      file("plugin", "plugin/manifest.json", plugins + "/manifest.json", JSON.stringify(widget, null, 2) + "\n"),
    ] },
  { id: "tmux", title: "List session panes", type: "terminal extension", dependency: "tmux", author, license,
    reference: "content/omarchy/app-tmux.md", usage: "Run tmux source-file ~/.local/share/setupvibe/tmux/paineis.conf in a session.",
    files: [file("tmux", "tmux/paineis.conf", ".local/share/setupvibe/tmux/paineis.conf", tmux, true)] },
];

export const packFiles = catalog.flatMap(c => c.files.map(({ contents, ...f }) => ({
  ...f, component: c.id, dependency: c.dependency,
})));
export type PackFile = typeof packFiles[number];

export const components = catalog.map(({ files, ...c }) => {
  const primary = files.find(f => f.id === c.id)!;
  return { ...c, keys: [], source: primary.source, destination: primary.destination, sha256: primary.sha256,
    files: packFiles.filter(f => f.component === c.id) };
});

export const omarchyPack = { id: "promovaweb", version: "1.1.0", author, license, components };

export function contentsOf(item: { id: string }) {
  for (const c of catalog) {
    const entry = c.files.find(f => f.id === item.id);
    if (!entry) continue;
    if (typeof entry.contents === "string") return entry.contents;
    const { path, sha256 } = entry.contents;
    const bytes = readFileSync(isAbsolute(path) ? path : new URL(path, import.meta.url));
    verify(bytes, sha256, "sha256", entry.source);
    return bytes;
  }
  throw new Error("File missing from the pack manifest.");
}
