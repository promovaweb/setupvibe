import { afterEach, expect, test } from "bun:test";
import {
  chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
  statSync, symlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { withHome } from "../../omarchy/packs/files.ts";
import { contentsOf } from "../../omarchy/packs/manifest.ts";
import type { PackAction, PackOptions } from "../../omarchy/packs/operation.ts";
import { omarchyPackCommand, operateOmarchyPack, omarchyPack } from "../commands/omarchy-pack.ts";
import type { Context } from "../core/cli/registry.ts";
import { digest } from "../state/checksum.ts";

const created: string[] = [];
function newHome() {
  const folder = mkdtempSync(join(tmpdir(), "sv-pack-"));
  created.push(folder);
  return folder;
}

afterEach(() => { for (const folder of created.splice(0)) rmSync(folder, { recursive: true, force: true }); });
const linux = test.skipIf(process.platform !== "linux");
const [shortcuts, portal] = omarchyPack.components;
const first = shortcuts!;
const second = portal!;
const apply = (home: string, action: PackAction, options: Partial<PackOptions> = {}) =>
  operateOmarchyPack(action, { home, available: () => true, ...options });
const receipt = (folder: string) => join(folder, ".setupvibe/omarchy/packs/promovaweb/shortcuts.json");
const onlyShortcuts = { components: ["shortcuts"] };

function put(path: string, bytes: string | Buffer, mode = 0o644) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  chmodSync(path, mode);
}

// SPECSFY: SPEC-0023 AC-008 US-003 FR-003
test("registry exposes five verbs and embeds manifest files", async () => {
  expect(omarchyPackCommand.subcommands?.map(s => s.name)).toEqual(["list", "show", "install", "update", "remove"]);
  const show = omarchyPackCommand.subcommands!.find(s => s.name === "show")!;
  expect((await show.run!({ args: ["promovaweb"] } as Context)).data).toEqual(omarchyPack);
  expect(() => show.run!({ args: ["outro"] } as Context)).toThrow();
  for (const item of omarchyPack.components) {
    expect(digest(contentsOf(item))).toBe(item.sha256);
    if (item.type === "menu shortcut") expect(contentsOf(item)).toContain(`TryExec=${item.dependency}\n`);
  }
});

linux("planning is read-only and repeated installation preserves files and receipts", () => {
  const folder = newHome(), other = newHome();
  expect(apply(folder, "install", { dryRun: true, components: ["shortcuts", "portal"] }).steps.map(p => p.stage)).toEqual(["create", "create"]);
  expect(readdirSync(folder)).toEqual([]);
  expect(apply(folder, "install", onlyShortcuts).blocked).toBe(false);
  const destination = join(folder, first.destination);
  expect(readFileSync(destination, "utf8")).toBe(contentsOf(first).toString());
  const inode = statSync(receipt(folder)).ino;
  expect(apply(folder, "install", onlyShortcuts).steps[0]!.stage).toBe("already installed");
  expect(apply(folder, "update", { components: ["shortcuts", "portal"] }).steps.map(p => p.stage)).toEqual(["already installed", "outside installed selection"]);
  expect(statSync(receipt(folder)).ino).toBe(inode);
  expect(apply(other, "remove").steps[0]!.stage).toBe("outside installed selection");
  expect(readdirSync(other)).toEqual([]);
  expect(apply(folder, "remove").steps[0]!.stage).toBe("delete");
  expect(existsSync(destination)).toBe(false);
  expect(existsSync(receipt(folder))).toBe(false);
  expect(apply(folder, "remove").blocked).toBe(false);
});

linux("collision blocks the selection and explicit backup retains original bytes and mode", () => {
  const folder = newHome(), destination = join(folder, second.destination);
  const original = Buffer.from([0, 255, 13, 10]);
  put(destination, original, 0o640);
  const plan = apply(folder, "install");
  expect(plan.steps[1]!.stage).toBe("collision");
  expect(existsSync(join(folder, first.destination))).toBe(false);
  expect(apply(folder, "install", { backupExisting: true }).steps[1]!.stage).toBe("replace with backup");
  expect(apply(folder, "remove", { available: () => false }).steps[1]!.stage).toBe("restore");
  expect(readFileSync(destination)).toEqual(original);
  expect(statSync(destination).mode & 0o777).toBe(0o640);
});

