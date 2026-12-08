/**
 * One card per module of the edition, in the order of the sidebar, with the
 * facts computed by shared/overview.ts (spec 0033, FR-009). Each card is a
 * link to its module: its icon, its name, its key, its state as symbol,
 * colour and word, and its facts as a short definition list. The grid is
 * fluid (spec 0044, FR-001): a wider window gets more cards in a row.
 */
import { ArrowRight, ArrowUpRight, Box } from "lucide-react";
import { Link } from "wouter";
import type { NavItem } from "../../app/modules.ts";
import { enter } from "../../components/shell/PageHeader.tsx";
import { StateBadge } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ModuleCard } from "../../lib/types.ts";

const TONES = { ok: "text-ok", warn: "text-warn", error: "text-error", off: "text-ink-2" } as const;

/** The fact labels come from the TUI texts in mixed case: the card starts each one with a capital. */
const sentence = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

export const CARD_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4";

export function ModuleCards({ cards, items, first = 0 }: { cards: readonly ModuleCard[]; items: readonly NavItem[]; first?: number }) {
  const { t } = useI18n();
  return (
    <ul className={CARD_GRID}>
      {cards.map((card, index) => {
        // The Service module of the TUI is the Settings screen of the web.
        const item = items.find((entry) => entry.id === (card.module === "service" ? "settings" : card.module));
        const Icon = item?.icon ?? Box;
        return (
          <li key={card.module} style={enter(first + index)} className="enter-rise min-w-0">
            <Link href={item?.route ?? `/${card.module}`} className="group flex h-full flex-col gap-3 rounded-lg border border-rule bg-raised p-4 text-ink no-underline transition-colors duration-(--dur-micro) hover:border-accent active:bg-well">
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent transition-transform duration-(--dur-short) ease-out group-hover:scale-110">
                  <Icon size={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-display font-bold">{t(card.title_key)}</span>
                    <kbd className="num rounded-sm border border-rule bg-well px-1 text-xs text-ink-2">{item?.key ?? card.number}</kbd>
                  </span>
                </span>
                <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-accent opacity-0 transition-opacity duration-(--dur-micro) group-hover:opacity-100 group-focus-visible:opacity-100" />
              </span>
              <span>{item?.disabled ? <StateBadge state="off">{t("nav.disabled")}</StateBadge> : card.summary.length ? <StateBadge state={card.state}>{t(`state.${card.state}`)}</StateBadge> : null}</span>
              <span role="list" className={card.summary.length ? "flex flex-col gap-1 border-t border-rule pt-3" : "hidden"}>
                {card.summary.map((fact) => (
                  <span role="listitem" key={fact.label} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-ink-2">{sentence(t(fact.label))}</span>
                    <span className={`num font-medium ${fact.tone ? TONES[fact.tone] : ""}`}>{fact.value_key ? t(fact.value_key, { n: fact.value }) : fact.value}</span>
                  </span>
                ))}
              </span>
              {/* A module the overview has no facts for: why the card is bare and the way in, instead of a blank card. */}
              {card.summary.length ? null : (
                <span data-card-empty="" className="flex flex-1 flex-col justify-between gap-3 border-t border-dashed border-muted pt-3">
                  <span className="text-sm text-ink-2">{t(item?.disabled ? "module.dockerOffHint" : "module.noFacts")}</span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                    {t("dash.open", { name: t(card.title_key) })}
                    <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-hover:translate-x-1" />
                  </span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
