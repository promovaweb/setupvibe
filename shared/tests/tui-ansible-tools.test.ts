/**
 * Galaxy, modules, check and templates in the TUI (spec 0113, FR-011, AC-029
 * to AC-031).
 *
 * No test runs Ansible, the lint or the network: every call goes to an
 * executor with recorded answers, over a temporary `SETUPVIBE_HOME`.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { forgetModules } from "../ansible/modules";
import type { AnsibleCall } from "../ansible/run";
import { listTemplates, showTemplate } from "../ansible/templates";
import { selectEdition } from "../core/app/edition";
import { mountTui } from "../core/tui/index";
import type { Screen } from "../core/tui/screen";
import { screens } from "../core/tui/screens/index";
import { themes, type ThemeMode } from "../core/tui/theme";
import { ANSIBLE_SURFACES } from "../parity";
import { createAnsibleScreen } from "../tui/ansible";
import { ansibleTuiDeps } from "../tui/ansible-data";
import { hasText, resetTuiLanguage, TUI_ONLY_KEYS, tr } from "../tui/i18n";
import { resetIcons } from "../tui/icons";
import { fixture, KEY, Lab, SECRET, type Answer } from "./fixtures/ansible/harness";
import { readFrame } from "./tui-frame.ts";

const SIZES = [[80, 24], [100, 30], [120, 40], [200, 60]] as const;
const LIMIT = 40_000;
const NEW_PARTS = ["galaxy", "modules", "lint", "templates"] as const;
type NewPart = (typeof NEW_PARTS)[number];

const PLAYBOOK = "- name: Web\n  hosts: all\n  tasks:\n    - name: Update\n      ansible.builtin.apt:\n        update_cache: yes\n";
const PUBLIC_KEY = `ssh-ed25519 ${Buffer.concat([Buffer.from([0, 0, 0, 11]), Buffer.from("ssh-ed25519"), Buffer.from([0, 0, 0, 32]), Buffer.alloc(32, 7)]).toString("base64")} ana@note`;
const PRIVATE_KEY = "-----BEGIN OPENSSH PRIVATE KEY-----b3BlbnNzaC1rZXktdjEAAAAA-----END OPENSSH PRIVATE KEY-----";

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => { while (cleanup.length) await cleanup.pop()!(); });

interface Setup {
  width?: number; height?: number; en?: boolean; theme?: ThemeMode;
  /** Without Ansible, or only without the lint. */
  missing?: boolean | "lint";
  before?: (lab: Lab) => void | Promise<void>;
  answers?: (call: AnsibleCall, lab: Lab) => Answer | Promise<Answer> | undefined;
}

const isLint = (call: AnsibleCall) => call.argv[0]!.endsWith("/ansible-lint");

/** A collection on the disk and in the answer of Ansible. */
function collections(lab: Lab): Answer {
  const root = lab.path(".ansible/collections/ansible_collections");
  const found: Record<string, { version: string }> = {};
  if (existsSync(root)) for (const space of readdirSync(root)) if (!space.includes("-")) for (const name of readdirSync(join(root, space))) found[`${space}.${name}`] = { version: JSON.parse(readFileSync(join(root, space, name, "MANIFEST.json"), "utf8")).collection_info.version };
  return { stdout: JSON.stringify({ [root]: found, "/usr/lib/python3/dist-packages/ansible_collections": { "community.general": { version: "12.0.0" } } }) };
}
function addCollection(lab: Lab, name: string, version: string) {
  const [space, short] = name.split(".");
  lab.write(`.ansible/collections/ansible_collections/${space}/${short}/MANIFEST.json`, JSON.stringify({ collection_info: { namespace: space, name: short, version } }));
  lab.write(`.ansible/collections/ansible_collections/${name}-${version}.info/GALAXY.yml`, `name: ${name}\nserver: https://galaxy.ansible.com/api/\nversion: ${version}\n`);
}

