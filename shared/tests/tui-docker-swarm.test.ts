/**
 * Swarm resources of the Docker module of the TUI (spec 0114, AC-028 to
 * AC-030): the collections Nodes, Secrets and Configs, the join panel, the
 * node actions with plan, typed name, progress and result, the forms of a
 * new network, volume, secret and config, who uses a network or a volume,
 * the states outside a manager and the reference frames.
 *
 * The CLI is replaced through `dockerTuiDeps.run`: no test opens the Docker
 * socket or starts a command. The value of the test secret is looked for in
 * every frame, every argv and the error lines, and must never be there.
 */
import "../../linux/src/edition.ts";
import "../../omarchy/src/edition.ts";
import "../../platforms/editions.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { SWARM_SURFACES, swarmSurfaces } from "../parity";
import { createSwarmPart } from "../tui/docker-swarm";
import { resetTuiLanguage } from "../tui/i18n";
import { readFrame } from "./tui-frame";

// Loaded at run time so a missing module fails an assertion, not the import.
const docker = (await import("../tui/docker.ts").catch(() => ({}))) as {
  dockerTuiDeps?: {
    access: () => boolean;
    read: (collection: string) => Promise<unknown[]>;
    run: (args: string[], input?: string) => Promise<{ code: number; out: string }>;
  };
};
const swarm = (await import("../tui/docker-swarm.ts").catch(() => ({}))) as {
  SWARM_COLLECTIONS?: readonly string[];
  swarmTuiProbe?: { holdsValue: () => boolean };
};

const SECRET = "s3nh@-do-banco-9f1c";
const LIMIT = 30_000;

const BASE: Record<string, unknown[]> = {
  containers: [{ id: "a1b2c3d4e5f6a7b8c9d0", short_id: "a1b2c3d4e5f6", name: "web-1", image: "nginx:1.27", state: "running", status: "Up 2 hours", ports: [], cpu_percent: 1.5, mem_bytes: 52_428_800, created: "2026-12-01T10:00:00.000Z" }],
  services: [{ id: "svc1", name: "app_api", mode: "replicated", replicas: 2, image: "api:2" }],
  stacks: [],
  networks: [{ id: "net0000000000aa", name: "app_net", driver: "overlay", scope: "swarm", containers: 1 }],
  volumes: [{ name: "pgdata", driver: "local", mountpoint: "/var/lib/docker/volumes/pgdata/_data", size_bytes: 1_048_576, size_measured_at: "2026-12-29T09:00:00.000Z" }],
  images: [],
};

const NODES = [
  { id: "n1aaaaaaaaaaaaaaaaaaaaaaa", short_id: "n1aaaaaaaaaa", hostname: "web-1", role: "manager", availability: "active", state: "ready", engine_version: "29.7.2", addr: "10.0.0.1", leader: true, reachability: "reachable", local: true, version: 10, labels: { zone: "sp" }, created_at: null, updated_at: null },
  { id: "n2bbbbbbbbbbbbbbbbbbbbbbb", short_id: "n2bbbbbbbbbb", hostname: "web-2", role: "worker", availability: "active", state: "ready", engine_version: "29.7.2", addr: "10.0.0.2", leader: false, reachability: null, local: false, version: 15, labels: {}, created_at: null, updated_at: null },
  { id: "n3ccccccccccccccccccccccc", short_id: "n3cccccccccc", hostname: "web-3", role: "worker", availability: "drain", state: "down", engine_version: "29.6.0", addr: "10.0.0.3", leader: false, reachability: null, local: false, version: 7, labels: {}, created_at: null, updated_at: null },
  { id: "n4ddddddddddddddddddddddd", short_id: "n4dddddddddd", hostname: "web-4", role: "manager", availability: "active", state: "ready", engine_version: "29.7.2", addr: "10.0.0.4", leader: false, reachability: "reachable", local: false, version: 21, labels: {}, created_at: null, updated_at: null },
];
const SUMMARY = { total_nodes: 4, active_nodes: 3, managers: 2, reachable_managers: 2, quorum_needed: 2, has_quorum: true };
const TASKS = [
  { id: "t1", short_id: "t1", service_id: "svc1", service: "app_api", slot: 1, replica: "app_api.1", state: "running", desired_state: "running", image: "api:2", updated_at: null },
  { id: "t2", short_id: "t2", service_id: "svc2", service: "app_web", slot: 2, replica: "app_web.2", state: "running", desired_state: "running", image: "nginx:1.27", updated_at: null },
];
const SECRETS = [{ id: "s1aaaaaaaaaaaaaaaaaaaaaaa", short_id: "s1aaaaaaaaaa", name: "db_password", labels: {}, created_at: "2026-12-20T10:00:00.000Z", updated_at: "2026-12-20T10:00:00.000Z", version: 3, services_count: 1 }];
const CONFIGS = [{ id: "c1aaaaaaaaaaaaaaaaaaaaaaa", short_id: "c1aaaaaaaaaa", name: "nginx_conf", labels: {}, created_at: "2026-12-21T10:00:00.000Z", updated_at: "2026-12-21T10:00:00.000Z", version: 4, size_bytes: 22, services_count: 1 }];
const NOTICE = "Docker never returns the value of a secret.";