linux("identical external files remain unowned", () => {
  const folder = newHome(), destination = join(folder, first.destination);
  put(destination, contentsOf(first));
  expect(apply(folder, "install", onlyShortcuts).steps[0]!.stage).toBe("identical external file");
  apply(folder, "remove", onlyShortcuts);
  expect(existsSync(receipt(folder))).toBe(false);
  expect(readFileSync(destination, "utf8")).toBe(contentsOf(first).toString());
});

linux("local content, mode and deletion changes survive all operations", () => {
  const folder = newHome(), destination = join(folder, first.destination);
  apply(folder, "install");
  for (const change of [() => chmodSync(destination, 0o600), () => put(destination, "personal"), () => unlinkSync(destination)]) {
    change();
    for (const action of ["install", "update", "remove"] as const) {
      expect(apply(folder, action, { backupExisting: true }).steps[0]!.stage).toBe("divergent");
    }
  }
  expect(existsSync(receipt(folder))).toBe(true);
  expect(existsSync(join(folder, second.destination))).toBe(true);
});

linux("update verifies installed hashes and retains the original backup", () => {
  const folder = newHome(), destination = join(folder, first.destination);
  put(destination, "original");
  apply(folder, "install", { ...onlyShortcuts, backupExisting: true });
  const path = receipt(folder), r = JSON.parse(readFileSync(path, "utf8"));
  put(destination, "previous version");
  r.installed.sha256 = digest("previous version");
  put(path, JSON.stringify(r), 0o600);
  expect(apply(folder, "update", onlyShortcuts).steps[0]!.stage).toBe("update");
  expect(readFileSync(destination, "utf8")).toBe(contentsOf(first).toString());
  apply(folder, "remove");
  expect(readFileSync(destination, "utf8")).toBe("original");
});

linux("missing dependencies and invalid IDs leave the home empty", () => {
  const folder = newHome();
  expect(apply(folder, "install", { available: () => false }).steps[0]!.stage).toBe("missing dependency");
  expect(() => apply(folder, "install", { components: ["../atalhos"] })).toThrow();
  expect(readdirSync(folder)).toEqual([]);
});

linux("symlinks in home, destination, state and parents are refused", () => {
  const outside = newHome();
  for (const relativePath of [".local", ".local/share/applications", ".setupvibe", first.destination, ".setupvibe/omarchy/packs/promovaweb/shortcuts.json"]) {
    const folder = newHome(), path = join(folder, relativePath);
    mkdirSync(dirname(path), { recursive: true });
    symlinkSync(outside, path);
    expect(() => apply(folder, "install", { backupExisting: true })).toThrow();
  }
  const alias = join(newHome(), "home");
  symlinkSync(outside, alias);
  expect(() => apply(alias, "install")).toThrow();
  expect(readdirSync(outside)).toEqual([]);
});

linux("directories, broken symlinks and hardlinks cannot replace launchers", () => {
  const folder = newHome(), path = join(folder, first.destination);
  mkdirSync(path, { recursive: true });
  expect(() => apply(folder, "install")).toThrow();
  rmSync(path, { recursive: true });
  symlinkSync(join(folder, "ausente"), path);
  expect(() => apply(folder, "install")).toThrow();
  unlinkSync(path);
  const externalFile = join(newHome(), "personal");
  put(externalFile, "personal");
  linkSync(externalFile, path);
  expect(() => apply(folder, "install", { backupExisting: true })).toThrow();
  expect(readFileSync(externalFile, "utf8")).toBe("personal");
});

linux("incompatible receipts and corrupt backups block removal", () => {
  const folder = newHome(), destination = join(folder, first.destination);
  put(destination, "original");
  apply(folder, "install", { backupExisting: true });
  const path = receipt(folder), r = JSON.parse(readFileSync(path, "utf8"));
  for (const changed of [{ ...r, schema: 2 }, { ...r, original: { ...r.original, base64: "eA==" } }]) {
    put(path, JSON.stringify(changed), 0o600);
    expect(() => apply(folder, "remove")).toThrow();
    expect(readFileSync(destination, "utf8")).toBe(contentsOf(first).toString());
  }
});

