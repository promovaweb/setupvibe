/** Confere as opções por edição e os efeitos de uma prévia pela entrada pública do CLI. */
import "../../main.ts";
import { expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EDITIONS, withEdition } from "../core/app/edition.ts";
import { root } from "../core/cli/commands.ts";
import { renderHelp } from "../core/cli/help.ts";
import { generateOpenCli } from "../core/cli/opencli.ts";
import { parse } from "../core/cli/parser.ts";
import { skillText } from "../core/skill/index.ts";
import { wantsUpdateNotice } from "../startup.ts";
import { detectSystem } from "../system/detect.ts";
import { ALL_SYSTEMS } from "../inventory.ts";
import { suggestedEdition } from "../commands/edition.ts";

// SPECSFY: SPEC-0019 AC-001 AC-002 US-001 FR-001 NFR-001
test("Serve exige a opção no parser, na ajuda, na referência e no OpenCLI", () => withEdition("remote", () => {
  const tree = generateOpenCli(root).command.commands!.find(c => c.name === "tailscale")!;
  const serve = tree.commands!.find(c => c.name === "serve")!;
  // Spec 0049: remove no longer requires --path, since --tcp removes a whole port; the arguments are named in English.
  for (const [verb, option, arg, value] of [["add", "--port", "port", "3000"]] as const) {
    const path = ["tailscale", "serve", verb];
    expect(() => parse(root, path)).toThrow(expect.objectContaining({ code: 2, details: { option } }));
    expect(parse(root, [...path, option, value]).options[option.slice(2)]).toBe(value);
    for (const meta of [["--help"], ["--skill", "reference"], ["--opencli"]]) expect(() => parse(root, [...path, ...meta])).not.toThrow();
    const help = renderHelp(root, path, parse(root, [...path, "--help"]).command);
    expect(help).toContain(verb + " " + option + " <" + arg + "> [options]");
    expect(skillText(root, "reference").split("### `setupvibe remote " + path.join(" ") + "`")[1]!.split("### ")[0])
      .toContain("`" + option + "` `<" + arg + ">`: Required.");
    const options = serve.commands!.find(c => c.name === verb)!.options!;
    expect(options.filter(o => o.required).map(o => o.name)).toEqual([option]);
  }
  expect(parse(root, ["tailscale", "serve", "add", "--port=3000"]).options.path).toBeUndefined();
  const remove = serve.commands!.find(c => c.name === "remove")!.options!;
  expect(remove.filter(o => o.required)).toEqual([]);
  expect(remove.map(o => o.name)).toEqual(expect.arrayContaining(["--path", "--tcp", "--listen", "--http"]));
}));

// SPECSFY: SPEC-0019 AC-004 US-002 FR-002
test("cada subcomando Tailscale publica seus códigos de saída", () => withEdition("remote", () => {
  for (const [path, codes] of [
    // 11 and 12 come from the startup check of the Remote edition (spec 0027);
    // login --url-only adds 5 (no URL in time) and 13 (sudo asks for a password), spec 0034.
    [["status"], [3, 6, 11, 12]], [["netcheck"], [5, 11, 12]], [["login"], [3, 5, 6, 11, 12, 13]],
    // Spec 0049: the writes answer 2 (usage), 3 (refused or diverged), 6 (no client) and 13 (sudo asks for a password).
    [["serve", "list"], [3, 11, 12]], [["serve", "add"], [2, 3, 6, 11, 12, 13]], [["serve", "remove"], [2, 3, 6, 11, 12, 13]],
    [["funnel", "list"], [3, 11, 12]], [["funnel", "on"], [2, 3, 6, 11, 12, 13]], [["funnel", "off"], [2, 3, 6, 11, 12, 13]],
    [["prefs"], [3, 11, 12]], [["set"], [2, 3, 6, 11, 12, 13]], [["up"], [2, 3, 6, 11, 12, 13]], [["down"], [2, 3, 6, 11, 12, 13]], [["logout"], [2, 3, 6, 11, 12, 13]],
  ] as const) {
    expect(parse(root, ["tailscale", ...path, "--help"]).command.exitCodes).toEqual(codes);
  }
}));

// SPECSFY: SPEC-0019 AC-007 US-003 FR-003 NFR-001
test("install e remove oferecem --external apenas nas edições com ferramentas externas", () => {
  // A edição WSL não tem inventário: install e remove ficam com a Remote dentro da distro.
  for (const id of EDITIONS.filter((id) => id !== "wsl")) withEdition(id, () => {
    for (const verb of ["install", "remove"]) {
      const argv = [verb, "--external", "terraform"];
      const help = renderHelp(root, [verb], parse(root, [verb, "--help"]).command);
      // The Windows native install only takes catalog IDs (spec 0023, batch 5); its refused remove keeps the base development options.
      if (id === "omarchy" || (id === "windows" && verb === "install")) {
        expect(help).not.toContain("--external");
        expect(() => parse(root, argv)).toThrow(expect.objectContaining({ code: 2 }));
      } else {
        expect(help).toContain("--external");
        expect(parse(root, argv).options.external).toBe(true);
      }
    }
  });
});

// SPECSFY: SPEC-0019 AC-008 US-003 FR-003
test("doctor --fix --dry-run mostra os reparos sem criar arquivos ou alterar permissões", () => {
  const home = mkdtempSync(join(tmpdir(), "sv-doctor-preview-"));
  const state = join(home, ".setupvibe");
  const detected = detectSystem(ALL_SYSTEMS);
  const id = process.getuid?.() === 0 && process.platform === "linux" ? "server" : suggestedEdition(detected);
  const env = { ...process.env, HOME: home, USERPROFILE: home, SETUPVIBE_HOME: state, BUN_RUNTIME_TRANSPILER_CACHE_PATH: "0" };
  const args = ["doctor", "--fix", "--dry-run"];
  const preview = () => Bun.spawnSync([process.execPath, join(import.meta.dir, "../../main.ts"), id, ...args, "--json"], { env });
  try {
    expect(wantsUpdateNotice(args, true)).toBe(false);
    const empty = preview();
    expect(empty.exitCode, empty.stdout.toString() + empty.stderr.toString()).toBe(0);
    expect(JSON.parse(empty.stdout.toString()).data).toMatchObject({ dryRun: true });
    expect(readdirSync(home)).toEqual([]);

    mkdirSync(state);
    chmodSync(state, 0o755);
    const config = '{"schemaVersion":1,"init":{"done":true}}';
    writeFileSync(join(state, "config.json"), config);
    // A sondagem da edição e a leitura inicial do estado também passam por arquivos antigos.
    writeFileSync(join(state, "edition.json"), "{}");
    writeFileSync(join(home, ".zshrc"), "# pessoal\n");
    const result = preview();
    expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0);
    const plan = JSON.parse(result.stdout.toString()).data;
    expect(plan.steps.map((s: { id: string }) => s.id)).toContain("local-bin");
    if (detected.system && detected.system !== "windows") expect(plan.steps.map((s: { id: string }) => s.id)).toContain("shell-files");
    expect(readdirSync(home).sort()).toEqual([".setupvibe", ".zshrc"]);
    expect(readdirSync(state).sort()).toEqual(["config.json", "edition.json"]);
    expect(readFileSync(join(state, "config.json"), "utf8")).toBe(config);
    expect(readFileSync(join(state, "edition.json"), "utf8")).toBe("{}");
    expect(readFileSync(join(home, ".zshrc"), "utf8")).toBe("# pessoal\n");
    if (process.platform !== "win32") expect(statSync(state).mode & 0o777).toBe(0o755);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
