/**
 * Next step of a managed machine and the paste of an ssh command (spec 0122,
 * lote 1, T001): AC-001 (the order of the steps), AC-002 (the same step in
 * the CLI, the API and the MCP, without a secret) and AC-011 (what the paste
 * field refuses and ignores, without running anything).
 *
 * Nothing here opens SSH or reaches the network: the CLI, the API and the
 * MCP run over the in-process lab, with a temporary home under `tmpdir()`.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildServer } from "../core/mcp/server.ts";
import { updateMachineState } from "../machines/store.ts";
import { NEXT_STEP_IDS, nextStep, type NextStepMachine } from "../machines/next-step.ts";
import { parseSshPaste, sshCommandLine } from "../machines/ssh-paste.ts";
import { everythingStored, leaked, MachinesLab } from "./fixtures/machines-service.ts";
import { startApiFixture, type ApiFixture } from "./fixtures/service-api.ts";

const CLI = "setupvibe server machines";
const FP = "SHA256:staycloudNextStepFingerprint0123456789";

/** A read state with everything in order; each case changes one field. */
function upState(change: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    status: "up",
    reason: null,
    checkedAt: "2026-12-29T10:00:00.000Z",
    system: { id: "debian", version: "13", name: "Debian GNU/Linux 13 (trixie)", codename: "trixie" },
    uptimeSeconds: 86_400,
    cpu: { cores: 4, load: [0.2, 0.2, 0.2] },
    memory: { totalKb: 8_388_608, availableKb: 4_194_304 },
    disk: { totalKb: 100_000, usedKb: 40_000, availableKb: 60_000 },
    updates: 0,
    docker: { installed: true, version: "29.7.2" },
    swarm: "inactive",
    tailscale: { installed: true, state: "Running", nodeId: "n1", version: "1.104.6", ips: ["100.64.0.10"], dnsName: null, tailnet: null },
    missing: {},
    ...change,
  };
}

function machine(name: string, change: Partial<NextStepMachine> = {}): NextStepMachine {
  return {
    name,
    address: "203.0.113.10",
    port: 22,
    keyPath: null,
    hostFingerprint: FP,
    lastState: upState(),
    lastCheckedAt: "2026-12-29T10:00:00.000Z",
    origins: [],
    links: [],
    ...change,
  };
}

const noTailscale = upState({ tailscale: null });

/** The eight machines of the Gherkin of AC-001, in the order of FR-001. */
const AC001: Array<[NextStepMachine, string]> = [
  [machine("changed", { lastState: { status: "refused", reason: "identity-changed" } }), "identity-changed"],
  [machine("untrusted", { hostFingerprint: null, lastState: null, lastCheckedAt: null }), "identity-unknown"],
  [machine("password-only", { lastState: { status: "refused", reason: "needs-key" } }), "needs-key"],
  [machine("never", { lastState: null, lastCheckedAt: null }), "never-read"],
  [machine("silent", { lastState: { status: "down", reason: "unreachable" } }), "unreachable"],
  [machine("refused", { lastState: { status: "refused", reason: "access" } }), "access-failed"],
  [machine("full", { lastState: upState({ disk: { totalKb: 100_000, usedKb: 92_000, availableKb: 8_000 } }) }), "disk-full"],
  [machine("behind", { lastState: upState({ updates: 3 }) }), "updates"],
  [machine("outside", { address: "198.51.100.20", lastState: noTailscale }), "tailscale"],
  [machine("fine"), "ok"],
];

