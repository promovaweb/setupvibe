/**
 * Global keys of the TUI status bar, in one place: the TUI draws them and
 * the documentation meter (`shared/docs/coverage.ts`) counts each of them
 * once per edition. `esc` only shows off the Home; `1-N` follows the number
 * of modules of the edition.
 */
import { tr } from "../../tui/i18n.ts";
import type { ScreenKey } from "./screen.ts";

export function GLOBAL_KEY_HINTS(modules: number, onHome: boolean): ScreenKey[] {
  return [
    ...(onHome ? [] : [{ key: "esc", action: tr("global.back"), press: "escape" }]),
    // Ten modules (the Omarchy edition): 1 to 9 open the first nine and 0 opens the tenth.
    { key: modules > 9 ? "0-9" : `1-${modules}`, action: tr("global.go") },
    { key: "E", action: tr("global.edition"), press: "E" },
    { key: "L", action: tr("global.language"), press: "L" },
    { key: "T", action: tr("global.theme"), press: "T" },
    { key: "P", action: tr("global.palette"), press: "P" },
    { key: "?", action: tr("global.help"), press: "?" },
    { key: "q", action: tr("global.quit"), press: "q" },
  ];
}
