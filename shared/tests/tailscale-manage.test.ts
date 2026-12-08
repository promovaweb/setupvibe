/**
 * Tailscale as a manager (spec 0049): Serve, Funnel, the node settings and
 * the session through the `tailscale` commands. Every case runs the
 * commands in this process against the fake client of fake-tailscale.ts at
 * the front of PATH; the real tailscale of the machine is never called.
 */
import "../../main.ts";
import { afterEach, describe, expect, test } from "bun:test";
import { userInfo } from "node:os";
import { edition as editionOf, withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Options } from "../core/cli/registry";
import { HOST, installFakeTailscale, prefsFixture, serveFixture, statusFixture, type FakeTailscale } from "./fake-tailscale";

// Loaded at run time so a missing module fails an assertion, not the import.
const manage = (await import("../tailscale/manage.ts").catch(() => ({}))) as {
  redactSecrets?: (text: string) => string;
  tailscaleDeps?: Record<string, any>;
};
const login = (await import("../commands/remote-tailscale.ts")) as { tailscaleLoginDeps: { elevate: (argv: string[]) => string[]; input: (argv: string[]) => string | undefined } };

const ME = userInfo().username;
let fake: FakeTailscale | undefined;
const savedDeps = { ...(manage.tailscaleDeps ?? {}) };
const savedElevate = login.tailscaleLoginDeps.elevate;
afterEach(() => {
  fake?.restore();
  fake = undefined;
  if (manage.tailscaleDeps) Object.assign(manage.tailscaleDeps, savedDeps);
  login.tailscaleLoginDeps.elevate = savedElevate;
});

function client(initial: Record<string, unknown> = {}) {
  fake = installFakeTailscale(initial);
  return fake;
}

/** The command at a path of the tailscale tree of an edition. */
function find(path: string[], id: EditionId = "server"): Command | undefined {
  return withEdition(id, () => {
    let node: Command | undefined = root.subcommands?.find((c) => c.name === "tailscale");
    for (const name of path) node = node?.subcommands?.find((c) => c.name === name);
    return node;
  });
}

interface Outcome { code: number; data: any; text: string; message: string }

/** Runs a command and turns a thrown AppError into its exit code. */
async function run(path: string[], options: Options = {}, id: EditionId = "server", interactive = false): Promise<Outcome> {
  const command = find(path, id);
  if (!command?.run) return { code: -1, data: undefined, text: "", message: `missing command tailscale ${path.join(" ")}` };
  const ctx: Context = { path: ["tailscale", ...path], args: [], json: true, interactive, stdout() {}, stderr() {}, options };
  try {
    const r = await withEdition(id, async () => command.run!(ctx));
    const text = typeof r.text === "function" ? r.text() : String(r.text ?? "");
    return { code: r.code ?? 0, data: r.data, text, message: text };
  } catch (error) {
    const e = error as { code?: number; message?: string };
    return { code: e.code ?? 1, data: undefined, text: "", message: String(e.message ?? error) };
  }
}

const operator = (user = ME) => prefsFixture({ OperatorUser: user });