describe("AC-001: the order of the next steps", () => {
  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-001
  test("each machine of the Gherkin gets one step, in the order of FR-001", () => {
    const got = AC001.map(([m]) => nextStep(m, { cli: CLI }).id);
    expect(got as string[]).toEqual(AC001.map(([, id]) => id));
    // The ids follow the same order as the list the interfaces translate.
    expect([...NEXT_STEP_IDS]).toEqual(["identity-changed", "identity-unknown", "needs-key", "never-read", "unreachable", "access-failed", "disk-full", "updates", "tailscale", "ok"]);
    expect(nextStep(machine("fine"), { cli: CLI })).toEqual({ id: "ok", level: "ok", command: `${CLI} status fine` });
  });

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-001
  test("a machine with two reasons gets the most serious one", () => {
    const both = (change: Partial<NextStepMachine>) => nextStep(machine("two", change), { cli: CLI }).id;
    // No identity and pending updates: the identity comes first.
    expect(both({ hostFingerprint: null, lastState: upState({ updates: 5 }) })).toBe("identity-unknown");
    // Disk at 92% and three updates: the disk comes first.
    expect(both({ lastState: upState({ updates: 3, disk: { totalKb: 100, usedKb: 92, availableKb: 8 } }) })).toBe("disk-full");
    // Not answering and without Tailscale: the answer comes first.
    expect(both({ address: "198.51.100.20", lastState: { status: "down", reason: "unreachable", tailscale: null } })).toBe("unreachable");
    // Identity changed beats everything, even with no fingerprint saved.
    expect(both({ hostFingerprint: null, lastState: { status: "refused", reason: "identity-changed" } })).toBe("identity-changed");
  });

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-001
  test("each step has its level and the command that resolves it", () => {
    const steps = Object.fromEntries(AC001.map(([m, id]) => [id, nextStep(m, { cli: CLI })]));
    expect(steps["identity-changed"]).toEqual({ id: "identity-changed", level: "error", command: `${CLI} trust changed` });
    expect(steps["identity-unknown"]).toEqual({ id: "identity-unknown", level: "warn", command: `${CLI} trust untrusted` });
    expect(steps["needs-key"]!.command).toBe(`${CLI} keys install password-only --key ~/.ssh/id_ed25519.pub`);
    expect(steps["never-read"]).toEqual({ id: "never-read", level: "info", command: `${CLI} status never` });
    expect(steps.unreachable!.level).toBe("error");
    expect(steps["disk-full"]).toEqual({ id: "disk-full", level: "error", command: `${CLI} ssh full` });
    expect(steps.updates).toEqual({ id: "updates", level: "warn", command: `${CLI} update behind` });
    expect(steps.tailscale).toEqual({ id: "tailscale", level: "info", command: `${CLI} tailscale install outside` });
  });

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-001
  test("a tailnet address, a tailscale origin or link counts as already on Tailscale; 89% is not full", () => {
    const id = (change: Partial<NextStepMachine>) => nextStep(machine("t", { lastState: noTailscale, ...change }), { cli: CLI }).id;
    expect(id({ address: "web-1.staycloud.ts.net" })).toBe("ok");
    expect(id({ address: "100.64.0.12" })).toBe("ok");
    expect(id({ address: "100.127.255.1" })).toBe("ok");
    expect(id({ address: "100.128.0.1" })).toBe("tailscale");
    expect(id({ origins: [{ kind: "tailscale" }] })).toBe("ok");
    expect(id({ links: [{ kind: "tailscale" }] })).toBe("ok");
    expect(nextStep(machine("d", { lastState: upState({ disk: { totalKb: 100, usedKb: 89, availableKb: 11 } }) }), { cli: CLI }).id).toBe("ok");
    // A reading with no disk nor updates data never invents a step.
    expect(nextStep(machine("p", { lastState: upState({ disk: null, updates: null }) }), { cli: CLI }).id).toBe("ok");
  });
});

/* ------------------------------------------------------------- AC-002 */

let lab: MachinesLab | undefined;
let fx: ApiFixture | undefined;
let client: Client | undefined;

afterEach(async () => {
  await client?.close();
  await fx?.stop();
  lab?.restore();
  client = fx = lab = undefined;
});

