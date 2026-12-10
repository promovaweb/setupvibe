/**
 * Dashboard (`/`), single view without tabs (spec 0057, DEC-006).
 *
 * Renders `PageHeader` and `HomeSections` directly: named thematic sections
 * on a max-3-column fluid grid (`Máquina e recursos`, `Ferramentas e itens
 * instalados`, `Saúde e manutenção`, `Contêineres e virtualização`,
 * `Rede e acesso`, `Serviço e sistema`) with content-proportional cards fed
 * only by existing API routes and live WebSocket updates (`stats`, `overview`).
 *
 * Legacy links such as `/?tab=history` open the same Painel cleanly; full
 * history and 48 h forecast live in the Machine module (`/machine`).
 */
import { useEffect } from "react";
import { navItems } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { PageHeader } from "../../components/shell/PageHeader.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { useTopic } from "../../lib/live.ts";
import type { Overview } from "../../lib/types.ts";
import { HomeSections } from "./HomeSections.tsx";
import { useResource } from "./useResource.ts";

export function DashboardPage() {
  const { t } = useI18n();
  const { modules, session, system } = useApp();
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
      <HomeSections
        overview={overview}
        items={items}
        system={system}
        dockerEnabled={session?.dockerEnabled ?? false}
      />
    </>
  );
}
