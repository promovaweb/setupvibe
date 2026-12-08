/**
 * Categories of the Inventory (spec 0034, FR-001): one select with
 * installed over total in each option, the chosen one in the address
 * (`?category=`). Since spec 0046 (FR-005) it sits in the header of the list
 * on every width: the column of categories beside the table left.
 */
import { Select } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { InventoryCategory } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { installedOf } from "./model.ts";

function entriesOf(categories: readonly InventoryCategory[], all: string) {
  const installed = categories.reduce((sum, category) => sum + category.counts.installed, 0);
  const total = categories.reduce((sum, category) => sum + category.items.length, 0);
  return [{ id: "", title: all, count: `${installed}/${total}`, part: total ? (installed / total) * 100 : 0 }, ...categories.map((category) => ({ id: category.id, title: category.title, count: installedOf(category), part: category.items.length ? (category.counts.installed / category.items.length) * 100 : 0 }))];
}

interface CategoryProps {
  categories: readonly InventoryCategory[];
  current: string | null;
}

/** The categories as one select, with installed over total in each option. */
export function CategorySelect({ categories, current, className }: CategoryProps & { className?: string }) {
  const { t } = useI18n();
  const url = useUrlState();
  return (
    <div className={className}>
      <Select aria-label={t("inv.categories")} value={current ?? ""} onChange={(event) => url.set({ category: event.target.value, item: null })}>
        {entriesOf(categories, t("inv.allCategories")).map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.title} ({entry.count})
          </option>
        ))}
      </Select>
    </div>
  );
}
