/** Ansible Galaxy: list, install, upgrade and remove (spec 0113, AC-001 to AC-004). */
import "../../main.ts";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { applyGalaxy, galaxyFolders, listGalaxy, onGalaxyChange, planGalaxy, planGalaxyRemoval, removeGalaxy } from "../ansible/galaxy";
import { hideCredentials, readContent, readRequirements, requireProject, type AnsibleProject } from "../ansible/projects";
import { Masker, quietGitEnv, runAnsible, type AnsibleCall } from "../ansible/run";
import type { AppError } from "../core/app/errors";
import { ExitCode } from "../core/app/exit-codes";
import { fixture, Lab, SECRET, type Answer } from "./fixtures/ansible/harness";

const TOKEN = "tok3n-abcdefghijkl";
const NO_ROLES_219 = { code: 5, stderr: "[WARNING]: - the configured path /home/a/.ansible/roles does not exist.\n[ERROR]: - None of the provided paths were usable. Please specify a valid path with --roles-path\n" };
const NO_ROLES_221 = { code: 0, stderr: "[WARNING]: - the configured path /usr/share/ansible/roles does not exist.\n[WARNING]: - the configured path /etc/ansible/roles does not exist.\n" };
const OFFLINE_ROLE = { code: 1, stdout: "Starting galaxy role install process\n", stderr: `[WARNING]: - acme.web was NOT installed successfully: - command /usr/bin/git clone https://deployer:${TOKEN}@127.0.0.1:9/acme/web.git acme.web failed in directory /tmp/x (rc=128) - Cloning into 'acme.web'...\nfatal: unable to access 'https://127.0.0.1:9/acme/web.git/': Failed to connect to 127.0.0.1 port 9 after 0 ms: Could not connect to server\n\n[ERROR]: - you can use --ignore-errors to skip failed roles and finish processing the list.\n` };

let lab: Lab;
let project: AnsibleProject;
/** What `ansible-galaxy collection list` and `role list` answer; the roles come from the folder unless told otherwise. */
let collections: Record<string, Record<string, { version: string }>>;
let roles: Answer | undefined;
let install: (call: AnsibleCall) => Answer | undefined;

beforeEach(async () => {
  lab = new Lab();
  await lab.registered();
  project = requireProject("infra");
  lab.write("infra/ansible.cfg", "[defaults]\ninventory = inventory/producao\nroles_path = roles\n");
  collections = {};
  roles = undefined;
  install = () => ({});
  lab.exec = (call) => {
    const [program, kind, verb] = [call.argv[0]!.split("/").at(-1), call.argv[1], call.argv[2]];
    if (program === "git") return { code: 1 };
    if (program !== "ansible-galaxy") return undefined;
    if (verb === "list") return kind === "collection" ? { stdout: JSON.stringify(collections) } : (roles ?? { stdout: `# ${lab.path("infra/roles")}\n` });
    return install(call);
  };
  lab.calls.length = 0;
});
afterEach(() => lab.close());

const deps = () => lab.deps({ env: { HOME: lab.home, PATH: "/usr/bin" } });
const list = () => listGalaxy(project, deps());
const requirements = (text: string) => lab.write("infra/requirements.yml", text);
const role = (name: string, version: string | null = "3.2.0", folder = "infra/roles") => {
  lab.write(`${folder}/${name}/meta/main.yml`, "galaxy_info: {}\n");
  if (version !== null) lab.write(`${folder}/${name}/meta/.galaxy_install_info`, `install_date: Mon 28 Dec 2026\nversion: ${version}\n`);
};
/** A collection of the person, on the disk and in the answer of Ansible. */
const collection = (name: string, version: string, { base = ".ansible/collections", server = true } = {}) => {
  const root = `${base}/ansible_collections`;
  lab.write(`${root}/${name.replace(".", "/")}/MANIFEST.json`, JSON.stringify({ collection_info: { namespace: name.split(".")[0], name: name.split(".")[1], version } }));
  if (server) lab.write(`${root}/${name}-${version}.info/GALAXY.yml`, `name: ${name}\nserver: https://galaxy.ansible.com/api/\nversion: ${version}\n`);
  (collections[lab.path(root)] ??= {})[name] = { version };
};
const installs = () => lab.calls.filter((c) => c.argv[2] === "install");
const failure = async (work: Promise<unknown> | (() => unknown)): Promise<AppError> => {
  try {
    await (typeof work === "function" ? work() : work);
  } catch (e) {
    return e as AppError;
  }
  throw new Error("it should have failed");
};

