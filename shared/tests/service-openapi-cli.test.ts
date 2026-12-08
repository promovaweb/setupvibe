/**
 * The way to the API screen from the terminal (spec 0050, FR-007 and
 * NFR-003): `service url` names the API screen and the OpenAPI document,
 * `service openapi` prints the document of the edition without a running
 * service, the Service module of the TUI shows both addresses, and the
 * manuals, the guide and the glossary cover the command, the screen and
 * the term OpenAPI.
 */
import "../../main.ts";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createTestRenderer, type TestRendererSetup } from "@opentui/core/testing";
import { HOME_VARIABLE } from "../core/config/paths";
import { ExitCode } from "../core/app/exit-codes";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command, Context, Result } from "../core/cli/registry";
import { serviceDeps } from "../commands/service";
import { credits } from "../core/app/manifest";
import { openApiDocument } from "../service/api/openapi";
import type { ScreenContext } from "../core/tui/screen";
import { currentTheme } from "../core/tui/theme";
import { resetTuiLanguage } from "../tui/i18n";
import { serviceScreen, setServiceRunner, type ServiceRunner } from "../tui/service";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
let home: string;
const saved = { home: process.env[HOME_VARIABLE], deps: { ...serviceDeps } };

function find(id: EditionId, path: string[]): Command | undefined {
  return withEdition(id, () => {
    let c: Command | undefined = root;
    for (const name of path) c = c?.subcommands?.find((s) => s.name === name);
    return c;
  });
}

async function run(id: EditionId, path: string[], json = true) {
  const ctx: Context = { args: [], options: {}, json, path, stdout: () => {}, stderr: () => {}, interactive: false };
  const command = find(id, path);
  if (!command?.run) throw new Error(`${path.join(" ")} is not a command of ${id}`);
  const r = (await withEdition(id, () => command.run!(ctx))) as Result;
  return { code: r.code ?? ExitCode.SUCCESS, data: r.data as any, text: typeof r.text === "function" ? r.text() : r.text };
}

const iface = (address: string) => ({ address, netmask: "255.255.255.0", family: "IPv4" as const, mac: "00:00:00:00:00:01", internal: false, cidr: `${address}/24` });

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "sv-openapi-cli-"));
  process.env[HOME_VARIABLE] = join(home, ".setupvibe");
  mkdirSync(join(home, ".setupvibe"), { recursive: true });
  writeFileSync(join(home, ".setupvibe", "settings.json"), JSON.stringify({ service: { host: "0.0.0.0", port: 7373 } }));
  serviceDeps.interfaces = () => ({ eth0: [iface("10.0.0.5")] });
});

afterEach(() => {
  Object.assign(serviceDeps, saved.deps);
  if (saved.home === undefined) delete process.env[HOME_VARIABLE];
  else process.env[HOME_VARIABLE] = saved.home;
  rmSync(home, { recursive: true, force: true });
});

describe("SPEC-0050 caminho da API no terminal", () => {
  // SPECSFY: SPEC-0050 AC-015 US-004 FR-007
  test("AC-015 service url traz a tela da API e o documento, sem mudar as URLs de antes", async () => {
    const url = await run("server", ["service", "url"]);
    expect(url.data.urls.map((u: { url: string }) => u.url)).toEqual(["http://10.0.0.5:7373"]);
    expect(url.data.api).toEqual({ page: "/api-docs", document: "/api/v1/openapi.json", urls: { page: "http://10.0.0.5:7373/api-docs", document: "http://10.0.0.5:7373/api/v1/openapi.json" } });
    expect(url.text).toContain("API");
    expect(url.text).toContain("http://10.0.0.5:7373/api-docs");
    expect(url.text).toContain("OpenAPI");
    expect(url.text).toContain("http://10.0.0.5:7373/api/v1/openapi.json");
  });

  // SPECSFY: SPEC-0050 AC-016 US-004 FR-007
  test("AC-016 service openapi imprime o documento da edição sem o serviço rodando", async () => {
    const plain = await run("server", ["service", "openapi"], false);
    expect(plain.code).toBe(ExitCode.SUCCESS);
    const doc = JSON.parse(plain.text!);
    expect(doc.openapi).toBe("3.1.0");
    expect(doc.paths["/api/v1/docker/containers"]).toBeTruthy();
    expect(doc.paths["/api/v1/qemu"]).toBeUndefined();
    expect(doc).toEqual(JSON.parse(JSON.stringify(openApiDocument("server"))));
    const json = await run("omarchy", ["service", "openapi"]);
    expect(json.data.openapi).toBe("3.1.0");
    expect(json.data.paths["/api/v1/qemu"]).toBeTruthy();
  });
});

