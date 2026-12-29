/**
 * Ansible in the TUI (spec 0109, FR-011, AC-027 to AC-029): projects,
 * machines, secrets, keys and diagnosis, each change with its plan, the
 * hidden values that no frame, argument or log may have, the states, the
 * keys and the reference frames.
 *
 * Ansible is an executor with recorded answers and everything lives in a
 * temporary folder: no test runs Ansible, opens a network or reads the real
 * vault.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, renameSync } from "node:fs";
import { createTestRenderer } from "@opentui/core/testing";
import { EDITIONS, selectEdition, withEdition, type EditionId } from "../core/app/edition";
import { createTuiCommand } from "../core/cli/commands/tui";
import { getCredential, listCredentials } from "../core/config/credentials";
import { initialTabValues } from "../core/config/settings";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { availableScreens, screens } from "../core/tui/screens/index";
import { keyedModules } from "../core/tui/screens/ids";
import { themes, type ThemeMode } from "../core/tui/theme";
import { keyCredentialName, vaultDecrypt } from "../ansible/run";
import { ANSIBLE_SURFACES, ansibleSurfaces, parityRows } from "../parity";
import { createAnsibleScreen } from "../tui/ansible";
import { ansibleTuiDeps } from "../tui/ansible-data";
import { bentoFor } from "../tui/home";
import { resetTuiLanguage, TEXT_KEYS, tr, TUI_ONLY_KEYS } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { fixture as recorded, INLINE, KEY, Lab, SECRET } from "./fixtures/ansible/harness";
import { readFrame } from "./tui-frame.ts";

const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
/** Values that only these tests type. */
const VALUE = "Zx9&novo+valor";
const PHRASE = "frase bem comprida";
const VAULT = "infra/inventory/producao/group_vars/all/vault.yml";
const HOSTS_FILE = "infra/inventory/producao/hosts.yml";
const LIMIT = 30_000;

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup { width?: number; height?: number; en?: boolean; theme?: ThemeMode; key?: string | null; empty?: boolean; tab?: string; before?: (lab: Lab) => void | Promise<void> }

