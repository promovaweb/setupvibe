/**
 * Categories of the Inventory (spec 0034, FR-001): name, installed over
 * total and a bar, one link per category, with the chosen one in the address
 * (`?category=`). Below 60rem the list becomes a select above the table.
 * With the side detail open (`narrow`) the list stays only from 96rem; under
 * that the page puts `CategorySelect` above the table, so the grid keeps its
 * columns next to the detail (Hallmark sweep of spec 0042).
 */
import { Link } from "wouter";
import { Select } from "../../components/ui/field.tsx";
import { Meter } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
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

export function CategoryList({ categories, current, narrow = false }: CategoryProps & { narrow?: boolean }) {
  const { t } = useI18n();
  const url = useUrlState();
  const entries = entriesOf(categories, t("inv.allCategories"));
  return (
    <>
      <nav aria-label={t("inv.categories")} className={cn("sticky top-[calc(var(--topbar)+1rem)] hidden max-h-[calc(100dvh-var(--topbar)-2rem)] w-60 shrink-0 flex-col gap-0.5 overflow-y-auto rounded-lg border border-rule bg-raised p-2 3xl:w-72", narrow ? "2xl:flex" : "lg:flex")}>
        {entries.map((entry) => {
          const active = (current ?? "") === entry.id;
          return (
            <Link
              key={entry.id}
              href={url.href({ category: entry.id, item: null })}
              aria-current={active ? "true" : undefined}
              className={cn("flex flex-col gap-1.5 rounded-md px-3 py-2 text-ink no-underline motion-safe:transition-colors motion-safe:duration-(--dur-micro) hover:bg-well active:bg-paper-2", active && "bg-accent-soft hover:bg-accent-soft")}
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0 break-words", active && "font-semibold")}>{entry.title}</span>
                <span className="num text-ink-2">{entry.count}</span>
              </span>
              <Meter value={entry.part} label={t("inv.installedOf", { name: entry.title })} />
            </Link>
          );
        })}
      </nav>
      {narrow ? null : <CategorySelect categories={categories} current={current} className="lg:hidden" />}
    </>
  );
}