describe("Serve", () => {
  // SPECSFY: SPEC-0049 AC-001 US-001 FR-001
  test("AC-001 a lista de serviços do Serve sai estruturada", async () => {
    client({ serve: serveFixture() });
    const r = await run(["serve", "list"]);
    expect(r.code).toBe(0);
    const services = r.data?.services as Array<Record<string, unknown>>;
    expect(Array.isArray(services)).toBe(true);
    const by = (port: number, path = "/") => services.find((s) => s.port === port && s.path === path && !s.service);
    expect(by(443, "/")).toMatchObject({ host: HOST, scheme: "https", target: "http://127.0.0.1:7373", funnel: false, url: `https://${HOST}` });
    expect(by(443, "/app")).toMatchObject({ url: `https://${HOST}/app`, target: "http://127.0.0.1:3000" });
    expect(by(80)).toMatchObject({ scheme: "http", url: `http://${HOST}` });
    expect(services.find((s) => s.port === 5432)).toMatchObject({ scheme: "tcp", target: "127.0.0.1:5432", url: `tcp://${HOST}:5432` });
    expect(by(8443)).toMatchObject({ funnel: true, url: `https://${HOST}:8443` });
    expect(services.find((s) => s.service === "grafana")).toMatchObject({ target: "http://127.0.0.1:3001" });
    expect(r.data.routes.length).toBeGreaterThan(0);
  });

  // SPECSFY: SPEC-0049 AC-002 US-001 FR-002 FR-007
  test("AC-002 publicar um serviço começa por um plano com a linha do tailscale e o sudo", async () => {
    const c = client({ serve: serveFixture(), prefs: operator("someone-else") });
    const r = await run(["serve", "add"], { port: "3000", path: "/app", listen: "8443", "dry-run": true });
    expect(r.code).toBe(0);
    const lines = (r.data?.steps ?? []).flatMap((s: { commands?: string[] }) => s.commands ?? []);
    expect(lines).toContain("tailscale serve --bg --https=8443 --set-path=/app http://127.0.0.1:3000");
    expect(r.data.sudoRequired).toBe(process.getuid?.() !== 0);
    expect(c.writes()).toEqual([]);
  });

  // SPECSFY: SPEC-0049 AC-003 US-001 FR-002 NFR-002
  test("AC-003 publicar de verdade chama o tailscale e confere o estado lido depois", async () => {
    const c = client({ serve: {}, prefs: operator() });
    const r = await run(["serve", "add"], { port: "3000", path: "/app" });
    expect(r.message).not.toContain("missing command");
    expect(c.writes()).toEqual([["serve", "--bg", "--https=443", "--set-path=/app", "http://127.0.0.1:3000"]]);
    expect(r.code).toBe(0);
    expect(r.data.url).toBe(`https://${HOST}/app`);
    c.set({ serve: {}, noop: true });
    const diverged = await run(["serve", "add"], { port: "3001", path: "/other" });
    expect(diverged.code).toBe(3);
    expect(diverged.message.toLowerCase()).toContain("diverge");
  });

  // SPECSFY: SPEC-0049 AC-004 US-001 FR-002
  test("AC-004 publicar recusa conflito, Funnel ativo, desconexão e entrada inválida", async () => {
    const c = client({ serve: serveFixture(), prefs: operator() });
    expect(find(["serve", "add"])?.options?.some((o) => o.name === "--tcp")).toBe(true);
    const conflict = await run(["serve", "add"], { port: "3000", path: "/" });
    expect(conflict.code).toBe(3);
    expect(conflict.message).toContain("outro destino");
    const funnel = await run(["serve", "add"], { port: "3000", path: "/new", listen: "8443" });
    expect(funnel.code).toBe(3);
    expect(funnel.message).toContain("Funnel");
    expect((await run(["serve", "add"], { port: "70000" })).code).toBe(2);
    expect((await run(["serve", "add"], { port: "5433", tcp: true, path: "/x", listen: "5433" })).code).toBe(2);
    expect((await run(["serve", "add"], { port: "5433", tcp: true })).code).toBe(2);
    c.set({ status: statusFixture({ BackendState: "Stopped" }) });
    const stopped = await run(["serve", "add"], { port: "3000", path: "/z" });
    expect(stopped.code).toBe(3);
    expect(stopped.message).toContain("Conecte");
    expect(c.writes()).toEqual([]);
  });

  // SPECSFY: SPEC-0049 AC-005 US-001 FR-002
  test("AC-005 remover um serviço desliga só o destino indicado", async () => {
    const serve = serveFixture();
    (serve.Web[`${HOST}:8443`] as any).Handlers["/app"] = { Proxy: "http://127.0.0.1:3002" };
    const c = client({ serve, prefs: operator() });
    const r = await run(["serve", "remove"], { path: "/app", listen: "8443" });
    expect(r.code).toBe(0);
    expect(c.writes()).toEqual([["serve", "--bg", "--https=8443", "--set-path=/app", "off"]]);
    expect(c.state().serve.Web[`${HOST}:443`].Handlers["/"]).toBeDefined();
    const missing = await run(["serve", "remove"], { path: "/nothing" });
    expect(missing.code).toBe(0);
    expect(missing.data.enabled).toBe(false);
    expect(c.writes().length).toBe(1);
  });
});