describe("ansible galaxy list", () => {
  // SPECSFY: AC-001
  test("AC-001 brings each role and collection with version, folder and origin, and what is asked and missing", async () => {
    requirements("roles:\n  - name: acme.nginx\n    version: 3.2.0\n  - src: https://github.com/acme/ansible-role-db.git\n    version: v1\ncollections:\n  - name: ansible.posix\n    version: 2.1.0\n  - nada.falta\n");
    role("acme.nginx");
    collection("ansible.posix", "2.1.0");
    const found = await list();
    expect(found.roles).toMatchObject([
      { name: "acme.nginx", version: "3.2.0", folder: lab.path("infra/roles"), path: lab.path("infra/roles/acme.nginx"), origin: { kind: "galaxy" }, requested: true, requestedVersion: "3.2.0", missing: false, used: true, locked: null },
      { name: "ansible-role-db", version: null, path: null, origin: { kind: "git", address: "https://github.com/acme/ansible-role-db.git" }, requested: true, requestedVersion: "v1", missing: true, used: false },
      { name: "nginx", version: null, origin: { kind: "own" }, requested: false, missing: false, locked: "own-code" },
    ]);
    expect(found.collections).toMatchObject([
      { name: "ansible.posix", version: "2.1.0", folder: lab.path(".ansible/collections/ansible_collections"), origin: { kind: "galaxy", address: "https://galaxy.ansible.com/api/" }, requested: true, missing: false, locked: null },
      { name: "nada.falta", version: null, requested: true, missing: true },
    ]);
  });

  // SPECSFY: AC-001
  test("AC-001 reads the recorded answers of 2.19 and 2.21, without the internal collection and with the ones of the system locked", async () => {
    collections = JSON.parse(fixture("galaxy-collections-2.19.json"));
    let found = await list();
    expect(found.collections.map((c) => [c.name, c.version, c.origin.kind, c.locked])).toEqual([
      ["ansible.posix", "2.1.0", "system", "system"], ["community.general", "11.2.1", "system", "system"], ["google.cloud", "1.7.0", "system", "system"], ["nada.falta", null, "galaxy", null],
    ]);
    // 2.21 answers "*" for a version it does not know, and lives in the folder of the person without being theirs to change.
    const packages = lab.path(".local/share/uv/tools/ansible/lib/python3.13/site-packages");
    collections = { [`${packages}/ansible/_internal/ansible_collections`]: { "ansible._protomatter": { version: "*" } }, [`${packages}/ansible_collections`]: { "amazon.aws": { version: "11.5.1" }, "ansible.mariadb": { version: "*" } } };
    found = await list();
    expect(found.collections.filter((c) => !c.missing).map((c) => [c.name, c.version, c.locked])).toEqual([["amazon.aws", "11.5.1", "system"], ["ansible.mariadb", null, "system"]]);
  });

  // SPECSFY: AC-001
  test("AC-001 the same collection in two folders shows in both, with the first of the path as the one in use", async () => {
    lab.write("infra/ansible.cfg", `[defaults]\nroles_path = roles\ncollections_path = vendor:~/.ansible/collections\n`);
    // Ansible answers by the name of the folder, not in the order it searches.
    collection("ansible.posix", "2.0.0");
    collections["/usr/lib/python3/dist-packages/ansible_collections"] = { "ansible.posix": { version: "1.0.0" } };
    collection("ansible.posix", "2.1.0", { base: "infra/vendor" });
    const rows = (await list()).collections.filter((c) => c.name === "ansible.posix");
    expect(rows.map((c) => [c.version, c.used])).toEqual([["2.1.0", true], ["2.0.0", false], ["1.0.0", false]]);
    // A folder set by the person in the environment wins over the file.
    expect(galaxyFolders(project, { env: { HOME: lab.home, ANSIBLE_COLLECTIONS_PATH: "/opt/c" } }).collections.search).toEqual(["/opt/c/ansible_collections"]);
  });

  // SPECSFY: AC-001
  test("AC-001 no folder of roles is an empty list: code 5 in 2.19 and 0 in 2.21", async () => {
    rmSync(lab.path("infra/roles"), { recursive: true });
    requirements("collections: []\n");
    for (const answer of [NO_ROLES_219, NO_ROLES_221]) {
      roles = answer;
      expect((await list()).roles).toEqual([]);
    }
    roles = { code: 5, stderr: "[ERROR]: something else\n" };
    expect((await failure(list())).message).toContain("something else");
  });

  // SPECSFY: AC-001
  test("AC-001 reads the roles in every form Ansible takes, and says what it does not understand", () => {
    requirements("- acme.one\n- acme.two,1.2,two\n- src: git+https://git.acme.dev/x/three.git\n- {src: https://acme.dev/four.tar.gz, name: four}\n- include: more.yml\n- include: ../../out.yml\n- src: git@github.com:acme/six.git\n- {src: acme.seven, name: ../../seven}\n");
    lab.write("infra/more.yml", "- acme.five\n");
    const read = readRequirements(project.path);
    expect(read.items.map((r) => [r.name, r.version, r.source, r.address])).toEqual([
      ["acme.one", null, "galaxy", null], ["two", "1.2", "galaxy", "acme.two"], ["three", null, "git", "https://git.acme.dev/x/three.git"], ["four", null, "url", "https://acme.dev/four.tar.gz"], ["acme.five", null, "galaxy", null], ["six", null, "git", "git@github.com:acme/six.git"],
    ]);
    expect(read.problems.map((p) => p.message)).toEqual([expect.stringContaining("outside the project"), expect.stringContaining("plain name")]);
  });
});

