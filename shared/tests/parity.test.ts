/**
 * Parity between the TUI and the web (spec 0034, FR-016 and NFR-005):
 * `shared/parity.ts` holds the parity table of section 10 as data. Every
 * module of `availableScreens()` of the four editions with the service has a
 * row with its web module, every row points at a screen the edition has,
 * every action points at a command of the registry of that edition, and
 * `webCommandAllowed` accepts only the commands of the table (the closed
 * list the operations route of spec 0031 checks).
 */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { withEdition, type EditionId } from "../core/app/edition";
import { commandShape } from "../core/cli/lookup";
import { availableScreens } from "../core/tui/screens/index";

interface Action {
  label: string;
  command?: string[];
  route?: string;
  changes: boolean;
  editions?: EditionId[];
}
interface Row {
  tui: string;
  kind: "module" | "global";
  web: string;
  editions: EditionId[];
  data: string[];
  actions: Action[];
  owner?: string;
}
// Loaded at run time so a missing module or export fails an assertion, not the import.
const api = (await import("../parity.ts").catch(() => ({}))) as unknown as {
  PARITY_EDITIONS?: readonly EditionId[];
  parityRows?: (edition: EditionId) => Row[];
  webCommandAllowed?: (edition: EditionId, argv: readonly string[]) => boolean;
};

const EDITIONS: EditionId[] = ["remote", "server", "linux", "omarchy"];

/** Problems of an edition, worded like the failure the maintainer sees. */
function problems(edition: EditionId, rows: Row[]): string[] {
  const out: string[] = [];
  const screens = withEdition(edition, () => availableScreens().map((s) => s.id));
  const modules = rows.filter((r) => r.kind === "module");
  for (const id of screens) if (!modules.some((r) => r.tui === id)) out.push(`${id}: tela da TUI sem módulo web na edição ${edition}`);
  for (const row of modules) if (!row.owner && !screens.includes(row.tui)) out.push(`${row.web}: módulo web sem tela da TUI na edição ${edition}`);
  for (const row of rows) {
    for (const action of row.actions) {
      if (!action.command) continue;
      if (action.editions && !action.editions.includes(edition)) continue;
      if (!commandShape(edition, action.command)) out.push(`${row.tui} › ${action.label}: command "${action.command.join(" ")}" fora do registro da edição ${edition}`);
    }
  }
  return out;
}

