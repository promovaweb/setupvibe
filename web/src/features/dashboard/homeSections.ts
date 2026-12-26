/**
 * Section layout model of the Home (Painel) (spec 0057, DEC-005).
 *
 * Groups the real modules of the running edition into thematic sections on a
 * fluid grid of at most 3 columns (`grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3`,
 * `gap-gutter`): 1 column on phones, 2 columns on medium viewports (including
 * 1366 px so no card gets cramped), and 3 columns on wide desktops (`2xl`,
 * 1536 px+ such as 1920 px). Card widths are chosen from content volume:
 * - `"1"` (1 col): compact identity, summary, status, single-mount disk, or disabled container card
 * - `"2"` (2 cols in 3-col grid, 1 col in 2-col grid): list-bearing or multi-attribute operational cards
 * - `"3"` (full row): `LiveGauges`, `NextStepBanner`, or a sole card in a section
 *   (rendered as a compact horizontal strip when empty/disabled so no 2/3 hole
 *   is left beside it)
 *
 * `balanceRow` closes every row within a section to sum 3 columns at `2xl`
 * (and 2 columns at `lg`) without mixing sections.
 */

import type { ConceptId } from "../../lib/icons.ts";

export type HomeSectionId = "machine" | "tools" | "health" | "virtual" | "network" | "service";

export type HomeCardSize = "1" | "2" | "3";

export const HOME_GRID_CLASS = "grid grid-cols-1 gap-gutter lg:grid-cols-2 2xl:grid-cols-3";

export const CARD_SPAN: Record<HomeCardSize, string> = {
  "1": "lg:col-span-1 2xl:col-span-1",
  "2": "lg:col-span-1 2xl:col-span-2",
  "3": "lg:col-span-2 2xl:col-span-3",
};

/**
 * Balances the widths of a section's cards so every row sums to 3 columns in
 * `2xl` (and 2 columns in `lg`) without leaving holes. A sole card in a
 * section spans the full row (`"3"`) and uses a compact horizontal strip layout
 * when empty/disabled.
 *
 * @param natural Natural content-driven widths (1 for compact, 2 for list/rich).
 * @param preferIndex Index of the card to promote when `[1, 1]` needs to close
 *   to 3, or to keep at 2 when `[2, 2]` must fit one row (`2 + 1 = 3`).
 */
export function balanceRow(natural: readonly (1 | 2)[], preferIndex = 0): HomeCardSize[] {
  if (natural.length === 0) return [];
  if (natural.length === 1) return ["3"];
  if (natural.length === 2) {
    const [a, b] = natural as [1 | 2, 1 | 2];
    if (a + b === 3) return [String(a) as HomeCardSize, String(b) as HomeCardSize];
    if (a === 1 && b === 1) return preferIndex === 1 ? ["1", "2"] : ["2", "1"];
    return preferIndex === 1 ? ["1", "2"] : ["2", "1"];
  }
  return natural.map((n) => String(n) as HomeCardSize);
}

export interface HomeSectionDef {
  id: HomeSectionId;
  titleKey: string;
  /** Semantic concept icon id from `web/src/lib/icons.ts` (spec 0071). */
  icon: ConceptId;
  /** Module ids that belong to this section. Empty means always shown. */
  modules: readonly string[];
}

export const HOME_SECTIONS: readonly HomeSectionDef[] = [
  { id: "machine", titleKey: "dash.sec.machine", icon: "machine", modules: [] },
  { id: "tools", titleKey: "dash.sec.tools", icon: "inventory", modules: ["inventory"] },
  { id: "health", titleKey: "dash.sec.health", icon: "doctor", modules: ["doctor", "logs"] },
  { id: "virtual", titleKey: "dash.sec.virtual", icon: "docker", modules: ["docker", "qemu", "proxmox", "wsl"] },
  { id: "network", titleKey: "dash.sec.network", icon: "tailscale", modules: ["tailscale", "user"] },
  { id: "service", titleKey: "dash.sec.service", icon: "service", modules: ["settings", "service", "about"] },
];

/** Filters sections to those relevant for the active edition's modules. */
export function visibleSections(moduleIds: ReadonlySet<string>): HomeSectionDef[] {
  return HOME_SECTIONS.filter((section) => section.modules.length === 0 || section.modules.some((id) => moduleIds.has(id)));
}