type Mode = "manager" | "worker" | "inactive" | "failed" | "empty" | "slow";
const ok = (data: unknown) => ({ code: 0, out: JSON.stringify({ ok: true, data }) });
const fail = (code: number, message: string) => ({ code, out: JSON.stringify({ ok: false, error: { code, message } }) });

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function fixture({ mode = "manager" as Mode, width = 160, height = 48, lang = "en", configContent = "server { listen 80; }" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sv-tui-swarm-"));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = dir;
  process.env.SETUPVIBE_LANG = lang;
  resetTuiLanguage();
  const calls: string[][] = [];
  const inputs: Array<string | undefined> = [];
  let releaseSlow: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => (releaseSlow = resolve));
  let echoSecret = false;
  const deps = docker.dockerTuiDeps!;
  const saved = { ...deps };
  const off = (key: "nodes" | "secrets" | "configs") => ({
    available: false,
    swarm_state: mode === "worker" ? "worker" : "inactive",
    reason: mode === "worker" ? "This machine is a Swarm worker." : "Docker is not part of a Swarm.",
    managers: mode === "worker" ? ["10.0.0.1:2377"] : [],
    [key]: [],
  });
  deps.access = () => true;
  deps.read = async (collection) => BASE[collection] ?? [];
  deps.run = async (args, input) => {
    calls.push(args);
    inputs.push(input);
    const a = args.join(" ");
    const dry = args.includes("--dry-run");
    const list = (key: "nodes" | "secrets" | "configs", rows: unknown[], extra: Record<string, unknown>) => {
      if (mode === "failed") return fail(5, "Docker Engine did not answer.");
      if (mode === "worker" || mode === "inactive") return ok(off(key));
      return ok({ available: true, swarm_state: "manager", reason: null, managers: ["10.0.0.1:2377"], [key]: mode === "empty" ? [] : rows, ...extra });
    };
    if (a === "docker nodes --json") {
      if (mode === "slow") await gate;
      return list("nodes", NODES, { summary: mode === "empty" ? { ...SUMMARY, total_nodes: 0, active_nodes: 0 } : SUMMARY });
    }
    if (a === "docker secrets --json") return list("secrets", SECRETS, { notice: NOTICE });
    if (a === "docker configs --json") return list("configs", CONFIGS, {});
    if (args[1] === "node" && args[2] === "show") {
      const node = NODES.find((n) => n.id === args[3] || n.hostname === args[3])!;
      return ok({ available: true, swarm_state: "manager", node, quorum: SUMMARY, tasks: node.hostname === "web-2" ? TASKS : [] });
    }
    if (args[1] === "swarm" && args[2] === "join") {
      const role = args[3];
      return ok({ available: true, swarm_state: "manager", reason: null, managers: ["10.0.0.1:2377"], role, manager_addr: "10.0.0.1:2377", port: 2377, steps: ["step"], reveal_command: `setupvibe linux docker swarm join ${role} --reveal`, warnings: role === "manager" ? ["Adding a new manager changes the cluster quorum. Keep an odd number of managers (1, 3, 5) for fault tolerance."] : [] });
    }
    if (args[1] === "swarm" && args[2] === "rotate") {
      if (dry) return ok({ dryRun: true, kind: "swarm", action: "rotate", role: args[3], version: 42, warnings: [`The previous ${args[3]} join token will stop working immediately. Nodes already in the cluster are not affected.`], steps: [{ id: "docker-swarm-rotate", description: `Rotate Swarm ${args[3]} join token (version 42)` }] });
      return ok({ kind: "swarm", action: "rotate", role: args[3], rotated: true, version: 42 });
    }
    if (args[1] === "node" && args[2] === "availability") {
      const node = NODES.find((n) => n.id === args[3])!;
      const to = args[4]!;
      if (dry) return ok({ dryRun: true, kind: "node", action: "availability", target: node.id, hostname: node.hostname, from: node.availability, to, version: node.version, tasks_to_evict: to === "drain" && node.hostname === "web-2" ? TASKS : [], warnings: [], requires_confirm_name: to === "drain", steps: [{ id: "docker-node-availability", description: `Change node ${node.hostname} availability from ${node.availability} to ${to} (version ${node.version})` }] });
      return ok({ kind: "node", action: "availability", target: node.id, hostname: node.hostname, from: node.availability, to, version: node.version });
    }
    if (args[1] === "node" && (args[2] === "promote" || args[2] === "demote")) {
      const node = NODES.find((n) => n.id === args[3])!;
      const demote = args[2] === "demote";
      if (dry) return ok({ dryRun: true, kind: "node", action: args[2], target: node.id, hostname: node.hostname, from: node.role, to: demote ? "worker" : "manager", version: node.version, quorum_before: SUMMARY, quorum_after: { ...SUMMARY, managers: demote ? 1 : 3, reachable_managers: demote ? 1 : 3, quorum_needed: demote ? 1 : 2 }, warnings: demote ? ["Demoting this manager results in an even number of managers (2), which does not increase fault tolerance."] : [], requires_confirm_name: demote, steps: [{ id: `docker-node-${args[2]}`, description: `${args[2]} ${node.hostname}` }] });
      return ok({ kind: "node", action: args[2], target: node.id, hostname: node.hostname, role: demote ? "worker" : "manager", version: node.version });
    }
    if (args[1] === "node" && args[2] === "label") {
      const node = NODES.find((n) => n.id === args[4])!;
      const key = args[3] === "add" ? args[5]!.split("=")[0]! : args[5]!;
      const after = args[3] === "add" ? args[5]!.split("=")[1]! : null;
      const beforeValue = (node.labels as Record<string, string>)[key] ?? null;
      const changed = args[3] === "add" ? beforeValue !== after : beforeValue !== null;
      if (dry) return ok({ dryRun: true, kind: "node", action: `label-${args[3]}`, target: node.id, hostname: node.hostname, key, before: beforeValue, after, changed, version: node.version, steps: [{ id: "label", description: changed ? `label ${key}` : `Label ${key} is not present on node ${node.hostname}; nothing to change` }] });
      return ok({ kind: "node", action: `label-${args[3]}`, target: node.id, hostname: node.hostname, key, changed });
    }
    if (args[1] === "node" && args[2] === "remove") {
      const node = NODES.find((n) => n.id === args[3])!;
      if (node.state !== "down") return fail(2, `Node ${node.hostname} is still ${node.state}; shut it down or remove it from the cluster before removing it.`);
      if (dry) return ok({ dryRun: true, kind: "node", action: "remove", target: node.id, hostname: node.hostname, tasks_count: 0, warnings: [], requires_confirm_name: true, steps: [{ id: "docker-node-remove", description: `Remove down worker node ${node.hostname} without force` }] });
      return ok({ kind: "node", action: "remove", target: node.id, hostname: node.hostname });
    }
    if (args[1] === "network" && args[2] === "show") return ok({ id: "net0000000000aa", short_id: "net000000000", name: "app_net", driver: "overlay", scope: "swarm", attachable: true, internal: false, system: false, subnets: ["10.20.0.0/24"], labels: {}, containers: [{ id: "a1", short_id: "a1", name: "web-1", ipv4: "10.20.0.5", ipv6: null }], services: [{ id: "svc1", name: "app_api", stack: "app" }] });
    if (args[1] === "volume" && args[2] === "show") return ok({ name: "pgdata", driver: "local", mountpoint: "/var/lib/docker/volumes/pgdata/_data", scope: "local", labels: {}, created_at: null, size_bytes: 1_048_576, size_measured_at: null, containers: [{ id: "d1", short_id: "d1", name: "db-1", state: "running", destination: "/var/lib/postgresql/data" }] });
    if ((args[1] === "network" || args[1] === "volume") && args[2] === "create") {
      if (dry) return ok({ dryRun: true, kind: args[1], action: "create", name: args[3], steps: [{ id: `docker-${args[1]}-create`, description: `Create ${args[1]} ${args[3]}` }] });
      return ok({ kind: args[1], action: "create", id: "newid0000000000", name: args[3] });
    }
    if (args[1] === "secret" && args[2] === "show") return ok({ available: true, swarm_state: "manager", secret: SECRETS[0], services: [{ id: "svc1", name: "app_api", stack: "app", target: "/run/secrets/db_password" }], notice: NOTICE });
    if (args[1] === "config" && args[2] === "show") return ok({ available: true, swarm_state: "manager", config: CONFIGS[0], services: [{ id: "svc2", name: "app_web", stack: "app", target: "/etc/nginx/nginx.conf" }], is_binary: false, content: configContent, content_omitted: false, binary_label: null, warning: "Config data is stored unencrypted and may contain sensitive information." });
    if ((args[1] === "secret" || args[1] === "config") && args[2] === "create") {
      const size = new TextEncoder().encode(input ?? "").length;
      if (echoSecret) return fail(5, `Engine refused the value ${input}`);
      if (dry) return ok({ dryRun: true, kind: args[1], action: "create", name: args[3], size_bytes: size, labels: {}, warnings: [], steps: [{ id: `docker-${args[1]}-create`, description: `Create Swarm ${args[1]} ${args[3]} (${size} bytes)` }] });
      return ok({ kind: args[1], action: "create", id: "newsecret000", name: args[3], size_bytes: size });
    }
    if ((args[1] === "secret" || args[1] === "config") && args[2] === "remove") {
      if (args[1] === "config") return fail(2, "Config nginx_conf is in use by app_web.");
      if (dry) return ok({ dryRun: true, kind: "secret", action: "remove", id: args[3], name: "db_password", steps: [{ id: "docker-secret-remove", description: "Remove Swarm secret db_password" }] });
      return ok({ kind: "secret", action: "remove", id: args[3], name: "db_password" });
    }
    return ok({});
  };
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "docker" });
  cleanup.push(async () => {
    releaseSlow?.();
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    Object.assign(deps, saved);
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(dir, { recursive: true, force: true });
  });
  const frame = () => readFrame(ui);
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  /** Draws until the screen has the text, for at most five seconds. */
  const see = async (text: string | RegExp, what = String(text)) => {
    for (let i = 0; i < 250; i++) {
      await draw();
      const now = frame();
      if (typeof text === "string" ? now.includes(text) : text.test(now)) return now;
    }
    throw new Error(`The screen never showed ${what}:\n${frame()}`);
  };
  const key = async (name: string) => {
    ui.mockInput.pressKey(name);
    await draw();
  };
  const type = async (text: string) => {
    for (const ch of text) ui.mockInput.pressKey(ch);
    await draw();
  };
  /** Tab until the collection chip is the active one. */
  const open = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      if (frame().includes(`${name} `) && new RegExp(`\\[ \\S* ?${name} \\d* ?\\]`).test(frame())) return;
      await key("TAB");
    }
    await see(new RegExp(`\\[ \\S* ?${name} \\d* ?\\]`), `the ${name} collection`);
  };
  /** The frame without the header and the key bar, as the reference files keep it. */
  const panels = () => frame().split("\n").slice(5, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
  await see("web-1", "the containers");
  return {
    frame, draw, see, key, type, open, panels, calls, inputs,
    /** The stdin of the last call with these arguments. */
    inputOf: (args: string[]) => inputs[calls.findLastIndex((c) => c.join(" ") === args.join(" "))],
    /** The key bar, the last line with text. */
    bar: () => frame().split("\n").filter((line) => line.trim()).at(-1)!,
    release: () => releaseSlow?.(),
    echoSecret: (on: boolean) => { echoSecret = on; },
    runs: () => calls.filter((c) => !c.includes("--dry-run") && !c.includes("show") && !["nodes", "secrets", "configs"].includes(c[1]!) && !(c[1] === "swarm" && c[2] === "join")),
  };
}

