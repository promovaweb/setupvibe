/**
 * Grid of module cards of the Painel (spec 0033, FR-004; refined in spec
 * 0045, FR-004). A card is one link: the icon and the name of the module
 * with its state on the same line, and under them at most three facts of
 * the overview. The name is never cut, the cards of one row have the same
 * height, and a phone shows the first fact only. A module the overview has
 * no facts for says so in one line. The cards enter in sequence.
 */
import { Box } from "lucide-react";
import { Link } from "wouter";
import type { NavItem } from "../../app/modules.ts";
import { enter } from "../../components/shell/PageHeader.tsx";
import { StateBadge } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ModuleCard } from "../../lib/types.ts";

const TONES = { ok: "text-ok", warn: "text-warn", error: "text-error", off: "text-ink-2" } as const;
const sentence = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);
/** How many facts a card shows; the screen of the module has them all. */
const FACTS = 3;

/** The same grid for the cards and for their skeleton: rows of one height, one gutter. */
// Column counts by breakpoint, not auto-fill: nine cards read as 3 x 3 on a laptop and 5 + 4 on a wide screen, never a full row and two left over.
export const CARD_GRID = "grid auto-rows-fr grid-cols-1 gap-gutter sm:grid-cols-2 xl:grid-cols-3 3xl:grid-cols-5";

export function ModuleCards({ cards, items, first = 0 }: { cards: readonly ModuleCard[]; items: readonly NavItem[]; first?: number }) {
  const { t } = useI18n();
  return (
    <ul className={CARD_GRID}>
      {cards.map((card, index) => {
        // The Service module of the TUI is the Settings screen of the web.
        const item = items.find((entry) => entry.id === (card.module === "service" ? "settings" : card.module));
        const Icon = item?.icon ?? Box;
        const facts = card.summary.slice(0, FACTS);
        return (
          <li key={card.module} data-module-card={card.module} style={enter(first + index)} className="enter-rise min-w-0">
            <Link
              href={item?.route ?? `/${card.module}`}
              className="group flex h-full flex-col gap-3 rounded-lg border border-rule bg-raised p-4 text-ink no-underline transition-[border-color,background-color,translate] duration-(--dur-micro) ease-out hover:-translate-y-0.5 hover:border-ink-2 active:translate-y-0 active:bg-well"
            >
              <span data-card-head="" className="flex items-start gap-2.5">
                <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-2 transition-transform duration-(--dur-short) ease-out group-hover:scale-110" />
                <span data-card-title="" className="min-w-0 flex-1 font-display leading-6 font-bold text-balance">
                  {t(card.title_key)} <kbd className="num ml-0.5 align-middle text-xs font-normal text-muted">{item?.key ?? card.number}</kbd>
                </span>
                {item?.disabled ? <StateBadge state="off">{t("nav.disabled")}</StateBadge> : card.summary.length ? <StateBadge state={card.state}>{t(`state.${card.state}`)}</StateBadge> : null}
              </span>
              {facts.length ? (
                <span role="list" className="flex flex-col gap-1">
                  {facts.map((fact, at) => (
                    <span role="listitem" data-card-fact="" key={fact.label} className={cn("flex items-baseline justify-between gap-3 text-sm", at > 0 && "max-sm:hidden")}>
                      <span className="truncate text-ink-2">{sentence(t(fact.label))}</span>
                      <span className={`num font-medium ${fact.tone ? TONES[fact.tone] : ""}`}>{fact.value_key ? t(fact.value_key, { n: fact.value }) : fact.value}</span>
                    </span>
                  ))}
                </span>
              ) : (
                // A module the overview has no facts for says what it holds, in the words of its own screen.
                <span data-card-empty="" className="text-sm text-ink-2">
                  {t(item?.disabled ? "module.dockerOffCard" : (item?.subKey ?? "module.noFacts"))}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
