/**
 * The state pills of the simple Proxmox screens (spec 0121): the one state of
 * a server, the state of a VM or container and the mark of the VM where
 * SetupVibe runs. Each one is symbol, colour and word, so it reads without
 * colour (StatusBadge).
 */
import { MonitorSmartphone } from "lucide-react";
import { StatusBadge, type Tone } from "../../../components/state/StatusBadge.tsx";
import type { GuestStatus, ServerState } from "./model.ts";
import { useSimpleText } from "./messages.ts";

const SERVER_TONE: Record<ServerState, Tone> = { connected: "ok", "no-permission": "warn", unreachable: "error" };
const GUEST_TONE: Record<GuestStatus, Tone> = { running: "ok", stopped: "off", paused: "warn", suspended: "warn", unknown: "error" };

export function ServerStateBadge({ state }: { state: ServerState }) {
  const { s } = useSimpleText();
  return <StatusBadge tone={SERVER_TONE[state]}>{s(`state.${state}`)}</StatusBadge>;
}

export function GuestStatusBadge({ status }: { status: GuestStatus }) {
  const { s } = useSimpleText();
  return <StatusBadge tone={GUEST_TONE[status]}>{s(`status.${status}`)}</StatusBadge>;
}

/** "Esta máquina": the accent pill, never a state colour, because it says where, not how. */
export function ThisMachineBadge() {
  const { s } = useSimpleText();
  return (
    <span data-this-machine="" title={s("thisMachineHint")} className="inline-flex w-fit items-center gap-1 rounded-sm border border-accent bg-accent-soft px-1.5 py-0.5 text-xs leading-4 font-medium whitespace-nowrap text-ink">
      <MonitorSmartphone size={12} strokeWidth={2.5} aria-hidden="true" className="text-accent" />
      {s("thisMachine")}
    </span>
  );
}
