/** Documentation of the Ansible modules: list, search and detail (spec 0113, AC-005 to AC-007). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { removeGalaxy } from "../ansible/galaxy";
import { docParts, docText, forgetModules, searchModules, showModule } from "../ansible/modules";
import { requireProject, type AnsibleProject } from "../ansible/projects";
import type { AnsibleCall } from "../ansible/run";
import type { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { fixture, Lab, SECRET, type Answer } from "./fixtures/ansible/harness";

let lab: Lab;
let project: AnsibleProject;
let lists: Record<string, Answer>;
let details: Record<string, unknown>;
let running = 0;
let most = 0;
/** Holds every list but the one of `ansible.builtin` until the test lets it go. */
let gate: Promise<void> | undefined;
const LIST = "--list";

beforeEach(async () => {
  lab = new Lab();
  await lab.registered();
  forgetModules();
  project = requireProject("infra");
  lab.calls.length = 0;
  running = most = 0;
  gate = undefined;
  lists = { "ansible.builtin": { stdout: fixture("doc-list-builtin.json") }, "ansible.posix": { stdout: fixture("doc-list-posix.json") }, "community.general": { stdout: fixture("doc-list-general.json") }, "google.cloud": { stdout: '{"google.cloud.gcp_compute_disk": "Creates a GCP Disk"}' } };
  details = { ...JSON.parse(fixture("doc-user.json")), ...JSON.parse(fixture("doc-ufw.json")) };
  lab.exec = (call) => {
    const program = call.argv[0]!.split("/").at(-1);
    if (program === "ansible-galaxy") return call.argv[1] === "collection" ? { stdout: fixture("galaxy-collections-2.19.json") } : { stdout: "" };
    if (program !== "ansible-doc") return undefined;
    const name = call.argv.at(-1)!;
    if (call.argv.includes(LIST)) return lists[name] ?? { code: 5, stderr: `[ERROR]: unable to locate collection ${name}\n` };
    return name in details ? { stdout: JSON.stringify({ [name]: details[name] }) } : { stdout: "{}\n", stderr: `[WARNING]: ${name} was not found\n` };
  };
});
afterEach(() => { forgetModules(); lab.close(); });

/** The executor of the lab, with the calls overlapping as real ones do. */
const deps = () => {
  const base = lab.deps({ env: { HOME: lab.home, PATH: "/usr/bin" } });
  return { ...base, exec: async (call: AnsibleCall) => {
    most = Math.max(most, ++running);
    try {
      const answer = base.exec!(call);
      await Bun.sleep(2);
      if (gate && call.argv.includes(LIST) && call.argv.at(-1) !== "ansible.builtin") await gate;
      return await answer;
    } finally { running--; }
  } };
};
const search = (text?: string, more: Parameters<typeof searchModules>[1] = {}) => searchModules(project, { ...(text === undefined ? {} : { search: text }), complete: true, ...more }, deps());
const listed = () => lab.calls.filter((c) => c.argv.includes(LIST)).map((c) => c.argv.at(-1)!);
const failure = async (work: Promise<unknown>): Promise<AppError> => work.then(() => { throw new Error("it should have failed"); }, (e) => e as AppError);

