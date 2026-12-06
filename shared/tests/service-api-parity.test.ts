/**
 * Parity between the TUI and the API (spec 0031, NFR-004): every module of
 * availableScreens() has a read route and every command the TUI of the
 * edition runs has an entry in the operation catalog (or is one of the
 * commands that need a terminal, which the API cannot drive).
 */
import "../../main.ts";
import { describe, expect, test } from "bun:test";
import { withEdition, type EditionId } from "../core/app/edition";
import { availableScreens } from "../core/tui/screens/index";
import { virtualActions } from "../tui/virtual-actions";
import { Router } from "../service/router";

/**
 * Commands the TUI runs, read from its sources: the Inventory module runs
 * install and remove, the Doctor module runs doctor --fix
 * (shared/tui/screens.ts), the account panel runs user create and user sudo
 * on Linux (shared/tui/accounts.ts), the Tailscale module of Remote runs the
 * QR login (shared/tui/tailscale.ts) and the QEMU module of Omarchy runs the
 * actions of shared/tui/virtual-actions.ts.
 */
function tuiCommands(edition: EditionId): string[][] {
  const commands: string[][] = [["install"], ["remove"], ["doctor"], ["user", "create"], ["user", "sudo"]];
  if (edition === "remote") commands.push(["tailscale", "login"]);
  if (edition === "omarchy") for (const action of virtualActions("qemu", "vm1")) commands.push(["qemu", ...action.path]);
  return commands;
}

describe("API parity with the TUI", () => {
  for (const edition of ["remote", "server", "linux", "omarchy"] as const) {
    // SPECSFY: SPEC-0031 AC-025 FR-003 FR-006 NFR-004
    test(`AC-025 cada módulo e cada ação da TUI da edição ${edition} existem na API`, async () => {
      const { installApi } = await import("../service/api/routes");
      const { operationCatalog, TERMINAL_ONLY } = await import("../service/api/operations/catalog");
      const router = new Router();
      const api = installApi({ router, edition, live: { latest: () => undefined, onReading: () => () => {}, start() {}, stop() {} } });
      try {
        const modules = withEdition(edition, () => availableScreens().map((s) => s.id));
        const listed = api.modules();
        expect(listed.map((m) => m.id)).toEqual(modules);
        for (const module of listed) {
          // The Service module reads /api/v1/settings, registered with the account routes (service/auth), not by installApi.
          if (module.id === "service") expect(module.route).toBe("/api/v1/settings");
          else expect(router.has("GET", module.route), `${edition} ${module.id} ${module.route}`).toBe(true);
        }
        const catalog = operationCatalog(edition).map((e) => e.path.join(" "));
        for (const command of tuiCommands(edition)) {
          const key = command.join(" ");
          expect(catalog.includes(key) || TERMINAL_ONLY.includes(key), `${edition}: ${key}`).toBe(true);
        }
        for (const forbidden of ["tui", "mcp", "service", "completion", "credentials", "config"]) expect(catalog.some((c) => c.split(" ")[0] === forbidden)).toBe(false);
        // Of the `edition` root only `edition set` is an operation (spec 0033, FR-013).
        expect(catalog.filter((c) => c.split(" ")[0] === "edition")).toEqual(["edition set"]);
      } finally {
        api.stop();
      }
    });
  }
});