/** What the programs of Ansible answer. The lint corrects the copy it runs in, as the real one. */
function defaults(call: AnsibleCall, lab: Lab): Answer | undefined {
  const program = call.argv[0]!.split("/").at(-1);
  if (program === "git") return { code: 1 };
  if (program === "ansible-galaxy") {
    if (call.argv[2] === "list") return call.argv[1] === "collection" ? collections(lab) : { stdout: `# ${lab.path("infra/roles")}\n` };
    addCollection(lab, "nada.falta", "1.0.0");
    return {};
  }
  if (program === "ansible-doc") {
    const name = call.argv.at(-1)!;
    if (call.argv.includes("--list") || call.argv.includes("-l")) return { stdout: name.startsWith("community.general") ? fixture("doc-list-general.json") : name.startsWith("ansible.posix") ? fixture("doc-list-posix.json") : name.startsWith("ansible.builtin") ? fixture("doc-list-builtin.json") : "{}" };
    return { stdout: fixture(name.endsWith("ufw") ? "doc-ufw.json" : "doc-user.json") };
  }
  if (isLint(call)) {
    const file = join(call.cwd, "playbooks/a.yml");
    if (call.argv.some((one) => one.startsWith("--fix"))) writeFileSync(file, readFileSync(file, "utf8").replace(": yes", ": true"));
    return readFileSync(file, "utf8").includes(": yes") ? { code: 2, stdout: fixture("lint-findings.json") } : { stdout: fixture("lint-clean.json") };
  }
  return undefined;
}

async function open({ width = 120, height = 40, en = false, theme = "night", missing = false, before, answers }: Setup = {}) {
  selectEdition("linux");
  const lab = new Lab();
  lab.missing = missing === true;
  const names = ["SETUPVIBE_LANG", "SETUPVIBE_ICONS", "HOME", "USERPROFILE", "TMPDIR"];
  const saved = names.map((name) => process.env[name]);
  process.env.SETUPVIBE_LANG = en ? "en" : "pt-BR";
  process.env.HOME = process.env.USERPROFILE = lab.home;
  lab.write("tmp/.keep", "");
  process.env.TMPDIR = lab.path("tmp");
  resetTuiLanguage();
  resetIcons();
  await lab.registered(KEY);
  lab.write("infra/playbooks/a.yml", PLAYBOOK);
  lab.write("infra/playbooks/b.yml", "- name: B\n  hosts: all\n  tasks: []\n");
  lab.write("env/bin/ansible-lint", "#!/bin/sh\n", 0o755);
  addCollection(lab, "ansible.posix", "2.1.0");
  await before?.(lab);
  lab.calls.length = 0;
  forgetModules();
  const base = lab.deps({
    now: () => new Date("2026-12-28T12:00:00.000Z"),
    env: { HOME: lab.home, PATH: "/usr/bin" },
    which: (program) => (lab.missing || (program === "ansible-lint" && missing === "lint") ? null : program === "ansible-lint" ? lab.path("env/bin/ansible-lint") : `/usr/bin/${program}`),
  });
  Object.assign(ansibleTuiDeps, base, {
    exec: async (call: AnsibleCall) => {
      const answer = await (answers?.(call, lab) ?? defaults(call, lab));
      if (!answer) return base.exec!(call);
      lab.calls.push(call);
      return { code: answer.code ?? 0, stdout: answer.stdout ?? "", stderr: answer.stderr ?? "" };
    },
  });
  const own = createAnsibleScreen();
  (screens as Screen[]).push(own);
  const ui = await createTestRenderer({ width, height });
  let ended = false;
  const closed = mountTui(ui.renderer, { initialTab: "ansible" }, themes[theme]).then(() => { ended = true; });
  cleanup.push(async () => {
    ui.renderer.destroy();
    await closed;
    await Bun.sleep(5);
    (screens as Screen[]).splice(screens.indexOf(own), 1);
    for (const name of Object.keys(ansibleTuiDeps)) delete (ansibleTuiDeps as Record<string, unknown>)[name];
    names.forEach((name, i) => { if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i]; });
    resetTuiLanguage();
    resetIcons();
    forgetModules();
    lab.close();
  });

  const frames: string[] = [];
  const frame = () => readFrame(ui);
  const render = async () => { await ui.renderOnce(); frames.push(frame()); };
  const draw = async () => { for (let i = 0; i < 3; i++) { await Bun.sleep(1); await render(); } };
  const has = (text: string | RegExp) => (typeof text === "string" ? frame().includes(text) : text.test(frame()));
  /** The widest cell of each row in one text, so that a sentence broken in lines can be found. */
  const flat = () => frame().split("\n").map((line) => line.split("│").sort((a, b) => b.length - a.length)[0]!).join(" ").replace(/[\s█▌]+/g, " ");
  const until = async (check: () => boolean, what: string) => {
    for (let i = 0; i < 400 && !check(); i++) { await Bun.sleep(10); await render(); }
    if (!check()) throw new Error(`"${what}" is not on the screen:\n${frame()}`);
  };
  const see = (text: string | RegExp) => until(() => has(text), String(text));
  const says = (text: string) => until(() => flat().includes(text), text);
  const key = async (name: string) => { ui.mockInput.pressKey(name); if (name === "ESCAPE") await Bun.sleep(40); await draw(); };
  const type = async (text: string) => { await ui.mockInput.typeText(text); await draw(); };
  const paste = async (text: string) => { await ui.mockInput.pasteBracketedText(text); await draw(); };
  const click = async (text: string) => {
    const lines = frame().split("\n");
    const y = lines.findIndex((line) => line.includes(text));
    if (y < 0) throw new Error(`"${text}" is not on the screen:\n${frame()}`);
    await ui.mockMouse.click(lines[y]!.indexOf(text) + Math.min(2, text.length - 1), y);
    await draw();
  };
  const openPart = async (which: NewPart) => {
    await see("infra");
    await key("RETURN");
    const label = tr(`ans.t.part.${which}` as never);
    await click(`○ ${label}`);
    await see(`◉ ${label}`);
    await until(() => !has(tr("ans.t.reading")), "the part read");
  };
  /** Goes down until the text is on the screen. */
  const walkTo = async (text: string | RegExp, step = "ARROW_DOWN") => {
    for (let i = 0; i < 300 && !has(text); i++) await key(step);
    if (!has(text)) throw new Error(`"${text}" never came:\n${frame()}`);
  };
  const pinned = async (name: string) => {
    const panels = `${frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n")}\n`;
    const file = Bun.file(new URL(`./tui-frames/${name}-${width}x${height}.txt`, import.meta.url));
    if (process.env.SETUPVIBE_UPDATE_ANSIBLE_FRAMES === "1") await Bun.write(file, panels);
    expect(panels).toBe(await file.text());
  };
  return { ui, lab, own, frame, frames, flat, see, says, has, key, type, paste, click, openPart, walkTo, pinned, until, closed, ended: () => ended };
}
type Opened = Awaited<ReturnType<typeof open>>;