describe("Funnel", () => {
  // SPECSFY: SPEC-0049 AC-006 US-002 FR-001 FR-003
  test("AC-006 a lista do Funnel diz se a tailnet permite e quais endereços estão abertos", async () => {
    const c = client({ serve: serveFixture(), status: statusFixture({}, false) });
    const r = await run(["funnel", "list"]);
    expect(r.code).toBe(0);
    expect(r.data.available).toBe(false);
    expect(r.data.ports).toEqual([443, 8443, 10000]);
    expect(r.data.listeners.find((l: { port: number }) => l.port === 8443)).toMatchObject({ enabled: true, url: `https://${HOST}:8443`, paths: ["/"] });
    expect(r.data.listeners.find((l: { port: number }) => l.port === 443)).toMatchObject({ enabled: false, paths: ["/", "/app"] });
    c.set({ status: statusFixture({}, true) });
    expect((await run(["funnel", "list"])).data.available).toBe(true);
  });

  // SPECSFY: SPEC-0049 AC-007 US-002 FR-003 NFR-001
  test("AC-007 ligar o Funnel exige confirmação pública, porta aceita e Funnel habilitado", async () => {
    const c = client({ serve: { TCP: { "443": { HTTPS: true } }, Web: { [`${HOST}:443`]: { Handlers: { "/": { Proxy: "http://127.0.0.1:3000" } } } } }, prefs: operator() });
    const unconfirmed = await run(["funnel", "on"], { listen: "443" });
    expect(unconfirmed.code).toBe(2);
    expect(unconfirmed.message).toContain(`https://${HOST}`);
    expect(unconfirmed.message).toContain("443");
    const port = await run(["funnel", "on"], { listen: "8080", "confirm-public": true });
    expect(port.code).toBe(2);
    expect(port.message).toContain("443, 8443");
    expect((await run(["funnel", "on"], { listen: "10000", "confirm-public": true })).code).toBe(3);
    c.set({ status: statusFixture({}, false) });
    const disabled = await run(["funnel", "on"], { listen: "443", "confirm-public": true });
    expect(disabled.code).toBe(3);
    expect(disabled.message).toContain("funnel");
    expect(c.writes()).toEqual([]);
  });

  // SPECSFY: SPEC-0049 AC-008 US-002 FR-003 NFR-002
  test("AC-008 ligar e desligar o Funnel muda só a exposição pública do endereço", async () => {
    const hp = `${HOST}:443`;
    const c = client({ serve: { TCP: { "443": { HTTPS: true } }, Web: { [hp]: { Handlers: { "/": { Proxy: "http://127.0.0.1:3000" } } } } }, prefs: operator() });
    const plan = await run(["funnel", "on"], { listen: "443", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.public).toBe(true);
    expect(plan.data.effect).toContain(`https://${HOST}`);
    expect(c.writes()).toEqual([]);
    const on = await run(["funnel", "on"], { listen: "443", "confirm-public": true });
    expect(on.code).toBe(0);
    expect(c.writes()).toEqual([["funnel", "--bg", "--https=443", "--set-path=/", "http://127.0.0.1:3000"]]);
    expect(c.state().serve.AllowFunnel[hp]).toBe(true);
    const off = await run(["funnel", "off"], { listen: "443" });
    expect(off.code).toBe(0);
    expect(c.writes()[1]).toEqual(["serve", "--bg", "--https=443", "--set-path=/", "http://127.0.0.1:3000"]);
    expect(c.state().serve.AllowFunnel?.[hp]).not.toBe(true);
    expect(c.state().serve.Web[hp].Handlers["/"].Proxy).toBe("http://127.0.0.1:3000");
  });
});

describe("node settings", () => {
  // SPECSFY: SPEC-0049 AC-009 US-003 FR-004 FR-008
  test("AC-009 as configurações do nó saem sem segredo", async () => {
    client({ prefs: prefsFixture({ AdvertiseRoutes: ["0.0.0.0/0", "::/0", "10.0.0.0/24"], RouteAll: true }) });
    const r = await run(["prefs"]);
    expect(r.code).toBe(0);
    expect(Object.keys(r.data.settings).sort()).toEqual(["acceptDns", "acceptRoutes", "advertiseExitNode", "advertiseRoutes", "autoUpdate", "exitNode", "exitNodeAllowLan", "hostname", "shieldsUp", "ssh"]);
    expect(r.data.settings).toMatchObject({ acceptRoutes: true, acceptDns: true, advertiseExitNode: true, advertiseRoutes: ["10.0.0.0/24"], ssh: false, autoUpdate: false });
    const text = JSON.stringify(r.data);
    for (const secret of ["privkey", "nlpriv", "Config", "NodeID", "nFAKE0049"]) expect(text).not.toContain(secret);
  });

  // SPECSFY: SPEC-0049 AC-010 US-003 FR-005 NFR-001
  test("AC-010 mudar configurações mostra antes e depois e trava os itens sensíveis", async () => {
    const c = client({ prefs: operator() });
    const plan = await run(["set"], { "accept-routes": "on", "dry-run": true });
    expect(plan.code).toBe(0);
    expect(plan.data.changes).toEqual([{ key: "acceptRoutes", option: "--accept-routes", from: "off", to: "on", sensitive: false }]);
    expect(plan.data.steps.flatMap((s: { commands?: string[] }) => s.commands ?? [])).toContain("tailscale set --accept-routes=true");
    const exit = await run(["set"], { "exit-node": "relay-01" });
    expect(exit.code).toBe(2);
    expect(exit.message).toContain("internet");
    expect((await run(["set"], {})).code).toBe(2);
    expect(c.writes()).toEqual([]);
  });

  // SPECSFY: SPEC-0049 AC-011 US-003 FR-005 FR-007 NFR-002
  test("AC-011 aplicar configurações chama tailscale set com as opções pedidas", async () => {
    const c = client({ prefs: operator() });
    const r = await run(["set"], { hostname: "vps-02", ssh: "on", "advertise-routes": "10.0.0.0/24" });
    expect(r.code).toBe(0);
    expect(c.writes()[0]).toEqual(["set", "--advertise-exit-node=false", "--ssh=true", "--hostname=vps-02", "--advertise-routes=10.0.0.0/24"]);
    const shields = await run(["set"], { "shields-up": "on", "confirm-sensitive": true });
    expect(shields.code).toBe(0);
    expect(c.writes()[1]).toEqual(["set", "--shields-up=true"]);
    const ssh = await run(["set"], { ssh: "off", "confirm-sensitive": true });
    expect(c.writes()[2]).toEqual(["set", "--ssh=false", "--accept-risk=lose-ssh"]);
    expect(ssh.code).toBe(0);
    expect((await run(["set"], { hostname: "bad name" })).code).toBe(2);
    expect(c.writes().length).toBe(3);
  });
});

describe("session", () => {
  // SPECSFY: SPEC-0049 AC-012 US-004 FR-006 NFR-004
  test("AC-012 conectar, desconectar e sair avisam da queda e podem ser agendados", async () => {
    const c = client({ prefs: operator() });
    expect(manage.tailscaleDeps).toBeDefined();
    const detached: string[][] = [];
    manage.tailscaleDeps!.detach = (argv: string[]) => {
      detached.push(argv);
    };
    const refused = await run(["down"], {});
    expect(refused.code).toBe(2);
    expect(refused.message).toContain("tailnet");
    const scheduled = await run(["down"], { "confirm-disconnect": true, after: "5" });
    expect(scheduled.code).toBe(0);
    expect(scheduled.data.scheduled).toBe(true);
    expect(detached.length).toBe(1);
    expect(detached[0]!.join(" ")).toContain("down");
    expect(c.writes()).toEqual([]);
    expect((await run(["logout"], { "confirm-disconnect": true })).code).toBe(0);
    expect(c.writes()).toEqual([["logout"]]);
    expect((await run(["up"], {})).code).toBe(0);
    expect(c.writes()[1]).toEqual(["up"]);
  });

  // SPECSFY: SPEC-0049 AC-013 US-004 FR-006 FR-013
  test("AC-013 entrar pela URL e o command tailscale existem nas quatro edições com serviço", async () => {
    for (const id of ["remote", "server", "linux", "omarchy"] as EditionId[]) {
      const names = (find([], id)?.subcommands ?? []).map((c) => c.name);
      for (const name of ["serve", "funnel", "prefs", "set", "up", "down", "logout", "login"]) expect(names, `${id} ${name}`).toContain(name);
      expect(editionOf(id).capabilities).toContain("tailscale-serve");
    }
    for (const id of ["macos", "windows", "wsl"] as EditionId[]) expect(find([], id), id).toBeUndefined();
    client({ status: statusFixture({ BackendState: "NeedsLogin" }), authUrl: "https://login.tailscale.com/a/fake0049" });
    login.tailscaleLoginDeps.elevate = (argv) => argv;
    const r = await run(["login"], { "url-only": true }, "linux");
    expect(r.code).toBe(0);
    expect(r.data.auth_url).toBe("https://login.tailscale.com/a/fake0049");
  });
});

describe("permission and secrets", () => {
  // SPECSFY: SPEC-0049 AC-014 US-001 FR-007
  test("AC-014 sem permissão no tailscaled a escrita tenta o sudo e sai com 13 sem terminal", async () => {
    const c = client({ serve: {}, prefs: operator("someone-else"), deny: true });
    expect(manage.tailscaleDeps).toBeDefined();
    manage.tailscaleDeps!.ensureSudo = () => "sudo asks for a password and there is no terminal to type it.";
    const blocked = await run(["serve", "add"], { port: "3000", path: "/app" });
    expect(blocked.code).toBe(13);
    expect(blocked.message).toContain("--operator");
    const elevated: boolean[] = [];
    const exec = savedDeps.exec as (cmd: any) => Promise<any>;
    manage.tailscaleDeps!.ensureSudo = () => undefined;
    manage.tailscaleDeps!.exec = (cmd: any) => {
      elevated.push(Boolean(cmd.sudo));
      return exec({ ...cmd, sudo: false, env: { ...(cmd.env ?? {}), ...(cmd.sudo ? { FAKE_TS_ROOT: "1" } : {}) } });
    };
    const ok = await run(["serve", "add"], { port: "3000", path: "/app" });
    expect(ok.code).toBe(0);
    expect(elevated).toContain(true);
    expect(c.state().serve.Web[`${HOST}:443`].Handlers["/app"]).toBeDefined();
  });

  // SPECSFY: SPEC-0049 AC-015 FR-008 NFR-001
  test("AC-015 chave de autenticação e chaves privadas nunca aparecem", async () => {
    expect(typeof manage.redactSecrets).toBe("function");
    expect(manage.redactSecrets!("a tskey-auth-abc123-XYZ b privkey:abcd c nlpriv:ff d nodekey:12")).toBe("a tskey-•••• b privkey:•••• c nlpriv:•••• d nodekey:••••");
    client({ prefs: operator(), fail: "invalid key tskey-auth-abc123-XYZ for privkey:abcd" });
    const r = await run(["set"], { "accept-dns": "off" });
    expect(r.code).toBe(3);
    expect(r.message).not.toContain("abc123");
    expect(r.message).not.toContain("privkey:abcd");
    expect(r.message).toContain("tskey-••••");
    const plan = await run(["set"], { "accept-dns": "off", "dry-run": true });
    expect(JSON.stringify(plan.data)).not.toContain("tskey-");
  });
});
