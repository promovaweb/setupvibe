/**
 * VMs and containers of one or more servers (spec 0121), right under the
 * server card: name and number, state, what it uses now, its address,
 * when any is known, and the one power action of the row. The VM where SetupVibe runs carries "Esta
 * máquina"; its shutdown opens the confirmation that asks the name typed. On
 * a phone each row stacks, with the name and the action on top.
 */
import { CirclePlay, Play, Power } from "lucide-react";
import { Link } from "wouter";
import { Button } from "../../../components/ui/button.tsx";
import { bytes } from "../../../lib/format.ts";
import { cn } from "../../../lib/cn.ts";
import { GuestStatusBadge, ThisMachineBadge } from "./Badges.tsx";
import { useSimpleText } from "./messages.ts";
import { guestPath, type SimpleGuest } from "./model.ts";

/** A paused or suspended guest goes on with "Continuar" (resume), never with "Ligar". */
export type GuestAction = "start" | "shutdown" | "resume";

/** The one power action of a row, by its state; none while the node does not answer. */
export function powerOf(status: SimpleGuest["status"]): GuestAction | null {
  if (status === "running") return "shutdown";
  if (status === "paused" || status === "suspended") return "resume";
  if (status === "stopped") return "start";
  return null;
}

const POWER_ICON = { start: Play, shutdown: Power, resume: CirclePlay } as const;
const POWER_TEXT = { start: ["start", "startOf"], shutdown: ["shutdown", "shutdownOf"], resume: ["continue", "continueOf"] } as const;

interface GuestTableProps {
  guests: readonly SimpleGuest[];
  /** Shows the server of each row, when the list crosses several servers. */
  servers?: boolean;
  /** Whether the token may start and stop; without it the row has no action. */
  canPower?: boolean;
  onAction?(guest: SimpleGuest, action: GuestAction): void;
}

const GRID = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 px-4 py-3";
const WITH_ADDRESS = "lg:grid-cols-[minmax(10rem,2fr)_minmax(6rem,0.8fr)_minmax(13rem,1.6fr)_minmax(8rem,1.2fr)_7rem]";
const WITHOUT_ADDRESS = "lg:grid-cols-[minmax(12rem,2.2fr)_minmax(6rem,0.8fr)_minmax(14rem,1.8fr)_9rem]";

function Use({ guest }: { guest: SimpleGuest }) {
  const { s, language } = useSimpleText();
  if (guest.status !== "running" || guest.cpu === undefined) return <span className="num text-ink-2">{s("alloc", { cores: guest.cores, memory: bytes(guest.memTotalBytes, language) })}</span>;
  return (
    <span className="num">
      <span className="whitespace-nowrap text-ink">{s("cpu")} {Math.round(guest.cpu * 100)}%</span>
      <span className="whitespace-nowrap text-ink-2">, {s("of", { used: bytes(guest.memUsedBytes ?? 0, language), total: bytes(guest.memTotalBytes, language) })}</span>
    </span>
  );
}

export function GuestTable({ guests, servers, canPower = true, onAction }: GuestTableProps) {
  const { s } = useSimpleText();
  // A column of dashes says nothing: it shows when some machine has its address.
  const addresses = guests.some((guest) => guest.addresses.length > 0);
  const ROW = cn(GRID, addresses ? WITH_ADDRESS : WITHOUT_ADDRESS);
  return (
    <div role="table" aria-label={s("guests")} className="text-sm">
      <div role="row" className={cn(ROW, "py-2 text-ink-2 max-lg:hidden")}>
        <span role="columnheader">{s("colName")}</span>
        <span role="columnheader">{s("colState")}</span>
        <span role="columnheader">{s("colUse")}</span>
        {addresses ? <span role="columnheader">{s("colAddress")}</span> : null}
        <span role="columnheader" className="sr-only">
          {s("power")}
        </span>
      </div>
      {guests.map((guest) => {
        const on = guest.status === "running";
        const power = powerOf(guest.status);
        const Icon = power ? POWER_ICON[power] : Play;
        return (
          <div role="row" key={`${guest.server}/${guest.vmid}`} data-guest={guest.vmid} className={cn(ROW, "border-t border-rule-soft transition-colors duration-(--dur-micro) hover:bg-well")}>
            <div role="cell" className="flex min-w-0 flex-col gap-1 max-lg:col-start-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Link href={guestPath(guest.server, guest.vmid)} className="font-medium break-words text-ink no-underline hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                  {guest.name}
                </Link>
                {guest.thisMachine ? <ThisMachineBadge /> : null}
              </div>
              <span className="num text-ink-2">
                {s(guest.kind === "vm" ? "kind.vm" : "kind.ct")} {guest.vmid}
                {servers ? `, ${guest.server}` : ""}
              </span>
            </div>
            <div role="cell" className="max-lg:col-start-1">
              <GuestStatusBadge status={guest.status} />
            </div>
            <div role="cell" className="max-lg:col-start-1">
              <Use guest={guest} />
            </div>
            {addresses ? (
              <div role="cell" className="min-w-0 max-lg:col-start-1 max-lg:empty:hidden">
                {guest.addresses[0] ? <span className="num font-mono break-all text-ink">{guest.addresses[0]}</span> : <span aria-label={s("noAddress")} className="text-muted max-lg:hidden">—</span>}
              </div>
            ) : null}
            <div role="cell" className="max-lg:col-start-2 max-lg:row-span-4 max-lg:row-start-1 max-lg:self-start lg:justify-self-end">
              {canPower && power ? (
                <Button
                  variant={on ? "ghost" : "outline"}
                  aria-label={s(POWER_TEXT[power][1], { name: guest.name })}
                  onClick={() => onAction?.(guest, power)}
                  className="w-28 pointer-coarse:h-11"
                >
                  <Icon size={16} aria-hidden="true" />
                  {s(POWER_TEXT[power][0])}
                </Button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