/** An executor that stays in a program until its signal, and ends a while after it. */
function held(match: (call: AnsibleCall) => boolean) {
  const now = { started: 0, ended: 0 };
  const answers = (call: AnsibleCall): Promise<Answer> | undefined => {
    if (!match(call)) return undefined;
    now.started++;
    return new Promise((done) => {
      const end = () => setTimeout(() => { now.ended++; done({ code: 130 }); }, 120);
      if (call.signal?.aborted) end(); else call.signal?.addEventListener("abort", end, { once: true });
    });
  };
  return { now, answers };
}
const installs = (h: Opened) => h.lab.calls.filter((call) => call.argv[2] === "install");
const lints = (h: Opened) => h.lab.calls.filter(isLint);

describe("AC-029 TUI: Galaxy and modules", () => {
  // SPECSFY: AC-029
  test("AC-029 Galaxy shows what is missing first, and installs it after the plan with origin and folder", async () => {
    const h = await open();
    await h.openPart("galaxy");
    await h.see("nada.falta");
    const at = (text: string) => h.frame().split("\n").findIndex((line) => line.includes(text));
    expect(at("nada.falta")).toBeLessThan(at("ansible.posix"));
    expect(at("ansible.posix")).toBeLessThan(at("community.general"));
    expect(h.frame()).toContain(tr("ans.t.g.s.missing"));
    await h.key("i");
    await h.see(tr("ans.t.planHead"));
    await h.says("~/.ansible/collections");
    expect(h.flat()).toContain(tr("ans.t.g.network"));
    expect(h.flat()).toContain(tr("ans.t.g.from.galaxy"));
    expect(installs(h)).toHaveLength(0);
    await h.key("i");
    await h.says(tr("ans.t.g.installed"));
    expect(h.frame()).toContain("nada.falta 1.0.0");
    expect(installs(h)).toHaveLength(1);
    await h.key("RETURN");
    await h.says(tr("ans.t.g.allThere"));
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 upgrade and remove show their plan, and what came with Ansible cannot be removed", async () => {
    const h = await open();
    await h.openPart("galaxy");
    await h.see("ansible.posix");
    await h.key("a");
    await h.see(tr("ans.t.planHead"));
    await h.key("ESCAPE");
    await h.says(tr("ans.t.cancelled"));
    expect(installs(h)).toHaveLength(0);
    await h.click("ansible.posix");
    await h.key("d");
    await h.see(tr("ans.t.planHead"));
    await h.says("~/.ansible/collections/ansible_collections/ansible/posix");
    expect(existsSync(h.lab.path(".ansible/collections/ansible_collections/ansible/posix"))).toBe(true);
    await h.key("d");
    await h.says(tr("ans.t.g.removed", { name: "ansible.posix" }));
    expect(existsSync(h.lab.path(".ansible/collections/ansible_collections/ansible/posix"))).toBe(false);
    await h.key("RETURN");
    await h.click("community.general");
    await h.says(tr("ans.t.g.lock.system"));
    expect(h.own.keys!.map((one) => one.key)).not.toContain("d");
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 a failure of the network is told as one, with what entered before it, and r tries again", async () => {
    const h = await open({ answers: (call) => (call.argv[2] === "install" ? { code: 1, stderr: "[ERROR]: Failed to connect to 127.0.0.1 port 9: Could not connect to server\n" } : undefined) });
    await h.openPart("galaxy");
    await h.key("i");
    await h.see(tr("ans.t.planHead"));
    await h.key("i");
    await h.says(tr("ans.t.e.offline"));
    await h.says(tr("ans.t.g.stillMissing", { names: "nada.falta" }));
    await h.key("r");
    await h.see(tr("ans.t.planHead"));
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 the modules open with what was read, complete later, and are found by name", async () => {
    const gate = Promise.withResolvers<void>();
    const h = await open({ answers: (call, lab) => (call.argv[0]!.endsWith("ansible-doc") && call.argv.at(-1)!.startsWith("community.general") ? gate.promise.then(() => defaults(call, lab)!) : undefined) });
    await h.openPart("modules");
    await h.see("ansible.builtin.");
    await h.says(tr("ans.t.mo.loading"));
    await h.key("/");
    await h.type("ufw");
    await h.says(tr("ans.t.noMatch"));
    gate.resolve();
    await h.see("community.general.ufw");
    await h.until(() => !h.flat().includes(tr("ans.t.mo.loading")), "the end of the reading");
    await h.key("RETURN");
    await h.key("RETURN");
    await h.says(tr("ans.t.mo.options"));
    // Nothing of the page is asked again for a key that only walks.
    const calls = h.lab.calls.length;
    await h.key("ARROW_DOWN");
    expect(h.lab.calls.length).toBe(calls);
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 the pages change with n and p, and the detail has options, values, default and examples", async () => {
    const h = await open({ height: 60, width: 200 });
    await h.openPart("modules");
    await h.see(tr("ans.t.mo.page", { page: 1, pages: 2, total: 98 }));
    await h.key("n");
    await h.see(tr("ans.t.mo.page", { page: 2, pages: 2, total: 98 }));
    expect(h.own.keys!.map((one) => one.key)).not.toContain("n");
    await h.key("p");
    await h.see(tr("ans.t.mo.page", { page: 1, pages: 2, total: 98 }));
    await h.key("/");
    await h.type("ansible.builtin.user");
    await h.key("RETURN");
    await h.see("ansible.builtin.user");
    await h.key("RETURN");
    await h.see(tr("ans.t.mo.options"));
    const seen: string[] = [];
    for (let i = 0; i < 250; i++) { seen.push(h.flat()); await h.key("ARROW_DOWN"); }
    const all = seen.join(" ");
    for (const text of [tr("ans.t.mo.required"), tr("ans.t.mo.default"), tr("ans.t.mo.values"), tr("ans.t.mo.examples"), "password_expire_min"]) expect(all).toContain(text);
  }, LIMIT);

  // SPECSFY: AC-029
  test("AC-029 cancelling an installation asks first and waits for the program to end", async () => {
    const program = held((call) => call.argv[2] === "install");
    const h = await open({ answers: program.answers });
    await h.openPart("galaxy");
    await h.key("i");
    await h.see(tr("ans.t.planHead"));
    await h.key("i");
    await h.until(() => program.now.started === 1, "the program");
    await h.key("c");
    await h.says(tr("ans.t.g.cancelConfirm"));
    expect(program.now.ended).toBe(0);
    await h.key("c");
    await h.says(tr("ans.t.cancelling"));
    await h.says(tr("ans.t.e.cancelled"));
    expect(program.now.ended).toBe(1);
  }, LIMIT);
});

