import { remoteDocs } from "../../remote/src/docs.ts";
import { edition, registerEdition } from "../../shared/core/app/edition.ts";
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
import inventory from "../inventory.json" with { type: "json" };

registerEdition({
  id: "desktop",
  title: "SetupVibe",
  description: "Sets up and maintains a pinned development environment on macOS, Linux and Windows.",
  docs: {
    "pt-BR": { overview, cli, tui, mcp, config, exitCodes, troubleshooting, migration },
    en: { overview: overviewEn, cli: cliEn, tui: tuiEn, mcp: mcpEn, config: configEn, exitCodes: exitCodesEn, troubleshooting: troubleshootingEn, migration: migrationEn },
  },
  inventory,
});

// Remote usa o catálogo de desenvolvimento e limita os alvos a Debian e Ubuntu.
registerEdition({
  ...edition("desktop"),
  id: "remote",
  title: "SetupVibe Remote",
  docs: remoteDocs,
  description: "Ambiente remoto de desenvolvimento em Debian e Ubuntu.",
  inventory: { ...inventory, edition: "remote", systems: ["debian", "ubuntu", "wsl"] },
});
