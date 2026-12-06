/**
 * Registers the Linux edition: Debian, Ubuntu, Linux Mint and Zorin with a
 * graphical session. Its catalog is the development base of
 * `platforms/base.ts`, narrowed to the Linux systems with every item and
 * install entry kept, the security module included.
 */
import { registerEdition } from "../../shared/core/app/edition.ts";
import { baseInventory, LINUX_SYSTEMS } from "../../platforms/base.ts";
import overview from "../docs/README.md" with { type: "text" };
import cli from "../docs/cli.md" with { type: "text" };
import tui from "../docs/tui.md" with { type: "text" };
import mcp from "../docs/mcp.md" with { type: "text" };
import config from "../docs/configuration.md" with { type: "text" };
import exitCodes from "../docs/exit-codes.md" with { type: "text" };
import troubleshooting from "../docs/troubleshooting.md" with { type: "text" };
import migration from "../docs/migration.md" with { type: "text" };
import overviewEn from "../docs/en/README.md" with { type: "text" };
import cliEn from "../docs/en/cli.md" with { type: "text" };
import tuiEn from "../docs/en/tui.md" with { type: "text" };
import mcpEn from "../docs/en/mcp.md" with { type: "text" };
import configEn from "../docs/en/configuration.md" with { type: "text" };
import exitCodesEn from "../docs/en/exit-codes.md" with { type: "text" };
import troubleshootingEn from "../docs/en/troubleshooting.md" with { type: "text" };
import migrationEn from "../docs/en/migration.md" with { type: "text" };

registerEdition({
  id: "linux",
  title: "SetupVibe Linux",
  description: "Development environment on Linux with a graphical session: Debian, Ubuntu, Linux Mint and Zorin.",
  docs: {
    "pt-BR": { overview, cli, tui, mcp, config, exitCodes, troubleshooting, migration },
    en: { overview: overviewEn, cli: cliEn, tui: tuiEn, mcp: mcpEn, config: configEn, exitCodes: exitCodesEn, troubleshooting: troubleshootingEn, migration: migrationEn },
  },
  inventory: baseInventory("linux", LINUX_SYSTEMS),
});
