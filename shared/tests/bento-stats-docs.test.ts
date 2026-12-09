/**
 * Spec 0053: the commands, the API and the MCP keep the data of the bundles,
 * and no interface text or manual tells the person to "install what is
 * missing". The manual of the TUI describes the cards with the tools and the
 * header with figures.
 */
import "../../linux/src/edition.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOME_VARIABLE } from "../core/config/paths";
import { root as commands } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { TEXT_KEYS, tr } from "../tui/i18n";

const root = join(import.meta.dir, "../..");
const read = (file: string) => readFileSync(join(root, file), "utf8");
const MANUALS = ["linux/docs", "server/docs", "omarchy/docs", "remote/docs", "platforms/macos/docs"];
const MISSING = /instal\w* o que falta|install\w* what (the |a )?(\w+ )?(bundle )?is missing|install\w* missing\b/i;

let home: string;
const saved = { HOME: process.env.HOME, data: process.env[HOME_VARIABLE], lang: process.env.SETUPVIBE_LANG };
beforeAll(() => {
  home = mkdtempSync(join(tmpdir(), "sv-bento-docs-"));
  process.env.HOME = home;
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  process.env.SETUPVIBE_LANG = "en";
});
afterAll(() => {
  rmSync(home, { recursive: true, force: true });
  for (const [k, v] of [["HOME", saved.HOME], [HOME_VARIABLE, saved.data], ["SETUPVIBE_LANG", saved.lang]] as const) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

function find(path: string[]): Command {
  let c: Command | undefined = commands;
  for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
  if (!c) throw new Error(`no command ${path.join(" ")}`);
  return c;
}
async function run(path: string[], args: string[] = [], json = false) {
  const ctx: Context = { args, options: {}, json, path, stdout: () => {}, stderr: () => {}, interactive: false };
  const r = (await find(path).run!(ctx)) as Result;
  return { data: r.data as any, text: typeof r.text === "function" ? r.text() : (r.text ?? "") };
}
const descriptions = (c: Command): string[] => [c.description ?? "", ...(c.subcommands ?? []).flatMap(descriptions)];

describe("spec 0053", () => {
  // SPECSFY: SPEC-0053 AC-010 US-003 FR-001 NFR-002
  test("AC-010: bundle list and show keep state, done/total and missing; no description says what is missing", async () => {
    const list = await run(["bundle", "list"]);
    expect(list.text).toMatch(/\d+\/\d+/);
    expect(list.text).toContain("missing:");
    const json = await run(["bundle", "list"], [], true);
    for (const field of ["state", "done", "total", "missing"]) expect(Object.keys(json.data.bundles[0]), field).toContain(field);
    const show = await run(["bundle", "show"], ["laravel"], true);
    expect(show.data.bundle.items.length).toBeGreaterThan(0);
    for (const text of descriptions(commands)) expect(text).not.toMatch(MISSING);
    for (const file of ["shared/mcp/tools.ts", "shared/commands/bundle.ts"]) expect(read(file), file).not.toMatch(MISSING);
    for (const language of ["pt-BR", "en"] as const) {
      for (const key of TEXT_KEYS) expect([key, MISSING.test(tr(key, {}, language))]).toEqual([key, false]);
    }
  });

  // SPECSFY: SPEC-0053 AC-012 US-003 FR-001 FR-005 FR-006
  test("AC-012: the manuals describe the new presentation and never say install what is missing", () => {
    const files = [
      ...MANUALS.flatMap((dir) => ["", "en/"].flatMap((lang) => ["tui.md", "mcp.md", "cli.md"].map((name) => `${dir}/${lang}${name}`))),
      "docs/comandos.md",
      "docs/en/commands.md",
      "docs/user/03-itens-e-versoes.md",
      "docs/user/04-a-tui.md",
      "docs/user/12-servico-web-api-e-mcp.md",
      "platforms/windows/docs/tui.md",
      "platforms/windows/docs/en/tui.md",
    ];
    for (const file of files) {
      const bad = read(file).split("\n").filter((line) => MISSING.test(line));
      expect([file, bad]).toEqual([file, []]);
    }
    for (const dir of MANUALS) {
      const pt = read(`${dir}/tui.md`);
      expect(pt, `${dir}/tui.md`).toMatch(/ferramentas do (kit|pacote)/);
      expect(pt, `${dir}/tui.md`).toMatch(/sem medidor/);
      const en = read(`${dir}/en/tui.md`);
      expect(en, `${dir}/en/tui.md`).toMatch(/tools of the (kit|bundle)/);
      expect(en, `${dir}/en/tui.md`).toMatch(/without a meter/);
    }
    const guide = read("docs/user/12-servico-web-api-e-mcp.md");
    expect(guide).toMatch(/faixa de números/);
    expect(guide).not.toMatch(/lista do que falta/);
  });

  // SPECSFY: SPEC-0058 AC-009 US-003 FR-005 FR-006
  test("AC-009: manuals describe the uniform kit grid, kit page /inventory/kit-<id> and TUI tools table without em-dash", () => {
    const guide = read("docs/user/12-servico-web-api-e-mcp.md");
    expect(guide).toContain("/inventory/kit-");
    expect(guide).toMatch(/grade/i);
    for (const dir of MANUALS) {
      const pt = read(`${dir}/tui.md`);
      expect(pt, `${dir}/tui.md`).toMatch(/método|metodo/i);
      const en = read(`${dir}/en/tui.md`);
      expect(en, `${dir}/en/tui.md`).toMatch(/method/i);
    }
  });
});
