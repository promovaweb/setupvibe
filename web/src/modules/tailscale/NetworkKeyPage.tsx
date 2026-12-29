/**
 * Dedicated page showing how to generate an entry key for a new server in the
 * terminal (`/tailscale/network/key`, spec 0117, T041, AC-018, AC-027).
 *
 * The entry key is never created or displayed on the web.
 */
import { ArrowLeft, KeyRound, Terminal } from "lucide-react";
import { Link } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { CliCommandCard } from "../../components/tailscale/CliCommandCard.tsx";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./network-messages.ts";

export function NetworkKeyPage() {
  const { t } = useI18n();
  const data = useResource(api.tailscaleNetworkKey, []);
  const info = data.data;
  const hours = info ? Math.max(1, Math.round(info.expirySeconds / 3600)) : 1;
  const tag = info?.key.tags[0] ?? "tag:setupvibe";

  return (
    <>
      <PageHeader
        title={t("tsn.key.title")}
        description={t("tsn.key.sub")}
        icon={Terminal}
        actions={
          <Button variant="outline" asChild>
            <Link href="/tailscale/network">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("tsn.back")}
            </Link>
          </Button>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!info}
        skeleton={<Skeleton className="h-44 w-full" />}
        error={t("tsn.key.error")}
        onRetry={data.reload}
      >
        {info ? (
          <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter xl:grid-cols-12">
            <div className="xl:col-span-7">
              <CliCommandCard
                title={t("tsn.key.cardTitle")}
                description={t("tsn.key.cardBody", { tag, hours })}
                command={info.command}
              />
            </div>
            <div className="xl:col-span-5">
              <Panel aria-labelledby="sv-tsn-key-props">
                <PanelHeader id="sv-tsn-key-props" title={t("tsn.key.propsTitle")} icon={KeyRound} />
                <div className="p-4">
                  <Facts
                    rows={[
                      [t("tsn.key.singleUse"), info.key.reusable ? t("tsn.enroll.no") : t("tsn.enroll.yes")],
                      [t("tsn.key.preauthorized"), info.key.preauthorized ? t("tsn.enroll.yes") : t("tsn.enroll.no")],
                      [t("tsn.key.tag"), <span className="font-mono text-sm">{tag}</span>],
                      [t("tsn.key.expiry"), t("tsn.key.hours", { n: hours })],
                    ]}
                  />
                </div>
              </Panel>
            </div>
          </div>
        ) : null}
      </RegionState>
    </>
  );
}