describe("ansible galaxy install and upgrade", () => {
  // SPECSFY: AC-002
  test("AC-002 the plan shows what enters, the version, the origin and the folder, and runs nothing", () => {
    requirements("roles:\n  - name: acme.nginx\n    version: 3.2.0\n  - name: nginx\ncollections:\n  - name: community.general\n    version: '>=11.0.0'\n    source: https://galaxy.acme.dev\n  - name: ansible.posix\n    version: '>=2.0,<3'\n");
    collection("ansible.posix", "2.1.0");
    const before = lab.snapshot("infra");
    const plan = planGalaxy(project, "install", deps());
    expect(plan.items).toMatchObject([
      { kind: "role", name: "acme.nginx", version: "3.2.0", source: "galaxy", folder: lab.path("infra/roles"), action: "install", installed: null },
      { kind: "role", name: "nginx", action: "keep", note: expect.stringContaining("own code") },
      { kind: "collection", name: "community.general", version: ">=11.0.0", address: "https://galaxy.acme.dev", folder: lab.path(".ansible/collections/ansible_collections"), action: "install" },
      { kind: "collection", name: "ansible.posix", action: "keep", installed: "2.1.0" },
    ]);
    expect(lab.calls).toEqual([]);
    expect(lab.snapshot("infra")).toEqual(before);
  });

  // SPECSFY: AC-002
  test("AC-002 installs roles and collections of the file and reads the list again to show what entered", async () => {
    requirements("roles:\n  - acme.nginx\ncollections:\n  - community.general\n");
    install = (call) => {
      if (call.argv[1] === "role") role("acme.nginx");
      else { collection("community.general", "11.2.1"); collection("community.library", "1.0.0"); }
      return {};
    };
    const r = await applyGalaxy(project, "install", {}, deps());
    expect(installs().map((c) => c.argv.slice(1))).toEqual([["role", "install", "-r", "requirements.yml"], ["collection", "install", "-r", "requirements.yml"]]);
    expect(r).toMatchObject({ ok: true, failure: null, missing: [] });
    expect(r.items.map((i) => [i.name, i.outcome])).toEqual([["acme.nginx", "installed"], ["community.general", "installed"]]);
    // What came as a dependency is shown too.
    expect(r.added.map((a) => `${a.name} ${a.version}`)).toEqual(["acme.nginx 3.2.0", "community.general 11.2.1", "community.library 1.0.0"]);
  });

  // SPECSFY: AC-002
  test("AC-002 runs only the kind the file has, and never asks anything", async () => {
    requirements("collections:\n  - community.general\n");
    await applyGalaxy(project, "install", {}, deps());
    expect(installs().map((c) => c.argv[1])).toEqual(["collection"]);
    const [call] = installs();
    expect(call!.argv).not.toContain("--ignore-errors");
    expect(call!.env).toMatchObject({ GIT_TERMINAL_PROMPT: "0", GIT_SSH_COMMAND: "ssh -o BatchMode=yes", GIT_ASKPASS: "/bin/false" });
    expect(call!.input).toBeUndefined();
    // The ssh command of the person wins, from the environment or from Git.
    expect((await quietGitEnv(project.path, lab.deps({ env: { GIT_SSH_COMMAND: "ssh -i k" } }))).GIT_SSH_COMMAND).toBeUndefined();
    lab.exec = (c) => (c.argv.includes("core.sshCommand") ? { stdout: "ssh -i other\n" } : {});
    expect((await quietGitEnv(project.path, deps())).GIT_SSH_COMMAND).toBeUndefined();
  });

  // SPECSFY: AC-002
  test("AC-002 upgrade takes only what the file asks: --upgrade for collections, --force for the roles of Galaxy and never for own code", async () => {
    requirements("roles:\n  - acme.nginx\n  - nginx\ncollections:\n  - name: community.general\n    version: '>=11,<12'\n");
    role("acme.nginx", "3.1.0");
    role("acme.other", "1.0.0");
    collection("community.general", "11.0.0");
    const plan = planGalaxy(project, "upgrade", deps());
    expect(plan.items.map((i) => [i.name, i.action])).toEqual([["acme.nginx", "replace"], ["nginx", "keep"], ["community.general", "upgrade"]]);
    expect(plan.items[0]!.note).toContain("by hand");
    install = (call) => { if (call.argv[1] === "role") role("acme.nginx", "3.2.0"); else { delete collections[lab.path(".ansible/collections/ansible_collections")]; collection("community.general", "11.2.1"); } return {}; };
    const r = await applyGalaxy(project, "upgrade", {}, deps());
    expect(installs().map((c) => c.argv.slice(1))).toEqual([["role", "install", "-r", "requirements.yml", "--force", "acme.nginx"], ["collection", "install", "-r", "requirements.yml", "--upgrade"]]);
    expect(r.items.map((i) => [i.name, i.outcome, i.installed])).toEqual([["acme.nginx", "updated", "3.2.0"], ["nginx", "unchanged", null], ["community.general", "updated", "11.2.1"]]);
    expect(existsSync(lab.path("infra/roles/nginx/tasks/main.yml"))).toBe(true);
  });

  // SPECSFY: AC-002
  test("AC-002 refuses a file that changed after the plan, one it cannot read, and a collection that is a working copy", async () => {
    requirements("collections:\n  - community.general\n");
    const { digest } = planGalaxy(project, "install", deps());
    requirements("collections:\n  - evil.thing\n");
    expect((await failure(applyGalaxy(project, "install", { expected: digest }, deps()))).message).toContain("changed");
    requirements("collections: [\n");
    expect((await failure(() => planGalaxy(project, "install", deps()))).code).toBe(ExitCode.CONFIG);
    requirements("collections:\n  - acme.mine\n");
    lab.write(".ansible/collections/ansible_collections/acme/mine/galaxy.yml", "namespace: acme\nname: mine\nversion: 1.0.0\n");
    expect((await failure(() => planGalaxy(project, "upgrade", deps()))).details).toMatchObject({ reason: "own-code" });
    rmSync(lab.path("infra/requirements.yml"));
    expect((await failure(() => planGalaxy(project, "install", deps()))).code).toBe(ExitCode.NOT_FOUND);
    expect(installs()).toEqual([]);
  });
});

