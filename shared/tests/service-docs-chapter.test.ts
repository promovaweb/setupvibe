/**
 * Chapter 12 of the user guide against the code (spec 0035).
 *
 * The guide chapter `docs/user/12-servico-web-api-e-mcp.md` documents the
 * service, the web interface, the HTTP API and the MCP over HTTP. These tests
 * read the lists from the code, never from a copy written by hand: the
 * `/api/v1` routes registered on the router of each service edition, the
 * subcommands of `service` in the command tree and the tools only the MCP
 * over HTTP has. A route, a subcommand or a tool added to the code without a
 * line in the chapter fails here. The other tests keep the reading order,
 * the screenshots, the links, the glossary and the embedded manuals in line
 * with the chapter, and refuse a real secret in the documentation.
 */
import "../../main.ts";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { withEdition, type EditionId } from "../core/app/edition";
import { root } from "../core/cli/commands";
import type { Command } from "../core/cli/registry";
import { SERVICE_EDITIONS } from "../commands/service";
import { openServiceLog } from "../service/log";
import { Router } from "../service/router";
import { startService } from "../service/server";
import { freePort, TEST_PASSWORD_PARAMS, tempHome } from "./fixtures/service-auth";

const ROOT = join(import.meta.dir, "..", "..");
const CHAPTER_PATH = join(ROOT, "docs", "user", "12-servico-web-api-e-mcp.md");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const chapter = () => readFileSync(CHAPTER_PATH, "utf8");

/** One registered route as the chapter writes it: a WebSocket is a GET upgrade. */
interface DocRoute {
  method: string;
  path: string;
}

/** `/api/v1` routes of every service edition, keyed by `METHOD path`. */
const routesByEdition = new Map<EditionId, DocRoute[]>();

beforeAll(async () => {
  for (const edition of SERVICE_EDITIONS) {
    const home = tempHome("sv-docs-");
    const router = new Router();
    const handle = await startService({
      host: "127.0.0.1",
      port: freePort(),
      router,
      handleSignals: false,
      collector: false,
      log: openServiceLog({ stdout: false }),
      auth: { passwordParams: TEST_PASSWORD_PARAMS, announce: () => {} },
      api: { edition },
    } as Parameters<typeof startService>[0]);
    routesByEdition.set(
      edition,
      router
        .routes()
        .filter((r) => r.path.startsWith("/api/v1/"))
        .map((r) => ({ method: r.method === "WS" ? "GET" : r.method, path: r.path })),
    );
    await handle.stop();
    home.restore();
  }
}, 60_000);

afterAll(() => routesByEdition.clear());

/**
 * Routes absent from a chapter text: each one must appear as
 * `` `METHOD /api/v1/path` `` in it.
 */
export function missingRoutes(text: string, routes: readonly DocRoute[]): string[] {
  return routes.map((r) => `${r.method} ${r.path}`).filter((line) => !text.includes(`\`${line}\``));
}

/** `service` subcommand paths of an edition, nested ones included, such as `api-key create`. */
function serviceSubcommands(edition: EditionId): string[] {
  return withEdition(edition, () => {
    const service = root.subcommands?.find((c) => c.name === "service");
    const out: string[] = [];
    const walk = (command: Command, prefix: string[]) => {
      for (const sub of command.subcommands ?? []) {
        const path = [...prefix, sub.name];
        out.push(path.join(" "));
        walk(sub, path);
      }
    };
    if (service) walk(service, []);
    return out;
  });
}

/** Subcommands absent from a text: each one must appear as `service <path>`. */
export function missingSubcommands(text: string, paths: readonly string[]): string[] {
  return paths.filter((path) => !text.includes(`service ${path}`));
}

