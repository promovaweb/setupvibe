/**
 * Full-page detail for one Proxmox network interface
 * (`/proxmox/:connection/network/:node/:iface`, spec 0111, Lote U3).
 */
import { useId, useState } from "react";
import { ArrowLeft, Network, Pencil, RefreshCw, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import { failureKey, failureKind, guestHref } from "./model.ts";
import { removeBlock } from "./network.ts";
import { NetworkDialog } from "./NetworkDialog.tsx";
import { InterfaceFacts, NetworkMarks } from "./NetworkList.tsx";
import { NetworkRemoveDialog } from "./NetworkRemoveDialog.tsx";
import { serverHref } from "./routes.ts";

export function NetworkDetailPage() {
  const { t } = useI18n();
  const [, navigate] = useLocation();
  const params = useParams<{ connection?: string; node?: string; iface?: string }>();
  const connection = decodeSegment(params.connection);
  const node = decodeSegment(params.node);
  const iface = decodeSegment(params.iface);
  const backHref = serverHref(connection, "network");
  const whyId = useId();

  const [turn, setTurn] = useState(0);
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<"edit" | "remove">();

  const list = useResource(async () => {
    try {
      setFailure(undefined);
      return await api.proxmoxNetwork(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const row = list.data?.interfaces.find((entry) => entry.node === node && entry.name === iface);
  const use = useResource(() => (row ? api.proxmoxInterface(connection, row.node, row.name) : Promise.resolve(undefined)), [connection, row?.node, row?.name, turn]);
  const read = use.data?.interface;
  const usedBy = read && read.name === iface && read.node === node ? read.usedBy : undefined;
  const block = row ? removeBlock(row) : undefined;
  const reason = failureKey(failureKind(failure));

  const reload = () => {
    list.reload();
    setTurn((value) => value + 1);
  };

  return (
    <>
      <PageHeader
        title={row?.name ?? iface}
        icon={Network}
        meta={row ? <div className="flex flex-wrap items-center gap-2"><NetworkMarks row={row} /></div> : undefined}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
            {row ? (
              <>
                <Button onClick={() => setAsked("edit")} disabled={!row.editable} aria-describedby={row.editable ? undefined : whyId}>
                  <Pencil size={16} aria-hidden="true" />
                  {t("pve.edit")}
                </Button>
                <Button variant="danger" onClick={() => setAsked("remove")} disabled={block !== undefined} aria-describedby={block ? whyId : undefined}>
                  <Trash2 size={16} aria-hidden="true" />
                  {t("pve.nw.remove")}
                </Button>
              </>
            ) : null}
            <Button type="button" onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {list.loading && !row ? (
        <DetailSkeleton />
      ) : list.failed && !list.data ? (
        <ErrorNote message={t(reason)} hint={t(reason === "pve.err.forbidden" ? "pve.nw.forbidden.fix" : `${reason}.fix`)} retryLabel={t("app.retry")} onRetry={reload} />
      ) : row ? (
        <div className="flex flex-col gap-gutter">
          {block ? (
            <p id={whyId} className="text-sm text-ink-2">
              {t(`pve.nw.why.${block}`, { node: row.node })}
            </p>
          ) : null}
          {row.management ? <p className="text-sm text-ink-2">{t("pve.nw.managementWhy", { node: row.node })}</p> : null}
          {row.pending ? <p className="text-sm text-ink-2">{t("pve.nw.pendingWhy")}</p> : null}
          <Panel aria-labelledby="sv-pve-net-facts" style={enter(1)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-net-facts" title={t("pve.dt.details")} icon={Network} />
            <div className="p-4">
              <InterfaceFacts row={row} columns />
            </div>
          </Panel>
          <Panel aria-labelledby="sv-pve-net-used" style={enter(2)} className="enter-rise h-auto">
            <PanelHeader id="sv-pve-net-used" title={t("pve.nw.usedBy")} icon={conceptIcon("vm")} />
            <div className="p-4">
              {usedBy ? (
                usedBy.guests.length || usedBy.guestsNotRead.length || usedBy.parent || usedBy.vlans.length ? (
                  <Facts
                    columns
                    rows={[
                      ...(usedBy.guests.length
                        ? [
                            [
                              t("pve.nw.guests"),
                              <ul className="flex flex-col gap-1">
                                {usedBy.guests.map((guest) => (
                                  <li key={`${guest.vmid}/${guest.nic}`} className="flex flex-wrap items-baseline gap-x-2">
                                    <Link href={guestHref(connection, guest.vmid)} className="min-w-0 break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                                      {guest.name || String(guest.vmid)}
                                    </Link>
                                    <span className="num text-ink-2">
                                      {guest.vmid} {guest.nic}
                                    </span>
                                  </li>
                                ))}
                              </ul>,
                            ] as const,
                          ]
                        : []),
                      ...(usedBy.guestsNotRead.length ? [[t("pve.nw.unread"), t("pve.nw.unreadHelp", { ids: usedBy.guestsNotRead.join(", ") })] as const] : []),
                      ...(usedBy.parent ? [[t("pve.nw.parent"), usedBy.parent] as const] : []),
                      ...(usedBy.vlans.length ? [[t("pve.nw.vlans"), usedBy.vlans.join(", ")] as const] : []),
                    ]}
                  />
                ) : (
                  <p className="text-sm text-ink-2">{t("pve.nw.unused")}</p>
                )
              ) : use.failed ? (
                <ErrorNote message={t("pve.nw.useError")} retryLabel={t("app.retry")} onRetry={use.reload} />
              ) : (
                <div aria-busy="true" className="flex flex-col gap-2">
                  <Skeleton className="h-5 w-full" />
                  <Skeleton className="h-5 w-2/3" />
                </div>
              )}
            </div>
          </Panel>
        </div>
      ) : (
        <EmptyNote
          className="max-w-none"
          icon={Network}
          title={t("pve.dt.notFound.network")}
          body={t("pve.dt.notFoundBody", { id: `${node}/${iface}`, name: connection })}
          action={
            <Button variant="primary" asChild>
              <Link href={backHref}>
                <ArrowLeft size={16} aria-hidden="true" />
                {t("pve.dt.back")}
              </Link>
            </Button>
          }
        />
      )}

      {asked === "edit" && row && list.data ? (
        <NetworkDialog
          connection={connection}
          network={list.data}
          row={row}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
      {asked === "remove" && row ? (
        <NetworkRemoveDialog
          connection={connection}
          row={row}
          managementUnknown={!list.data?.nodes.find((state) => state.node === row.node)?.management.length}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) navigate(backHref);
          }}
        />
      ) : null}
    </>
  );
}
