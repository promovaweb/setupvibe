/**
 * Network view inside the Tailscale module (`/tailscale/network`, spec 0117, T041).
 *
 * Lists all tailnet machines read from the Tailscale API, with a summary strip
 * (approved, waiting, expiring soon) and links to policy preparation and the
 * CLI entry key command.
 */
import { FileDiff, KeyRound, Network, ShieldAlert, Terminal } from "lucide-react";
import { Link } from "wouter";
import { SummaryStrip } from "../../components/data/SummaryStrip.tsx";
import { NetworkDevicesTable } from "../../components/tailscale/NetworkDevicesTable.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Skeleton } from "../../components/ui/misc.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { conceptIcon } from "../../lib/icons.ts";
import { useI18n } from "../../lib/i18n.tsx";
import "./network-messages.ts";

function NetworkSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-4">
      <Skeleton className="h-24 w-full" />
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </div>
  );
}

export function NetworkView() {
  const { t } = useI18n();
  const data = useResource(api.tailscaleNetwork, []);
  const net = data.data;
  const devices = net?.devices ?? [];
  const summary = net?.summary ?? {
    total: devices.length,
    approved: devices.filter((d) => d.authorized).length,
    waiting: devices.filter((d) => !d.authorized).length,
    expiringSoon: 0,
  };

  return (
    <RegionState
      loading={data.loading}
      failed={data.failed}
      ready={!!net}
      skeleton={<NetworkSkeleton />}
      error={t("tsn.net.error")}
      onRetry={data.reload}
    >
      {net && !net.available ? (
        <EmptyNote
          className="max-w-none"
          icon={net.scope ? ShieldAlert : KeyRound}
          title={t("tsn.net.unavailableTitle")}
          body={
            net.scope
              ? `${t("tsn.net.missingScope", { scope: net.scope })} ${net.reason ?? ""}`.trim()
              : (net.reason ?? t("tsn.cred.emptyBody"))
          }
          action={
            <Button variant="primary" asChild>
              <Link href="/tailscale/credential/connect">
                <KeyRound size={16} aria-hidden="true" />
                {t("tsn.cred.connect")}
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" asChild>
              <Link href="/tailscale/network/prepare">
                <FileDiff size={16} aria-hidden="true" />
                {t("tsn.net.prepare")}
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/tailscale/network/key">
                <Terminal size={16} aria-hidden="true" />
                {t("tsn.net.key")}
              </Link>
            </Button>
          </div>

          {devices.length ? (
            <>
              <SummaryStrip
                label={t("strip.label", { name: t("tsn.net.title") })}
                style={enter(1)}
                className="enter-rise"
                figures={[
                  { label: t("tsn.net.total"), icon: conceptIcon("network"), value: summary.total },
                  { label: t("tsn.net.approved"), icon: conceptIcon("ok"), value: summary.approved, tone: "ok" },
                  { label: t("tsn.net.waiting"), icon: conceptIcon("warn"), value: summary.waiting, tone: summary.waiting > 0 ? "warn" : undefined },
                  { label: t("tsn.net.expiring"), icon: conceptIcon("key"), value: summary.expiringSoon, tone: summary.expiringSoon > 0 ? "warn" : undefined },
                ]}
              >
                <Distribution
                  label={t("tsn.net.title")}
                  parts={[
                    { key: "approved", label: t("tsn.net.approved"), value: summary.approved, tone: "ok" },
                    { key: "waiting", label: t("tsn.net.waiting"), value: summary.waiting, tone: "warn" },
                  ]}
                />
              </SummaryStrip>

              <div style={enter(2)} className="enter-rise min-w-0">
                <NetworkDevicesTable devices={devices} />
              </div>
            </>
          ) : (
            <EmptyNote
              className="max-w-none"
              icon={Network}
              title={t("tsn.net.emptyTitle")}
              body={t("tsn.net.emptyBody", { tailnet: net?.tailnet ?? t("tsn.unknownTailnet") })}
            />
          )}
        </div>
      )}
    </RegionState>
  );
}
