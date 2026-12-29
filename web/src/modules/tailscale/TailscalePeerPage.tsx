/**
 * Dedicated detail page of one Tailscale peer (`/tailscale/peers/:peer`, spec 0111).
 *
 * Replaces the old side DetailPanel (`?peer=`): displays every peer fact in
 * two columns on mobile, with a Back link to `/tailscale/peers`.
 */
import type { ReactNode } from "react";
import { ArrowLeft, Laptop, Network, RefreshCw } from "lucide-react";
import { Link, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { api } from "../../lib/api.ts";
import { bytes, dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { decodeSegment } from "../../lib/url.ts";
import type { TailscalePeer } from "../../lib/types.ts";

addWebMessages({
  "pt-BR": {
    "ts.peer.back": "Voltar",
    "ts.peer.details": "Detalhes da máquina",
    "ts.peer.notFound": "Máquina não encontrada",
    "ts.peer.notFoundWhy": "Não existe máquina chamada {name} nesta tailnet.",
  },
  en: {
    "ts.peer.back": "Back",
    "ts.peer.details": "Machine details",
    "ts.peer.notFound": "Machine not found",
    "ts.peer.notFoundWhy": "No machine named {name} exists in this tailnet.",
  },
});

const address = (text: string): ReactNode[] => text.split(/(?<=\.)/).flatMap((part, index) => (index ? [<wbr key={index} />, part] : [part]));

function daysUntil(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? undefined : Math.max(0, Math.round((time - Date.now()) / 86_400_000));
}

function PeerSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
        {Array.from({ length: 9 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function TailscalePeerPage() {
  const { t, language } = useI18n();
  const { peer: rawPeer } = useParams<{ peer: string }>();
  const name = decodeSegment(rawPeer);
  const data = useResource(api.tailscale, []);
  const status = data.data;
  const peer = (status?.peers ?? []).find((entry) => entry.name === name);

  const connection = (entry: TailscalePeer) => (!entry.online ? t("ts.offline") : entry.curAddr ? t("ts.direct") : `${t("ts.relay")} ${entry.relay}`.trim());
  const seen = (entry: TailscalePeer) => (entry.online ? t("ts.now") : dateTime(entry.lastSeen, language) || "—");
  const expiry = (iso: string | undefined) => {
    const days = daysUntil(iso);
    return days === undefined ? undefined : `${dateTime(iso, language)} (${days} ${t("ts.days")})`;
  };

  return (
    <>
      <PageHeader
        title={peer?.name ?? name}
        meta={
          peer ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={!peer.online ? "off" : peer.curAddr ? "ok" : "warn"}>{connection(peer)}</StatusBadge>
              {peer.os ? <span className="text-sm text-ink-2">{peer.os}</span> : null}
              {peer.ips[0] ? <span className="num font-mono text-sm text-ink-2">{peer.ips[0]}</span> : null}
            </div>
          ) : undefined
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/tailscale/peers">
                <ArrowLeft size={16} aria-hidden="true" />
                {t("ts.peer.back")}
              </Link>
            </Button>
            <Button onClick={data.reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </>
        }
      />

      <RegionState loading={data.loading} failed={data.failed} ready={!!status} skeleton={<PeerSkeleton />} error={t("ts.error")} onRetry={data.reload}>
        {peer ? (
          <Panel aria-labelledby="sv-ts-peer" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-ts-peer" title={t("ts.peer.details")} icon={Laptop} />
            <div className="p-4">
              <Facts
                columns
                rows={[
                  ["DNS", <span className="font-mono text-sm break-words">{address(peer.dnsName)}</span>],
                  [t("ts.ips"), peer.ips.join(", ")],
                  [t("ts.c.os"), peer.os],
                  [t("ts.user"), peer.user],
                  [t("ts.col.conn"), connection(peer)],
                  [t("ts.c.seen"), seen(peer)],
                  [t("ts.c.address"), peer.curAddr || undefined],
                  [t("ts.traffic"), `${bytes(peer.rxBytes, language)} ${t("dash.down")}, ${bytes(peer.txBytes, language)} ${t("dash.up")}`],
                  [t("ts.keyExpiry"), expiry(peer.keyExpiry)],
                  [t("ts.tags"), peer.tags.length ? peer.tags.join(", ") : undefined],
                  [t("ts.exitNode"), peer.exitNode ? t("ts.inUse") : peer.exitNodeOption ? t("ts.offered") : undefined],
                ]}
              />
            </div>
          </Panel>
        ) : (
          <EmptyNote
            className="max-w-none"
            icon={Network}
            title={t("ts.peer.notFound")}
            body={t("ts.peer.notFoundWhy", { name })}
            action={
              <Button variant="primary" asChild>
                <Link href="/tailscale/peers">
                  <ArrowLeft size={16} aria-hidden="true" />
                  {t("ts.peer.back")}
                </Link>
              </Button>
            }
          />
        )}
      </RegionState>
    </>
  );
}
