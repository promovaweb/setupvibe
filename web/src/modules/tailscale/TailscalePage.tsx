/**
 * Tailscale of the web (spec 0034, US-005): this machine in the tailnet,
 * what it serves, the warnings of the client, the other machines with the
 * kind of connection of each, and the network check. Without the client the
 * module offers the plan that installs it. On the Remote edition a client
 * that needs login gets the login address as text and as a QR code drawn in
 * the browser; the other editions leave the login to the terminal, as the
 * TUI does.
 *
 * The reading is asked again every 15 seconds, the pace of the TUI. Keys:
 * `n` checks the network and `u` reads again.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Download, Globe, HeartPulse, Laptop, LogIn, Network, Radar, RefreshCw, TriangleAlert, Unplug, Waypoints } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { QrCode } from "../../components/ui/qr.tsx";
import { Distribution } from "../../components/viz/Distribution.tsx";
import { useApp } from "../../app/state.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes, dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { isTextTarget } from "../../lib/shortcuts.ts";
import type { TailscalePeer } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { NetcheckPanel } from "./NetcheckPanel.tsx";

/** Same pace as the Tailscale screen of the TUI. */
export const REFRESH_MS = 15_000;

function daysUntil(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? undefined : Math.max(0, Math.round((time - Date.now()) / 86_400_000));
}

/** The first items of a long list and how many are left out: the whole list is the output of `tailscale status`. */
/** An address with a place to break after each dot: a narrow card never cuts a name in the middle. */
const address = (text: string): ReactNode[] => text.split(/(?<=\.)/).flatMap((part, index) => (index ? [<wbr key={index} />, part] : [part]));
const few = (items: readonly string[], max: number) => (items.length > max ? `${items.slice(0, max).join(", ")} +${items.length - max}` : items.join(", "));