async function startAll() {
  lab = new MachinesLab("sv-mt1-next-");
  fx = await startApiFixture({ edition: "server", executor: lab.executor });
  lab.install();
  lab.seed();
  // web-1 is trusted and read with three updates; web-untrusted has no identity.
  updateMachineState("web-1", upState({ updates: 3 }), "2026-12-29T10:00:00.000Z", lab.deps());
  const registrar = buildServer({ defaultEdition: "server", runCli: lab.runCli });
  client = new Client({ name: "mt1", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([registrar.server.connect(a), client.connect(b)]);
}

const stepsOf = (machines: Array<{ name: string; nextStep?: unknown }>) => Object.fromEntries(machines.map((m) => [m.name, m.nextStep]));

describe("AC-002: the same next step in the CLI, the API and the MCP", () => {
  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-002
  test("machines list --json and machines show carry nextStep with the command", async () => {
    await startAll();
    const list = await lab!.cli(["server", "machines", "list", "--json"]);
    const steps = stepsOf((list.envelope!.data as { machines: Array<{ name: string; nextStep: unknown }> }).machines);
    expect(steps["web-untrusted"]).toEqual({ id: "identity-unknown", level: "warn", command: `${CLI} trust web-untrusted` });
    expect(steps["web-1"]).toEqual({ id: "updates", level: "warn", command: `${CLI} update web-1` });
    const show = await lab!.cli(["server", "machines", "show", "web-untrusted", "--json"]);
    expect((show.envelope!.data as { machine: { nextStep: unknown } }).machine.nextStep).toEqual(steps["web-untrusted"]);
  });

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-002
  test("GET /api/v1/machines and /:name answer the same nextStep as the CLI", async () => {
    await startAll();
    const cli = stepsOf(((await lab!.cli(["server", "machines", "list", "--json"])).envelope!.data as { machines: never }).machines);
    const list = await fx!.call("GET", "/api/v1/machines");
    expect(list.status).toBe(200);
    expect(stepsOf(list.json.data.machines)).toEqual(cli);
    const one = await fx!.call("GET", "/api/v1/machines/web-untrusted");
    expect(one.json.data.machine.nextStep).toEqual(cli["web-untrusted"]);
    // The OpenAPI of the list documents the field.
    const spec = await fx!.call("GET", "/api/v1/openapi.json");
    expect(spec.text).toContain("nextStep");
  });

  // SPECSFY: SPEC-0122 US-001 FR-001 FR-002 AC-002
  test("the tool machines answers the same nextStep, and nothing carries a private key or a password", async () => {
    await startAll();
    const cli = stepsOf(((await lab!.cli(["server", "machines", "list", "--json"])).envelope!.data as { machines: never }).machines);
    const reply = (await client!.callTool({ name: "machines", arguments: { resource: "list" } })) as unknown as { structuredContent: { data: { machines: Array<{ name: string; nextStep: unknown }> } } };
    expect(stepsOf(reply.structuredContent.data.machines)).toEqual(cli);
    const shown = (await client!.callTool({ name: "machines", arguments: { resource: "show", name: "web-untrusted" } })) as unknown as { structuredContent: { data: { machine: { nextStep: unknown } } } };
    expect(shown.structuredContent.data.machine.nextStep).toEqual(cli["web-untrusted"]);
    const api = await fx!.call("GET", "/api/v1/machines");
    const text = [JSON.stringify(reply), JSON.stringify(shown), api.text, everythingStored(fx!.home, fx!.db, fx!.log())].join("\n");
    expect(leaked(text)).toBeUndefined();
    // The tool description names the field for the agents.
    const { tools } = await client!.listTools();
    expect(tools.find((t) => t.name === "machines")!.description).toContain("nextStep");
  });
});

/* ------------------------------------------------------------- AC-011 */

describe("AC-011: the paste of an ssh command", () => {
  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("understands ssh with -p, -i and -l, user@host:port, ssh:// and IPv6", () => {
    expect(parseSshPaste("ssh deploy@203.0.113.10 -p 2222")).toEqual({ ok: true, value: { user: "deploy", address: "203.0.113.10", port: 2222, keyPath: null, ignored: [] } });
    expect(parseSshPaste("ssh -i ~/.ssh/staycloud -p2200 -l ops 198.51.100.20")).toEqual({ ok: true, value: { user: "ops", address: "198.51.100.20", port: 2200, keyPath: "~/.ssh/staycloud", ignored: [] } });
    expect(parseSshPaste("deploy@203.0.113.11:2022")).toEqual({ ok: true, value: { user: "deploy", address: "203.0.113.11", port: 2022, keyPath: null, ignored: [] } });
    expect(parseSshPaste("ssh://root@[2001:db8::10]:2222")).toEqual({ ok: true, value: { user: "root", address: "2001:db8::10", port: 2222, keyPath: null, ignored: [] } });
    expect(parseSshPaste("  ssh admin@2001:db8::20  ")).toEqual({ ok: true, value: { user: "admin", address: "2001:db8::20", port: null, keyPath: null, ignored: [] } });
    expect(parseSshPaste("203.0.113.12")).toEqual({ ok: true, value: { user: null, address: "203.0.113.12", port: null, keyPath: null, ignored: [] } });
  });

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("a text with ; or a shell sign, or without an address, is refused and fills nothing", () => {
    for (const text of ["ssh deploy@203.0.113.10; rm -rf ~", "ssh deploy@203.0.113.10 && uptime", "ssh $(whoami)@203.0.113.10", "ssh `id`@203.0.113.10", "ssh deploy@203.0.113.10 | tee log", "ssh deploy@203.0.113.10 > out"]) {
      expect(parseSshPaste(text)).toEqual({ ok: false, reason: "unsafe" });
    }
    expect(parseSshPaste("")).toEqual({ ok: false, reason: "empty" });
    expect(parseSshPaste("ssh -p 2222")).toEqual({ ok: false, reason: "no-address" });
    expect(parseSshPaste("ssh deploy@")).toEqual({ ok: false, reason: "no-address" });
    // An invalid value never reaches a field.
    expect(parseSshPaste("ssh deploy@203.0.113.10 -p 70000")).toEqual({ ok: false, reason: "invalid-port" });
    expect(parseSshPaste("ssh -l -x 203.0.113.10")).toEqual({ ok: false, reason: "invalid-user" });
    expect(parseSshPaste("ssh deploy@-oProxyCommand=x")).toEqual({ ok: false, reason: "invalid-address" });
  });

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("an unknown option and a remote command are ignored and listed", () => {
    const pasted = parseSshPaste("ssh -o StrictHostKeyChecking=no -v -A deploy@203.0.113.10 -p 2222 uptime");
    expect(pasted.ok).toBe(true);
    if (!pasted.ok) return;
    expect(pasted.value).toMatchObject({ user: "deploy", address: "203.0.113.10", port: 2222 });
    expect(pasted.value.ignored).toEqual(["-o StrictHostKeyChecking=no", "-v", "-A", "uptime"]);
    // The quoted key path loses its quotes; -J is ignored with its value.
    const quoted = parseSshPaste("ssh -J bastion@198.51.100.1 -i '~/.ssh/my key' ops@203.0.113.30");
    expect(quoted).toEqual({ ok: true, value: { user: "ops", address: "203.0.113.30", port: null, keyPath: "~/.ssh/my key", ignored: ["-J bastion@198.51.100.1"] } });
  });

  // SPECSFY: SPEC-0122 US-002 FR-006 FR-007 FR-011 NFR-002 AC-011
  test("the parser is pure, runs nothing and the equivalent command is rebuilt from the fields", () => {
    const source = readFileSync(join(import.meta.dir, "../machines/ssh-paste.ts"), "utf8");
    expect(source).not.toMatch(/from\s+"node:|from\s+"bun|Bun\.spawn|child_process|\beval\(|new Function/);
    const next = readFileSync(join(import.meta.dir, "../machines/next-step.ts"), "utf8");
    expect(next).not.toMatch(/from\s+"node:|Bun\.spawn|fetch\(/);
    expect(sshCommandLine({ user: "deploy", address: "203.0.113.10", port: 2222, keyPath: null })).toBe("ssh -p 2222 deploy@203.0.113.10");
    expect(sshCommandLine({ user: "ops", address: "2001:db8::10", port: 22, keyPath: "~/.ssh/staycloud" })).toBe("ssh -i ~/.ssh/staycloud ops@2001:db8::10");
    expect(sshCommandLine({ user: "", address: "203.0.113.12", port: 22, keyPath: null })).toBe("ssh 203.0.113.12");
    expect(sshCommandLine({ user: "deploy", address: "", port: 22, keyPath: null })).toBe("");
  });
});
