/**
 * Dedicated detail page of one machine in the Tailscale network
 * (`/tailscale/network/devices/:id`, spec 0117, T041).
 */
import { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Laptop, Network, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { Link, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import "./network-messages.ts";

function DeviceSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function NetworkDevicePage() {
  const { t, language } = useI18n();
  const { id: rawId } = useParams<{ id: string }>();
  const id = decodeSegment(rawId);
  const data = useResource(() => api.tailscaleNetworkDevice(id), [id]);
  const [ask, setAsk] = useState<OperationAsk>();
  const payload = data.data;
  const device = payload?.device;

  const approve = () => {
    if (!device || device.authorized) return;
    setAsk({
      title: t("tsn.dev.approve"),
      request: { command: ["tailscale", "device", "approve"], args: [device.id], options: {} },
      done: t("tsn.dev.approveDone"),
    });
  };

  const toggleExpiry = () => {
    if (!device) return;
    const nextState = device.keyExpiryDisabled ? "on" : "off";
    setAsk({
      title: device.keyExpiryDisabled ? t("tsn.dev.expiryOn") : t("tsn.dev.expiryOff"),
      warning: device.keyExpiryDisabled ? t("tsn.dev.expiryOnWarn") : t("tsn.dev.expiryOffWarn"),
      request: { command: ["tailscale", "device", "expiry"], args: [device.id, nextState], options: {} },
      done: t("tsn.dev.expiryDone"),
    });
  };

  return (
    <>
      <PageHeader
        title={device?.name ?? id}
        meta={
          device ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={device.authorized ? "ok" : "warn"}>
                {device.authorized ? t("tsn.net.approvedBadge") : t("tsn.net.waitingBadge")}
              </StatusBadge>
              {device.self ? <StatusBadge tone="ok">{t("tsn.net.thisMachine")}</StatusBadge> : null}
              {device.updateAvailable ? <StatusBadge tone="warn">{t("tsn.net.updateAvailable")}</StatusBadge> : null}
              {device.addresses[0] ? <span className="num font-mono text-sm text-ink-2">{device.addresses[0]}</span> : null}
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/tailscale/network">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("tsn.back")}
              </Link>
            </Button>
            <Button onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />

      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!payload}
        skeleton={<DeviceSkeleton />}
        error={t("tsn.dev.error")}
        onRetry={data.reload}
      >
        {payload && !payload.available ? (
          <EmptyNote
            className="max-w-none"
            icon={payload.scope ? ShieldAlert : KeyRound}
            title={t("tsn.net.unavailableTitle")}
            body={
              payload.scope
                ? `${t("tsn.net.missingScope", { scope: payload.scope })} ${payload.reason ?? ""}`.trim()
                : (payload.reason ?? t("tsn.cred.emptyBody"))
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
        ) : device ? (
          <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter xl:grid-cols-12">
            <div className="xl:col-span-8">
              <Panel aria-labelledby="sv-tsn-dev-facts">
                <PanelHeader id="sv-tsn-dev-facts" title={t("tsn.dev.details")} icon={Laptop} />
                <div className="p-4">
                  <Facts
                    columns
                    rows={[
                      [t("tsn.net.colId"), <span className="num font-mono text-sm">{device.id}</span>],
                      [t("tsn.net.colName"), device.name],
                      [t("tsn.net.colTags"), device.tags.length ? <span className="font-mono text-sm">{device.tags.join(", ")}</span> : undefined],
                      [t("tsn.net.colOwner"), device.user || undefined],
                      [t("tsn.net.colSeen"), device.connected ? t("tsn.net.connectedNow") : device.lastSeen ? dateTime(device.lastSeen, language) : t("tsn.net.neverSeen")],
                      [t("tsn.net.colExpiry"), device.keyExpiryDisabled ? t("tsn.net.noExpiry") : device.keyExpiry ? dateTime(device.keyExpiry, language) : undefined],
                      [t("tsn.dev.addresses"), device.addresses.length ? <span className="font-mono text-sm break-all">{device.addresses.join(", ")}</span> : undefined],
                      [t("tsn.dev.os"), device.os || undefined],
                      [t("tsn.dev.clientVersion"), device.clientVersion || undefined],
                    ]}
                  />
                </div>
              </Panel>
            </div>

            <div className="xl:col-span-4">
              <Panel aria-labelledby="sv-tsn-dev-actions">
                <PanelHeader id="sv-tsn-dev-actions" title={t("tsn.dev.actions")} icon={KeyRound} />
                <div className="flex flex-col gap-3 p-4">
                  {!device.authorized ? (
                    <Button variant="primary" onClick={approve}>
                      <CheckCircle2 size={16} aria-hidden="true" />
                      {t("tsn.dev.approve")}
                    </Button>
                  ) : null}

                  <Button variant="outline" onClick={toggleExpiry}>
                    <KeyRound size={16} aria-hidden="true" />
                    {device.keyExpiryDisabled ? t("tsn.dev.expiryOn") : t("tsn.dev.expiryOff")}
                  </Button>

                  <Button variant="outline" asChild>
                    <Link href={`/tailscale/network/devices/${encodeURIComponent(device.id)}/remove`}>
                      <Trash2 size={16} aria-hidden="true" />
                      {t("tsn.dev.remove")}
                    </Link>
                  </Button>
                </div>
              </Panel>
            </div>
          </div>
        ) : (
          <EmptyNote
            className="max-w-none"
            icon={Network}
            title={t("tsn.dev.notFound")}
            body={t("tsn.dev.notFoundWhy", { id })}
            action={
              <Button variant="primary" asChild>
                <Link href="/tailscale/network">
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("tsn.back")}
                </Link>
              </Button>
            }
          />
        )}
      </RegionState>

      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed) => {
            setAsk(undefined);
            if (changed) data.reload();
          }}
        />
      ) : null}
    </>
  );
}