describe("ansible module list", () => {
  // SPECSFY: AC-005
  test("AC-005 finds by name and summary, without accent or case, with the exact name first", async () => {
    const found = await search("UFW");
    expect(found.items).toEqual([{ name: "community.general.ufw", collection: "community.general", summary: "Manage firewall with UFW" }]);
    expect(found).toMatchObject({ total: 1, page: 1, perPage: 50, loading: false, warnings: [] });
    lists["community.general"] = { stdout: '{"community.general.a_user": "x", "community.general.b": "Configuração do user"}' };
    forgetModules(project);
    expect((await search("configuracao")).items.map((m) => m.name)).toEqual(["community.general.b"]);
    const users = (await search("user")).items.map((m) => m.name);
    expect(users[0]).toBe("ansible.builtin.user");
    expect(users.indexOf("community.general.a_user")).toBeLessThan(users.indexOf("community.general.b"));
  });

  // SPECSFY: AC-005
  test("AC-005 gives 50 by page and at most 200, with ansible.builtin first", async () => {
    const first = await search();
    expect(first.items).toHaveLength(50);
    expect(first.items.every((m) => m.collection === "ansible.builtin")).toBe(true);
    const second = await search(undefined, { page: 2 });
    expect(second.items[0]!.name).not.toBe(first.items[0]!.name);
    expect((await search(undefined, { perPage: 200 })).items).toHaveLength(first.total);
    for (const wrong of [{ perPage: 201 }, { perPage: 0 }, { page: 0 }, { page: 1.5 }]) expect((await failure(search(undefined, wrong))).code).toBe(ExitCode.USAGE);
  });

  // SPECSFY: AC-005
  test("AC-005 ansible.builtin answers before the rest, which is told to be loading", async () => {
    let open = () => {};
    gate = new Promise((done) => { open = done; });
    const early = await search("user", { complete: false });
    expect(early.items[0]!.name).toBe("ansible.builtin.user");
    expect(early.loading).toBe(true);
    open();
    expect((await search("ufw")).loading).toBe(false);
    expect((await search("ufw", { complete: false })).total).toBe(1);
  });

  // SPECSFY: AC-005
  test("AC-005 two searches at once wait for the same reading, four collections at a time at most", async () => {
    const names = Array.from({ length: 12 }, (_, i) => `acme.c${i}`);
    for (const n of names) lists[n] = { stdout: `{"${n}.m": "x"}` };
    const before = lab.exec;
    lab.exec = (call) => (call.argv[1] === "collection" ? { stdout: JSON.stringify({ "/c": Object.fromEntries(names.map((n) => [n, { version: "1.0.0" }])) }) } : before(call));
    const [a, b] = await Promise.all([search("user"), search("acme")]);
    expect(a.total).toBeGreaterThan(0);
    expect(b.total).toBe(12);
    expect(listed().sort()).toEqual(["ansible.builtin", ...names].sort());
    expect(most).toBeLessThanOrEqual(4);
    expect(lab.calls.some((c) => c.argv.includes(LIST) && !c.argv.at(-1)!.includes("."))).toBe(false);
  });

  // SPECSFY: AC-005
  test("AC-005 the collection that breaks ansible-doc is named in a warning, and the others show", async () => {
    // Seen in 2.21.7: google.cloud alone fails and says nothing.
    lists["google.cloud"] = { code: 250 };
    const found = await search("ufw");
    expect(found.total).toBe(1);
    expect(found.warnings).toEqual([{ collection: "google.cloud", message: expect.stringContaining("250") }]);
    lists["ansible.builtin"] = { code: 250, stderr: "[ERROR]: broken\n" };
    forgetModules(project);
    expect((await failure(search("ufw"))).message).toContain("broken");
    // A failure is not kept.
    lists["ansible.builtin"] = { stdout: fixture("doc-list-builtin.json") };
    expect((await search("ufw")).total).toBe(1);
  });

  // SPECSFY: AC-005
  test("AC-005 without the list of collections, ansible.builtin still answers, and the next search tries again", async () => {
    const before = lab.exec;
    lab.exec = (call) => (call.argv[1] === "collection" ? { code: 1, stderr: "[ERROR]: odd\n" } : before(call));
    const found = await search("user");
    expect(found.total).toBeGreaterThan(0);
    expect(found.warnings).toEqual([{ collection: null, message: expect.stringContaining("odd") }]);
    lab.exec = before;
    expect(await search("ufw")).toMatchObject({ total: 1, warnings: [] });
  });

  // SPECSFY: AC-005
  test("AC-005 a change of the collections or another Ansible renews the list", async () => {
    await search("ufw");
    await search("ufw");
    expect(listed()).toHaveLength(4);
    lab.write("infra/roles/acme.nginx/meta/.galaxy_install_info", "version: 1.0.0\n");
    await removeGalaxy(project, { kind: "role", name: "acme.nginx" }, deps());
    await search("ufw");
    expect(listed()).toHaveLength(8);
    // Another process, such as an operation of the service, installed one.
    mkdirSync(lab.path(".ansible/collections/ansible_collections/acme"), { recursive: true });
    await search("ufw");
    expect(listed()).toHaveLength(12);
    const program = lab.write("bin/ansible-doc", "2.19\n");
    const other = () => searchModules(project, { search: "ufw", complete: true }, { ...deps(), which: (p: string) => (p === "ansible-doc" ? program : `/usr/bin/${p}`) });
    await other();
    await other();
    expect(listed()).toHaveLength(16);
    lab.write("bin/ansible-doc", "2.21.7\n");
    await other();
    expect(listed()).toHaveLength(20);
  });
});

