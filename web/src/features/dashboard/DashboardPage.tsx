/**
 * Dashboard (`/`), in two tabs (specs 0046 and 0057).
 *
 * The Overview tab renders `HomeSections`: named thematic sections on a
 * max-3-column fluid grid (`Máquina e recursos`, `Ferramentas e itens instalados`,
 * `Saúde e manutenção`, `Contêineres e virtualização`, `Rede e acesso`,
 * `Serviço e sistema`) with content-proportional cards fed only by existing
 * API routes and live WebSocket updates (`stats`, `overview`).
 *
 * The History tab (`/?tab=history`) shows the full-width `HistoryChart` for
 * 6 hours or 7 days.
 */
import { useEffect, useId } from "react";
import { navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { TabPanel, Tabs, useTabsId } from "../../components/ui/tabs.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import type { Overview } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { HistoryChart } from "./HistoryChart.tsx";
import { HomeSections } from "./HomeSections.tsx";
import { useResource } from "./useResource.ts";

export function DashboardPage() {
  const { t } = useI18n();
  const { modules, session, system } = useApp();
  const url = useUrlState();
  const base = useTabsId();
  const historyId = useId();
  const tab = url.get("tab") === "history" ? "history" : "overview";
  const overview = useResource<Overview>(api.overview, []);
  const pushed = useTopic<Overview>("overview");
  const { set } = overview;
  useEffect(() => {
    if (pushed) set(pushed.data);
  }, [pushed, set]);
  const items = navItems(modules, session?.dockerEnabled ?? false, false, system?.edition);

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
          <HomeSections
            overview={overview}
            items={items}
            system={system}
            dockerEnabled={session?.dockerEnabled ?? false}
          />
        )}
      </TabPanel>
    </>
  );
}
