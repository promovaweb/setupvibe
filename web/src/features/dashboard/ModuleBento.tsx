/**
 * The modules of the Painel as a bento (spec 0046, FR-006 and DEC-010, the
 * late change asked by the owner: "bento grid ha home com icones para os
 * mobulos"; DEC-011, the review of the captures). One cell per module of the
 * overview, in an asymmetric grid:
 *
 * - a module with something to fix (state warn or error) AND a list to show
 *   takes a 2 × 2 cell with that list: the first findings of the Doctor, the
 *   pending lines of Users, the items with a problem of the Inventory, the
 *   containers that are not running in Docker; up to four lines and "mais N";
 * - a module with something to fix but no list, or a module of live data in
 *   order (Inventory, Doctor, Docker, Tailscale), takes 2 × 1;
 * - the rest takes 1 × 1.
 *
 * Every cell is one link to the module. Its head carries the icon beside the
 * name, the key of the TUI and the state as symbol, colour and word; a big
 * cell puts its figures on the same line. The facts are the ones the Home of
 * the TUI shows, none hidden. The rows take the height of their content
 * (`auto` with a minimum), so no cell keeps an empty middle, and the grid
 * fills its holes (`grid-flow-dense`). The columns follow the width of the
 * region (container queries): two on a phone, four from 36rem, six from
 * 56rem, seven from 64rem (the Painel at 1366 px holds its ten modules in two
 * rows) and eight from 96rem. The cells enter in sequence and stand still
 * under reduced motion; hover and focus lift the cell.
 */
import { ArrowUpRight, Box } from "lucide-react";
import { Link } from "wouter";
import type { NavItem } from "../../app/modules.ts";
import { enter } from "../../components/shell/PageHeader.tsx";
import { Skeleton, StateBadge } from "../../components/ui/misc.tsx";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { CardFact, CardState, ModuleCard } from "../../lib/types.ts";
import { LISTED, type BentoEntry } from "./bentoLists.ts";

export type CellSize = "large" | "wide" | "small";

/** Modules whose facts are live data worth a wider cell even when all is in order. */
const LIVE = new Set(["inventory", "doctor", "docker", "tailscale"]);
const TONES = { ok: "text-ok", warn: "text-warn", error: "text-error", off: "text-ink-2" } as const;
const DOTS: Record<CardState, string> = { ok: "bg-ok", warn: "bg-warn", error: "bg-error", off: "bg-muted" };
const SIZES: Record<CellSize, string> = { large: "col-span-2 row-span-2", wide: "col-span-2", small: "" };
/** Lines of the list of a big cell; the rest is counted in "mais N". */
const SHOWN = 4;
const sentence = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

/**
 * The weight of a module: a big cell only when it has something to fix and a
 * list that says what (`undefined` while the list loads keeps the place, an
 * empty or failed list does not), then what it has to say.
 */
export function sizeOf(card: ModuleCard, disabled = false, list?: BentoEntry[] | null): CellSize {
  if (disabled || !card.summary.length) return "small";
  const urgent = card.state === "warn" || card.state === "error";
  if (urgent && LISTED.has(card.module) && (list === undefined || (list !== null && list.length > 0))) return "large";
  return urgent || LIVE.has(card.module) ? "wide" : "small";
}

interface ModuleBentoProps {
  cards: readonly ModuleCard[];
  items: readonly NavItem[];
  /** The lists of the big cells, by module (useBentoLists). */
  lists?: Record<string, BentoEntry[] | null | undefined>;
  first?: number;
}

