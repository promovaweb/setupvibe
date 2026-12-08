/**
 * Dashboard (`/`), in two tabs (spec 0046, FR-006). The Overview answers
 * "is everything fine and what do I do now": the strip of live indicators,
 * the next step and the bento of the modules (spec 0046, DEC-010): one cell
 * per module with its icon, state and every fact of the overview, bigger
 * for the module with something to fix. The History (`/?tab=history`) is the chart of one metric in
 * six hours or seven days, on the whole width. The grid of module cards of
 * spec 0045 left: the bento weighs the modules instead of giving every one
 * the same card, and keeps all the facts the cards had.
 *
 * The page only reads and composes: the live indicators and the chart own
 * their readings; the overview comes from `GET /overview` and is replaced in
 * place by the `overview` topic. Each block rises in its turn when the page
 * opens (spec 0044, FR-003).
 */
import { useEffect, useId } from "react";
import { PackageOpen } from "lucide-react";
import { navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyState } from "../../components/state/EmptyState.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import type { Overview } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { HistoryChart } from "./HistoryChart.tsx";
import { LiveGauges } from "./LiveGauges.tsx";
import { ModuleBento } from "./ModuleBento.tsx";
import { NextStepBanner } from "./NextStepBanner.tsx";
import { useBentoLists } from "./bentoLists.ts";
import { useResource } from "./useResource.ts";

export function DashboardPage() {
  const { t } = useI18n();
  const { modules, session, system } = useApp();
  const url = useUrlState();
  const base = useTabsId();
  const liveId = useId();
  const historyId = useId();
  const tab = url.get("tab") === "history" ? "history" : "overview";
  const overview = useResource<Overview>(api.overview, []);
  const pushed = useTopic<Overview>("overview");
  const { set } = overview;
  useEffect(() => {
    if (pushed) set(pushed.data);
  }, [pushed, set]);
  const items = navItems(modules, session?.dockerEnabled ?? false, false, system?.edition);
  const data = overview.data;
  const target = data ? items.find((item) => item.id === data.next.target) : undefined;
  // The big cells of the bento read what their module has to fix (spec 0046, DEC-011).
  const lists = useBentoLists(data?.cards, new Set(items.filter((item) => item.disabled).map((item) => item.id)));
  return (
    <>
      <PageHeader title={t("nav.dashboard")} description={t("dash.sub")} />
      <Tabs
        base={base}
        marker="data-page-tabs"
        label={t("nav.dashboard")}
        value={tab}
        items={[
          { id: "overview", label: t("dash.t.overview"), href: url.href({ tab: null }) },
          { id: "history", label: t("dash.history"), href: url.href({ tab: "history" }) },
        ]}
        className="-mt-2"
      />
      <TabPanel base={base} value={tab}>
        {tab === "history" ? (
          <HistoryChart headingId={historyId} style={enter(1)} className="enter-rise h-auto" />
        ) : (
          <>
            <LiveGauges headingId={liveId} style={enter(1)} className="enter-rise overflow-hidden" />
            {data ? <NextStepBanner next={data.next} route={target?.route ?? `/${data.next.target}`} /> : <Skeleton className="h-[4.5rem] rounded-lg" />}
            {/* The bento of the modules, with no card around it: each cell says its state, so no bar repeats the count (spec 0046, DEC-010). */}
            <section aria-label={t("dash.modules")} aria-busy={overview.loading && !data} className="@container">
              {data ? (
                data.cards.length ? (
                  <ModuleBento cards={data.cards} items={items} lists={lists} first={3} />
                ) : (
                  <EmptyState icon={PackageOpen} title={t("dash.modulesEmpty")} reason={t("dash.modulesEmptyWhy")} />
                )
              ) : overview.loading ? (
                <div className="grid grid-cols-2 gap-3 @xl:grid-cols-4 @4xl:grid-cols-6">
                  {Array.from({ length: 6 }, (_, index) => (
                    <Skeleton key={index} className={index === 0 ? "col-span-2 row-span-2 h-full min-h-36" : "h-32"} />
                  ))}
                </div>
              ) : (
                <ErrorNote message={t("dash.modulesError")} retryLabel={t("app.retry")} onRetry={overview.reload} />
              )}
            </section>
          </>
        )}
      </TabPanel>
    </>
  );
}
