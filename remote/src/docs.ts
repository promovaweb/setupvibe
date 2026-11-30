/**
 * Documentação embutida da edição Remote.
 *
 * O manifesto da edição importa este módulo para publicar o guia próprio da
 * Remote, em português do Brasil e em inglês, no mesmo formato de `edition.docs`
 * usado pelas demais edições. Os tópicos são curtos e específicos do preparo de
 * uma máquina Debian ou Ubuntu headless; a referência completa de commands,
 * options e exit codes sai de `--skill reference` e de `--help`.
 */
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
import type { DocsLanguage, EditionDocs } from "../../shared/core/app/edition.ts";

/** Guia da edição Remote por idioma, pronto para o campo `docs` do registro. */
export const remoteDocs: Record<DocsLanguage, EditionDocs> = {
  "pt-BR": { overview, cli, tui, mcp, config, exitCodes, troubleshooting, migration },
  en: {
    overview: overviewEn,
    cli: cliEn,
    tui: tuiEn,
    mcp: mcpEn,
    config: configEn,
    exitCodes: exitCodesEn,
    troubleshooting: troubleshootingEn,
    migration: migrationEn,
  },
};