describe("ansible galaxy remove", () => {
  // SPECSFY: AC-003
  test("AC-003 deletes only the folder that was asked, and the record of the collection", async () => {
    role("acme.nginx");
    role("acme.other");
    collection("community.general", "11.2.1");
    collection("community.docker", "4.0.0");
    const plan = await planGalaxyRemoval(project, { kind: "collection", name: "community.general" }, deps());
    const root = lab.path(".ansible/collections/ansible_collections");
    expect(plan).toMatchObject({ name: "community.general", version: "11.2.1", folder: root, paths: [join(root, "community/general"), join(root, "community.general-11.2.1.info")] });
    expect(existsSync(plan.paths[0]!)).toBe(true);
    const changed: string[] = [];
    const stop = onGalaxyChange((p) => changed.push(p.name));
    await removeGalaxy(project, { kind: "collection", name: "community.general" }, deps());
    await removeGalaxy(project, { kind: "role", name: "acme.nginx" }, deps());
    stop();
    expect(changed).toEqual(["infra", "infra"]);
    for (const gone of [...plan.paths, lab.path("infra/roles/acme.nginx")]) expect(existsSync(gone)).toBe(false);
    for (const kept of ["community/docker", "community.docker-4.0.0.info"]) expect(existsSync(join(root, kept))).toBe(true);
    for (const kept of ["acme.other", "nginx"]) expect(existsSync(lab.path("infra/roles", kept))).toBe(true);
  });

  // SPECSFY: AC-003
  test("AC-003 refuses the folder of the system, a link that leaves and own code, each with its cause", async () => {
    collections = JSON.parse(fixture("galaxy-collections-2.19.json"));
    const reason = async (request: Parameters<typeof planGalaxyRemoval>[1]) => (await failure(removeGalaxy(project, request, deps()))).details?.reason;
    expect(await reason({ kind: "collection", name: "ansible.posix" })).toBe("system");
    expect(await reason({ kind: "role", name: "nginx" })).toBe("own-code");
    role("acme.out", "1.0.0", "outside");
    symlinkSync(lab.path("outside/acme.out"), lab.path("infra/roles/acme.out"));
    expect(await reason({ kind: "role", name: "acme.out" })).toBe("link");
    // The namespace is the link: the collection itself looks like a plain folder.
    collection("acme.tools", "1.0.0", { base: "outside" });
    collections = { [lab.path(".ansible/collections/ansible_collections")]: { "acme.tools": { version: "1.0.0" } } };
    mkdirSync(lab.path(".ansible/collections/ansible_collections"), { recursive: true });
    symlinkSync(lab.path("outside/ansible_collections/acme"), lab.path(".ansible/collections/ansible_collections/acme"));
    expect(await reason({ kind: "collection", name: "acme.tools" })).toBe("link");
    expect(existsSync(lab.path("outside/acme.out/meta/main.yml"))).toBe(true);
    expect(existsSync(lab.path("outside/ansible_collections/acme/tools/MANIFEST.json"))).toBe(true);
  });

  // SPECSFY: AC-003
  test("AC-003 no name or folder leaves the allowed ones, not even when the whole folder of roles is a link", async () => {
    role("acme.nginx", "1.0.0", "outside");
    for (const name of ["../../outside/acme.nginx", "/etc", "..", ".", "", "-x"]) expect((await failure(removeGalaxy(project, { kind: "role", name }, deps()))).code).toBe(ExitCode.NOT_FOUND);
    expect((await failure(removeGalaxy(project, { kind: "role", name: "acme.nginx", folder: lab.path("outside") }, deps()))).code).toBe(ExitCode.NOT_FOUND);
    // A folder outside the project and the home of the person, set in the configuration.
    renameSync(lab.path("infra/roles"), lab.path("infra/old"));
    symlinkSync(lab.path("outside"), lab.path("infra/roles"));
    const away = lab.deps({ env: { HOME: lab.path("person"), PATH: "/usr/bin" } });
    mkdirSync(lab.path("person"));
    expect((await failure(removeGalaxy(project, { kind: "role", name: "acme.nginx" }, away))).details?.reason).toBe("link");
    expect(existsSync(lab.path("outside/acme.nginx/meta/main.yml"))).toBe(true);
  });

  // SPECSFY: AC-003
  test("AC-003 asks for the folder when there are two, and nothing reaches the site of Galaxy", async () => {
    lab.write("infra/ansible.cfg", "[defaults]\nroles_path = roles:~/.ansible/roles\n");
    role("acme.nginx");
    role("acme.nginx", "2.0.0", ".ansible/roles");
    roles = { stdout: `# ${lab.path("infra/roles")}\n- acme.nginx, 3.2.0\n# ${lab.path(".ansible/roles")}\n- acme.nginx, 2.0.0\n` };
    expect((await failure(removeGalaxy(project, { kind: "role", name: "acme.nginx" }, deps()))).code).toBe(ExitCode.USAGE);
    await removeGalaxy(project, { kind: "role", name: "acme.nginx", folder: lab.path(".ansible/roles") }, deps());
    expect(existsSync(lab.path(".ansible/roles/acme.nginx"))).toBe(false);
    expect(existsSync(lab.path("infra/roles/acme.nginx"))).toBe(true);
    expect(lab.calls.every((c) => c.argv[2] === "list")).toBe(true);
  });
});

