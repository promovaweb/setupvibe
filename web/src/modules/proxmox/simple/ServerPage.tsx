/**
 * Page of one Proxmox server (spec 0121): the facts that left the card
 * (address, version, last test, certificate) and the use of the server, then
 * five groups in place of the thirteen sections of one strip:
 *
 * - Máquinas: VMs and containers, groups;
 * - Armazenamento: storage, physical disks, install images;
 * - Backups: stored backups, schedules;
 * - Rede: cards and bridges, firewall;
 * - Avançado: users and tokens, cluster, cloud-init.
 *
 * Each group has its own path; each part links to the address it has today
 * (`/proxmox/:connection/storage` and the others), which keeps working.
 */
import type { ReactNode } from "react";
import { ArrowUpRight, Plus } from "lucide-react";
import { Link } from "wouter";
import { PageHeader, enter } from "../../../components/shell/PageHeader.tsx";
import { Button } from "../../../components/ui/button.tsx";
import { Panel, PanelHeader, StateBadge } from "../../../components/ui/misc.tsx";
import { Tabs, useTabsId } from "../../../components/ui/tabs.tsx";
import { MeterRow } from "../../../components/viz/MeterRow.tsx";
import { bytes, dateTime } from "../../../lib/format.ts";
import { conceptIcon } from "../../../lib/icons.ts";
import type { ServerParts } from "./fixtures.ts";
import { ServerStateBadge } from "./Badges.tsx";
import { GuestTable, type GuestAction } from "./GuestTable.tsx";
import { useSimpleText } from "./messages.ts";
import { SERVER_GROUPS, groupPath, serverPath, serverUse, share, type ServerGroup, type SimpleGuest, type SimpleServer } from "./model.ts";
import { ServerMenu, TlsNotice, type ServerAction } from "./ServerCard.tsx";

const GROUP_ICON: Record<ServerGroup, string> = { machines: "vm", storage: "storage", backups: "backup", network: "network", advanced: "settings" };

interface ServerPageProps {
  server: SimpleServer;
  parts: ServerParts;
  group: ServerGroup;
  onAction?(action: ServerAction): void;
  onGuestAction?(guest: SimpleGuest, action: GuestAction): void;
  onCreate?(kind: "vm" | "ct"): void;
}

/** One part of a group: a title, a count, a short body and the link to its full page of today. */
function Part({ id, title, icon, href, children, aside }: { id: string; title: string; icon: string; href: string; children: ReactNode; aside?: ReactNode }) {
  const { s } = useSimpleText();
  return (
    <Panel aria-labelledby={id} className="flex flex-col">
      <PanelHeader id={id} title={title} icon={conceptIcon(icon)}>
        <div className="flex items-center gap-2">
          {aside}
          <Link href={href} aria-label={s("openSection", { name: title })} className="inline-flex h-8 items-center gap-1 rounded-sm px-2 text-sm text-ink-2 no-underline hover:bg-well hover:text-ink focus-visible:outline-2 focus-visible:outline-focus">
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </PanelHeader>
      <div className="p-4 pt-3">{children}</div>
    </Panel>
  );
}

