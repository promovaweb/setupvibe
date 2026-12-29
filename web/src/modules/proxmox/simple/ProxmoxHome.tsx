/**
 * The simple `/proxmox` (spec 0121, mockup of lote PE2a). Order of the page:
 *
 * 1. the fix of each server whose token has no permission, first of all;
 * 2. the summary band, only with several servers;
 * 3. one card per server (a cluster lists its nodes inside its card);
 * 4. the VMs and containers, right under the cards, the reason to come here.
 *
 * Everything arrives by props; "Nova VM" and "Novo container" only show when
 * some token may create. While the servers are read, the skeleton has the
 * shape of the page.
 */
import { useMemo, useState } from "react";
import { Plus, RefreshCw, SearchX } from "lucide-react";
import { SummaryStrip } from "../../../components/data/SummaryStrip.tsx";
import { ActionText, PageHeader, enter } from "../../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../../components/state/RegionState.tsx";
import { Button } from "../../../components/ui/button.tsx";
import { Input } from "../../../components/ui/input.tsx";
import { Panel, PanelHeader, Skeleton } from "../../../components/ui/misc.tsx";
import { conceptIcon } from "../../../lib/icons.ts";
import { GuestTable, type GuestAction } from "./GuestTable.tsx";
import { useSimpleText } from "./messages.ts";
import { totals, type SimpleGuest, type SimpleServer } from "./model.ts";
import { PermissionFix } from "./PermissionFix.tsx";
import { ServerCard, type ServerAction } from "./ServerCard.tsx";

export interface ProxmoxHomeProps {
  servers: readonly SimpleServer[];
  loading?: boolean;
  onAdd?(): void;
  onReload?(): void;
  onServerAction?(server: SimpleServer, action: ServerAction): void;
  onGuestAction?(guest: SimpleGuest, action: GuestAction): void;
  onCreate?(kind: "vm" | "ct"): void;
}

export function ProxmoxHomeSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-gutter">
      <div className="flex flex-col gap-4 rounded-lg border border-rule bg-raised p-5">
        <Skeleton className="h-6 w-48" />
        <div className="grid gap-6 sm:grid-cols-2 2xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-2 w-full" />
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-rule bg-raised p-4">
        <Skeleton className="h-5 w-44" />
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}

export function ProxmoxHome({ servers, loading, onAdd, onReload, onServerAction, onGuestAction, onCreate }: ProxmoxHomeProps) {
  const { s } = useSimpleText();
  const [query, setQuery] = useState("");
  const several = servers.length > 1;
  const visible = servers.filter((server) => server.state === "connected");
  const guests = useMemo(() => visible.flatMap((server) => server.guests), [visible]);
  const q = query.trim().toLowerCase();
  const shown = q ? guests.filter((guest) => guest.name.toLowerCase().includes(q) || String(guest.vmid).includes(q)) : guests;
  const canCreate = visible.some((server) => server.canCreate);
  const sum = totals(servers);
  // Servers of one node first, side by side; a cluster takes the whole line after them, so no card stands beside an empty half.
  const ordered = [...servers].sort((a, b) => Number(a.nodes.length > 1) - Number(b.nodes.length > 1));
  const fixes = servers.filter((server) => server.state === "no-permission");

  return (
    <>
      <PageHeader
        title={s("title")}
        description={s("sub")}
        icon={conceptIcon("proxmox")}
        actions={
          <>
            <Button variant="ghost" onClick={onReload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{s("reload")}</ActionText>
            </Button>
            <Button variant="primary" onClick={onAdd}>
              <Plus size={16} aria-hidden="true" />
              {s("add")}
            </Button>
          </>
        }
      />
      {loading ? (
        <div role="status" aria-label={s("loading")}>
          <ProxmoxHomeSkeleton />
        </div>
      ) : (
        <>
          {fixes.map((server, index) => (
            <div key={server.name} style={enter(1 + index)} className="enter-rise">
              <PermissionFix server={server} onCheck={() => onServerAction?.(server, "test")} />
            </div>
          ))}

          {several ? (
            <SummaryStrip
              label={s("summary")}
              style={enter(1)}
              className="enter-rise"
              figures={[
                { label: s("servers"), icon: conceptIcon("proxmox"), value: `${sum.answering}/${sum.servers}`, detail: s("answering"), tone: sum.answering < sum.servers ? "error" : "ok" },
                { label: s("nodes"), icon: conceptIcon("host"), value: `${sum.online}/${sum.nodes}`, detail: s("online"), tone: sum.online < sum.nodes ? "warn" : undefined },
                { label: s("running"), icon: conceptIcon("vm"), value: `${sum.running}/${sum.guests}` },
              ]}
            />
          ) : null}

          <section aria-label={s("servers")} style={enter(2)} className={several ? "enter-rise grid gap-gutter xl:grid-cols-2" : "enter-rise flex flex-col gap-gutter"}>
            {ordered.map((server) => (
              <div key={server.name} className={several && server.nodes.length > 1 ? "xl:col-span-2" : undefined}>
                <ServerCard server={server} onAction={(action) => onServerAction?.(server, action)} />
              </div>
            ))}
          </section>

          {visible.length ? (
            <Panel aria-labelledby="sv-pve-guests" style={enter(3)} className="enter-rise h-auto overflow-hidden">
              <PanelHeader id="sv-pve-guests" title={s("guests")} icon={conceptIcon("vm")}>
                {canCreate ? (
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={() => onCreate?.("vm")}>
                      <Plus size={16} aria-hidden="true" />
                      {s("newVm")}
                    </Button>
                    <Button onClick={() => onCreate?.("ct")}>
                      <Plus size={16} aria-hidden="true" />
                      {s("newCt")}
                    </Button>
                  </div>
                ) : null}
              </PanelHeader>
              {guests.length > 5 ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3">
                  <Input type="search" aria-label={s("search")} placeholder={s("search")} value={query} onChange={(event) => setQuery(event.target.value)} className="w-full sm:max-w-80" />
                  <span className="num text-sm text-ink-2">{s("count", { n: shown.length, m: guests.length })}</span>
                </div>
              ) : null}
              <div className="mt-3">
                {shown.length ? (
                  <GuestTable guests={shown} servers={several} onAction={onGuestAction} />
                ) : (
                  <EmptyNote
                    framed={false}
                    className="max-w-none px-4 pt-2 pb-5"
                    icon={guests.length ? SearchX : conceptIcon("vmStopped")}
                    title={guests.length ? s("search") : s("empty.title")}
                    body={guests.length ? undefined : s(canCreate ? "empty.body" : "empty.noCreate")}
                  />
                )}
              </div>
            </Panel>
          ) : null}
        </>
      )}
    </>
  );
}