async function open({ width = 120, height = 40, en = false, theme = "night", key: vaultKey = KEY, empty = false, tab = "ansible", before }: Setup = {}) {
  selectEdition("linux");
  const lab = new Lab();
  const names = ["SETUPVIBE_LANG", "SETUPVIBE_ICONS", "HOME", "USERPROFILE"];
  const saved = names.map((name) => process.env[name]);
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  process.env.HOME = process.env.USERPROFILE = lab.home;
  resetTuiLanguage();
  resetIcons();
  if (!empty) await lab.registered(vaultKey);
  await before?.(lab);
  lab.calls.length = 0;
  Object.assign(ansibleTuiDeps, lab.deps({ now: () => new Date("2026-12-28T12:00:00.000Z") }));
  // The screen keeps its state between visits: each case gets its own, which wins over the registered one.
  const own = createAnsibleScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: tab }, themes[theme]);
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const name of Object.keys(ansibleTuiDeps)) delete (ansibleTuiDeps as Record<string, unknown>)[name];
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    lab.close();
  });
  /** Every frame that was drawn, to look for what none of them may have. */
  const frames: string[] = [];
  const frame = () => readFrame(ui);
  const render = async () => { await ui.renderOnce(); frames.push(frame()); };
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await render(); } };
  const has = (text: string | RegExp) => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
  /** Draws until the text is on the screen; fails with the frame after three seconds. */
  const see = async (text: string | RegExp) => {
    for (let i = 0; i < 300 && !has(text); i++) { await Bun.sleep(10); await render(); }
    if (!has(text)) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + Math.min(2, text.length - 1), y);
    await draw();
  };
  /** Opens the project and goes to one of its parts. */
  const part = async (at: 0 | 1 | 2 | 3) => {
    await see("infra");
    await key("RETURN");
    for (let i = 0; i < at; i++) await key("ARROW_RIGHT");
    await see(`◉ ${tr((["ans.t.part.machines", "ans.t.part.secrets", "ans.t.part.keys", "ans.t.part.doctor"] as const)[at])}`);
    for (let i = 0; i < 100 && has(tr("ans.t.reading")); i++) { await Bun.sleep(10); await render(); }
  };
  /** Selects an item with the arrows. */
  const pick = async (name: string) => {
    const at = () => frame().split("\n").some((line) => line.includes("▌") && line.slice(line.lastIndexOf("▌", line.indexOf(name))).startsWith("▌") && line.includes(name) && line.indexOf(name) - line.lastIndexOf("▌", line.indexOf(name)) < 12);
    for (let i = 0; i < 20; i++) await key("ARROW_UP");
    for (let i = 0; i < 20 && !at(); i++) await key("ARROW_DOWN");
    if (!at()) throw new Error(`${name} is not selected:\n${frame()}`);
  };
  /** Text of the dialog, or of the widest panel, without borders and line breaks, for a sentence that wraps. */
  const flat = () => frame().split("\n").map((line) => line.split("│").sort((a, b) => b.length - a.length)[0]!).join(" ").replace(/[\s█▌]+/g, " ");
  const says = async (text: string) => {
    for (let i = 0; i < 300 && !flat().includes(text); i++) { await Bun.sleep(10); await render(); }
    if (!flat().includes(text)) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
  };
  const bar = () => frame().split("\n")[height - 1]!;
  /** Files, run logs, commands and frames: everywhere a value could have ended up in the open. */
  const everything = () => [...frames, lab.logs(), lab.received(), JSON.stringify(lab.snapshot("."))].join("\n");
  /** The panels under the header, which carries the clock and the real system. */
  const pinned = async (name: string) => {
    const panels = `${frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n")}\n`;
    const file = Bun.file(new URL(`./tui-frames/${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_ANSIBLE_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  return { ui, lab, width, height, frame, frames, flat, draw, see, says, has, key, type, click, part, pick, bar, everything, pinned };
}

/** The recorded answer of ping for the machines of the project. */
function ping(kinds: Record<string, "ok-01" | "down-01" | "nopy-01">): string {
  const json = JSON.parse(recorded("ping.json"));
  const hosts = json.plays[0].tasks[0].hosts;
  json.plays[0].tasks[0].hosts = Object.fromEntries(Object.entries(kinds).map(([name, kind]) => [name, hosts[kind]]));
  return JSON.stringify(json);
}
/** A second environment beside the first, without secrets. */
/** A playbook that cites the secret. */
const cited = (lab: Lab) => { lab.write("infra/site.yml", "- hosts: web\n  vars:\n    dsn: \"{{ db_password }}\"\n"); };
const second = (lab: Lab) => { lab.write("infra/inventory/homologacao/hosts.yml", "all:\n  children:\n    web:\n      hosts:\n        web-09:\n"); };
const stored = (environment = "producao") => { const name = keyCredentialName("infra", environment); return listCredentials().includes(name) ? getCredential(name) : undefined; };
const opened = (lab: Lab, key = KEY) => vaultDecrypt(lab.read(VAULT), key) ?? "";

describe("AC-027 projects and machines", () => {
  for (const [width, height] of SIZES) {
    // SPECSFY: AC-027
    test(`AC-027 ${width}×${height}: the projects, and in the chosen one the environments, the groups and the machines`, async () => {
      const h = await open({ width, height });
      await h.see("infra");
      expect(h.frame()).toContain("~/infra");
      expect(h.frame()).toContain("producao");
      expect(h.frame()).toContain(tr("ans.t.key.ok"));
      await h.part(0);
      expect(h.frame()).toContain("◉ producao");
      for (const name of ["prod", "web", "db"]) expect(h.frame()).toMatch(new RegExp(`\\b${name}\\b`));
      for (const name of ["web-01", "web-02", "db-01"]) await h.pick(name);
    }, LIMIT);
  }

  // SPECSFY: AC-027
  test("AC-027 the chosen machine shows the address, the groups and each variable with its file, and no secret", async () => {
    const h = await open({ width: 200, height: 60 });
    await h.part(0);
    await h.pick("web-01");
    await h.see("10.0.0.11");
    expect(h.frame()).toMatch(/http_port +80 +.*all\/vars\.yml:2/);
    expect(h.frame()).toMatch(/motd +hi +.*host_vars\/web-01\.yml:1/);
    expect(h.frame()).toMatch(new RegExp(`copy_open +${tr("ans.t.secretMark")}`));
    expect(h.frames.join()).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 a new machine shows the difference of the file before anything is written, and the same key confirms", async () => {
    const h = await open();
    await h.part(0);
    const before = h.lab.read(HOSTS_FILE);
    await h.key("n");
    await h.see(tr("ans.t.a.hostAdd"));
    await h.type("web-03");
    await h.key("TAB");
    await h.type("10.0.0.13");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    expect(h.frame()).toMatch(/\+ +.*web-03/);
    expect(h.frame()).toContain("inventory/producao/hosts.yml");
    expect(h.flat()).toContain(tr("ans.t.planHint", { key: "n" }));
    expect(h.lab.read(HOSTS_FILE)).toBe(before);
    await h.key("n");
    await h.see(tr("ans.t.r.host", { name: "web-03" }));
    expect(h.lab.read(HOSTS_FILE)).toContain("web-03");
    expect(h.lab.read(HOSTS_FILE)).toContain("# Front ends");
    await h.key("RETURN");
    await h.see("web-03");
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 any other key leaves the plan, and nothing is written", async () => {
    const h = await open();
    await h.part(0);
    const before = h.lab.snapshot("infra");
    await h.pick("web-01");
    await h.key("d");
    await h.see(tr("ans.t.plan"));
    await h.key("ARROW_DOWN");
    expect(h.frame()).toContain(tr("ans.t.plan"));
    await h.key("w");
    await h.see(tr("ans.t.cancelled"));
    expect(h.lab.snapshot("infra")).toEqual(before);
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 a machine is changed and removed", async () => {
    const h = await open();
    await h.part(0);
    await h.pick("web-01");
    await h.key("e");
    await h.see(tr("ans.t.a.hostSet", { name: "web-01" }));
    await h.key("TAB");
    await h.key("TAB");
    for (let i = 0; i < 4; i++) await h.key("BACKSPACE");
    await h.type("2200");
    await h.key("RETURN");
    await h.see(/\+ +.*2200/);
    expect(h.frame()).toMatch(/- +.*2222/);
    await h.key("e");
    await h.see(tr("ans.t.r.host", { name: "web-01" }));
    expect(h.lab.read(HOSTS_FILE)).toContain("2200");
    await h.key("RETURN");
    await h.pick("db-01");
    await h.key("d");
    await h.see(tr("ans.t.plan"));
    await h.key("d");
    await h.see(tr("ans.t.r.hostRemove", { name: "db-01" }));
    expect(h.lab.read(HOSTS_FILE)).not.toContain("db-01");
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 a group is created and removed, and one with machines says why it stays", async () => {
    const h = await open();
    await h.part(0);
    await h.key("g");
    await h.type("cache");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("g");
    await h.see(tr("ans.t.r.group", { name: "cache" }));
    expect(h.lab.read(HOSTS_FILE)).toContain("cache:");
    await h.key("RETURN");
    await h.pick("cache");
    await h.key("d");
    await h.see(tr("ans.t.plan"));
    await h.key("d");
    await h.see(tr("ans.t.r.groupRemove", { name: "cache" }));
    expect(h.lab.read(HOSTS_FILE)).not.toContain("cache:");
    await h.key("RETURN");
    await h.pick("db ");
    await h.key("d");
    await h.see("db-01");
    await h.see(tr("ans.t.failed"));
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 a variable is written and removed where it belongs, and a name of a secret goes to the secrets", async () => {
    const h = await open();
    await h.part(0);
    await h.pick("web-01");
    await h.key("v");
    await h.type("db_password");
    await h.key("TAB");
    await h.type("aberto");
    await h.key("RETURN");
    await h.says(tr("ans.t.v.secretName"));
    await h.key("ESCAPE");
    await h.key("v");
    await h.type("workers");
    await h.key("TAB");
    await h.type("4");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("v");
    await h.see(tr("ans.t.r.var", { name: "workers" }));
    expect(h.lab.read("infra/inventory/producao/host_vars/web-01.yml")).toMatch(/workers: ["']?4/);
    await h.key("RETURN");
    await h.pick("web-01");
    await h.key("x");
    await h.see(tr("ans.t.a.varRemove"));
    await h.key("ARROW_DOWN");
    await h.key("ARROW_DOWN");
    await h.key("ARROW_DOWN");
    await h.key("ARROW_DOWN");
    await h.see("◉ workers");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("x");
    await h.see(tr("ans.t.r.varRemove", { name: "workers" }));
    expect(h.lab.read("infra/inventory/producao/host_vars/web-01.yml")).not.toContain("workers");
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 the connection test says each machine is being tested, and then which one failed and what to do", async () => {
    let release = () => {};
    const h = await open({ width: 200, height: 60 });
    await h.part(0);
    const held = new Promise<void>((done) => { release = done; });
    const real = ansibleTuiDeps.exec!;
    ansibleTuiDeps.exec = async (call) => {
      if (!call.argv[0]!.endsWith("/ansible")) return real(call);
      await held;
      return { code: 4, stdout: ping({ "web-01": "ok-01", "web-02": "nopy-01", "db-01": "down-01" }), stderr: "" };
    };
    await h.key("t");
    await h.see(tr("ans.t.c.testing"));
    expect(h.frame().split(tr("ans.t.c.testing")).length - 1).toBeGreaterThanOrEqual(3);
    release();
    await h.see(tr("ans.t.c.count", { n: 1, total: 3 }));
    expect(h.frame()).toMatch(new RegExp(`web-01 .*✓ ${tr("ans.t.c.reached")}`));
    expect(h.frame()).toMatch(new RegExp(`web-02 .*✗ ${tr("ans.t.c.failed")}`));
    await h.pick("web-02");
    expect(h.flat()).toContain("python3");
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 the facts of a machine come to its detail", async () => {
    const h = await open({ width: 200, height: 60 });
    await h.part(0);
    h.lab.exec = (call) => (call.argv[0]!.endsWith("/ansible") ? { stdout: recorded("facts.json") } : undefined);
    await h.pick("web-01");
    await h.key("f");
    await h.see("Debian 13.5");
    expect(h.frame()).toContain("i5-12400");
    expect(h.frames.join()).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 a folder is registered, a project is created and one leaves the list", async () => {
    const h = await open({ empty: true, before: (lab) => { lab.project(); } });
    await h.see(tr("ans.t.none"));
    await h.key("n");
    await h.type("~/infra");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("n");
    await h.see(tr("ans.t.r.add"));
    await h.key("RETURN");
    await h.see("infra");
    await h.key("i");
    await h.type("~/novo");
    await h.key("RETURN");
    await h.see("ansible.cfg");
    expect(existsSync(h.lab.path("novo"))).toBe(false);
    await h.key("i");
    await h.see(tr("ans.t.r.init"));
    expect(existsSync(h.lab.path("novo", "ansible.cfg"))).toBe(true);
    await h.key("RETURN");
    await h.pick("novo");
    await h.key("d");
    await h.see(tr("ans.t.plan"));
    await h.key("d");
    await h.see(tr("ans.t.r.takeOut", { name: "novo" }));
    expect(existsSync(h.lab.path("novo", "ansible.cfg"))).toBe(true);
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 a long name is cut in the list and whole in the detail, without breaking the borders", async () => {
    const long = "aplicacao-principal-01.sudeste.interno.exemplo.com.br";
    const h = await open({ width: 80, height: 24, before: (lab) => {
      lab.write(HOSTS_FILE, lab.read(HOSTS_FILE).replaceAll("web-02", long));
      lab.exec = (call) => (call.argv.includes("--list") ? { stdout: recorded("inventory.json").replaceAll("web-02", long) } : undefined);
    } });
    await h.part(0);
    await h.pick("aplicacao");
    await h.see("aplicacao-principal-01.sudest");
    expect(h.flat().replaceAll(" ", "")).toContain(long);
    for (const line of h.frame().split("\n").slice(4, 22)) expect(line.trimEnd()).toMatch(/^ │.*│$/);
  }, LIMIT);

  // SPECSFY: AC-027
  test("AC-027 the environment changes with a key and with a click", async () => {
    const h = await open({ before: second });
    await h.part(0);
    const [first, other] = h.frame().includes("◉ homologacao") ? ["homologacao", "producao"] : ["producao", "homologacao"];
    await h.key("o");
    await h.see(`◉ ${other}`);
    await h.click(`○ ${first}`);
    await h.see(`◉ ${first}`);
  }, LIMIT);
});

describe("AC-028 secrets and keys", () => {
  // SPECSFY: AC-028
  test("AC-028 the secrets come with the scope, the uses and where they are missing, and never with the value", async () => {
    const h = await open({ width: 200, height: 60, before: (lab) => { second(lab); cited(lab); } });
    await h.part(1);
    if (!h.has("◉ producao")) await h.key("o");
    await h.see("db_password");
    await h.pick("db_password");
    expect(h.frame()).toContain(tr("ans.t.scope.all"));
    expect(h.frame()).toContain("site.yml:3");
    expect(h.frame()).toContain("homologacao");
    expect(h.frame()).toMatch(/2 segredos/);
    expect(h.flat()).toContain("ansible secret show db_password --reveal");
    expect(h.frame()).toContain(tr("ans.t.s.openTitle"));
    for (const value of [SECRET, INLINE, KEY]) expect(h.everything().replace(/copy_open: \S+|postgres:\S+/g, "")).not.toContain(value);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 a typed value is only dots, and is in no frame, argument, log or open file", async () => {
    const h = await open();
    await h.part(1);
    await h.key("n");
    await h.see(tr("ans.t.a.secretSet"));
    await h.key("TAB");
    await h.type("smtp_token");
    await h.key("TAB");
    await h.key("TAB");
    await h.type(VALUE);
    await h.see("•".repeat(VALUE.length));
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    expect(h.frame()).toContain("--value-stdin");
    await h.key("n");
    await h.see(tr("ans.t.r.secret", { name: "smtp_token" }));
    expect(opened(h.lab)).toContain(VALUE);
    expect(h.everything()).not.toContain(VALUE);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 leaving the plan forgets the value, and the form opens empty again", async () => {
    const h = await open();
    await h.part(1);
    await h.pick("db_password");
    await h.key("e");
    await h.type(VALUE);
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("w");
    await h.see(tr("ans.t.cancelled"));
    await h.key("e");
    await h.see(tr("ans.t.f.secretValue"));
    expect(h.frame()).not.toContain("••");
    await h.key("RETURN");
    await h.see(tr("ans.t.v.required"));
    await h.key("ESCAPE");
    expect(opened(h.lab)).toContain(SECRET);
    expect(h.everything()).not.toContain(VALUE);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 a generated secret is saved without being shown", async () => {
    const h = await open();
    await h.part(1);
    await h.key("g");
    await h.key("TAB");
    await h.type("api_token_novo");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("g");
    await h.see(tr("ans.t.r.secret", { name: "api_token_novo" }));
    const value = /api_token_novo: ["']?([A-Za-z0-9]{32})/.exec(opened(h.lab))![1]!;
    expect(h.everything()).not.toContain(value);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 an open password goes to the vault and leaves the reference", async () => {
    const h = await open();
    await h.part(1);
    await h.pick("copy_open");
    expect(h.frame()).toContain("vars.yml:4");
    await h.key("p");
    await h.see(tr("ans.t.plan"));
    expect(h.frame()).not.toContain(SECRET);
    await h.key("p");
    await h.see(tr("ans.t.r.protect", { name: "copy_open" }));
    expect(h.lab.read("infra/inventory/producao/group_vars/all/vars.yml")).toMatch(/copy_open: ["']?\{\{ vault_copy_open \}\}/);
    expect(h.frames.join()).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 a secret in use only leaves after one more choice", async () => {
    const h = await open({ before: cited });
    await h.part(1);
    await h.pick("db_password");
    await h.key("d");
    await h.see(tr("ans.t.f.allowUse"));
    await h.key("RETURN");
    await h.see(tr("ans.t.v.inUse"));
    await h.key("ARROW_RIGHT");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("d");
    await h.see(tr("ans.t.r.secretRemove", { name: "db_password" }));
    expect(h.frames.join()).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 an environment without a key offers to generate or register one, and then asks for a copy", async () => {
    const h = await open({ before: (lab) => { second(lab); renameSync(lab.path("infra/inventory/producao"), lab.path("fora")); lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/homologacao\n"); }, key: null });
    await h.part(1);
    await h.says(tr("ans.t.need.new"));
    await h.key("g");
    await h.see(`◉ ${tr("ans.t.part.keys")}`);
    expect(h.bar()).toContain(tr("ans.t.k.generate"));
    expect(h.bar()).toContain(tr("ans.t.k.register"));
    await h.key("g");
    await h.see(tr("ans.t.plan"));
    await h.key("g");
    await h.see(tr("ans.t.r.keyGenerate", { env: "homologacao" }));
    await h.says(tr("ans.t.keepCopy"));
    const key = stored("homologacao")!;
    expect(key.length).toBeGreaterThan(30);
    expect(h.everything()).not.toContain(key);
    await h.key("s");
    await h.see(tr("ans.t.a.key.export", { env: "homologacao" }));
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 a key that does not open the files is refused, and the right one is saved", async () => {
    const h = await open({ key: null });
    await h.part(2);
    expect(h.frame()).toContain(tr("ans.t.key.missing"));
    await h.key("r");
    await h.type("chave-errada-9");
    await h.key("RETURN");
    await h.says(tr("ans.t.e.wrong-key"));
    expect(stored()).toBeUndefined();
    await h.key("r");
    await h.see(tr("ans.t.f.key"));
    expect(h.frame()).not.toContain("••");
    await h.type(KEY);
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("r");
    await h.see(tr("ans.t.r.keySet", { env: "producao" }));
    expect(stored()).toBe(KEY);
    for (const value of [KEY, "chave-errada-9"]) expect(h.everything()).not.toContain(value);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 changing the key asks for the name, says there was never a copy, and asks for one", async () => {
    const h = await open();
    await h.part(2);
    await h.key("t");
    await h.see(tr("ans.t.a.key.rotate", { env: "producao" }));
    await h.says(tr("ans.t.d.neverCopied"));
    await h.type("outro");
    await h.key("RETURN");
    await h.see(tr("ans.t.v.typeName", { name: "producao" }));
    for (let i = 0; i < 5; i++) await h.key("BACKSPACE");
    await h.type("producao");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    expect(h.frame()).toContain("group_vars/all/vault.yml");
    expect(stored()).toBe(KEY);
    await h.key("t");
    await h.see(tr("ans.t.r.keyRotate", { env: "producao" }));
    const key = stored()!;
    expect(key).not.toBe(KEY);
    expect(opened(h.lab, key)).toContain(SECRET);
    await h.says(tr("ans.t.keepCopy"));
    for (const value of [KEY, key]) expect([...h.frames, h.lab.logs(), h.lab.received()].join()).not.toContain(value);
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 removing the key asks for the name and leaves the files encrypted", async () => {
    const h = await open();
    await h.part(2);
    await h.key("d");
    await h.see(tr("ans.t.a.key.remove", { env: "producao" }));
    await h.says(tr("ans.t.d.neverCopied"));
    await h.type("producao");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("d");
    await h.see(tr("ans.t.r.keyRemove", { env: "producao" }));
    expect(stored()).toBeUndefined();
    expect(h.lab.read(VAULT)).toContain("$ANSIBLE_VAULT");
  }, LIMIT);

  // SPECSFY: AC-028
  test("AC-028 the key goes to a file with a phrase typed twice, and comes back from it", async () => {
    const h = await open();
    await h.part(2);
    await h.key("s");
    await h.type("~/copia.json");
    await h.key("TAB");
    await h.key("TAB");
    await h.type("curta");
    await h.key("RETURN");
    await h.see(tr("ans.t.v.phrase", { n: 12 }));
    for (let i = 0; i < 5; i++) await h.key("BACKSPACE");
    await h.type(PHRASE);
    await h.key("RETURN");
    await h.see(tr("ans.t.f.repeat"));
    await h.type("outra frase longa");
    await h.key("RETURN");
    await h.see(tr("ans.t.v.different"));
    for (let i = 0; i < 17; i++) await h.key("BACKSPACE");
    await h.type(PHRASE);
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("s");
    await h.see(tr("ans.t.r.keyExport"));
    expect(existsSync(h.lab.path("copia.json"))).toBe(true);
    await h.key("RETURN");
    await h.see("2026-12-28");
    await h.key("i");
    await h.type("~/copia.json");
    await h.key("TAB");
    await h.type("frase que nao abre");
    await h.key("RETURN");
    await h.says(tr("ans.t.e.wrong-phrase"));
    await h.key("r");
    await h.see(tr("ans.t.a.key.import", { env: "producao" }));
    await h.type("~/copia.json");
    await h.key("TAB");
    await h.type(PHRASE);
    await h.key("RETURN");
    await h.see(tr("ans.t.nothing"));
    for (const value of [KEY, PHRASE, "frase que nao abre"]) expect(h.everything()).not.toContain(value);
  }, LIMIT);
});

describe("AC-029 states, keys and frames", () => {
  // SPECSFY: AC-029
  test("AC-029 without Ansible, the screen gives the command that installs it, and the secrets still open", async () => {
    const h = await open({ before: (lab) => { lab.missing = true; } });
    await h.part(0);
    await h.see(tr("ans.t.missing"));
    expect(h.flat()).toContain("install ansible");
    await h.key("ARROW_RIGHT");
    await h.see("db_password");
    h.lab.missing = false;
    await h.key("ARROW_LEFT");
    await h.key("u");
    await h.see("web-01");
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 a folder that is gone says where it was and takes the new place", async () => {
    const h = await open({ before: (lab) => { renameSync(lab.path("infra"), lab.path("outra")); } });
    await h.see(tr("ans.t.gone"));
    await h.key("RETURN");
    await h.see("~/infra");
    await h.key("e");
    await h.see(tr("ans.t.a.point", { name: "infra" }));
    await h.type("~/outra");
    await h.key("RETURN");
    await h.see(tr("ans.t.plan"));
    await h.key("e");
    await h.see(tr("ans.t.r.add"));
    await h.key("RETURN");
    await h.see("~/outra");
    expect(h.frame()).not.toContain(tr("ans.t.gone"));
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 a file changed by someone else is not overwritten, and the plan is read again", async () => {
    const h = await open();
    await h.part(0);
    await h.pick("web-01");
    await h.key("d");
    await h.see(tr("ans.t.plan"));
    h.lab.write(HOSTS_FILE, h.lab.read(HOSTS_FILE).replace("# Front ends", "# Frentes"));
    await h.key("d");
    await h.says(tr("ans.t.e.changed"));
    expect(h.lab.read(HOSTS_FILE)).toContain("web-01");
    expect(h.bar()).toContain(tr("ans.t.again"));
    await h.key("r");
    await h.see(tr("ans.t.plan"));
    await h.key("d");
    await h.see(tr("ans.t.r.hostRemove", { name: "web-01" }));
    expect(h.lab.read(HOSTS_FILE)).toContain("# Frentes");
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 a read that fails says why and tries again, and one that runs says so", async () => {
    const h = await open({ before: (lab) => { lab.exec = (call) => (call.argv.includes("--list") ? { code: 1, stderr: "ERROR! something broke" } : undefined); } });
    await h.part(0);
    await h.see("something broke");
    expect(h.frame()).toMatch(/✗/);
    let release = () => {};
    const held = new Promise<void>((done) => { release = done; });
    h.lab.exec = () => undefined;
    const real = ansibleTuiDeps.exec!;
    ansibleTuiDeps.exec = async (call) => { await held; return real(call); };
    await h.key("u");
    await h.see(tr("ans.t.reading"));
    release();
    await h.see("web-01");
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 the diagnosis puts each problem with its solution, and opens the key that is missing", async () => {
    const h = await open({ key: null, width: 100, height: 30 });
    await h.part(3);
    await h.see(tr("ans.t.dc.key.external", { name: "producao" }));
    await h.pick(tr("ans.t.dc.key.external", { name: "producao" }).slice(0, 12));
    await h.says(tr("ans.t.dc.key.externalFix"));
    await h.key("RETURN");
    await h.see(`◉ ${tr("ans.t.part.keys")}`);
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 the keys are in the bar and in the help, and do not take a global one", async () => {
    const h = await open({ width: 200, height: 60 });
    await h.part(0);
    const own = (screens as Screen[]).at(-1)!;
    for (const { key, action } of own.keys!) expect(h.bar()).toContain(action.slice(0, 6));
    for (const at of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const used = own.keys!.map((one) => one.key);
      for (const global of ["?", "q", "P", "E", "L", "T", "M", "c", ...Array.from({ length: 10 }, (_, i) => String(i))]) expect(used, `part ${at}`).not.toContain(global);
      expect(used.some((one) => /^[FKJ]$/.test(one))).toBe(false);
      expect(new Set(used).size).toBe(used.length);
      await h.key("ARROW_RIGHT");
    }
    await h.key("?");
    await h.see(tr("help.moduleKeys"));
    expect(h.frame()).toContain(tr("ans.t.k.host"));
    await h.key("?");
    await h.key("1");
    await h.see(tr("tab.inventory"));
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 the mouse opens the project, the parts, the items and the actions", async () => {
    const h = await open();
    await h.see("infra");
    await h.click("infra");
    await h.see("web-01");
    await h.click("web-02");
    expect(h.frame()).toMatch(/▌ .*web-02/);
    await h.click(`○ ${tr("ans.t.part.keys")}`);
    await h.see(`◉ ${tr("ans.t.part.keys")}`);
    await h.click(`○ ${tr("ans.t.part.machines")}`);
    await h.click(`[n] ${tr("ans.t.k.host")}`);
    await h.says(tr("ans.t.f.hostHelp"));
    await h.key("ESCAPE");
    await h.click("web-02");
    await h.click(`[d] ${tr("ans.t.k.remove")}`);
    await h.see(tr("ans.t.plan"));
    await h.click(`[d] ${tr("ans.t.confirm")}`);
    await h.see(tr("ans.t.r.hostRemove", { name: "web-02" }));
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 the filter leaves the machines that match, and Esc brings them all", async () => {
    const h = await open();
    await h.part(0);
    await h.key("/");
    await h.type("db");
    await h.see("db-01");
    expect(h.frame()).not.toContain("web-01");
    await h.key("RETURN");
    expect(h.frame()).not.toContain("web-01");
    await h.key("ESCAPE");
    await h.see("web-01");
    await h.key("ESCAPE");
    expect(h.frame()).toContain(tr("ans.t.projects"));
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 every number opens the same tab as before in the six editions, and Windows has no Ansible", () => {
    const before: Record<string, string[]> = {
      remote: ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about", "proxmox", "docker", "service"],
      server: ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about", "proxmox", "docker", "service"],
      linux: ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about", "proxmox", "docker", "service"],
      omarchy: ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about", "qemu", "docker", "service"],
      macos: ["inventory", "user", "doctor", "logs", "tailscale", "machine", "about"],
      wsl: ["logs", "tailscale", "machine", "about", "wsl"],
    };
    for (const [id, ids] of Object.entries(before)) {
      withEdition(id as EditionId, () => {
        const keyed = keyedModules(availableScreens()).map((screen) => screen.id);
        expect(keyed.slice(0, ids.length), id).toEqual(ids);
        expect(keyed.slice(ids.length), id).toEqual(ids.length < 10 ? ["ansible"] : []);
        const all = availableScreens().map((screen) => screen.id);
        expect(all).toContain("ansible");
        if (all.includes("proxmox")) expect(all.indexOf("ansible")).toBe(all.indexOf("proxmox") + 1);
        expect(bentoFor(availableScreens()).flat().map((cell) => cell.id).sort()).toEqual([...all].sort());
        expect(createTuiCommand(id as EditionId).options![0]!.argument!.values).toContain("ansible");
        expect(initialTabValues(id as EditionId)).toContain("ansible");
      });
    }
    expect(EDITIONS).toContain("windows");
    expect(withEdition("windows", () => availableScreens().map((screen) => screen.id))).not.toContain("ansible");
    expect(withEdition("windows", () => bentoFor(availableScreens()).flat().map((cell) => cell.id))).not.toContain("ansible");
    expect(createTuiCommand("windows").options![0]!.argument!.values).not.toContain("ansible");
  });

  // SPECSFY: AC-029
  test("AC-029 every command that changes something has its key in the parity table", () => {
    const row = parityRows("linux").find((one) => one.tui === "ansible")!;
    for (const surface of ANSIBLE_SURFACES) {
      const action = row.actions.find((one) => one.command?.slice(1).join(" ") === surface.command)!;
      if (surface.changes !== false || ["ping", "facts", "project show"].includes(surface.command)) expect(action.key, surface.command).toMatch(/^([a-z]|enter)$/);
    }
    expect(Object.fromEntries(row.actions.map((one) => [one.command!.slice(1).join(" "), one.key]))).toMatchObject({ "host add": "n", "secret protect": "p", "key rotate": "t", ping: "t" });
    expect(ansibleSurfaces("macos").every(({ surfaces }) => surfaces.tui.at === "ansible")).toBe(true);
  });

  for (const en of [false, true]) {
    // SPECSFY: AC-029
    test(`AC-029 every text exists ${en ? "in English" : "in Portuguese"}, and no frame shows a key or a gap`, async () => {
      const own = TUI_ONLY_KEYS.filter((key) => key.startsWith("ans."));
      expect(own.length).toBeGreaterThan(100);
      for (const key of own) {
        expect(tr(key, {}, en ? "en" : "pt-BR").trim(), key).not.toBe("");
        expect(tr(key, {}, en ? "en" : "pt-BR"), key).not.toContain("—");
      }
      const h = await open({ en, width: 100, height: 30 });
      await h.part(0);
      for (let i = 0; i < 4; i++) { await h.key("ARROW_RIGHT"); await Bun.sleep(30); await h.draw(); }
      await h.key("n");
      await h.key("ESCAPE");
      const text = h.frames.join("\n");
      for (const key of TEXT_KEYS.filter((one) => one.startsWith("ans."))) expect(text).not.toContain(key);
      expect(text).not.toMatch(/undefined|\[object|NaN|\{[a-z]+\}(?!\})/);
    }, LIMIT);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: the Home card counts the projects and the keys without calling Ansible`, async () => {
      const h = await open({ width, height, tab: "overview" });
      await h.see(/Ansible/);
      await h.see("infra");
      expect(h.lab.calls).toEqual([]);
      // A title is fitted to its card after the first layout.
      for (const name of ["tab.proxmox", "tab.docker", "tab.service", "tab.about", "tab.logs"] as const) await h.see(tr(name).slice(0, 4));
      expect(h.frame().split("\n").filter((line) => line.includes("╭")).length).toBe(h.frame().split("\n").filter((line) => line.includes("╰")).length);
    }, LIMIT);
  }

  for (const [width, height] of SIZES) {
    // SPECSFY: AC-029
    test(`AC-029 ${width}×${height}: reference frames of the projects, the machines, the secrets and the keys`, async () => {
      const h = await open({ width, height, before: second });
      await h.see("infra");
      await h.see("homologacao");
      await Bun.sleep(400);
      await h.draw();
      await h.pinned("ansible-projects");
      await h.part(0);
      if (!h.has("◉ producao")) await h.key("o");
      await h.see("db-01");
      await h.pick("web-01");
      await h.pinned("ansible-machines");
      await h.key("ARROW_RIGHT");
      await h.see("db_password");
      await h.pick("db_password");
      await h.pinned("ansible-secrets");
      await h.key("ARROW_RIGHT");
      await h.see(tr("ans.t.key.ok"));
      await h.pinned("ansible-keys");
    }, LIMIT);
  }

  for (const theme of ["terminal", "night", "day"] as const) {
    // SPECSFY: AC-029
    test(`AC-029 ${theme}: symbol, word and colour in every state, and only the tones of the theme`, async () => {
      const h = await open({ theme, width: 100, height: 30 });
      await h.part(0);
      const colours = new Set(Object.values(themes[theme]).filter((one) => typeof one === "string").map((one) => String(one).toLowerCase()));
      const check = () => {
        if (theme === "terminal") return;
        for (const line of h.ui.captureSpans().lines.slice(3, -2)) for (const one of line.spans) {
          const hex = `#${(one.fg as unknown as { toInts: () => number[] }).toInts().slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
          if (one.text.trim()) expect(colours, one.text).toContain(hex);
        }
      };
      check();
      await h.key("ARROW_RIGHT");
      await h.see("db_password");
      check();
      await h.key("ARROW_RIGHT");
      await h.see(`✓ ${tr("ans.t.key.ok")}`);
      check();
    }, LIMIT);
  }
});

/** The source of the screen has no colour of its own. */
// SPECSFY: AC-029
test("AC-029 the screen has no colour of its own", () => {
  for (const name of ["ansible", "ansible-data", "ansible-forms", "ansible-lines", "ansible-panels"]) expect(readFileSync(new URL(`../tui/${name}.ts`, import.meta.url), "utf8")).not.toMatch(/#[0-9a-f]{6}\b/i);
});
