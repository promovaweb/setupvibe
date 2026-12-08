/**
 * Dashboard (`/`): the strip of live indicators, the history of one metric
 * beside the next step and the state of the modules, and one card per
 * module.
 *
 * The page only reads and composes: the live indicators and the chart own
 * their readings; the overview comes from `GET /overview` and is replaced in
 * place by the `overview` topic. The layout is fluid (spec 0044, FR-001):
 * from 80rem up the history and the side column sit side by side, and the
 * cards of the modules fill the width with as many columns as fit. Each
 * block rises in its turn when the page opens (FR-003).
 */
import { useEffect, useId } from "react";
import { Box, Check, ChevronRight, LayoutGrid, ListChecks, PackageOpen } from "lucide-react";
import { Link } from "wouter";
import { navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { ErrorNote, HeaderIcon, Panel, PanelHeader, Skeleton, StateBadge } from "../../components/ui/misc.tsx";
import { Distribution, type Part } from "../../components/viz/Distribution.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import type { CardState, Overview } from "../../lib/types.ts";
import { HistoryChart } from "./HistoryChart.tsx";
import { LiveGauges } from "./LiveGauges.tsx";
import { CARD_GRID, ModuleCards } from "./ModuleCards.tsx";
import { NextStepBanner } from "./NextStepBanner.tsx";
import { useResource } from "./useResource.ts";

const STATES: readonly CardState[] = ["ok", "warn", "error", "off"];

export function DashboardPage() {
  const { t } = useI18n();
  const { modules, session } = useApp();
  const liveId = useId();
  const historyId = useId();
  const modulesId = useId();
  const statesId = useId();
  const overview = useResource<Overview>(api.overview, []);
  const pushed = useTopic<Overview>("overview");
  const { set } = overview;
  useEffect(() => {
    if (pushed) set(pushed.data);
  }, [pushed, set]);
  const items = navItems(modules, session?.dockerEnabled ?? false);
  const data = overview.data;
  const target = data ? items.find((item) => item.id === data.next.target) : undefined;
  // How many module cards are in each state: a count of the cards below, not a new datum.
  // A card without facts shows no state (the overview knows nothing of that module), so it stays out of the bar; a module switched off counts as off.
  const shown = (data?.cards ?? []).flatMap((card) => {
    const item = items.find((entry) => entry.id === (card.module === "service" ? "settings" : card.module));
    return item?.disabled ? ["off" as CardState] : card.summary.length ? [card.state] : [];
  });
  const parts: Part[] = STATES.map((state) => ({ key: state, label: t(`state.${state}`), value: shown.filter((entry) => entry === state).length, tone: state }));
  // The modules whose card reports a warning or a failure, with the facts that say why.
  const attention = (data?.cards ?? []).filter((card) => card.state === "warn" || card.state === "error");
  return (
    <>
      <PageHeader title={t("nav.dashboard")} description={t("dash.sub")} />
      <div data-layout="fluid" className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <LiveGauges headingId={liveId} style={enter(1)} className="enter-rise overflow-hidden xl:col-span-12" />
        <HistoryChart headingId={historyId} style={enter(2)} className="enter-rise xl:col-span-8 3xl:col-span-9" />
        <div style={enter(3)} className="enter-rise flex min-w-0 flex-col gap-5 xl:col-span-4 3xl:col-span-3">
          {data ? <NextStepBanner next={data.next} route={target?.route ?? `/${data.next.target}`} /> : <Skeleton className="h-[4.5rem] rounded-lg" />}
          <Panel aria-labelledby={statesId} className="flex-1">
            <PanelHeader id={statesId} title={t("dash.states")} icon={ListChecks} />
            <div className="flex flex-col gap-4 p-4">
              {data ? (
                <>
                  <Distribution label={t("dash.states")} parts={parts} />
                  {attention.length ? (
                    <ul className="flex flex-col border-t border-rule">
                      {attention.map((card) => {
                        const item = items.find((entry) => entry.id === (card.module === "service" ? "settings" : card.module));
                        const Icon = item?.icon ?? Box;
                        const why = card.summary.filter((fact) => fact.tone === "warn" || fact.tone === "error");
                        return (
                          <li key={card.module} className="border-b border-rule last:border-b-0">
                            <Link href={item?.route ?? `/${card.module}`} data-hit className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-2.5 text-ink no-underline transition-colors duration-(--dur-micro) hover:bg-well active:bg-paper-2">
                              <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
                              <span className="flex min-w-0 flex-1 flex-col">
                                <span className="truncate text-sm font-medium">{t(card.title_key)}</span>
                                <span className="num truncate text-xs text-ink-2">{why.map((fact) => (fact.value_key ? t(fact.value_key, { n: fact.value }) : `${fact.value} ${t(fact.label)}`)).join(", ")}</span>
                              </span>
                              <StateBadge state={card.state}>{t(`state.${card.state}`)}</StateBadge>
                              <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-(--dur-short) ease-out group-hover:translate-x-0.5" />
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="flex items-center gap-2 border-t border-rule pt-3 text-sm text-ink-2">
                      <Check size={15} aria-hidden="true" className="text-ok" />
                      {t("dash.statesClear")}
                    </p>
                  )}
                </>
              ) : overview.loading ? (
                <Skeleton className="h-12 w-full" />
              ) : (
                <p className="text-sm text-ink-2">{t("dash.modulesError")}</p>
              )}
            </div>
          </Panel>
        </div>
      </div>
      <section aria-labelledby={modulesId} aria-busy={overview.loading && !data} className="flex flex-col gap-3">
        <h2 id={modulesId} style={enter(4)} className="enter-rise flex items-center gap-2 font-display text-base font-bold">
          <HeaderIcon icon={LayoutGrid} />
          {t("dash.modules")}
        </h2>
        {data ? (
          data.cards.length ? (
            <ModuleCards cards={data.cards} items={items} first={4} />
          ) : (
            <EmptyState icon={PackageOpen} title={t("dash.modulesEmpty")} reason={t("dash.modulesEmptyWhy")} />
          )
        ) : overview.loading ? (
          <div className={CARD_GRID}>
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-36 rounded-lg" />
            ))}
          </div>
        ) : (
          <ErrorNote message={t("dash.modulesError")} retryLabel={t("app.retry")} onRetry={overview.reload} />
        )}
      </section>
    </>
  );
}