/** The screen while the tailnet is read: this machine beside two small cards, then the table of the other machines. */
function TailscaleSkeleton() {
  return (
    <div aria-hidden="true" className="grid gap-gutter xl:grid-cols-12">
      <div data-skeleton-cell="" className="flex flex-col gap-4 rounded-lg border border-rule bg-raised p-4 xl:col-span-8">
        <Skeleton className="h-5 w-32" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      </div>
      <div className="grid gap-gutter xl:col-span-4">
        {[0, 1].map((cell) => (
          <div key={cell} data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
      <div data-skeleton-cell="" className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4 xl:col-span-12">
        <Skeleton className="h-5 w-40" />
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

export function TailscalePage() {
  const { t, language } = useI18n();
  const { system } = useApp();
  const url = useUrlState();
  const data = useResource(api.tailscale, []);
  const { reload } = data;
  const [ask, setAsk] = useState<OperationAsk>();
  const [checking, setChecking] = useState(0);
  const [loginUrl, setLoginUrl] = useState<string>();
  const status = data.data;
  const peers = status?.peers ?? [];
  const open = peers.find((peer) => peer.name === url.get("peer"));
  const self = status?.self;
  const remote = system?.edition === "remote";

  useEffect(() => {
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || isTextTarget(event.target) || document.querySelector("dialog[open]")) return;
      if (event.key === "n" && status?.installed) setChecking((value) => value + 1);
      else if (event.key === "u") reload();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const connection = (peer: TailscalePeer) => (!peer.online ? t("ts.offline") : peer.curAddr ? t("ts.direct") : `${t("ts.relay")} ${peer.relay}`.trim());
  const expiry = (iso: string | undefined) => {
    const days = daysUntil(iso);
    return days === undefined ? undefined : `${dateTime(iso, language)} (${days} ${t("ts.days")})`;
  };
  const columns = useMemo<GridColumn<TailscalePeer>[]>(
    () => [
      { id: "name", header: t("ts.c.name"), accessorKey: "name", grow: true },
      { id: "os", header: t("ts.c.os"), accessorKey: "os", wide: true },
      { id: "ip", header: "IP", accessorFn: (peer) => peer.ips[0] ?? "", cell: (cell) => <span className="num font-mono text-sm">{cell.row.original.ips[0] ?? "—"}</span> },
      { id: "conn", header: t("ts.col.conn"), accessorFn: (peer) => connection(peer), cell: (cell) => <StatusBadge tone={!cell.row.original.online ? "off" : cell.row.original.curAddr ? "ok" : "warn"}>{connection(cell.row.original)}</StatusBadge> },
      { id: "seen", header: t("ts.c.seen"), accessorFn: (peer) => peer.lastSeen ?? "", wide: true, nowrap: true, cell: (cell) => (cell.row.original.online ? t("ts.now") : dateTime(cell.row.original.lastSeen, language) || "—") },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language],
  );

  const install = () => setAsk({ title: t("inv.op.install", { ids: "tailscale" }), request: { command: ["install"], args: ["tailscale"] } });
  const login = () => setAsk({ title: t("ts.login"), request: { command: ["tailscale", "login"], options: { "url-only": true } } });
  const needsLogin = !!status?.installed && status.state === "NeedsLogin";

  return (
    <>
      <PageHeader
        title={t("tab.tailscale")}
        description={t("sub.tailscale")}
        actions={
          <>
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
            {status?.installed ? (
              <Button onClick={() => setChecking((value) => value + 1)}>
                <Radar size={16} aria-hidden="true" />
                {t("ts.netcheck")}
              </Button>
            ) : null}
            {needsLogin && remote ? (
              <Button variant="primary" onClick={login}>
                <LogIn size={16} aria-hidden="true" />
                {t("ts.login")}
              </Button>
            ) : null}
          </>
        }
      />
      <RegionState
        loading={data.loading}
        failed={data.failed}
        ready={!!status}
        skeleton={<TailscaleSkeleton />}
        error={t("ts.error")}
        onRetry={reload}
        empty={!!status && !status.installed}
        whenEmpty={
          <EmptyNote
            icon={Unplug}
            title={t("ts.notInstalled")}
            body={t("ts.installBody")}
            action={
              <Button variant="primary" onClick={install}>
                <Download size={16} aria-hidden="true" />
                {t("btn.install")}
              </Button>
            }
          />
        }
      >
        {loginUrl ? (
          <Panel aria-labelledby="sv-ts-login">
            <PanelHeader id="sv-ts-login" title={t("ts.login")} icon={LogIn} />
            <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start">
              <QrCode value={loginUrl} label={t("ts.qr")} className="size-44 shrink-0 rounded-sm" />
              <div className="flex min-w-0 flex-col gap-3">
                <p className="text-ink-2">{t("ts.loginBody")}</p>
                <a href={loginUrl} target="_blank" rel="noreferrer" className="font-mono text-sm break-all text-accent">
                  {loginUrl}
                </a>
              </div>
            </div>
          </Panel>
        ) : null}
        {/* Twelve columns: this machine beside its services and its health, in cards of one height (spec 0045, FR-002). */}
        <div data-layout="fluid" style={enter(1)} className="enter-rise grid gap-gutter xl:grid-cols-12">
          <Panel aria-labelledby="sv-ts-self" className="xl:col-span-8">
            <PanelHeader id="sv-ts-self" title={t("ts.self")} icon={Laptop}>
              <StatusBadge tone={status?.state === "Running" ? "ok" : "warn"}>{t(`ts.state.${status?.state || "NoState"}`)}</StatusBadge>
            </PanelHeader>
            <div className="p-4">
              <Facts
                columns
                rows={[
                  [t("ts.name"), self?.name],
                  ["DNS", self ? <span className="font-mono text-sm break-words">{address(self.dnsName)}</span> : undefined],
                  [t("ts.ips"), self?.ips.join(", ")],
                  [t("ts.tailnet"), status?.tailnet?.name],
                  ["MagicDNS", status?.tailnet ? (status.tailnet.magicDNSEnabled ? status.tailnet.magicDNSSuffix : t("ts.no")) : undefined],
                  [t("ts.version"), status?.version],
                  [t("ts.keyExpiry"), expiry(self?.keyExpiry) ?? t("accounts.never")],
                  [t("ts.exitNode"), status?.exitNodeInUse ?? (self?.exitNodeOption ? t("ts.offered") : t("ts.none"))],
                  [t("ts.tags"), self?.tags.length ? self.tags.join(", ") : undefined],
                  [t("ts.routes"), self?.routes.length ? few(self.routes, 4) : undefined],
                  [t("ts.caps"), self?.capabilities.length ? few(self.capabilities, 4) : undefined],
                ]}
              />
              {needsLogin && !remote ? (
                <div className="flex flex-col gap-2 pt-4">
                  <p className="text-ink-2">{t("ts.startHint")}</p>
                  <CopyCommand command="sudo tailscale up" />
                </div>
              ) : null}
            </div>
          </Panel>
          <div className="grid min-w-0 gap-gutter xl:col-span-4">
            <Panel aria-labelledby="sv-ts-serve">
              <PanelHeader id="sv-ts-serve" title={t("ts.c.services")} icon={Globe} />
              {status?.serve.length ? (
                <ul className="flex flex-col gap-1 p-4">
                  {status.serve.map((line) => (
                    <li key={line} className="font-mono text-sm [overflow-wrap:anywhere]">
                      {address(line)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-4 text-sm text-ink-2">{t("ts.noServe")}</p>
              )}
            </Panel>
            <Panel aria-labelledby="sv-ts-health">
              <PanelHeader id="sv-ts-health" title={t("ts.c.health")} icon={HeartPulse}>
                <StatusBadge tone={status?.health.length ? "warn" : "ok"}>{status?.health.length ? t(status.health.length === 1 ? "ts.healthOne" : "ts.healthMany", { n: status.health.length }) : t("state.ok")}</StatusBadge>
              </PanelHeader>
              {status?.health.length ? (
                <ul className="flex flex-col gap-2 p-4">
                  {status.health.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-sm break-words">
                      <TriangleAlert size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
                      <span className="min-w-0">{line}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-4 text-sm text-ink-2">{t("ts.healthy")}</p>
              )}
            </Panel>
          </div>
        </div>
        {checking ? <NetcheckPanel turn={checking} /> : null}
        <div style={enter(2)} className="enter-rise flex flex-col gap-gutter lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <Panel aria-labelledby="sv-ts-peers">
              <PanelHeader id="sv-ts-peers" title={t("ts.peers")} icon={Waypoints} />
              {peers.length ? (
                <div className="p-4 pb-1">
                  {/* How the machines below are reached: a count of the same rows. */}
                  <Distribution
                    label={t("ts.peers")}
                    parts={[
                      { key: "direct", label: t("ts.direct"), value: peers.filter((peer) => peer.online && peer.curAddr).length, tone: "ok" },
                      { key: "relay", label: t("ts.relay"), value: peers.filter((peer) => peer.online && !peer.curAddr).length, tone: "warn" },
                      { key: "offline", label: t("ts.offline"), value: peers.filter((peer) => !peer.online).length, tone: "off" },
                    ]}
                  />
                </div>
              ) : null}
              {peers.length ? <DataGrid flush label={t("ts.c.peers")} columns={columns} rows={peers} rowId={(peer) => peer.name} activeId={open?.name} href={(peer) => url.href({ peer: peer.name })} link="name" /> : <EmptyNote framed={false} className="p-4" icon={Network} title={t("ts.noPeers")} body={t("ts.noPeersWhy")} />}
            </Panel>
          </div>
          {open ? (
            <DetailPanel title={open.name} closeHref={url.href({ peer: null })} closeLabel={t("detail.close")}>
              <Facts
                rows={[
                  ["DNS", <span className="font-mono text-sm break-words">{address(open.dnsName)}</span>],
                  [t("ts.ips"), open.ips.join(", ")],
                  [t("ts.c.os"), open.os],
                  [t("ts.user"), open.user],
                  [t("ts.col.conn"), connection(open)],
                  [t("ts.c.address"), open.curAddr || undefined],
                  [t("ts.traffic"), `${bytes(open.rxBytes, language)} ${t("dash.down")}, ${bytes(open.txBytes, language)} ${t("dash.up")}`],
                  [t("ts.keyExpiry"), expiry(open.keyExpiry)],
                  [t("ts.tags"), open.tags.length ? open.tags.join(", ") : undefined],
                  [t("ts.exitNode"), open.exitNode ? t("ts.inUse") : open.exitNodeOption ? t("ts.offered") : undefined],
                ]}
              />
            </DetailPanel>
          ) : null}
        </div>
      </RegionState>
      {ask ? (
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            setAsk(undefined);
            const address = view?.result?.data?.auth_url;
            if (typeof address === "string" && /^https:\/\//.test(address)) setLoginUrl(address);
            if (changed) reload();
          }}
        />
      ) : null}
    </>
  );
}
