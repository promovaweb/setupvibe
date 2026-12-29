/**
 * Page of one VM or container (spec 0121). What the person does most comes
 * first: start or shut down and open the screen (the actions of the header),
 * then the use of CPU, memory and disk and the network address. The rest
 * (settings, disks and cards, snapshots, backups, history, firewall,
 * cloud-init) is a short list of groups, each to the address it has today.
 *
 * The VM where SetupVibe runs says so before anything else, and its shutdown
 * opens ShutdownThisMachine, which asks the name typed.
 */
import { ArrowUpRight, MonitorPlay, Play, Power, RotateCcw, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { ActionText, PageHeader, enter } from "../../../components/shell/PageHeader.tsx";
import { Button } from "../../../components/ui/button.tsx";
import { CopyCommand } from "../../../components/ui/copy.tsx";
import { Panel, PanelHeader } from "../../../components/ui/misc.tsx";
import { MeterRow } from "../../../components/viz/MeterRow.tsx";
import { bytes } from "../../../lib/format.ts";
import { conceptIcon } from "../../../lib/icons.ts";
import { GuestStatusBadge, ThisMachineBadge } from "./Badges.tsx";
import { useSimpleText, type SimpleKey } from "./messages.ts";
import { guestPath, share, type SimpleGuest } from "./model.ts";
import { ShutdownThisMachine } from "./ShutdownThisMachine.tsx";

export type GuestPageAction = "start" | "shutdown" | "reboot" | "console";

interface GuestPageProps {
  guest: SimpleGuest;
  /** Address of the server, for the way back of a machine that is shut down. */
  serverUrl: string;
  /** The confirmation of shutting down this machine is open. */
  confirming?: boolean;
  onAction?(action: GuestPageAction): void;
  onCancelConfirm?(): void;
  onConfirm?(): void;
}

/** Days and hours, or hours and minutes, of a time on; the units read the same in both languages. */
export function onFor(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return days ? `${days} d ${hours} h` : `${hours} h ${minutes} min`;
}

const MORE: ReadonlyArray<{ key: SimpleKey; icon: string; path: string }> = [
  { key: "more.config", icon: "settings", path: "" },
  { key: "more.disks", icon: "disk", path: "/hardware" },
  { key: "more.snapshots", icon: "history", path: "/snapshots" },
  { key: "more.backups", icon: "backup", path: "/backups" },
  { key: "more.history", icon: "activity", path: "/history" },
  { key: "more.firewall", icon: "security", path: "/firewall" },
  { key: "more.cloudinit", icon: "files", path: "/cloud-init" },
];

/** The notice of the VM where SetupVibe runs: it was recognised by its MAC, and shutting it down takes the panel down. */
export function ThisMachineNotice({ mac }: { mac: string }) {
  const { s } = useSimpleText();
  return (
    <section aria-labelledby="sv-pve-tm" className="flex items-start gap-3 rounded-lg border border-warn-line bg-raised p-4 sm:p-5">
      <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
      <div className="min-w-0">
        <h2 id="sv-pve-tm" className="font-display text-base leading-6 font-bold">
          {s("tm.title")}
        </h2>
        <p className="measure mt-1 text-sm text-ink-2">{s("tm.body", { mac })}</p>
      </div>
    </section>
  );
}

export function GuestPage({ guest, serverUrl, confirming, onAction, onCancelConfirm, onConfirm }: GuestPageProps) {
  const { s, language } = useSimpleText();
  const on = guest.status === "running";
  const base = guestPath(guest.server, guest.vmid);
  const kind = s(guest.kind === "vm" ? "kind.vm" : "kind.ct");
  return (
    <>
      <PageHeader
        title={guest.name}
        description={s("guestOf", { kind, id: guest.vmid, server: guest.server })}
        icon={conceptIcon(on ? "vm" : "vmStopped")}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <GuestStatusBadge status={guest.status} />
            {guest.thisMachine ? <ThisMachineBadge /> : null}
            {on && guest.uptimeSeconds ? <span className="num text-sm text-ink-2">{s("uptime", { time: onFor(guest.uptimeSeconds) })}</span> : null}
          </div>
        }
        actions={
          on ? (
            <>
              <Button variant={guest.thisMachine ? "danger" : "outline"} aria-label={s("shutdownOf", { name: guest.name })} onClick={() => onAction?.("shutdown")}>
                <Power size={16} aria-hidden="true" />
                <ActionText>{s("shutdown")}</ActionText>
              </Button>
              <Button aria-label={s("reboot")} onClick={() => onAction?.("reboot")}>
                <RotateCcw size={16} aria-hidden="true" />
                <ActionText>{s("reboot")}</ActionText>
              </Button>
              <Button variant="primary" onClick={() => onAction?.("console")}>
                <MonitorPlay size={16} aria-hidden="true" />
                {s("console")}
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => onAction?.("start")}>
              <Play size={16} aria-hidden="true" />
              {s("start")}
            </Button>
          )
        }
      />

      {guest.thisMachine ? (
        <div style={enter(1)} className="enter-rise">
          <ThisMachineNotice mac={guest.mac ?? ""} />
        </div>
      ) : null}

      <div style={enter(2)} className="enter-rise grid gap-gutter xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel aria-labelledby="sv-pve-g-use" className="@container">
          <PanelHeader id="sv-pve-g-use" title={s("colUse")} icon={conceptIcon("activity")} />
          <div className="p-4 pt-3">
            {on ? (
              <div className="grid gap-x-8 gap-y-4 @lg:grid-cols-3">
                <MeterRow icon={conceptIcon("cpu")} label={s("cpu")} value={s("cores", { n: guest.cores })} percent={(guest.cpu ?? 0) * 100} />
                <MeterRow icon={conceptIcon("memory")} label={s("memory")} value={s("of", { used: bytes(guest.memUsedBytes ?? 0, language), total: bytes(guest.memTotalBytes, language) })} percent={share(guest.memUsedBytes, guest.memTotalBytes)} />
                <MeterRow icon={conceptIcon("disk")} label={s("disk")} value={s("of", { used: bytes(guest.diskUsedBytes ?? 0, language), total: bytes(guest.diskTotalBytes, language) })} percent={share(guest.diskUsedBytes, guest.diskTotalBytes)} />
              </div>
            ) : (
              <p className="text-sm text-ink-2">{s("stoppedNote")}</p>
            )}
          </div>
        </Panel>
        <Panel aria-labelledby="sv-pve-g-net">
          <PanelHeader id="sv-pve-g-net" title={s("network")} icon={conceptIcon("network")} />
          <div className="flex flex-col gap-2 p-4 pt-3">
            {on && guest.addresses.length ? guest.addresses.map((address) => <CopyCommand key={address} command={address} label={s("network")} />) : <p className="text-sm text-ink-2">{s("networkOff")}</p>}
          </div>
        </Panel>
      </div>

      <Panel aria-labelledby="sv-pve-g-more" style={enter(3)} className="enter-rise h-auto">
        <PanelHeader id="sv-pve-g-more" title={s("more")} icon={conceptIcon("details")} />
        <ul className="grid gap-x-6 p-2 sm:grid-cols-2 2xl:grid-cols-4">
          {MORE.map((item) => {
            const Icon = conceptIcon(item.icon);
            return (
              <li key={item.key}>
                <Link href={`${base}${item.path}`} className="group flex min-h-11 items-center gap-3 rounded-md px-2 py-2 text-ink no-underline transition-colors duration-(--dur-micro) hover:bg-well focus-visible:outline-2 focus-visible:outline-focus">
                  <Icon size={16} aria-hidden="true" className="shrink-0 text-muted" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-medium">{s(item.key)}</span>
                    {item.key === "more.config" ? <span className="num text-sm text-ink-2">{s("more.configHint", { cores: guest.cores, memory: bytes(guest.memTotalBytes, language), disk: bytes(guest.diskTotalBytes, language) })}</span> : null}
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-(--dur-micro) group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Panel>

      {confirming && guest.thisMachine ? <ShutdownThisMachine guest={guest} serverUrl={serverUrl} onCancel={() => onCancelConfirm?.()} onConfirm={() => onConfirm?.()} /> : null}
    </>
  );
}