describe("AC-030 TUI: check and templates", () => {
  // SPECSFY: AC-030
  test("AC-030 the check runs only when asked, brings totals and findings by file, and corrects after the difference", async () => {
    const h = await open({ before: (lab) => { lab.write("infra/playbooks/big.yml", `# ${"x".repeat(1_100_000)}\n`); } });
    await h.openPart("lint");
    await h.says(tr("ans.t.li.never"));
    expect(lints(h)).toHaveLength(0);
    await h.key("v");
    await h.see("name[missing]");
    expect(h.frame()).toContain(tr("ans.t.li.totals", { error: 3, warning: 0, note: 0 }));
    expect(h.frame()).toContain("playbooks/a.yml");
    expect(h.frame()).toContain("playbooks/b.yml");
    await h.key("f");
    await h.see(tr("ans.t.li.rules"));
    await h.key("RETURN");
    await h.see(tr("ans.t.planHead"));
    await h.see("update_cache: true");
    await h.says(tr("ans.t.li.leftOut"));
    expect(h.frame()).toContain("big.yml");
    expect(h.lab.read("infra/playbooks/a.yml")).toBe(PLAYBOOK);
    await h.key("f");
    await h.says(tr("ans.t.li.fixed"));
    expect(h.lab.read("infra/playbooks/a.yml")).toContain("update_cache: true");
    await h.key("RETURN");
    await h.says(tr("ans.t.li.never"));
    await h.key("v");
    await h.says(tr("ans.t.li.clean"));
  }, LIMIT);

  // SPECSFY: AC-030
  test("AC-030 a file that changes after the plan is not corrected, and r reads the plan again", async () => {
    const h = await open();
    await h.openPart("lint");
    await h.key("v");
    await h.see("name[missing]");
    await h.key("f");
    await h.key("RETURN");
    await h.see(tr("ans.t.planHead"));
    h.lab.write("infra/playbooks/a.yml", `# mine\n${PLAYBOOK}`);
    await h.key("f");
    await h.says(tr("ans.t.e.changed"));
    expect(h.lab.read("infra/playbooks/a.yml")).toBe(`# mine\n${PLAYBOOK}`);
    await h.key("r");
    await h.see(tr("ans.t.planHead"));
  }, LIMIT);

  // SPECSFY: AC-030
  test("AC-030 a template asks for the group, shows each file and leads to the simulation", async () => {
    const h = await open();
    await h.openPart("templates");
    const { title } = showTemplate("server-check");
    await h.click(title["pt-BR"]);
    await h.key("RETURN");
    await h.see(tr("ans.t.te.tasks"));
    await h.key("a");
    await h.says(tr("ans.t.tf.hostsHelp").slice(0, 30));
    await h.key("RETURN");
    await h.see(tr("ans.t.v.chooseGroup"));
    await h.key("ARROW_DOWN");
    await h.key("ARROW_DOWN");
    await h.key("TAB");
    await h.key("BACKSPACE");
    await h.key("BACKSPACE");
    await h.type("70");
    await h.key("RETURN");
    await h.see(tr("ans.t.planHead"));
    await h.see("playbooks/server-check.yml");
    await h.see("disk_warn_percent: 70");
    expect(existsSync(h.lab.path("infra/playbooks/server-check.yml"))).toBe(false);
    await h.key("a");
    await h.says(tr("ans.t.te.written"));
    expect(h.lab.read("infra/playbooks/server-check.yml")).toContain("disk_warn_percent: 70");
    await h.key("s");
    await h.see(tr("ans.t.a.simulate", { file: "playbooks/server-check.yml" }));
    await h.key("ESCAPE");
    await h.see(`◉ ${tr("ans.t.part.playbooks")}`);
  }, LIMIT);

  // SPECSFY: AC-030
  test("AC-030 the secrets that are missing show in the plan, with the way to Secrets", async () => {
    const h = await open();
    await h.openPart("templates");
    await h.click(showTemplate("backup-offsite").title["pt-BR"]);
    await h.key("a");
    await h.says(tr("ans.t.tf.hostsHelp").slice(0, 30));
    await h.key("ARROW_DOWN");
    await h.key("TAB");
    await h.key("TAB");
    await h.type("s3:https://s3.example.com/copia");
    await h.key("RETURN");
    await h.see(tr("ans.t.planHead"));
    await h.see("vault_restic_password");
    await h.see(tr("ans.t.te.secrets"));
    await h.key("x");
    await h.see(`◉ ${tr("ans.t.part.secrets")}`);
    expect(existsSync(h.lab.path("infra/playbooks/backup-offsite.yml"))).toBe(false);
  }, LIMIT);

  // SPECSFY: AC-030
  test("AC-030 a private key and a known secret in a field are refused, and never go back to the screen", async () => {
    for (const [value, name, tabs] of [[PRIVATE_KEY, "vps-setup", 2], [SECRET, "compose-app", 1]] as const) {
      const h = await open();
      await h.openPart("templates");
      await h.click(showTemplate(name).title["pt-BR"]);
      await h.key("a");
      await h.says(tr("ans.t.tf.hostsHelp").slice(0, 30));
      await h.key("ARROW_DOWN");
      for (let i = 0; i < tabs; i++) await h.key("TAB");
      for (let i = 0; i < 3; i++) await h.key("BACKSPACE");
      await h.paste(value);
      const from = h.frames.length;
      await h.key("RETURN");
      await h.says(tr("ans.t.v.runSecret"));
      expect(h.has(tr("ans.t.planHead"))).toBe(false);
      await h.key("ESCAPE");
      expect(h.frames.slice(from + 5).slice(-1)[0]).not.toContain(value.slice(0, 16));
      expect(h.lab.logs()).not.toContain(value);
      await cleanup.pop()!();
    }
  }, LIMIT);

  // SPECSFY: AC-030
  test("AC-030 the people of a team are typed as name, groups and key", async () => {
    const h = await open();
    await h.openPart("templates");
    await h.click(showTemplate("team-access").title["pt-BR"]);
    await h.key("a");
    await h.says(tr("ans.t.tf.hostsHelp").slice(0, 30));
    await h.key("ARROW_DOWN");
    await h.key("TAB");
    await h.paste("ana sudo,docker");
    await h.key("RETURN");
    await h.says(tr("ans.t.v.people"));
    await h.paste(` ${PUBLIC_KEY}`);
    await h.key("RETURN");
    await h.see(tr("ans.t.planHead"));
    await h.key("a");
    await h.says(tr("ans.t.te.written"));
    const text = h.lab.read("infra/playbooks/team-access.yml");
    for (const part of ["name: ana", "docker", PUBLIC_KEY.split(" ")[1]!]) expect(text).toContain(part);
  }, LIMIT);

  // SPECSFY: AC-030
  test("AC-030 a name that is taken is told in the language of the screen, and the form comes back filled", async () => {
    const h = await open({ before: (lab) => { lab.write("infra/playbooks/server-check.yml", "[]\n"); } });
    await h.openPart("templates");
    await h.click(showTemplate("server-check").title["pt-BR"]);
    await h.key("a");
    await h.says(tr("ans.t.tf.hostsHelp").slice(0, 30));
    await h.key("ARROW_DOWN");
    await h.key("TAB");
    await h.key("BACKSPACE");
    await h.key("BACKSPACE");
    await h.type("66");
    await h.key("RETURN");
    await h.says(tr("ans.t.e.exists"));
    await h.key("r");
    await h.see("66");
  }, LIMIT);
});