const hasModule = () => {
  expect(docker.dockerTuiDeps).toBeDefined();
  expect(swarm.SWARM_COLLECTIONS).toEqual(["nodes", "secrets", "configs"]);
};

describe("Swarm resources in the Docker module of the TUI", () => {
  // SPECSFY: SPEC-0114 AC-028 US-005 FR-001 FR-011 NFR-005
  test("AC-028 a coleção Nós lista nome, papel, disponibilidade, estado e versão, e o painel mostra as etiquetas e as tarefas do nó", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Nodes");
    const list = await h.see("web-4");
    expect(list).toContain("web-1 *");
    expect(list).toContain("manager (leader)");
    expect(list).toMatch(/● active/);
    expect(list).toMatch(/! drained/);
    expect(list).toMatch(/✗ down/);
    expect(list).toContain("29.6.0");
    expect(list).toMatch(/Managers\s.*2\/2/);
    // The detail of the selected node comes from `docker node show`.
    await h.see("zone=sp");
    expect(h.calls).toContainEqual(["docker", "node", "show", NODES[0]!.id, "--json"]);
    await h.key("j");
    const tasks = await h.see("app_api.1");
    expect(tasks).toContain("app_web.2");
    expect(tasks).toMatch(/Tasks \(2\)/);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-028 US-005 FR-011 NFR-005
  test("AC-028 esvaziar um nó mostra o plano com as tarefas que saem, pede o nome digitado e roda com a versão lida", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Nodes");
    await h.key("j");
    await h.see("web-2");
    await h.key("a");
    await h.see("Availability of web-2");
    // The choice starts on the current value: two steps to the right reach drain.
    await h.key("ARROW_RIGHT");
    await h.key("ARROW_RIGHT");
    await h.key("RETURN");
    const plan = await h.see("Type web-2");
    expect(h.calls).toContainEqual(["docker", "node", "availability", NODES[1]!.id, "drain", "--dry-run", "--json"]);
    expect(plan).toContain("app_api.1");
    expect(plan).toMatch(/active → drained/);
    expect(plan).toContain("docker node availability web-2 drain");
    // A wrong name runs nothing.
    await h.type("web-9");
    await h.key("RETURN");
    await h.see("does not match");
    expect(h.runs()).toEqual([]);
    for (let i = 0; i < 5; i++) await h.key("BACKSPACE");
    await h.type("web-2");
    await h.key("RETURN");
    await h.see("✓");
    expect(h.runs()).toEqual([["docker", "node", "availability", NODES[1]!.id, "drain", "--confirm-name", "web-2", "--node-version", "15", "--json"]]);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-028 US-005 FR-011 NFR-005
  test("AC-028 p promove com a mesma tecla, D rebaixa com o nome digitado, e etiqueta e x remoção, sempre depois do plano", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Nodes");
    await h.key("j");
    await h.see("web-2");
    await h.key("p");
    await h.see("Press p again");
    await h.key("p");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "node", "promote", NODES[1]!.id, "--yes", "--node-version", "15", "--json"]);

    await h.key("j");
    await h.key("j");
    await h.see(/▶ .*web-4/);
    await h.key("D");
    await h.see("Type web-4");
    expect(h.frame()).toContain("even number of managers");
    await h.type("web-4");
    await h.key("RETURN");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "node", "demote", NODES[3]!.id, "--confirm-name", "web-4", "--node-version", "21", "--json"]);

    // Labels: e opens the form, the plan shows before and after, e again sets it.
    await h.key("e");
    await h.see("Labels of web-4");
    await h.key("TAB");
    await h.type("zone");
    await h.key("TAB");
    await h.type("rj");
    await h.key("RETURN");
    await h.see("Press e again");
    expect(h.calls).toContainEqual(["docker", "node", "label", "add", NODES[3]!.id, "zone=rj", "--dry-run", "--json"]);
    await h.key("e");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "node", "label", "add", NODES[3]!.id, "zone=rj", "--yes", "--node-version", "21", "--json"]);

    // Removing a live node is refused at the plan, and nothing runs.
    const before = h.runs().length;
    await h.key("k");
    await h.key("k");
    await h.see(/▶ .*web-2/);
    await h.key("x");
    await h.see("shut it down");
    expect(h.runs().length).toBe(before);
    // The down worker asks for its name, and the removal has no --yes.
    await h.key("j");
    await h.see(/▶ .*web-3/);
    await h.key("x");
    await h.see("Type web-3");
    await h.type("web-3");
    await h.key("RETURN");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "node", "remove", NODES[2]!.id, "--confirm-name", "web-3", "--json"]);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-028 US-005 FR-003 NFR-003
  test("AC-028 J abre o painel de entrada com o endereço e o command da CLI, sem o token, e Tab troca worker e manager", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Nodes");
    await h.key("J");
    const worker = await h.see("setupvibe linux docker swarm join worker --reveal");
    expect(worker).toContain("Join the cluster");
    expect(worker).toContain("10.0.0.1:2377");
    expect(worker).toContain("2377");
    expect(worker).not.toMatch(/SWMTKN/);
    await h.key("TAB");
    const manager = await h.see("setupvibe linux docker swarm join manager --reveal");
    expect(manager).toContain("odd number of managers");
    // The TUI never asks the CLI for the token.
    expect(h.calls.some((c) => c.includes("--reveal"))).toBe(false);
    await h.key("ESCAPE");
    await h.see("web-4");
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-028 US-005 FR-003 NFR-003
  test("AC-028 r no painel de entrada troca o token com plano e confirmação, e o resultado não traz token", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Nodes");
    await h.key("J");
    await h.see("join worker --reveal");
    await h.key("r");
    const plan = await h.see("Press r again");
    expect(plan).toContain("stop working");
    expect(h.calls).toContainEqual(["docker", "swarm", "rotate", "worker", "--dry-run", "--json"]);
    await h.key("r");
    const done = await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "swarm", "rotate", "worker", "--yes", "--swarm-version", "42", "--json"]);
    expect(done).not.toMatch(/SWMTKN/);
    expect(done).toContain("--reveal");
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-029 US-005 FR-005 FR-011
  test("AC-029 Segredos e Configs são coleções da tela, e Enter na rede e no volume mostra quem usa", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Networks");
    await h.see("app_net");
    await h.key("RETURN");
    const net = await h.see("Who uses");
    expect(net).toContain("web-1");
    expect(net).toContain("app_api (app)");
    expect(net).toContain("10.20.0.0/24");
    expect(h.calls).toContainEqual(["docker", "network", "show", "net0000000000aa", "--json"]);
    await h.key("ESCAPE");
    await h.open("Volumes");
    await h.see("pgdata");
    await h.key("RETURN");
    const vol = await h.see("db-1");
    expect(vol).toContain("/var/lib/postgresql/data");
    await h.open("Secrets");
    const secrets = await h.see("db_password");
    expect(secrets).toContain("Docker never returns the value of a secret.");
    await h.key("RETURN");
    await h.see("/run/secrets/db_password");
    await h.open("Configs");
    await h.see("nginx_conf");
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-029 US-005 FR-005 FR-011
  test("AC-029 n abre o formulário de rede e de volume, com plano antes e a mesma tecla para criar", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Networks");
    await h.key("n");
    await h.see("New network");
    await h.type("app_back");
    await h.key("TAB"); // driver: overlay
    await h.key("TAB"); // attachable
    await h.key("ARROW_RIGHT");
    await h.key("TAB"); // internal
    await h.key("TAB"); // subnet
    await h.type("10.30.0.0/24");
    await h.key("RETURN");
    await h.see("Press n again");
    expect(h.calls).toContainEqual(["docker", "network", "create", "app_back", "--driver", "overlay", "--attachable", "--subnet", "10.30.0.0/24", "--dry-run", "--json"]);
    await h.key("n");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "network", "create", "app_back", "--driver", "overlay", "--attachable", "--subnet", "10.30.0.0/24", "--yes", "--json"]);

    await h.open("Volumes");
    await h.key("n");
    await h.see("New volume");
    await h.type("cache");
    await h.key("TAB"); // driver
    await h.key("TAB"); // labels
    await h.type("app=n8n");
    await h.key("RETURN");
    await h.see("Press n again");
    // Any other key cancels the plan, and nothing runs.
    const before = h.runs().length;
    await h.key("k");
    expect(h.runs().length).toBe(before);
    expect(h.calls).toContainEqual(["docker", "volume", "create", "cache", "--driver", "local", "--label", "app=n8n", "--dry-run", "--json"]);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-029 US-005 FR-011 NFR-003
  test("AC-029 o valor do segredo é mascarado, vai só ao stdin do command e some da memória depois de criar", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Secrets");
    await h.key("n");
    await h.see("New secret");
    await h.type("api_key");
    await h.key("TAB");
    await h.type(SECRET);
    const form = await h.see("•".repeat(SECRET.length));
    expect(form).not.toContain(SECRET);
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(false);
    await h.key("RETURN");
    const plan = await h.see("Press n again");
    expect(plan).not.toContain(SECRET);
    expect(plan).toContain(`${SECRET.length} bytes`);
    expect(h.calls).toContainEqual(["docker", "secret", "create", "api_key", "--file=-", "--dry-run", "--json"]);
    expect(h.inputOf(["docker", "secret", "create", "api_key", "--file=-", "--dry-run", "--json"])).toBe(SECRET);
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(true);
    await h.key("n");
    const done = await h.see("✓");
    expect(done).not.toContain(SECRET);
    expect(h.runs().at(-1)).toEqual(["docker", "secret", "create", "api_key", "--file=-", "--yes", "--json"]);
    expect(h.inputOf(["docker", "secret", "create", "api_key", "--file=-", "--yes", "--json"])).toBe(SECRET);
    expect(h.calls.flat().join(" ")).not.toContain(SECRET);
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-029 US-005 FR-011 NFR-003
  test("AC-029 cancelar, sair ou falhar apaga o valor, e o erro do command chega sem o valor", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Secrets");
    await h.key("n");
    await h.see("New secret");
    await h.type("api_key");
    await h.key("TAB");
    await h.type(SECRET);
    await h.key("RETURN");
    await h.see("Press n again");
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(true);
    // Any other key leaves the plan and the value.
    await h.key("ESCAPE");
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(false);
    expect(h.runs()).toEqual([]);

    // An error of the command never shows the value.
    h.echoSecret(true);
    await h.key("n");
    await h.see("New secret");
    await h.type("api_key");
    await h.key("TAB");
    await h.type(SECRET);
    await h.key("RETURN");
    const refused = await h.see("Engine refused the value");
    expect(refused).not.toContain(SECRET);
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(false);

    // Leaving the screen wipes a value that waits in the plan.
    h.echoSecret(false);
    await h.key("n");
    await h.see("New secret");
    await h.type("api_key");
    await h.key("TAB");
    await h.type(SECRET);
    await h.key("RETURN");
    await h.see("Press n again");
    await h.key("ESCAPE");
    await h.key("ESCAPE");
    expect(swarm.swarmTuiProbe?.holdsValue()).toBe(false);
    expect(h.runs()).toEqual([]);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-029 US-005 FR-005 NFR-003
  test("AC-029 o conteúdo da config aparece só depois de Enter, com o aviso, e config e segredo em uso não saem", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Configs");
    const list = await h.see("nginx_conf");
    expect(list).not.toContain("server { listen 80; }");
    expect(h.calls.some((c) => c[1] === "config" && c[2] === "show")).toBe(false);
    await h.key("RETURN");
    const shown = await h.see("server { listen 80; }");
    expect(shown).toContain("may hold sensitive data");
    expect(shown).toContain("app_web (app)");
    // A config in use: the plan is refused with the services, and nothing runs.
    await h.key("x");
    await h.see("in use by app_web");
    expect(h.runs()).toEqual([]);
    // A secret without use leaves with the same key, after the plan.
    await h.open("Secrets");
    await h.see("db_password");
    await h.key("x");
    await h.see("Press x again");
    await h.key("x");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["docker", "secret", "remove", SECRETS[0]!.id, "--yes", "--json"]);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-030 US-005 FR-001 FR-011 NFR-005
  test("AC-030 fora do Swarm e num worker as coleções novas explicam o estado no lugar da lista e as ações não rodam", async () => {
    hasModule();
    for (const mode of ["inactive", "worker"] as const) {
      const h = await fixture({ mode });
      for (const name of ["Nodes", "Secrets", "Configs"]) {
        await h.open(name);
        const shown = await h.see(mode === "worker" ? "is a Swarm worker" : "is not in a Swarm");
        if (mode === "worker") expect(shown).toContain("10.0.0.1:2377");
        else expect(shown).toContain("install docker");
      }
      await h.open("Nodes");
      for (const k of ["a", "p", "D", "e", "x"]) await h.key(k);
      await h.see("only on a Swarm manager");
      expect(h.calls.filter((c) => c[1] === "node")).toEqual([]);
      await cleanup.pop()!();
    }
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-030 US-005 FR-001 FR-011 NFR-005
  test("AC-030 carregando, vazio, erro de leitura e nada selecionado têm texto próprio", async () => {
    hasModule();
    const slow = await fixture({ mode: "slow" });
    await slow.open("Nodes");
    await slow.see("Reading the Swarm");
    slow.release();
    await slow.see("web-4");
    await cleanup.pop()!();

    const empty = await fixture({ mode: "empty" });
    await empty.open("Nodes");
    await empty.see("No nodes in the cluster");
    await empty.see("Choose a node");
    await empty.open("Secrets");
    await empty.see("Press n to keep the first one");
    await cleanup.pop()!();

    const failed = await fixture({ mode: "failed" });
    await failed.open("Nodes");
    const shown = await failed.see("Docker Engine did not answer.");
    expect(shown).toContain("Press u to read again");
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-030 US-005 FR-011 NFR-005
  test("AC-030 as teclas novas estão na barra e na ajuda, as antigas seguem, e L segue trocando o idioma", async () => {
    hasModule();
    const h = await fixture();
    // The old keys of the containers are where they were.
    await h.key("s");
    await h.see("Press s again to stop");
    await h.key("k");
    // Tab goes through the nine collections and back to the containers.
    const chips: string[] = [];
    for (let i = 0; i < 9; i++) {
      await h.key("TAB");
      chips.push(h.frame().match(/\[ \S* ?([A-Za-z]+) \d* ?\]/)?.[1] ?? "");
    }
    expect(chips).toEqual(["Services", "Stacks", "Networks", "Volumes", "Images", "Nodes", "Secrets", "Configs", "Containers"]);
    await h.open("Nodes");
    await h.see("web-4");
    const bar = h.bar();
    for (const action of ["availability", "promote", "demote"]) expect(bar).toContain(action);
    await h.key("?");
    const help = await h.see("join the cluster");
    for (const action of ["availability", "promote", "demote", "labels", "remove node", "join the cluster"]) expect(help).toContain(action);
    await h.key("?");
    // L is still the language of the TUI, also on the Nodes collection.
    await h.key("L");
    await h.see("Nós");
    expect(h.frame()).not.toContain("Labels of");
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-030 US-005 FR-011 NFR-005
  test("AC-030 a paridade tem a tela da TUI para cada command novo, com a tecla da coleção certa", async () => {
    hasModule();
    for (const edition of ["remote", "server", "linux", "omarchy"] as const) {
      for (const place of swarmSurfaces(edition)) expect(place.surfaces.tui.owner, place.command).toBeUndefined();
    }
    const h = await fixture();
    const shown = new Map<string, Set<string>>();
    const keysOf = async (name: string) => {
      await h.open(name);
      await h.draw();
      shown.set(name, new Set(h.bar().split(/\s+/)));
    };
    for (const name of ["Networks", "Volumes", "Nodes", "Secrets", "Configs"]) await keysOf(name);
    const where: Record<string, string> = { node: "Nodes", nodes: "Nodes", swarm: "Nodes", network: "Networks", volume: "Volumes", secret: "Secrets", secrets: "Secrets", config: "Configs", configs: "Configs" };
    for (const surface of SWARM_SURFACES) {
      const collection = where[surface.command.split(" ")[0]!]!;
      const key = surface.key;
      if (["tab", "r"].includes(key)) continue;
      const bar = shown.get(collection)!;
      expect(bar.has(key === "enter" ? "Enter" : key), `${surface.command} → ${key}`).toBe(true);
    }
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-029 US-005 FR-011 NFR-003
  test("AC-029 o conteúdo da config aparece como texto, sem sequência de terminal, e a tela diz quantas linhas ficaram de fora", async () => {
    hasModule();
    const h = await fixture({ configContent: `\u001b[31mfirst\u001b[0m line\r\n\u001b]0;title\u0007second\u0008\n${"more\n".repeat(5000)}` });
    await h.open("Configs");
    await h.key("RETURN");
    const shown = await h.see("first line");
    expect(shown).toContain("second");
    expect(shown).not.toMatch(/\[31m|\[0m|title/);
    expect(shown).toMatch(/\d+ more lines.*docker config show/);
  }, LIMIT);

  // SPECSFY: SPEC-0114 AC-030 US-005 FR-011 NFR-005
  test("AC-030 o resultado de uma ação de uma tela já fechada não toma o lugar do plano novo", async () => {
    hasModule();
    const waiting: Array<(out: unknown) => void> = [];
    const node = { id: "n1", hostname: "web-1", role: "worker", availability: "active", state: "ready", labels: {} };
    let reloads = 0;
    const part = createSwarmPart({
      run: () => new Promise((resolve) => waiting.push((data) => resolve({ code: 0, out: JSON.stringify({ ok: true, data }) }))),
      context: () => undefined,
      entry: () => ({ read: { available: true, state: "manager", managers: [], rows: [node] } }),
      refresh: () => {}, reload: () => { reloads++; }, refreshKeys: () => {},
    });
    const settle = async (at: number, data: unknown) => { waiting[at]!(data); await Bun.sleep(0); };
    part.onKey("p", "nodes", node);
    await settle(0, { version: 1 });
    part.onKey("p", "nodes", node);
    part.reset();
    part.onKey("p", "nodes", node);
    await settle(2, { version: 2 });
    const plan = part.keys("nodes");
    await settle(1, {});
    expect(part.keys("nodes")).toEqual(plan!);
    expect(plan!.map((k) => k.key)).toEqual(["p", "Esc"]);
    expect(reloads).toBe(1);
  }, LIMIT);

  // Reference frames at the four sizes; SETUPVIBE_UPDATE_SWARM_FRAMES=1 writes them again.
  for (const [width, height] of [[80, 24], [100, 30], [120, 40], [200, 60]] as const) {
    // SPECSFY: SPEC-0114 AC-030 US-005 FR-011 NFR-005
    test(`AC-030 quadros de referência da coleção Nós, do plano de esvaziar, do painel de entrada e do formulário de segredo em ${width}x${height}`, async () => {
      hasModule();
      const h = await fixture({ width, height });
      const check = async (name: string) => {
        const file = Bun.file(new URL(`./tui-frames/docker-swarm-${name}-${width}x${height}.txt`, import.meta.url));
        const text = h.panels();
        if (process.env.SETUPVIBE_UPDATE_SWARM_FRAMES === "1") await Bun.write(file, text);
        expect(text, name).toBe(await file.text());
      };
      await h.open("Nodes");
      await h.see("zone=sp");
      await check("nodes");
      await h.key("j");
      await h.see("app_api.1");
      await h.key("a");
      await h.key("ARROW_RIGHT");
      await h.key("ARROW_RIGHT");
      await h.key("RETURN");
      await h.see("Type web-2");
      await check("drain");
      await h.key("ESCAPE");
      await h.key("J");
      await h.see("join worker --reveal");
      await check("join");
      await h.key("ESCAPE");
      await h.open("Secrets");
      await h.key("n");
      await h.see("New secret");
      await h.type("api_key");
      await h.key("TAB");
      await h.type(SECRET);
      await h.see("•••");
      expect(h.frame()).not.toContain(SECRET);
      await check("secret");
    }, LIMIT);
  }
});