export function ModuleBento({ cards, items, lists = {}, first = 0 }: ModuleBentoProps) {
  const { t } = useI18n();
  const value = (fact: CardFact) => (fact.value_key ? t(fact.value_key, { n: fact.value }) : fact.value);
  return (
    <div data-bento="" className="grid grid-flow-dense auto-rows-[minmax(4.5rem,auto)] grid-cols-2 gap-3 @xl:grid-cols-4 @4xl:grid-cols-6 @[64rem]:grid-cols-7 @[96rem]:grid-cols-8">
      {cards.map((card, index) => {
        // The Service module of the TUI is the Settings screen of the web.
        const item = items.find((entry) => entry.id === (card.module === "service" ? "settings" : card.module));
        const Icon = item?.icon ?? Box;
        const list = LISTED.has(card.module) ? lists[card.module] : null;
        const size = sizeOf(card, item?.disabled, list);
        const large = size === "large";
        const name = t(card.title_key);
        const badge = item?.disabled ? <StateBadge state="off">{t("nav.disabled")}</StateBadge> : card.summary.length ? <StateBadge state={card.state}>{t(`state.${card.state}`)}</StateBadge> : null;
        return (
          <Link
            key={card.module}
            href={item?.route ?? `/${card.module}`}
            data-bento-cell={card.module}
            data-size={size}
            data-hit
            style={enter(first + index)}
            className={cn(
              "enter-rise group relative flex min-w-0 flex-col gap-2 rounded-lg border border-rule bg-raised p-3 text-ink no-underline transition-[border-color,box-shadow,translate] duration-(--dur-short) ease-out hover:border-accent hover:shadow-sm focus-visible:border-accent active:bg-well motion-safe:hover:-translate-y-0.5",
              SIZES[size],
              // A 1 × 1 cell is 145 px wide at 1366: a tighter padding keeps the icon and the state on one line.
              size === "small" && "p-2.5",
            )}
          >
            {/*
              The head: icon beside the name and the key, the state at the end; a big cell puts its figures on this
              line (they wrap under the name when the cell is narrow). A small cell has no room for name and state
              side by side: its state sits beside the icon and the name takes the line below.
            */}
            <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <span className={cn("flex min-w-0 items-center gap-2.5", size === "small" ? "flex-1 justify-between" : large ? "shrink-0" : "flex-1")}>
                <span
                  data-cell-icon=""
                  aria-hidden="true"
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-md transition-transform duration-(--dur-short) ease-out motion-safe:group-hover:scale-105",
                    large ? "size-10 bg-accent text-accent-ink" : size === "small" ? "size-7 bg-well text-ink-2" : "size-8 bg-well text-ink-2",
                  )}
                >
                  <Icon size={large ? 20 : 16} />
                </span>
                {size === "small" ? (
                  badge
                ) : (
                  <>
                    <span className={cn("font-display leading-tight font-bold", large ? "text-lg whitespace-nowrap" : "min-w-0 truncate text-base")}>{name}</span>
                    <kbd className="num shrink-0 text-xs text-muted">{item?.key ?? card.number}</kbd>
                  </>
                )}
              </span>
              {size === "small" ? (
                <span className="flex w-full min-w-0 items-baseline gap-2">
                  <span className="min-w-0 truncate font-display text-base leading-tight font-bold">{name}</span>
                  <kbd className="num shrink-0 text-xs text-muted">{item?.key ?? card.number}</kbd>
                  <ArrowUpRight size={15} aria-hidden="true" className="ml-auto shrink-0 self-center text-muted opacity-0 transition-opacity duration-(--dur-micro) group-hover:opacity-100 group-focus-visible:opacity-100" />
                </span>
              ) : null}
              {large ? (
                <span className="ml-auto flex shrink-0 items-baseline gap-4">
                  {card.summary.map((fact) => (
                    <span key={fact.label} data-cell-fact="" className="flex items-baseline gap-1.5">
                      <span className={cn("num font-display text-figure leading-none font-bold", fact.tone && TONES[fact.tone])}>{value(fact)}</span>
                      <span className="text-xs text-ink-2">{sentence(t(fact.label))}</span>
                    </span>
                  ))}
                </span>
              ) : null}
              {size === "small" ? null : badge}
              {size === "small" ? null : <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-muted opacity-0 transition-opacity duration-(--dur-micro) group-hover:opacity-100 group-focus-visible:opacity-100" />}
            </span>
            {!card.summary.length ? (
              // What the module holds, in two lines at most: the whole sentence stays in the title and on the screen of the module.
              <span data-cell-empty="" title={t(item?.disabled ? "module.dockerOffCard" : (item?.subKey ?? "module.noFacts"))} className="line-clamp-2 text-sm text-ink-2">
                {t(item?.disabled ? "module.dockerOffCard" : (item?.subKey ?? "module.noFacts"))}
              </span>
            ) : large ? (
              list ? (
                <ul data-cell-list="" aria-label={t("dash.bentoList", { name })} className="flex min-w-0 flex-col gap-1 border-t border-rule pt-2 text-sm">
                  {list.slice(0, SHOWN).map((entry) => (
                    <li key={entry.key} data-cell-entry="" className="flex min-w-0 items-center gap-2">
                      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOTS[entry.tone])} />
                      <span className="min-w-0 truncate">{entry.text}</span>
                    </li>
                  ))}
                  {list.length > SHOWN ? <li className="pl-4 text-ink-2">{t("dash.bentoMore", { n: list.length - SHOWN })}</li> : null}
                </ul>
              ) : (
                <span aria-busy="true" className="flex flex-col gap-1.5 border-t border-rule pt-2">
                  {Array.from({ length: 3 }, (_, line) => (
                    <Skeleton key={line} className="h-4 w-3/4" />
                  ))}
                </span>
              )
            ) : size === "wide" ? (
              <span className="flex flex-wrap gap-x-6 gap-y-1">
                {card.summary.map((fact) => (
                  <span key={fact.label} data-cell-fact="" className="flex min-w-0 flex-col">
                    <span className={cn("num font-display text-figure leading-tight font-bold", fact.tone && TONES[fact.tone])}>{value(fact)}</span>
                    <span className="text-xs text-ink-2">{sentence(t(fact.label))}</span>
                  </span>
                ))}
              </span>
            ) : (
              <span className="flex flex-col gap-0.5 text-sm">
                {card.summary.map((fact) => (
                  <span key={fact.label} data-cell-fact="" className="flex min-w-0 items-baseline justify-between gap-x-2">
                    <span title={sentence(t(fact.label))} className="min-w-0 truncate text-ink-2">{sentence(t(fact.label))}</span>
                    <span className={cn("num font-medium whitespace-nowrap", fact.tone && TONES[fact.tone])}>{value(fact)}</span>
                  </span>
                ))}
              </span>
            )}
          </Link>
        );
      })}
    </div>
  );
}