/** Width and height read from the IHDR chunk of a PNG file. */
function pngSize(path: string): { png: boolean; width: number; height: number } {
  const bytes = readFileSync(path);
  const png = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return { png, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/** Images of a Markdown text: alt text and path. */
function images(text: string): Array<{ alt: string; src: string }> {
  return [...text.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)].map((m) => ({ alt: m[1]!, src: m[2]! }));
}

/** Files of the guide and of the embedded manuals touched by spec 0035. */
const TOUCHED_DOCS = [
  "docs/user/12-servico-web-api-e-mcp.md",
  "docs/user/00-visao-geral.md",
  "docs/user/07-servidor-e-seguranca.md",
  "docs/user/08-agentes-e-mcp.md",
  "docs/user/11-problemas-e-glossario.md",
  "docs/user/README.md",
  "README.md",
];

const MANUAL_EDITIONS = ["linux", "server", "omarchy", "remote"] as const;
const manual = (edition: string, file: string, lang: "pt" | "en") => read(`${edition}/docs/${lang === "en" ? "en/" : ""}${file}`);

describe("capítulo 12 contra o código", () => {
  // SPECSFY: SPEC-0035 AC-001 US-002 FR-001 FR-005 NFR-003
  test("AC-001 toda rota /api/v1 registrada nas edições com serviço aparece no capítulo", () => {
    const text = chapter();
    const all = new Map<string, DocRoute>();
    for (const [edition, routes] of routesByEdition) {
      expect(routes.length, edition).toBeGreaterThan(30);
      for (const r of routes) all.set(`${r.method} ${r.path}`, r);
    }
    expect(all.has("GET /api/v1/qemu")).toBe(true);
    expect(missingRoutes(text, [...all.values()])).toEqual([]);
  });

  // SPECSFY: SPEC-0035 AC-002 US-001 FR-001 FR-005
  test("AC-002 todo subcommand de service das quatro edições aparece no capítulo", () => {
    const text = chapter();
    expect(SERVICE_EDITIONS).toEqual(expect.arrayContaining(["remote", "linux", "omarchy", "server"]));
    for (const edition of SERVICE_EDITIONS) {
      const paths = serviceSubcommands(edition);
      expect(paths, edition).toEqual(expect.arrayContaining(["run", "install", "uninstall", "status", "url", "reset-pin", "mcp-url", "api-key", "api-key create", "api-key revoke", "settings"]));
      expect(missingSubcommands(text, paths), edition).toEqual([]);
    }
  });

  // SPECSFY: SPEC-0035 AC-009 US-002 FR-001 FR-004
  test("AC-009 as tools que só o MCP por HTTP tem aparecem no capítulo e no mcp.md das quatro edições", () => {
    const source = readFileSync(join(ROOT, "shared", "service", "mcp-http", "tools.ts"), "utf8");
    const header = source.slice(0, source.indexOf("*/"));
    const tools = [...header.matchAll(/^ \* \| `([a-z_]+)` \|/gm)].map((m) => m[1]!);
    expect(tools).toEqual(expect.arrayContaining(["stats_live", "stats_history", "disks", "directories", "docker_info", "docker_images"]));
    expect(tools.length).toBe(10);
    const text = chapter();
    for (const tool of tools) expect(text, tool).toContain(`\`${tool}\``);
    for (const edition of MANUAL_EDITIONS) {
      for (const lang of ["pt", "en"] as const) {
        const doc = manual(edition, "mcp.md", lang);
        for (const tool of tools) expect(doc, `${edition} ${lang} ${tool}`).toContain(`\`${tool}\``);
      }
    }
  });

  // SPECSFY: SPEC-0035 AC-008 US-003 FR-005 NFR-003
  test("AC-008 o detector acusa rota e subcommand que faltam no texto", () => {
    const routes = routesByEdition.get("linux")!;
    const text = chapter();
    const withoutStats = text.split("`GET /api/v1/stats/history`").join("");
    expect(missingRoutes(withoutStats, routes)).toEqual(["GET /api/v1/stats/history"]);
    expect(missingRoutes("", routes).length).toBe(routes.length);
    expect(missingSubcommands("service run e service url", ["run", "url", "reset-pin"])).toEqual(["reset-pin"]);
  });
});

describe("capítulo 12 no guia", () => {
  // SPECSFY: SPEC-0035 AC-003 US-001 FR-001 FR-003
  test("AC-003 o capítulo vem logo depois do 08 e segue a ordem de seções do brief", () => {
    const order = read("docs/user/reading-order.txt").trim().split("\n");
    const at = order.indexOf("docs/user/12-servico-web-api-e-mcp.md");
    expect(at).toBe(order.indexOf("docs/user/08-agentes-e-mcp.md") + 1);
    for (const file of order) expect(existsSync(join(ROOT, file)), file).toBe(true);
    const headings = [...chapter().matchAll(/^## (.+)$/gm)].map((m) => m[1]!);
    expect(headings).toEqual(["Quando usar o serviço", "Subir e instalar o serviço", "Primeira execução", "Entrar, trocar o PIN e recuperar o acesso", "A interface web", "A API HTTP", "MCP por HTTP", "Segurança", "Problemas comuns", "Próximo passo"]);
  });

  // SPECSFY: SPEC-0035 AC-004 US-001 FR-002 NFR-002
  test("AC-004 as capturas citadas existem em docs/images/web com texto alternativo, as seis telas do brief", () => {
    const shots = images(chapter());
    const names = shots.map((s) => s.src.replace("../images/web/", ""));
    expect(names).toEqual(expect.arrayContaining(["primeira-execucao.png", "entrada.png", "dashboard.png", "inventario.png", "inventario-drawer.png", "configuracoes.png"]));
    for (const shot of shots) {
      expect(shot.src.startsWith("../images/web/"), shot.src).toBe(true);
      expect(existsSync(join(ROOT, "docs", "user", shot.src)), shot.src).toBe(true);
      expect(shot.alt.trim().length, shot.src).toBeGreaterThan(15);
    }
  });

  // SPECSFY: SPEC-0035 AC-010 FR-002 NFR-002
  test("AC-010 cada captura é PNG em 1366 × 768", () => {
    for (const shot of images(chapter())) {
      const size = pngSize(join(ROOT, "docs", "user", shot.src));
      expect(size, shot.src).toEqual({ png: true, width: 1366, height: 768 });
    }
  });

  // SPECSFY: SPEC-0035 AC-005 US-001 US-003 FR-002 FR-003
  test("AC-005 os capítulos 00, 07, 08 e 11, a abertura do guia e o README da raiz levam ao capítulo", () => {
    for (const file of ["docs/user/00-visao-geral.md", "docs/user/07-servidor-e-seguranca.md", "docs/user/08-agentes-e-mcp.md", "docs/user/11-problemas-e-glossario.md", "docs/user/README.md"]) {
      expect(read(file), file).toContain("(12-servico-web-api-e-mcp.md");
    }
    const readme = read("README.md");
    expect(readme).toContain("(docs/user/12-servico-web-api-e-mcp.md)");
    const shot = images(readme).find((i) => i.src.startsWith("docs/images/web/"));
    expect(shot, "captura da web no README").toBeTruthy();
    expect(existsSync(join(ROOT, shot!.src))).toBe(true);
  });

  // SPECSFY: SPEC-0035 AC-011 US-001 FR-003 NFR-001
  test("AC-011 o glossário do capítulo 11 define serviço, PIN, código de configuração, chave da API e hash do MCP", () => {
    const glossary = read("docs/user/11-problemas-e-glossario.md").split("## Glossário")[1] ?? "";
    for (const term of ["serviço", "código de configuração", "PIN", "chave da API", "hash do MCP"]) {
      expect(glossary, term).toMatch(new RegExp(`^\\| ${term} \\| .+ \\|$`, "m"));
    }
    expect(read("docs/user/08-agentes-e-mcp.md")).toMatch(/\[Serviço, web, API e MCP por HTTP\]\(12-servico-web-api-e-mcp\.md\) leva/);
  });
});

describe("escrita e segredos", () => {
  // SPECSFY: SPEC-0035 AC-006 US-002 NFR-001 NFR-002
  test("AC-006 sem travessão, sem hotsite e sem chave, hash, código ou endereço real nos textos alterados", () => {
    for (const file of TOUCHED_DOCS) {
      const text = read(file);
      expect(text.includes("—"), `${file}: travessão`).toBe(false);
      expect(/hotsite/i.test(text), `${file}: hotsite`).toBe(false);
      expect(text, `${file}: chave`).not.toMatch(/svk_[A-Za-z0-9_-]{43}/);
      expect(text, `${file}: hash`).not.toMatch(/\/mcp\/[A-Za-z0-9_-]{40,}/);
      expect(text, `${file}: código`).not.toMatch(/\b[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}\b/);
      expect(text, `${file}: IP do Tailscale`).not.toMatch(/\b100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/);
    }
  });

  // SPECSFY: SPEC-0035 AC-007 US-003 FR-004 NFR-003
  test("AC-007 a doc embutida do grupo service lista os nove subcommands e o mcp.md descreve o MCP por HTTP", () => {
    const names = serviceSubcommands("linux").filter((p) => !p.includes(" "));
    const syntax = `{{bin}} service <${names.join("|")}> [options]`;
    for (const edition of MANUAL_EDITIONS) {
      for (const lang of ["pt", "en"] as const) {
        expect(manual(edition, "cli.md", lang), `${edition} ${lang} cli`).toContain(syntax);
        const mcp = manual(edition, "mcp.md", lang);
        expect(mcp, `${edition} ${lang} mcp`).toContain("POST /mcp/<hash>");
        expect(mcp, `${edition} ${lang} mcp`).toContain("service mcp-url --rotate");
      }
    }
  });

  // SPECSFY: SPEC-0035 AC-012 US-003 FR-004 NFR-001
  test("AC-012 a tecla p do módulo Serviço fala do PIN, não da senha, nos tui.md das quatro edições", () => {
    for (const edition of MANUAL_EDITIONS) {
      const pt = manual(edition, "tui.md", "pt");
      const en = manual(edition, "tui.md", "en");
      expect(pt, edition).toMatch(/\| Serviço \| `p` \| troca o PIN de 6 dígitos/);
      expect(pt, edition).not.toContain("troca a senha da conta");
      expect(en, edition).toMatch(/\| Service \| `p` \| changes the 6-digit PIN/);
      expect(en, edition).not.toContain("changes the password of the account");
    }
  });
});