/** Rows of a part: a name at the left, its facts at the right. */
function Rows({ rows }: { rows: ReadonlyArray<{ key: string; name: ReactNode; detail?: ReactNode; end?: ReactNode }> }) {
  return (
    <ul className="flex flex-col text-sm">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-rule-soft py-2 first:border-t-0 first:pt-0">
          <span className="min-w-0 font-medium break-all">{row.name}</span>
          <span className="flex items-baseline gap-3 text-ink-2">
            {row.detail}
            {row.end}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The facts that left the card: use, address, version, last test and the notice of the certificate. */
export function ServerFacts({ server, onAction }: { server: SimpleServer; onAction?(action: ServerAction): void }) {
  const { s, language } = useSimpleText();
  const use = serverUse(server);
  return (
    <section aria-label={server.name} style={enter(1)} className="enter-rise @container flex flex-col gap-5 rounded-lg border border-rule bg-raised p-4 sm:p-5">
      <div className="grid gap-x-8 gap-y-4 @lg:grid-cols-3">
        <MeterRow icon={conceptIcon("cpu")} label={s("cpu")} value={s("cores", { n: use.cores })} percent={use.cpu} />
        <MeterRow icon={conceptIcon("memory")} label={s("memory")} value={s("of", { used: bytes(use.memUsed, language), total: bytes(use.memTotal, language) })} percent={share(use.memUsed, use.memTotal)} />
        <MeterRow icon={conceptIcon("disk")} label={s("disk")} value={s("of", { used: bytes(use.diskUsed, language), total: bytes(use.diskTotal, language) })} percent={share(use.diskUsed, use.diskTotal)} />
      </div>
      <dl className="grid gap-x-8 gap-y-3 text-sm @lg:grid-cols-3">
        {(
          [
            [s("address"), <span className="font-mono break-all">{server.url}</span>],
            [s("version"), <span className="num">{server.version ?? "—"}</span>],
            [s("tested"), <span className="num">{server.testedAt ? dateTime(server.testedAt, language) : "—"}</span>],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-ink-2">{label}</dt>
            <dd className="min-w-0">{value}</dd>
          </div>
        ))}
      </dl>
      <TlsNotice server={server} onAction={onAction} />
    </section>
  );
}

/** The five groups of a server, each a link to an address that already worked. */
export function GroupTabs({ base, server, group }: { base: string; server: string; group: ServerGroup }) {
  const { s } = useSimpleText();
  return (
    <div style={enter(2)} className="enter-rise">
      <Tabs
        base={base}
        label={s("groups", { name: server })}
        value={group}
        items={SERVER_GROUPS.map((id) => ({ id, label: s(`g.${id}`), href: groupPath(server, id), icon: conceptIcon(GROUP_ICON[id]) }))}
      />
    </div>
  );
}

export function ServerPage({ server, parts, group, onAction, onGuestAction, onCreate }: ServerPageProps) {
  const { s, language } = useSimpleText();
  const tabs = useTabsId();
  const base = serverPath(server.name);

  const content: Record<ServerGroup, ReactNode> = {
    machines: (
      <div className="grid items-start gap-gutter 2xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <Panel aria-labelledby="sv-pve-s-guests" className="h-auto overflow-hidden">
          <PanelHeader id="sv-pve-s-guests" title={s("guests")} icon={conceptIcon("vm")}>
            {server.canCreate ? (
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
          <div className="mt-3">
            <GuestTable guests={server.guests} onAction={onGuestAction} />
          </div>
        </Panel>
        <Part id="sv-pve-s-pools" title={s("sec.pools")} icon="groups" href={`${base}/groups`}>
          <Rows rows={parts.pools.map((pool) => ({ key: pool.name, name: pool.name, detail: s("pools.members", { n: pool.members }) }))} />
        </Part>
      </div>
    ),
    storage: (
      <div className="grid gap-gutter lg:grid-cols-2 2xl:grid-cols-3">
        <Part id="sv-pve-s-storage" title={s("sec.storage")} icon="storage" href={`${base}/storage`}>
          <div className="flex flex-col gap-4">
            {server.storage.map((entry) => (
              <div key={entry.name} className="flex flex-col gap-1">
                <MeterRow label={entry.name} value={s("of", { used: bytes(entry.usedBytes, language), total: bytes(entry.totalBytes, language) })} percent={share(entry.usedBytes, entry.totalBytes)} />
                <span className="text-sm text-ink-2">{entry.content.join(", ")}</span>
              </div>
            ))}
          </div>
        </Part>
        <Part id="sv-pve-s-disks" title={s("sec.disks")} icon="disk" href={`${base}/disks`}>
          <Rows rows={parts.disks.map((disk) => ({ key: disk.device, name: <span className="font-mono">{disk.device}</span>, detail: `${disk.model}, ${s(disk.use === "lvm" ? "disk.lvm" : "disk.free")}`, end: <StateBadge state="ok">{s("disk.ok")}</StateBadge> }))} />
        </Part>
        <Part id="sv-pve-s-images" title={s("sec.images")} icon="iso" href={`${base}/images`}>
          <Rows rows={parts.images.map((image) => ({ key: image.name, name: image.name, detail: <span className="num">{bytes(image.size, language)}</span> }))} />
        </Part>
      </div>
    ),
    backups: (
      <div className="grid gap-gutter lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Part id="sv-pve-s-backups" title={s("sec.backups")} icon="backup" href={`${base}/backups`}>
          <Rows rows={parts.backups.map((entry) => ({ key: `${entry.vmid}-${entry.at}`, name: s("backup.of", { name: entry.guest, id: entry.vmid }), detail: <span className="num">{dateTime(entry.at, language)}</span>, end: <span className="num">{bytes(entry.size, language)}</span> }))} />
        </Part>
        <Part id="sv-pve-s-jobs" title={s("sec.jobs")} icon="history" href={`${base}/jobs`}>
          <Rows rows={parts.jobs.map((job) => ({ key: job.id, name: job.id, detail: s("job.daily", { time: job.time, target: job.target }) }))} />
        </Part>
      </div>
    ),
    network: (
      <div className="grid gap-gutter lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Part id="sv-pve-s-network" title={s("sec.network")} icon="interfaces" href={`${base}/network`}>
          <Rows rows={parts.network.map((entry) => ({ key: entry.name, name: <span className="font-mono">{entry.name}</span>, detail: [s(entry.kind === "bridge" ? "net.bridge" : "net.card"), entry.address].filter(Boolean).join(", "), end: <StateBadge state={entry.active ? "ok" : "off"}>{s(entry.active ? "net.active" : "net.inactive")}</StateBadge> }))} />
        </Part>
        <Part id="sv-pve-s-firewall" title={s("sec.firewall")} icon="security" href={`${base}/firewall`}>
          <p className="text-sm text-ink-2">{s("fw.off")}</p>
        </Part>
      </div>
    ),
    advanced: (
      <div className="grid gap-gutter lg:grid-cols-3">
        <Part id="sv-pve-s-access" title={s("sec.access")} icon="accounts" href={`${base}/access`}>
          <p className="text-sm text-ink-2">{s("access.count", { users: parts.access.users, tokens: parts.access.tokens })}</p>
        </Part>
        <Part id="sv-pve-s-cluster" title={s("sec.cluster")} icon="host" href={`${base}/cluster`}>
          <p className="text-sm text-ink-2">{parts.cluster ? parts.cluster.name : s("cluster.none")}</p>
        </Part>
        <Part id="sv-pve-s-cloudinit" title={s("sec.cloudinit")} icon="files" href={`${base}/images`}>
          <Rows rows={parts.cloudinit.map((file) => ({ key: file.name, name: <span className="font-mono">{file.name}</span> }))} />
        </Part>
      </div>
    ),
  };

  return (
    <>
      <PageHeader title={server.name} description={s("serverSub", { n: server.nodes.length })} icon={conceptIcon("proxmox")} meta={<ServerStateBadge state={server.state} />} actions={<ServerMenu labelled server={server} onAction={onAction} />} />

      <ServerFacts server={server} onAction={onAction} />

      <GroupTabs base={tabs} server={server.name} group={group} />

      <div role="tabpanel" id={`${tabs}-panel`} aria-labelledby={`${tabs}-tab-${group}`} style={enter(3)} className="enter-rise">
        {content[group]}
      </div>
    </>
  );
}
