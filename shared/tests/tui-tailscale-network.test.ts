/**
 * Credential and Network views of the Tailscale module of the TUI (spec
 * 0117, T029, T030 and T042): the one credential with its hidden field, the
 * entry of This machine with the credential, and the machines of the tailnet
 * with approve, key expiry, remove, the tag and the key for a new server.
 *
 * Nothing here reaches the network, a real client, the real vault or
 * `~/.setupvibe`: the local client is the fake of fake-tailscale.ts, every
 * command is answered by the fake runner of `tailscaleNetworkTuiDeps.run`,
 * the record of the entry comes from `tailscaleNetworkTuiDeps.enrollRecord`
 * and `SETUPVIBE_HOME` is a temporary folder. No `tailscale up|down|set|
 * login|logout` and no real `enroll` runs.
 */
import "../../linux/src/edition.ts";
import "../../server/src/edition.ts";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTestRenderer } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { mountTui } from "../core/tui/index";
import { resetTuiLanguage } from "../tui/i18n";
import * as parity from "../parity";
import { installFakeTailscale, prefsFixture, serveFixture } from "./fake-tailscale";

type Row = Record<string, any>;
type Runner = (args: string[], input?: string) => Promise<{ code: number; out: string }>;

const screen = (await import("../tui/tailscale.ts")) as { tailscaleTuiDeps?: { run: Runner } };
const network = (await import("../tui/tailscale-network.ts").catch(() => ({}))) as {
  tailscaleNetworkTuiDeps?: { run: Runner; enrollRecord: () => Row; pollMs: number };
  tailscaleNetworkProbe?: { holdsValue(): boolean };
  NETWORK_KEYS?: Record<string, string>;
};

const LIMIT = 60_000;
const CLIENT_ID = "kTestClient7Q";
const SECRET = "tskey-client-kTestClient7Q-S3cretValue9XYZ";
const ESC = "\u001b";

const ok = (data: unknown) => ({ code: 0, out: JSON.stringify({ ok: true, data }) });
const fail = (code: number, message: string, data?: unknown) => ({ code, out: JSON.stringify({ ok: false, error: { code, message }, ...(data ? { data } : {}) }) });

const SCOPES = [
  { name: "devices:core", status: "granted", enables: "listar e aprovar máquinas" },
  { name: "auth_keys", status: "granted", enables: "criar chaves de entrada" },
  { name: "policy_file", status: "missing", enables: "preparar a etiqueta" },
];

const DEVICES = [
  { id: "nSelf1", legacyId: "1", name: "vps-01", fqdn: "vps-01.tail1234.ts.net", hostname: "vps-01", tags: ["tag:setupvibe"], user: "", lastSeen: null, connected: true, keyExpiry: null, keyExpiryDisabled: true, updateAvailable: false, authorized: true, addresses: ["100.64.0.1"], os: "linux", clientVersion: "1.104.6", self: true },
  { id: "nWait2", legacyId: "2", name: "db-02", fqdn: "db-02.tail1234.ts.net", hostname: "db-02", tags: ["tag:setupvibe"], user: "", lastSeen: "2026-12-28T10:00:00Z", connected: false, keyExpiry: "2027-01-02T00:00:00Z", keyExpiryDisabled: false, updateAvailable: true, authorized: false, addresses: ["100.64.0.2"], os: "linux", clientVersion: "1.100.0", self: false },
  { id: "nEvil3", legacyId: "3", name: `evil${ESC}[31mred${ESC}[0m-${"x".repeat(90)}`, fqdn: "evil.tail1234.ts.net", hostname: "evil", tags: [`tag:${"long".repeat(30)}`], user: "", lastSeen: null, connected: true, keyExpiry: "2027-06-01T00:00:00Z", keyExpiryDisabled: false, updateAvailable: false, authorized: true, addresses: ["100.64.0.3"], os: "windows", clientVersion: "1.104.6", self: false },
  { id: "nNote4", legacyId: "4", name: "notebook", fqdn: "notebook.tail1234.ts.net", hostname: "notebook", tags: [], user: "ana@example.com", lastSeen: null, connected: true, keyExpiry: "2027-03-01T00:00:00Z", keyExpiryDisabled: false, updateAvailable: false, authorized: true, addresses: ["100.64.0.4"], os: "macOS", clientVersion: "1.104.6", self: false },
];