describe("ansible galaxy without a network and with credentials", () => {
  // SPECSFY: AC-004
  test("AC-004 a server that is out of service is a network failure, in plain words", async () => {
    requirements("collections:\n  - community.general\n");
    install = () => ({ code: 1, stdout: "", stderr: "[ERROR]: Error when finding available api versions from default (https://galaxy.ansible.com) (HTTP Code: 503, Message: Service Unavailable)\n" });
    const r = await applyGalaxy(project, "install", {}, deps());
    expect(r.failure!.reason).toBe("offline");
    expect(r.failure!.message).toStartWith("The server is out of service (HTTP 503). Try again later.");
    expect(r.failure!.message).toContain("galaxy.ansible.com");
  });
  // SPECSFY: AC-004
  test("AC-004 the failure brings the cause and what did get installed", async () => {
    requirements(`roles:\n  - acme.nginx\n  - name: acme.web\n    src: git+https://deployer:${TOKEN}@127.0.0.1:9/acme/web.git\ncollections:\n  - community.general\n`);
    install = () => { role("acme.nginx"); return OFFLINE_ROLE; };
    const r = await applyGalaxy(project, "install", {}, deps());
    expect(r.ok).toBe(false);
    expect(r.failure!.reason).toBe("offline");
    expect(r.failure!.message).toContain("Could not connect to server");
    expect(r.failure!.message).not.toContain("--ignore-errors");
    expect(r.items.map((i) => [i.name, i.outcome])).toEqual([["acme.nginx", "installed"], ["acme.web", "missing"], ["community.general", "missing"]]);
    expect(r.missing).toEqual(["acme.web", "community.general"]);
    expect(JSON.stringify(r)).not.toContain(TOKEN);
  });

  // SPECSFY: AC-004
  test("AC-004 a repository that would ask for a password fails with that cause", async () => {
    requirements("collections:\n  - {name: https://git.acme.dev/x/y.git, type: git}\n");
    install = () => ({ code: 1, stderr: "fatal: could not read Username for 'https://git.acme.dev': terminal prompts disabled\n[ERROR]: Failed to clone a Git repository from `https://git.acme.dev/x/y.git`.\n" });
    expect((await applyGalaxy(project, "install", {}, deps())).failure).toMatchObject({ reason: "access", message: expect.stringContaining("could not read Username") });
  });

  // SPECSFY: AC-004
  test("AC-004 the user and the token of an address are (secret) in the list, the plan and the error", async () => {
    requirements(`roles:\n  - name: acme.web\n    src: git+https://deployer:${TOKEN}@git.acme.dev/acme/web.git\ncollections:\n  - {name: "https://${TOKEN}@git.acme.dev/x/y.git", type: git}\n  - {name: acme.tools, source: "https://galaxy.acme.dev/?access_token=${TOKEN}"}\n`);
    install = () => ({ code: 1, stderr: `[ERROR]: Failed to clone \`https://${TOKEN}@git.acme.dev/x/y.git\`, header ${TOKEN}\n` });
    const texts = [await list(), planGalaxy(project, "install", deps()), await applyGalaxy(project, "install", {}, deps()), readContent(project.path), readRequirements(project.path)].map((x) => JSON.stringify(x));
    for (const text of texts) {
      expect(text).not.toContain(TOKEN);
      expect(text).not.toContain("deployer");
      expect(text).toContain("https://(secret)@git.acme.dev");
    }
    expect(lab.received()).not.toContain(TOKEN);
    expect(hideCredentials("git@github.com:a/b.git ssh://git@h/x ssh://deploy@h/x deploy@h:x https://git@h/x")).toBe("git@github.com:a/b.git ssh://git@h/x ssh://(secret)@h/x (secret)@h:x https://(secret)@h/x");
  });

  // SPECSFY: AC-004
  test("AC-004 a server that does not answer ends at the limit, and a cancel ends at once, both with the cause and the list", async () => {
    requirements("collections:\n  - community.general\n");
    const control = new AbortController();
    install = (call) => {
      expect(call.timeoutMs).toBe(5000);
      expect(call.signal).toBeInstanceOf(AbortSignal);
      return { code: 124, stderr: "\ntimed out after 5 s" };
    };
    const late = await applyGalaxy(project, "install", { timeoutMs: 5000 }, deps());
    expect(late.failure).toMatchObject({ reason: "timeout", message: expect.stringContaining("5 s") });
    expect(late.missing).toEqual(["community.general"]);
    install = () => { control.abort(); return { code: 130 }; };
    expect((await applyGalaxy(project, "install", { signal: control.signal }, deps())).failure?.reason).toBe("cancelled");
  });

  // SPECSFY: AC-004
  test("AC-004 a real process that hangs is ended at the limit, with what it started", async () => {
    const script = lab.write("hang.sh", "#!/bin/sh\nsh -c 'echo $$ > child; exec sleep 60'\nexit 0\n", 0o755);
    const r = await runAnsible("x", [], { project: "infra", path: project.path }, { masker: new Masker(), timeoutMs: 400, signal: new AbortController().signal }, { which: () => script, env: { PATH: "/usr/bin:/bin" } });
    expect(r.code).toBe(124);
    const child = Number(lab.read("infra/child"));
    expect(() => process.kill(child, 0)).toThrow();
  });
});

describe("JSON masked only by value", () => {
  // SPECSFY: AC-007
  test("AC-007 takes an object or a list after a warning, and keeps what is only called password", async () => {
    const masker = new Masker();
    masker.addValue(SECRET);
    const read = async (stdout: string, shape?: "document") => {
      lab.exec = () => ({ stdout });
      return (await runAnsible("ansible-doc", [], { project: "infra", path: project.path }, { masker, ...(shape ? { shape } : {}) }, deps())).json;
    };
    expect(await read(`[WARNING]: odd\n{"password": {"type": "str"}, "x": "a ${SECRET}"}`, "document")).toEqual({ password: { type: "str" }, x: "a (secret)" });
    expect(await read(`[{"password": "shown", "n": [1, "${SECRET}"]}]\n`, "document")).toEqual([{ password: "shown", n: [1, "(secret)"] }]);
    expect(await read("[WARNING]: nothing\n", "document")).toBeUndefined();
    // The readings that exist go on hiding by name.
    expect(await read('{"password": "shown"}')).toEqual({ password: "(secret)" });
  });
});
