/**
 * Explanation under the heading of the Inventory (spec 0042, FR-001): the
 * system the inventory was read for and how to act on it. The sentence of
 * what the inventory is comes from `sub.inventory`, the description of the
 * PageHeader and of the module bar of the TUI, so both read the same words.
 */
import { useI18n } from "../../lib/i18n.tsx";

export function InventoryIntro({ system }: { system: string | null }) {
  const { t } = useI18n();
  return (
    system ? <span className="rounded-sm border border-rule bg-well px-2 py-0.5 font-mono text-xs text-ink">{t("guide.system", { system })}</span> : null
  );
}
