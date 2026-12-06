/**
 * One card per module of the edition, in the order of the sidebar, with the
 * facts computed by shared/overview.ts (spec 0033, FR-009). Each card is a
 * link to its module: its key, its name, its state as symbol, colour and
 * word, and its facts as a short definition list.
 */
import { Link } from "wouter";
import type { NavItem } from "../../app/modules.ts";
import { StateBadge } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ModuleCard } from "../../lib/types.ts";

const TONES = { ok: "text-ok", warn: "text-warn", error: "text-error", off: "text-ink-2" } as const;

/** The fact labels come from the TUI texts in mixed case: the card starts each one with a capital. */
const sentence = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

export function ModuleCards({ cards, items }: { cards: readonly ModuleCard[]; items: readonly NavItem[] }) {
  const { t } = useI18n();
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4">
      {cards.map((card) => {
        // The Service module of the TUI is the Settings screen of the web.
        const item = items.find((entry) => entry.id === (card.module === "service" ? "settings" : card.module));
        return (
          <li key={card.module} className="min-w-0">
            <Link href={item?.route ?? `/${card.module}`} className="flex h-full flex-col gap-3 rounded-md border border-rule bg-paper p-4 text-ink no-underline transition-colors duration-(--dur-micro) hover:border-muted hover:bg-paper-2">
              <span className="flex items-baseline justify-between gap-3">
                <span className="flex items-baseline gap-2">
                  <kbd className="num text-sm text-ink-2">{item?.key ?? card.number}</kbd>
                  <span className="font-semibold">{t(card.title_key)}</span>
                </span>
                {item?.disabled ? <StateBadge state="off">{t("nav.disabled")}</StateBadge> : card.summary.length ? <StateBadge state={card.state}>{t(`state.${card.state}`)}</StateBadge> : null}
              </span>
              <span role="list" className={card.summary.length ? "flex flex-col gap-1" : "hidden"}>
                {card.summary.map((fact) => (
                  <span role="listitem" key={fact.label} className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-ink-2">{sentence(t(fact.label))}</span>
                    <span className={`num font-medium ${fact.tone ? TONES[fact.tone] : ""}`}>{fact.value_key ? t(fact.value_key, { n: fact.value }) : fact.value}</span>
                  </span>
                ))}
              </span>
              {card.summary.length ? null : <span className="text-sm text-ink-2">{t("module.noFacts")}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
