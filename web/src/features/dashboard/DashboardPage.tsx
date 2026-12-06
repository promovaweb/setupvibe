/**
 * Dashboard (`/`): the pulse of the machine (the live figures over their own
 * history, in one surface), the next step and one card per module.
 *
 * The page only reads and composes: the live figures and the chart own
 * their readings; the overview comes from `GET /overview` and is replaced in
 * place by the `overview` topic.
 */
import { useEffect, useId } from "react";
import { navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { ErrorNote, Panel, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import type { Overview } from "../../lib/types.ts";
import { HistoryChart } from "./HistoryChart.tsx";
import { LiveGauges } from "./LiveGauges.tsx";
import { ModuleCards } from "./ModuleCards.tsx";
import { NextStepBanner } from "./NextStepBanner.tsx";
import { useResource } from "./useResource.ts";

export function DashboardPage() {
  const { t } = useI18n();
  const { modules, session } = useApp();
  const liveId = useId();
  const historyId = useId();
  const modulesId = useId();
  const overview = useResource<Overview>(api.overview, []);
  const pushed = useTopic<Overview>("overview");
  const { set } = overview;
  useEffect(() => {
    if (pushed) set(pushed.data);
  }, [pushed, set]);

  const items = navItems(modules, session?.dockerEnabled ?? false);
  const data = overview.data;
  const target = data ? items.find((item) => item.id === data.next.target) : undefined;
  return (
    <>
      <PageHeader title={t("nav.dashboard")} description={t("dash.sub")} />
      <Panel className="overflow-hidden">
        <h2 id={liveId} className="border-b border-rule px-4 py-3 text-base font-semibold">
          {t("dash.live")}
        </h2>
        <LiveGauges headingId={liveId} />
        <HistoryChart headingId={historyId} />
      </Panel>
      {data ? <NextStepBanner next={data.next} route={target?.route ?? `/${data.next.target}`} /> : null}
      <section aria-labelledby={modulesId} aria-busy={overview.loading && !data} className="flex flex-col gap-3">
        <h2 id={modulesId} className="text-base font-semibold">
          {t("dash.modules")}
        </h2>
        {data ? (
          data.cards.length ? (
            <ModuleCards cards={data.cards} items={items} />
          ) : (
            <p className="text-ink-2">{t("dash.modulesEmpty")}</p>
          )
        ) : overview.loading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-28" />
            ))}
          </div>
        ) : (
          <ErrorNote message={t("dash.modulesError")} retryLabel={t("app.retry")} onRetry={overview.reload} />
        )}
      </section>
    </>
  );
}