linux("interruption before or after rename allows recovery and removal", () => {
  for (const written of [true, false]) {
    const folder = newHome(), destination = join(folder, first.destination);
    apply(folder, "install", onlyShortcuts);
    const path = receipt(folder), r = JSON.parse(readFileSync(path, "utf8"));
    put(path, JSON.stringify({ ...r, installed: null, pending: r.installed }), 0o600);
    if (!written) unlinkSync(destination);
    expect(apply(folder, "install", onlyShortcuts).steps[0]!.recover).toBe(true);
    expect(readFileSync(destination, "utf8")).toBe(contentsOf(first).toString());
    put(path, JSON.stringify({ ...r, pending: null }), 0o600);
    if (written) unlinkSync(destination);
    expect(apply(folder, "remove", onlyShortcuts).steps[0]!.recover).toBe(true);
    expect(existsSync(destination)).toBe(false);
    expect(existsSync(path)).toBe(false);
  }
});

linux("per-home locking leaves no residual lock", () => {
  const folder = newHome(), other = newHome();
  withHome(folder, true, () => {
    expect(() => apply(folder, "install")).toThrow("Another operation");
    expect(apply(other, "install").blocked).toBe(false);
  });
  expect(apply(folder, "install").blocked).toBe(false);
});

linux("CLI parser and handler honor selection, dry-run and process home", () => {
  const folder = newHome(), bin = join(newHome(), "bin");
  mkdirSync(bin);
  symlinkSync(process.execPath, join(bin, first.dependency));
  const root = join(import.meta.dir, "../..");
  const program = `
    import { parse } from "./shared/core/cli/parser.ts";
    import { omarchyPackCommand } from "./shared/commands/omarchy-pack.ts";
    process.env.HOME = process.env.PACK_TEST_HOME;
    const parsed = parse({ name: "omarchy", subcommands: [omarchyPackCommand] }, process.argv.slice(1));
    const result = await parsed.command.run(parsed);
    console.log(JSON.stringify(result.data));
    process.exitCode = result.code;
  `;
  function cli(...args: string[]) {
    const result = Bun.spawnSync([process.execPath, "-e", program, "--", "pack", ...args], {
      cwd: root, env: { ...process.env, HOME: dirname(bin), PACK_TEST_HOME: folder,
        XDG_CONFIG_HOME: "", XDG_DATA_HOME: args[0] === "remove" ? dirname(bin) : "", PATH: bin },
    });
    expect(result.stderr.toString()).toBe("");
    return { code: result.exitCode, data: JSON.parse(result.stdout.toString()) };
  }
  expect(cli("install", "promovaweb", "--dry-run").code).toBe(3);
  expect(cli("install", "promovaweb", "--component=shortcuts", "--dry-run").data.dryRun).toBe(true);
  expect(readdirSync(folder)).toEqual([]);
  expect(cli("install", "promovaweb", "--component", "shortcuts").code).toBe(0);
  expect(readFileSync(join(folder, first.destination), "utf8")).toBe(contentsOf(first).toString());
  expect(existsSync(join(folder, second.destination))).toBe(false);
  expect(cli("remove", "promovaweb").code).toBe(0);
  expect(existsSync(join(folder, first.destination))).toBe(false);
});

const newComponents = ["theme", "wallpaper", "plugin", "tmux"];
const component = (id: string) => omarchyPack.components.find(c => c.id === id)!;