describe("parity between the TUI and the web", () => {
  // SPECSFY: SPEC-0034 AC-027 US-009 FR-014 FR-015 FR-016 NFR-001 NFR-005
  test("AC-027 cada tela da TUI das quatro edições tem módulo web, cada módulo tem tela e cada ação aponta para um command do registro", () => {
    expect(typeof api.parityRows).toBe("function");
    expect([...(api.PARITY_EDITIONS ?? [])]).toEqual(EDITIONS);
    for (const edition of EDITIONS) {
      const rows = api.parityRows!(edition);
      expect(problems(edition, rows)).toEqual([]);
      // The Docker module is new on both sides, on the four editions.
      const docker = rows.find((r) => r.tui === "docker");
      expect(docker?.web).toBe("/docker");
      expect(docker?.actions.map((a) => a.command?.join(" "))).toEqual(expect.arrayContaining(["docker container stop", "docker container start", "docker container restart", "docker container remove", "docker service scale", "docker service restart", "docker service remove", "docker stack adopt", "docker stack release", "docker stack save", "docker stack deploy", "docker stack remove", "docker image remove", "docker volume remove", "docker network remove"]));
      expect(docker?.actions.some((a) => a.label === "logs" && a.route === "GET /api/v1/docker/logs")).toBe(true);
      expect(docker?.actions.some((a) => a.label === "stacks" && a.route === "GET /api/v1/docker/stacks")).toBe(true);
      expect(docker?.actions.some((a) => a.label === "stack candidates" && a.route === "GET /api/v1/docker/stacks/candidates")).toBe(true);
      expect(docker?.actions.some((a) => a.label === "stack graph" && a.route === "GET /api/v1/docker/stacks/:name/graph")).toBe(true);
      expect(docker?.actions.some((a) => a.route === "GET /api/v1/docker/stacks/:name/export")).toBe(false);
      // The update key is new on both sides of the Inventory.
      expect(rows.find((r) => r.tui === "inventory")?.actions.some((a) => a.command?.join(" ") === "update")).toBe(true);
      expect(rows.some((r) => r.tui === "qemu")).toBe(edition === "omarchy");
    }
  });

  // SPECSFY: SPEC-0034 AC-027 US-009 FR-016 NFR-001 NFR-005
  test("AC-027 o teste acusa a tela sem módulo web com a mensagem do mantenedor", () => {
    expect(typeof api.parityRows).toBe("function");
    const rows = api.parityRows!("server").filter((r) => r.tui !== "doctor");
    expect(problems("server", rows)).toContain("doctor: tela da TUI sem módulo web na edição server");
  });

  // SPECSFY: SPEC-0034 AC-027 US-009 FR-016 NFR-001
  test("AC-027 webCommandAllowed aceita só os commands da tabela, por edição", () => {
    expect(typeof api.webCommandAllowed).toBe("function");
    const allowed = api.webCommandAllowed!;
    expect(allowed("server", ["self", "uninstall"])).toBe(false);
    expect(allowed("server", ["skill", "install", "x"])).toBe(false);
    expect(allowed("server", ["service", "uninstall"])).toBe(false);
    expect(allowed("server", ["docker", "container", "stop", "a1b2c3"])).toBe(true);
    expect(allowed("server", ["docker", "service", "scale", "app_web", "3"])).toBe(true);
    expect(allowed("server", ["docker", "service", "restart", "app_web"])).toBe(true);
    expect(allowed("server", ["docker", "service", "remove", "app_web", "--yes"])).toBe(true);
    expect(allowed("server", ["docker", "service", "remove", "app_web"])).toBe(false);
    expect(allowed("server", ["docker", "stack", "adopt", "app", "--file", "/srv/app/stack.yml", "--yes"])).toBe(true);
    expect(allowed("server", ["docker", "stack", "adopt", "app", "--file", "/srv/app/stack.yml"])).toBe(false);
    expect(allowed("server", ["docker", "stack", "release", "app", "--yes"])).toBe(true);
    expect(allowed("server", ["docker", "stack", "release", "app"])).toBe(false);
    expect(allowed("server", ["docker", "stack", "save", "app", "--file", "-"])).toBe(true);
    expect(allowed("server", ["docker", "stack", "deploy", "app", "--yes"])).toBe(true);
    expect(allowed("server", ["docker", "stack", "deploy", "app"])).toBe(false);
    expect(allowed("server", ["docker", "stack", "remove", "app", "--yes"])).toBe(true);
    expect(allowed("server", ["docker", "stack", "remove", "app"])).toBe(false);
    expect(allowed("server", ["docker", "container"])).toBe(false);
    expect(allowed("linux", ["install", "node", "docker"])).toBe(true);
    expect(allowed("linux", ["update", "node"])).toBe(true);
    expect(allowed("linux", ["remove", "node", "--yes"])).toBe(true);
    expect(allowed("linux", ["user", "create", "ana", "--sudo", "--password-stdin"])).toBe(true);
    expect(allowed("linux", ["doctor", "--fix"])).toBe(true);
    expect(allowed("remote", ["tailscale", "login", "--url-only"])).toBe(true);
    // Spec 0049 (DEC-001): the login exists in the four editions with the service.
    expect(allowed("server", ["tailscale", "login", "--url-only"])).toBe(true);
    expect(allowed("macos", ["tailscale", "login", "--url-only"])).toBe(false);
    expect(allowed("omarchy", ["qemu", "vm", "start", "vm1"])).toBe(true);
    expect(allowed("server", ["qemu", "vm", "start", "vm1"])).toBe(false);
    expect(allowed("macos", ["install", "node"])).toBe(false);
    expect(allowed("server", [])).toBe(false);
  });
});