type CredState = "oauth" | "none" | "expired" | "soon";
interface Options { width?: number; height?: number; theme?: "night" | "day" | "terminal"; lang?: "en" | "pt-BR"; cred?: CredState; devices?: "ok" | "empty" | "forbidden" | "error" | "slow" }

function credential(state: CredState): Row {
  if (state === "none") return { configured: false, next: "setupvibe tailscale credential connect", page: "https://login.tailscale.com/admin/settings/trust-credentials" };
  const base = { configured: true, tailnet: "example.com", tailnetKnown: true, scopes: SCOPES, savedAt: "2026-12-20T09:00:00Z", checkedAt: "2026-12-28T09:00:00Z", confirmName: "example.com", expired: false, expiresSoon: false };
  if (state === "oauth") return { ...base, kind: "oauth", page: "https://login.tailscale.com/admin/settings/trust-credentials" };
  if (state === "soon") return { ...base, kind: "api-token", expiresAt: "2027-01-02", expiresSoon: true, page: "https://login.tailscale.com/admin/settings/keys" };
  return { ...base, kind: "api-token", expiresAt: "2026-12-01", expired: true, page: "https://login.tailscale.com/admin/settings/keys" };
}

const cleanup: Array<() => void | Promise<void>> = [];
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!();
});

async function fixture(options: Options = {}) {
  const { width = 130, height = 40, theme = "night", lang = "en" } = options;
  let cred: CredState = options.cred ?? "oauth";
  let devices = options.devices ?? "ok";
  let echoSecret = false;
  let record: Row = { available: false, reason: "No background entry is recorded on this machine." };
  let releaseSlow: (() => void) | undefined;
  const fake = installFakeTailscale({ serve: serveFixture(), prefs: prefsFixture({ OperatorUser: "ana" }) });
  const home = mkdtempSync(join(tmpdir(), "sv-tui-tsn-"));
  writeFileSync(join(home, "settings.json"), JSON.stringify({ tui: { theme } }));
  const before = [process.env[HOME_VARIABLE], process.env.SETUPVIBE_LANG];
  process.env[HOME_VARIABLE] = home;
  process.env.SETUPVIBE_LANG = lang;
  resetTuiLanguage();
  const calls: string[][] = [];
  const inputs: Array<string | undefined> = [];
  const deps = network.tailscaleNetworkTuiDeps;
  const old = deps ? { run: deps.run, enrollRecord: deps.enrollRecord, pollMs: deps.pollMs } : undefined;
  const oldManage = screen.tailscaleTuiDeps!.run;
  screen.tailscaleTuiDeps!.run = async (args) => {
    calls.push(args);
    inputs.push(undefined);
    return ok({ dryRun: true, steps: [] });
  };
  const answer: Runner = async (args, input) => {
    const a = args.join(" ");
    const dry = args.includes("--dry-run");
    if (a.startsWith("tailscale credential show")) return ok(credential(cred));
    if (a.startsWith("tailscale credential connect")) {
      if (echoSecret) return fail(3, `O Tailscale recusou a credencial ${input?.split("\n").at(-1) ?? ""}.`);
      const data = { kind: "oauth", tailnet: "example.com", tailnetKnown: true, scopes: SCOPES, devices: 4, warnings: ["policy_file faltando: preparar a etiqueta deixa de funcionar."], saved: !dry, dryRun: dry };
      if (!dry) cred = "oauth";
      return ok(data);
    }
    if (a.startsWith("tailscale credential remove")) {
      const name = args[args.indexOf("--confirm-name") + 1];
      if (name !== "example.com") return fail(2, "Para remover a credencial, digite o nome da rede: --confirm-name example.com.");
      if (dry) return ok({ dryRun: true, tailnet: "example.com", steps: [{ id: "tailscale-credential-remove", description: "Remove", commands: [] }], effect: "Revogue a credencial também no painel do Tailscale." });
      cred = "none";
      return ok({ removed: true, tailnet: "example.com" });
    }
    if (a.startsWith("tailscale devices")) {
      if (devices === "slow") await new Promise<void>((resolve) => (releaseSlow = resolve));
      if (devices === "error") return fail(5, "A API do Tailscale não respondeu em 10 s.");
      if (devices === "forbidden") return ok({ available: false, reason: "A credencial não tem a permissão devices:core.", scope: "devices:core" });
      const list = devices === "empty" ? [] : DEVICES;
      return ok({ available: true, tailnet: "example.com", devices: list, summary: { total: list.length, approved: list.filter((d) => d.authorized).length, waiting: list.filter((d) => !d.authorized).length, expiringSoon: 1 } });
    }
    if (a.startsWith("tailscale device show")) return ok({ available: true, tailnet: "example.com", device: DEVICES.find((d) => d.id === args[3]) });
    if (a.startsWith("tailscale device approve")) return dry ? ok({ dryRun: true, device: args[3], steps: [{ id: "tailscale-device-approve", description: "Approve", commands: [] }] }) : ok({ changed: true, device: args[3], authorized: true });
    if (a.startsWith("tailscale device expiry")) return dry ? ok({ dryRun: true, device: args[3], keyExpiryDisabled: args[4] === "off", warning: "db-02 não pedirá novo login: a chave dela deixa de vencer.", steps: [] }) : ok({ changed: true, device: args[3], keyExpiryDisabled: args[4] === "off" });
    if (a.startsWith("tailscale device remove")) {
      if (args[3] === "nSelf1") return fail(2, "vps-01 é esta máquina e não é removida por aqui.");
      return dry ? ok({ dryRun: true, device: args[3], effect: "db-02 sai da rede e precisa de nova entrada para voltar.", steps: [] }) : ok({ removed: true, device: args[3] });
    }
    if (a.startsWith("tailscale network prepare")) return dry ? ok({ tailnet: "example.com", tag: "tag:setupvibe", status: "absent", changed: true, diff: "+  \"tag:setupvibe\": [\"autogroup:admin\"],", snippet: "\"tagOwners\": {}", validation: { ok: true }, written: false, dryRun: true, steps: [] }) : ok({ written: true, tag: "tag:setupvibe" });
    if (a.startsWith("tailscale key create")) return dry ? ok({ dryRun: true, key: {}, expirySeconds: 3600, command: "setupvibe tailscale key create --reveal", steps: [] }) : ok({ id: "kFake", tags: [], expires: "2027-01-01" });
    if (a.startsWith("tailscale enroll")) {
      if (dry) return ok({ dryRun: true, tailnet: "example.com", tag: "tag:setupvibe", needsConfirmDisconnect: true, warning: "Esta máquina já está nesta rede, sem a etiqueta. Ao entrar com a credencial, a conexão atual cai.", explanation: "x" });
      record = { available: true, ok: true, at: new Date(Date.now() + 1000).toISOString(), keyId: "kEnroll1", state: "Running", keyDeleted: true, message: "Esta máquina entrou na rede example.com.", next: null };
      return ok({ scheduled: true, after: 5, keyId: "kEnroll1", tailnet: "example.com", tag: "tag:setupvibe", record: "/tmp/x" });
    }
    return fail(2, `unexpected ${a}`);
  };
  if (deps) {
    deps.run = async (args, input) => {
      calls.push(args);
      inputs.push(input);
      return answer(args, input);
    };
    deps.enrollRecord = () => record;
    deps.pollMs = 5;
  }
  const ui = await createTestRenderer({ width, height });
  const closed = mountTui(ui.renderer, { initialTab: "tailscale" });
  cleanup.push(async () => {
    releaseSlow?.();
    ui.renderer.destroy();
    await closed.catch(() => undefined);
    if (deps && old) Object.assign(deps, old);
    screen.tailscaleTuiDeps!.run = oldManage;
    fake.restore();
    [HOME_VARIABLE, "SETUPVIBE_LANG"].forEach((key, i) => {
      if (before[i] === undefined) delete process.env[key];
      else process.env[key] = before[i];
    });
    resetTuiLanguage();
    rmSync(home, { recursive: true, force: true });
  });
  const frames: string[] = [];
  const frame = () => {
    const f = ui.captureCharFrame();
    frames.push(f);
    return f;
  };
  const draw = async () => {
    for (let i = 0; i < 4; i++) {
      await Bun.sleep(5);
      await ui.renderOnce();
    }
  };
  const see = async (text: string | RegExp, what = String(text)) => {
    for (let i = 0; i < 200; i++) {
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
  /** Tab until the view is the active one in the tab strip. */
  const open = async (label: string) => {
    const active = new RegExp(`\\[ ?\\S* ?${label} ?\\]`);
    for (let i = 0; i < 12 && !active.test(frame()); i++) await key("TAB");
    return see(active, `the ${label} view`);
  };
  const panels = () => frame().split("\n").slice(3, height - 1).map((line) => line.trimEnd()).join("\n") + "\n";
  await see("connected", "the state of this machine");
  return {
    frame, frames, draw, see, key, type, open, panels, calls, inputs,
    inputOf: (args: string[]) => inputs[calls.findLastIndex((c) => c.join(" ") === args.join(" "))],
    bar: () => frame().split("\n").filter((line) => line.trim()).at(-1)!,
    runs: () => calls.filter((c) => !c.includes("--dry-run") && !["show", "devices"].includes(c[2]!) && c[1] !== "devices"),
    echoSecret: (on: boolean) => { echoSecret = on; },
    release: () => releaseSlow?.(),
    setDevices: (d: Options["devices"]) => { devices = d!; },
  };
}

const hasModule = () => {
  expect(network.tailscaleNetworkTuiDeps).toBeDefined();
  expect(network.tailscaleNetworkProbe).toBeDefined();
};

/** Fills the connect form with an OAuth client. */
async function fillOauth(h: Awaited<ReturnType<typeof fixture>>) {
  await h.key("C");
  await h.see("Connect the Tailscale credential");
  await h.key("TAB");
  await h.type(CLIENT_ID);
  await h.key("TAB");
  await h.type(SECRET);
  return h.see("•".repeat(8));
}

describe("AC-029 TUI: credential and this machine", () => {
  // SPECSFY: SPEC-0117 US-007 FR-013 FR-003 NFR-001 AC-029
  test("AC-029 the Credential view shows the type, the tailnet, the permissions and the expiry, and the state without a credential", async () => {
    hasModule();
    const h = await fixture();
    const view = await h.open("Credential");
    const shown = await h.see("devices:core");
    for (const text of ["OAuth client", "example.com", "auth_keys", "policy_file", "does not expire"]) expect(shown, text).toContain(text);
    expect(shown).toMatch(/✓ devices:core/);
    expect(shown).toMatch(/✗ policy_file/);
    expect(view).not.toMatch(/\{[a-z]+\}|undefined|\[object Object\]/);
    expect(h.bar()).toContain("replace");
    expect(h.bar()).toContain("remove");
    await cleanup.pop()!();

    const empty = await fixture({ cred: "none" });
    await empty.open("Credential");
    const none = await empty.see("No credential stored");
    expect(none).toContain("OAuth client");
    expect(none).not.toContain("policy_file");
    expect(empty.bar()).toContain("connect");
    expect(empty.bar()).not.toContain("remove");

    for (const [state, word] of [["expired", "Expired"], ["soon", "Expires soon"]] as const) {
      await cleanup.pop()!();
      const t = await fixture({ cred: state });
      await t.open("Credential");
      expect(await t.see(word)).toContain("API token");
    }
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 FR-003 NFR-001 AC-029
  test("AC-029 C opens the form with the hidden field: dots on the screen, the value only on the stdin of the command and gone after saving", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Credential");
    await h.see("devices:core");
    const form = await fillOauth(h);
    expect(form).not.toContain(SECRET);
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(false);
    await h.key("RETURN");
    const plan = await h.see("Press C again");
    expect(plan).not.toContain(SECRET);
    expect(plan).toContain("4 machine");
    const dry = ["tailscale", "credential", "connect", "--replace", "--dry-run", "--json"];
    expect(h.calls).toContainEqual(dry);
    expect(h.inputOf(dry)).toBe(`${CLIENT_ID}\n${SECRET}\n`);
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(true);
    await h.key("C");
    const done = await h.see("✓");
    expect(done).not.toContain(SECRET);
    const run = ["tailscale", "credential", "connect", "--replace", "--json"];
    expect(h.runs().at(-1)).toEqual(run);
    expect(h.inputOf(run)).toBe(`${CLIENT_ID}\n${SECRET}\n`);
    expect(h.calls.flat().join(" ")).not.toContain(SECRET);
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(false);
    for (const f of h.frames) expect(f).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 FR-003 NFR-001 AC-029
  test("AC-029 a failure, a cancel and leaving drop the value; the error never shows it and the empty field asks again", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Credential");
    await h.see("devices:core");
    h.echoSecret(true);
    await fillOauth(h);
    await h.key("RETURN");
    const refused = await h.see("recusou");
    expect(refused).not.toContain(SECRET);
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(false);
    // The field is empty after the failure: sending it so warns, nothing runs.
    await h.key("C");
    await h.see("Connect the Tailscale credential");
    await h.key("TAB");
    await h.type(CLIENT_ID);
    await h.key("TAB");
    const count = h.calls.length;
    await h.key("RETURN");
    await h.see("dropped after the failure");
    expect(h.calls.length).toBe(count);
    await h.key("ESCAPE");
    h.echoSecret(false);

    // Any other key cancels the plan and drops the value.
    await fillOauth(h);
    await h.key("RETURN");
    await h.see("Press C again");
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(true);
    await h.key("ESCAPE");
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(false);

    // Switching the view drops it too.
    await fillOauth(h);
    await h.key("RETURN");
    await h.see("Press C again");
    await h.key("TAB");
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(false);
    expect(h.runs().filter((r) => r[2] === "connect")).toEqual([]);
    for (const f of h.frames) expect(f).not.toContain(SECRET);
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 FR-003 NFR-001 AC-029
  test("AC-029 a command that does not start ends as a failure and drops the value, instead of running forever", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Credential");
    await h.see("devices:core");
    await fillOauth(h);
    await h.key("RETURN");
    await h.see("Press C again");
    const run = network.tailscaleNetworkTuiDeps!.run;
    network.tailscaleNetworkTuiDeps!.run = async (args, input) => {
      if (args[2] === "connect") throw new Error(`spawn failed ${input}`);
      return run(args, input);
    };
    await h.key("C");
    const failed = await h.see("✗ The command");
    expect(failed).not.toContain(SECRET);
    expect(network.tailscaleNetworkProbe!.holdsValue()).toBe(false);
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 FR-003 NFR-001 AC-029
  test("AC-029 X removes the credential only with the name of the tailnet typed", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Credential");
    await h.see("devices:core");
    await h.key("X");
    const plan = await h.see("Type example.com");
    expect(plan).toContain("Revogue");
    await h.type("wrong.com");
    await h.key("RETURN");
    await h.see("does not match");
    expect(h.runs()).toEqual([]);
    await h.key("ESCAPE");
    await h.key("X");
    await h.see("Type example.com");
    await h.type("example.com");
    await h.key("RETURN");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["tailscale", "credential", "remove", "--confirm-name", "example.com", "--json"]);
    expect(await h.see("No credential stored")).toBeTruthy();
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 FR-003 NFR-001 US-004 FR-006 FR-012 FR-014 AC-029 AC-015
  test("AC-029 e on This machine opens the entry plan with the two ways explained, warns about SSH and reads the result of the record", async () => {
    hasModule();
    const h = await fixture();
    await h.see("This machine");
    expect(h.bar()).toContain("credential");
    // The keys of This machine keep their work.
    for (const word of ["netcheck", "disconnect"]) expect(h.bar(), word).toContain(word);
    await h.key("e");
    const plan = await h.see("Press e again");
    for (const text of ["in your name", "notebook", "tag:setupvibe", "server", "SSH", "drops"]) expect(plan, text).toContain(text);
    expect(h.calls).toContainEqual(["tailscale", "enroll", "--tag", "--dry-run", "--json"]);
    await h.key("e");
    const done = await h.see("entrou na rede");
    expect(done).toContain("✓");
    expect(h.runs().at(-1)).toEqual(["tailscale", "enroll", "--tag", "--confirm-disconnect", "--yes", "--after", "5", "--json"]);
    expect(done).not.toContain("tskey");
  }, LIMIT);
});

describe("AC-030 TUI: network and keys", () => {
  // SPECSFY: SPEC-0117 US-007 FR-013 NFR-005 AC-030
  test("AC-030 the Network view lists the machines with clean, cut names, enter reads the detail and nothing is selected at first", async () => {
    hasModule();
    const h = await fixture({ width: 100, height: 30 });
    await h.open("Network");
    const list = await h.see("db-02");
    expect(list).toContain("notebook");
    expect(list).toContain("waiting");
    expect(list).not.toContain(ESC);
    expect(list).not.toContain("[31m");
    for (const line of list.split("\n")) expect([...line].length).toBeLessThanOrEqual(100);
    expect(list).toContain("Select a machine");
    await h.key("j");
    await h.key("j");
    await h.key("RETURN");
    expect(h.calls).toContainEqual(["tailscale", "device", "show", "nWait2", "--json"]);
    expect(await h.see("1.100.0")).toContain("db-02");
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 NFR-005 AC-030
  test("AC-030 A, V and t show the plan, the same key confirms, and the TUI shows progress and result", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Network");
    await h.see("db-02");
    await h.key("j");
    await h.key("j");
    await h.key("A");
    await h.see("Press A again");
    expect(h.calls).toContainEqual(["tailscale", "device", "approve", "nWait2", "--dry-run", "--json"]);
    await h.key("A");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["tailscale", "device", "approve", "nWait2", "--yes", "--json"]);
    await h.key("V");
    const expiry = await h.see("Press V again");
    expect(expiry).toContain("não pedirá novo login");
    await h.key("V");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["tailscale", "device", "expiry", "nWait2", "off", "--yes", "--json"]);
    await h.key("t");
    expect(await h.see("Press t again")).toContain("tag:setupvibe");
    await h.key("ESCAPE");
    expect(h.runs().filter((r) => r[1] === "network")).toEqual([]);
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 NFR-005 AC-030
  test("AC-030 R asks for the typed name and never removes this machine; N shows the command and never a key", async () => {
    hasModule();
    const h = await fixture();
    await h.open("Network");
    await h.see("db-02");
    await h.key("j");
    await h.key("R");
    const self = await h.see("is this machine");
    expect(self).toContain("logout");
    expect(h.calls.some((c) => c[2] === "remove")).toBe(false);
    await h.key("ESCAPE");
    await h.key("j");
    await h.key("R");
    await h.see("Type db-02");
    await h.type("db-02");
    await h.key("RETURN");
    await h.see("✓");
    expect(h.runs().at(-1)).toEqual(["tailscale", "device", "remove", "nWait2", "--confirm-name", "db-02", "--json"]);
    await h.key("N");
    const key = await h.see("key create --reveal");
    expect(key).not.toMatch(/tskey-auth-/);
    expect(h.calls.filter((c) => c[1] === "key").every((c) => c.includes("--dry-run"))).toBe(true);
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 NFR-005 AC-030
  test("AC-030 the states: loading, empty, no credential, no permission, expired credential and error", async () => {
    hasModule();
    const slow = await fixture({ devices: "slow" });
    await slow.open("Network");
    await slow.see("Reading the machines");
    slow.release();
    await slow.see("db-02");
    await cleanup.pop()!();
    for (const [opts, text] of [
      [{ devices: "empty" }, "No machine in the tailnet"],
      [{ cred: "none" }, "No credential"],
      [{ devices: "forbidden" }, "devices:core"],
      [{ cred: "expired" }, "expired"],
      [{ devices: "error" }, "não respondeu"],
    ] as const) {
      const h = await fixture(opts as Options);
      await h.open("Network");
      const shown = await h.see(text);
      expect(shown, text).not.toMatch(/\{[a-z]+\}|undefined|\[object Object\]/);
      await cleanup.pop()!();
    }
  }, LIMIT * 2);

  // SPECSFY: SPEC-0117 US-007 FR-013 NFR-005 AC-030
  test("AC-030 the keys of DEC-010 take no key of the Tailscale screen nor of the whole program, and the parity has the TUI place", async () => {
    hasModule();
    const keys = network.NETWORK_KEYS!;
    expect(keys).toEqual({ connect: "C", removeCredential: "X", enroll: "e", detail: "enter", approve: "A", expiry: "V", remove: "R", tag: "t", serverKey: "N" });
    const current = ["tab", "j", "k", "u", "n", "l", "c", "d", "o", "a", "x", "f", "space"];
    const global = ["E", "L", "T", "P", "M", "q", "?"];
    for (const k of Object.values(keys)) {
      expect(current, k).not.toContain(k);
      expect(global, k).not.toContain(k);
    }
    for (const row of (parity as Row).tailscaleNetworkSurfaces("linux") as Array<{ command: string; surfaces: Row }>) {
      expect(row.surfaces.tui.at, row.command).toMatch(/^tailscale (Credential|Network|This machine)/);
      expect(row.surfaces.tui.owner, row.command).toBeUndefined();
    }
    const h = await fixture();
    const bar = h.bar();
    for (const word of ["netcheck", "disconnect"]) expect(bar, word).toContain(word);
  }, LIMIT);

  // SPECSFY: SPEC-0117 US-007 FR-013 NFR-005 AC-030
  test("AC-030 the reference frames of both views pass in the reference sizes and the themes terminal, night and day", async () => {
    hasModule();
    using _now = spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 11, 29));
    const write = process.env.SETUPVIBE_UPDATE_TAILSCALE_FRAMES === "1";
    for (const [width, height] of [[80, 24], [100, 30], [130, 40], [200, 60]] as const) {
      for (const theme of ["night", "terminal", "day"] as const) {
        const h = await fixture({ width, height, theme });
        for (const [view, ready] of [["Credential", "devices:core"], ["Network", "db-02"]] as const) {
          await h.open(view);
          await h.see(ready);
          const panels = h.panels();
          expect(panels, `${view} ${width}x${height} ${theme}`).not.toMatch(/\{[a-z]+\}|undefined|\[object Object\]/);
          for (const line of h.frame().split("\n")) expect([...line].length).toBeLessThanOrEqual(width);
          // The characters are the same in the three themes; only the colors change.
          const file = Bun.file(new URL(`./tui-frames/tailscale-network-${view.toLowerCase()}-${width}x${height}.txt`, import.meta.url));
          if (write && theme === "night") await Bun.write(file, panels);
          expect(panels, `${view} ${width}x${height} ${theme}`).toBe(await file.text());
        }
        await cleanup.pop()!();
      }
    }
    const h = await fixture({ width: 100, height: 30 });
    await h.key("e");
    await h.see("Press e again");
    const file = Bun.file(new URL("./tui-frames/tailscale-network-enroll-100x30.txt", import.meta.url));
    if (write) await Bun.write(file, h.panels());
    expect(h.panels()).toBe(await file.text());
  }, LIMIT * 4);
});