describe("ansible module show", () => {
  // SPECSFY: AC-006
  test("AC-006 brings the summary, the options, what it returns and the examples", async () => {
    const ufw = await showModule(project, "community.general.ufw", deps());
    expect(ufw).toMatchObject({ name: "community.general.ufw", collection: "community.general", summary: "Manage firewall with UFW" });
    const option = (name: string) => ufw.options.find((o) => o.name === name);
    expect(option("default")).toMatchObject({ type: "str", required: false, default: null, aliases: ["policy"], choices: [{ value: "allow" }, { value: "deny" }, { value: "reject" }] });
    expect(option("delete")).toMatchObject({ type: "bool", default: "false" });
    expect(ufw.examples).toContain("community.general.ufw:");
    const user = await showModule(project, "ansible.builtin.user", deps());
    expect(user.options.find((o) => o.name === "name")).toMatchObject({ required: true, aliases: ["user"] });
    expect(user.returns.find((r) => r.name === "append")).toMatchObject({ type: "bool", sample: "true" });
    expect(JSON.stringify(user)).not.toContain("/usr/lib/python3");
  });

  // SPECSFY: AC-006
  test("AC-006 brings suboptions, choices with a text and nested returns", async () => {
    details["acme.x.y"] = { doc: { short_description: "Does B(it)", description: "One text", options: { items: { type: "list", elements: "dict", description: ["d"], required: true, suboptions: { mode: { type: "str", choices: { a: "first C(x)", b: ["second"] }, default: { k: 1 } } } } } }, examples: null, return: { out: { description: "o", type: "dict", contains: { id: { description: ["i"], type: "int", sample: 3 } } } } };
    const y = await showModule(project, "acme.x.y", deps());
    expect(y.summary).toBe("Does it");
    expect(y.options[0]).toMatchObject({ elements: "dict", suboptions: [{ name: "mode", default: '{"k":1}', choices: [{ value: "a", description: [{ type: "text", text: "first " }, { type: "code", text: "x" }] }, { value: "b", description: [{ type: "text", text: "second" }] }] }] });
    expect(y.returns[0]!.contains).toMatchObject([{ name: "id", sample: "3" }]);
    expect(y.examples).toBe("");
  });

  // SPECSFY: AC-006
  test("AC-006 the marks become text and links in typed parts, and never HTML", () => {
    expect(docParts("See C(ufw), V(a\\)b), O(state=present), E(HOME), RV(out.id), B(b) I(i) M(a.b.c) P(a.b.c#lookup) R(guide,ref_x)")).toEqual([
      { type: "text", text: "See " }, { type: "code", text: "ufw" }, { type: "text", text: ", " }, { type: "value", text: "a)b" }, { type: "text", text: ", " }, { type: "option", text: "state=present" }, { type: "text", text: ", " }, { type: "env", text: "HOME" }, { type: "text", text: ", " }, { type: "return", text: "out.id" }, { type: "text", text: ", " },
      { type: "bold", text: "b" }, { type: "text", text: " " }, { type: "italic", text: "i" }, { type: "text", text: " " }, { type: "module", text: "a.b.c" }, { type: "text", text: " " }, { type: "plugin", text: "a.b.c" }, { type: "text", text: " guide" },
    ]);
    expect(docParts("L(FAQ entry,https://docs.ansible.com/a#b)U(http://x.dev/)HORIZONTALLINE")).toEqual([{ type: "link", text: "FAQ entry", url: "https://docs.ansible.com/a#b" }, { type: "link", text: "http://x.dev/", url: "http://x.dev/" }, { type: "rule", text: "" }]);
    for (const bad of ["L(x,javascript:alert(1))", "L(x, data:text/html,y)", "U(file:///etc/passwd)", "L(x,https://docs.ansible.com@evil.dev/)", "L(x,//evil.dev)"]) expect(docParts(bad).some((p) => p.type === "link")).toBe(false);
    expect(docParts("<b>x</b> NAMEC(x)")).toEqual([{ type: "text", text: "<b>x</b> NAMEC(x)" }]);
    expect(docText(docParts("O(a.b.c#module:src=x) of O(ignore:y)"))).toBe("src=x (of a.b.c) of y");
  });

  // SPECSFY: AC-006
  test("AC-006 the example can be copied as it is", async () => {
    const user = await showModule(project, "ansible.builtin.user", deps());
    expect(user.examples).toStartWith("- name: Add the user 'johnd'");
    expect(user.examples).toContain("\n  ansible.builtin.user:\n    name: johnd\n");
  });
});