describe("AC-031 TUI: states, keys, sizes and themes", () => {
  // SPECSFY: AC-031
  test("AC-031 every parity key of the new surfaces is in its part and in the help, without a global one", async () => {
    const h = await open({ width: 200, height: 60 });
    const row = (command: string) => ANSIBLE_SURFACES.find((one) => one.command === command)!;
    const expected: Record<NewPart, string[]> = {
      galaxy: ["galaxy install", "galaxy upgrade", "galaxy remove"], modules: ["module show"], lint: ["lint run", "lint fix"], templates: ["template show", "template apply"],
    };
    await h.openPart("galaxy");
    for (const part of NEW_PARTS) {
      if (part !== "galaxy") await h.key("ARROW_RIGHT");
      await h.see(`◉ ${tr(`ans.t.part.${part}` as never)}`);
      await h.until(() => !h.has(tr("ans.t.reading")), "the part read");
      if (part === "galaxy") await h.click("ansible.posix");
      if (part === "lint") { await h.key("v"); await h.see("name[missing]"); }
      const keys = h.own.keys!.map((one) => one.key.toLowerCase());
      expect(new Set(keys).size, part).toBe(keys.length);
      for (const command of expected[part]) expect(keys, command).toContain(row(command).key!);
      for (const taken of ["?", "q", "c", "h", "j", "k", "l", ...Array.from({ length: 10 }, (_, i) => String(i))]) expect(keys, part).not.toContain(taken);
      await h.key("?");
      for (const one of h.own.keys!) await h.see(new RegExp(`│ \\S.{0,15} ${RegExp.escape(one.action)} .*│`));
      await h.key("?");
    }
    expect(ANSIBLE_SURFACES.filter((one) => /^(galaxy|module|lint|template) /.test(one.command) && one.key).length).toBe(Object.values(expected).flat().length);
  }, LIMIT);

  // SPECSFY: AC-031
  test("AC-031 without Ansible, without the lint, and with nothing to show, there is a text and an action", async () => {
    let h = await open({ missing: true });
    await h.openPart("galaxy");
    await h.says(tr("ans.t.missing"));
    await h.key("ARROW_RIGHT");
    await h.says(tr("ans.t.missing"));
    // The templates need no program.
    await h.click(`○ ${tr("ans.t.part.templates")}`);
    await h.see(showTemplate("server-check").title["pt-BR"]);
    await cleanup.pop()!();

    h = await open({ missing: "lint" });
    await h.openPart("lint");
    await h.key("v");
    await h.says(tr("ans.t.li.missing"));
    await h.see("ansible-lint");
    expect(h.own.keys!.map((one) => one.key)).toContain("v");
    await cleanup.pop()!();

    h = await open({ before: (lab) => { lab.write("infra/requirements.yml", "---\n"); }, answers: (call) => (call.argv[2] === "list" ? { stdout: "{}" } : undefined) });
    await h.openPart("galaxy");
    await h.says(tr("ans.t.g.noRequest"));
    expect(h.own.keys!.map((one) => one.key)).not.toContain("i");
    await cleanup.pop()!();

    h = await open({ answers: (call) => (isLint(call) ? { code: 3, stderr: fixture("lint-config-error.txt") } : undefined) });
    await h.openPart("lint");
    await h.key("v");
    await h.says(tr("ans.t.e.config"));
  }, LIMIT);

  // SPECSFY: AC-031
  test("AC-031 cancelling a check or the plan of a correction, and quitting, wait for the program", async () => {
    const program = held(isLint);
    let h = await open({ answers: program.answers });
    await h.openPart("lint");
    await h.key("v");
    await h.until(() => program.now.started === 1, "the lint");
    await h.says(tr("ans.t.li.running"));
    await h.key("ESCAPE");
    await h.says(tr("ans.t.cancelling"));
    await h.says(tr("ans.t.li.cancelled"));
    expect(program.now.ended).toBe(1);
    expect(readdirSync(h.lab.path("tmp"))).toEqual([".keep"]);
    await h.key("v");
    await h.until(() => program.now.started === 2, "the lint");
    await h.key("q");
    expect(h.ended()).toBe(false);
    for (let i = 0; i < 200 && !h.ended(); i++) await Bun.sleep(10);
    expect(h.ended()).toBe(true);
    expect(program.now.ended).toBe(2);
    await cleanup.pop()!();

    let hold = false;
    const plan = held(() => hold);
    h = await open({ answers: (call) => (isLint(call) ? plan.answers(call) : undefined) });
    await h.openPart("lint");
    await h.key("v");
    await h.see("name[missing]");
    hold = true;
    await h.key("f");
    await h.key("RETURN");
    await h.until(() => plan.now.started === 1, "the plan");
    await h.key("ESCAPE");
    await h.says(tr("ans.t.cancelled"));
    expect(plan.now.ended).toBe(1);
    expect(h.lab.read("infra/playbooks/a.yml")).toBe(PLAYBOOK);
  }, LIMIT);

  // SPECSFY: AC-031
  test("AC-031 the ten parts show at 80 columns, and nothing is cut or black in any size and theme", async () => {
    for (const [width, height] of SIZES) {
      for (const theme of ["terminal", "night", "day"] as const) {
        const h = await open({ width, height, theme });
        await h.openPart("galaxy");
        const check = (where: string) => {
          const text = h.frame();
          for (const part of ["machines", "secrets", "keys", "doctor", "playbooks", "history", ...NEW_PARTS]) expect(text, `${where} ${part}`).toMatch(new RegExp(`[◉○] ${tr(`ans.t.part.${part}` as never)}`));
          for (const line of text.split("\n")) expect(Bun.stringWidth(line)).toBeLessThanOrEqual(width);
          for (const bad of ["undefined", "[object", "NaN", "ans.t."]) expect(text, where).not.toContain(bad);
          if (theme === "terminal") return;
          const colours = Object.values(themes[theme]).filter((one) => typeof one === "string").map((one) => String(one).toLowerCase());
          for (const line of h.ui.captureSpans().lines.slice(3, -2)) for (const one of line.spans) {
            const hex = `#${(one.fg as unknown as { toInts: () => number[] }).toInts().slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
            if (one.text.trim()) expect(colours, `${where} "${one.text}"`).toContain(hex);
          }
        };
        for (const part of NEW_PARTS) {
          if (part !== "galaxy") await h.key("ARROW_RIGHT");
          await h.see(`◉ ${tr(`ans.t.part.${part}` as never)}`);
          await h.until(() => !h.has(tr("ans.t.reading")) && !h.flat().includes(tr("ans.t.mo.loading")), "the part read");
          if (part === "lint") { await h.key("v"); await h.see("name[missing]"); }
          if (part === "modules" || part === "templates") { await h.key("RETURN"); await h.until(() => !h.has(tr("ans.t.reading")), "the detail"); }
          check(`${width}x${height} ${theme} ${part}`);
          if (theme === "night") await h.pinned(`ansible-${part}`);
        }
        await cleanup.pop()!();
      }
    }
  }, 180_000);

  // SPECSFY: AC-031
  test("AC-031 every variable of a template has a label that fits, and every text is in both languages", () => {
    for (const { id } of listTemplates()) {
      for (const { name } of showTemplate(id).variables) {
        const key = `ans.t.tv.${name}`;
        expect(hasText(key), key).toBe(true);
        for (const language of ["pt-BR", "en"] as const) expect(tr(key as never, {}, language).length, key).toBeLessThanOrEqual(22);
      }
    }
    const own = TUI_ONLY_KEYS.filter((key) => /^ans\.t\.(g|mo|li|te|tf|tv)\./.test(key));
    expect(own.length).toBeGreaterThan(60);
    for (const key of own) for (const language of ["pt-BR", "en"] as const) {
      expect(tr(key, {}, language), key).not.toBe(key);
      expect(tr(key, {}, language), key).not.toContain("—");
      expect(tr(key, {}, language), key).not.toMatch(/contêiner/i);
    }
  });

  // SPECSFY: AC-031
  test("AC-031 the parts are the same in English", async () => {
    const h = await open({ en: true });
    await h.openPart("templates");
    await h.see(showTemplate("vps-setup").title.en);
    await h.says(tr("ans.t.te.access"));
  }, LIMIT);
});