describe("SPEC-0050 linhas da API no módulo Serviço da TUI", () => {
  let dir: string;
  let setup: TestRendererSetup;
  let context: ScreenContext;
  let urls: unknown[] = [];
  const runner: ServiceRunner = async (args) => {
    const command = args.join(" ");
    if (command === "service status --json") return { unit: { installed: false }, running: { pid: 4242 }, address: { host: "0.0.0.0", port: 7373 }, addressSource: "running", setupRequired: false };
    if (command === "service url --json") return { address: { host: "0.0.0.0", port: 7373 }, addressSource: "running", urls, ...(urls.length ? { api: { page: "/api-docs", document: "/api/v1/openapi.json", urls: { page: "http://10.0.0.5:7373/api-docs", document: "http://10.0.0.5:7373/api/v1/openapi.json" } } } : {}) };
    return {};
  };
  const show = async () => {
    serviceScreen.onEnter?.(context);
    await new Promise((resolve) => setTimeout(resolve, 50));
    await setup.renderOnce();
    return setup.captureCharFrame();
  };

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "sv-tui-api-"));
    process.env.SETUPVIBE_LANG = "pt-BR";
    resetTuiLanguage();
    setServiceRunner(runner);
    setup = await createTestRenderer({ width: 140, height: 44 });
    context = { renderer: setup.renderer, theme: currentTheme(), open: () => {}, goTo: () => {}, back: () => {}, quit: () => {} };
    setup.renderer.root.add(serviceScreen.mount(context));
  });
  afterAll(() => {
    setup.renderer.destroy();
    setServiceRunner(undefined);
    rmSync(dir, { recursive: true, force: true });
    delete process.env.SETUPVIBE_LANG;
    resetTuiLanguage();
  });

  // SPECSFY: SPEC-0050 AC-017 US-004 FR-007 NFR-003
  test("AC-017 a TUI mostra as linhas API e OpenAPI, e o traço sem endereço", async () => {
    urls = [{ url: "http://10.0.0.5:7373", interface: "eth0", tailscale: false }];
    let text = await show();
    expect(text).toContain("http://10.0.0.5:7373/api-docs");
    expect(text).toContain("http://10.0.0.5:7373/api/v1/openapi.json");
    expect(text).toMatch(/OpenAPI/);
    urls = [];
    text = await show();
    expect(text).not.toContain("/api-docs");
    expect(text).toMatch(/OpenAPI\s+-/);
  });
});

describe("SPEC-0050 documentação", () => {
  // SPECSFY: SPEC-0050 AC-019 US-004 FR-007 NFR-003
  test("AC-019 manuais, guia, glossário e licença cobrem service openapi, a tela API e o OpenAPI", () => {
    const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
    for (const edition of ["remote", "server", "linux", "omarchy"]) {
      for (const file of [`${edition}/docs/cli.md`, `${edition}/docs/en/cli.md`]) expect(read(file), file).toContain("service openapi");
    }
    for (const file of ["docs/comandos.md", "docs/en/commands.md"]) expect(read(file), file).toContain("service openapi");
    const chapter = read("docs/user/12-servico-web-api-e-mcp.md");
    expect(chapter).toContain("/api-docs");
    expect(chapter).toMatch(/!\[[^\]]*\]\([^)]*api[^)]*\.(png|webp)\)/i);
    const imageMatch = /!\[[^\]]*\]\(([^)]*api[^)]*\.(?:png|webp))\)/i.exec(chapter)!;
    expect(existsSync(join(ROOT, "docs/user", imageMatch[1]!))).toBe(true);
    expect(read("docs/user/11-problemas-e-glossario.md")).toMatch(/\*\*OpenAPI\*\*/);
    // Third-party credits live in the manifest (About screen and `about` command).
    const swagger = credits.find((credit) => credit.name === "Swagger UI");
    expect(swagger?.role).toContain("swagger-ui-dist");
    expect(swagger?.role).toContain("Apache-2.0");
  });
});