describe("ansible module: not found and mask", () => {
  // SPECSFY: AC-007
  test("AC-007 a module that does not exist is not found, with the collection that is missing", async () => {
    const nope = await failure(showModule(project, "ansible.builtin.nope", deps()));
    expect(nope.code).toBe(ExitCode.NOT_FOUND);
    expect(nope.details).toMatchObject({ reason: "module" });
    const falta = await failure(showModule(project, "nada.falta.mod", deps()));
    expect(falta.code).toBe(ExitCode.NOT_FOUND);
    expect(falta.details).toMatchObject({ reason: "collection", collection: "nada.falta", requested: true });
    expect(falta.message).toContain("ansible galaxy install --project infra");
    expect((await failure(showModule(project, "outra.coisa.mod", deps()))).message).toContain("requirements.yml");
    expect((await failure(showModule(project, "community.general.nope", deps()))).details).toMatchObject({ reason: "module" });
  });

  // SPECSFY: AC-007
  test("AC-007 the name is checked before it becomes an argument", async () => {
    for (const name of ["--version", "-t.x.y", "ufw", "a.b", "a.b.c d", "a.b.../c", "a..b.c", ""]) expect((await failure(showModule(project, name, deps()))).code).toBe(ExitCode.USAGE);
    expect(lab.calls).toEqual([]);
  });

  // SPECSFY: AC-007
  test("AC-007 the option called password shows whole", async () => {
    const password = (await showModule(project, "ansible.builtin.user", deps())).options.find((o) => o.name === "password")!;
    expect(password).toMatchObject({ type: "str", default: null });
    expect(docText(password.description[0]!)).toStartWith("If provided, set the user's password");
    expect(JSON.stringify(password)).not.toContain("(secret)");
  });

  // SPECSFY: AC-007
  test("AC-007 a value of the vault inside a local collection shows as (secret)", async () => {
    details["acme.x.y"] = { doc: { short_description: `Uses ${SECRET}`, options: { password: { type: "str", default: SECRET, description: [`like C(${SECRET})`] } } }, examples: `- acme.x.y:\n    password: ${SECRET}\n`, return: { r: { sample: { [SECRET]: SECRET } } } };
    lists["ansible.posix"] = { stdout: JSON.stringify({ "ansible.posix.x": `Uses ${SECRET}` }) };
    const shown = JSON.stringify([await showModule(project, "acme.x.y", deps()), await search("ansible.posix.x")]);
    expect(shown).not.toContain(SECRET);
    expect(shown).toContain("password: (secret)");
  });
});
