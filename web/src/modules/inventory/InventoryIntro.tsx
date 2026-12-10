/**
 * Explanation under the heading of the Inventory (spec 0042, FR-001): the
 * system the inventory was read for and how to act on it. The sentence of
 * what the inventory is comes from `sub.inventory`, the description of the
 * PageHeader and of the module bar of the TUI, so both read the same words.
 */
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";

const HostIcon = conceptIcon("host");

export function InventoryIntro({ system }: { system: string | null }) {
  const { t } = useI18n();
  return (
    system ? (
      <span className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-well px-2 py-0.5 font-mono text-xs text-ink">
        <HostIcon size={13} aria-hidden="true" className="shrink-0 text-muted" />
        {t("guide.system", { system })}
      </span>
    ) : null
  );
}