linux("components are independent and installation preserves active configuration", () => {
  const personalFiles = [
    [".config/omarchy/shell.json", '{"bar":{"layout":{"right":[{"id":"omarchy.clock"}]}}}'],
    [".local/state/omarchy/current/theme.name", "tokyo-night\n"],
    [".config/hypr/bindings.lua", "-- personal\n"],
    [".tmux.conf", "set -g prefix C-a\n"],
  ] as const;
  for (const id of newComponents) {
    const folder = newHome(), chosen = component(id);
    for (const [nome, bytes] of personalFiles) put(join(folder, nome), bytes);
    const options = { components: [id] };
    expect(apply(folder, "install", { ...options, available: () => false }).steps.every(p => p.stage === "missing dependency")).toBe(true);
    expect(apply(folder, "install", { ...options, dryRun: true }).steps.every(p => p.stage === "create")).toBe(true);
    expect(existsSync(join(folder, chosen.destination))).toBe(false);
    expect(apply(folder, "install", options).blocked).toBe(false);
    for (const f of chosen.files) expect(digest(readFileSync(join(folder, f.destination)))).toBe(f.sha256);
    for (const other of newComponents.filter(n => n !== id)) expect(existsSync(join(folder, component(other).destination))).toBe(false);
    expect(apply(folder, "update", options).steps.every(p => p.stage === "already installed")).toBe(true);
    expect(apply(folder, "remove", { ...options, available: () => false }).blocked).toBe(false);
    for (const f of chosen.files) expect(existsSync(join(folder, f.destination))).toBe(false);
    expect(existsSync(dirname(join(folder, chosen.destination)))).toBe(false);
    for (const [nome, bytes] of personalFiles) expect(readFileSync(join(folder, nome), "utf8")).toBe(bytes);
  }
});

linux("active theme, wallpaper and plugin block removal", () => {
  const folder = newHome();
  apply(folder, "install");
  const themeName = join(folder, ".local/state/omarchy/current/theme.name");
  put(themeName, "promovaweb-marinho\n");
  const link = join(dirname(themeName), "background");
  symlinkSync(join(folder, component("wallpaper").destination), link);
  const shell = join(folder, ".config/omarchy/shell.json");
  put(shell, JSON.stringify({ bar: { layout: { right: [{ id: "promovaweb.utc" }] } } }));
  const plan = apply(folder, "remove");
  expect(plan.blocked).toBe(true);
  for (const id of ["theme", "wallpaper", "plugin"]) {
    expect(plan.steps.filter(p => p.id === id).every(p => p.stage === "in use")).toBe(true);
    expect(existsSync(join(folder, component(id).destination))).toBe(true);
  }
  put(themeName, "tokyo-night\n");
  put(shell, "{}");
  unlinkSync(link);
  expect(apply(folder, "remove").blocked).toBe(false);
});

linux("changed QML protects its manifest and preserves user directories", () => {
  const folder = newHome(), plugin = component("plugin");
  const path = join(folder, plugin.files[0]!.destination);
  mkdirSync(dirname(path), { recursive: true });
  apply(folder, "install");
  put(path, "// personal change");
  expect(apply(folder, "remove", { components: ["plugin"] }).blocked).toBe(true);
  expect(existsSync(join(folder, plugin.destination))).toBe(true);
  put(path, contentsOf(plugin.files[0]!));
  const personal = join(dirname(join(folder, component("theme").destination)), "personal.txt");
  put(personal, "preservar");
  apply(folder, "remove");
  expect(readFileSync(personal, "utf8")).toBe("preservar");
  expect(readdirSync(dirname(path))).toEqual([]);
});

// SPECSFY: SPEC-0023 AC-008 US-003 FR-003
test("palette, widget manifest and image attribution match installed assets", () => {
  const colors = Bun.TOML.parse(String(contentsOf(component("theme")))) as Record<string, unknown>;
  expect(colors.mode).toBe("dark");
  for (const key of ["accent", "selection", "muted", "background", "dark_background", "darker_background",
    "lighter_background", "foreground", "dark_foreground", "light_foreground", "bright_foreground",
    "red", "yellow", "orange", "green", "cyan", "blue", "magenta", "brown",
    "bright_red", "bright_yellow", "bright_green", "bright_cyan", "bright_blue", "bright_magenta"]) {
    expect(String(colors[key])).toMatch(/^#[0-9a-f]{6}$/);
  }
  const plugin = component("plugin"), widget = JSON.parse(String(contentsOf(plugin)));
  expect(widget.id).toBe("promovaweb.utc");
  expect(widget.kinds).toEqual(["bar-widget"]);
  expect(plugin.files.some(f => f.destination.endsWith("/" + widget.entryPoints.barWidget))).toBe(true);
  const background = component("wallpaper");
  const bytes = Buffer.from(contentsOf(background));
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  expect(digest(bytes)).toBe("3a157e39a7d7537f8e0d91dc7cd7a6130d144bd857b4b7ec938afe7c5ac8f777");
  expect(String(contentsOf(background.files[0]!))).toContain("Copyright (c) 2026 Massimo Della Rovere");
});
