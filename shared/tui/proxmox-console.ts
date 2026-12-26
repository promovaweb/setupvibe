/**
 * Text console of a guest and shell of a node in the Proxmox screen (spec
 * 0098, FR-007): what is read before a session, the notice with the key that
 * leaves it, why there is none, and the session itself.
 *
 * The session is the one of the CLI (`shared/proxmox/console.ts`), which checks
 * everything again and keeps the ticket to itself. Here the renderer only lets
 * go of the terminal before it and takes it back after it, whatever the end.
 * Nothing here draws.
 */
import type { CliRenderer } from "@opentui/core";
import { asksContainerLogin, attachGuestConsole, attachNodeConsole, CONSOLE_REASONS, ESCAPE_NAME, LOCAL_CONSOLE, requireNode, type ConsoleEnd, type GuestConsole } from "../proxmox/console.ts";
import { openTransport, requireConnection } from "../proxmox/connections.ts";
import { getGuest, listNodeAddresses, type ProxmoxGuestDetail, type ProxmoxNode } from "../proxmox/resources.ts";
import { tr } from "./i18n.ts";
import { failureOf, guestState, proxmoxTuiDeps, type ConsoleTarget, type Failure, type GuestRow } from "./proxmox-data.ts";
import type { Line } from "./proxmox-create.ts";
import { clean } from "./virtual-details.ts";

/** Key of the console of the selected guest and of the shell of a node. No letter is free with the focus on the guests. */
export const CONSOLE_KEY = ".";

export interface ConsoleNotice {
  /** Whether a session can be opened now. */
  open: boolean;
  /** What happens on Enter or, when it does not open, why. */
  about: string;
  /** What to do about it. */
  fix?: string;
  lines: Line[];
  /** Address in the web interface of Proxmox, with what it opens. */
  address?: { about: string; url: string | null };
  /** What goes after the address, which a short terminal has to show first. */
  rest?: Line[];
}

/** What the panel of the console shows: `pick` asks for the node and `open` is the session, with the terminal away. */
export type ConsoleTalk =
  | { step: "pick"; connection: string }
  | { step: "read"; target: ConsoleTarget }
  | { step: "open"; target: ConsoleTarget }
  | { step: "notice"; target: ConsoleTarget; notice: ConsoleNotice }
  /** `ended` tells a session that failed from a read that did. */
  | { step: "failed"; target: ConsoleTarget; failure: Failure; ended: boolean };

export const targetLabel = (target: ConsoleTarget): string => (target.kind === "guest" ? `${clean(target.row.name) || "-"} (${target.row.vmid})` : clean(target.node));
export const consoleTitle = (talk: ConsoleTalk): string[] => (talk.step === "pick" ? [tr("px.co.shell"), clean(talk.connection)] : [talk.target.kind === "guest" ? "Console" : tr("px.co.shell"), targetLabel(talk.target)]);

/** The line of the detail of a guest: the type and whether there is a text console. */
export const consoleSummary = ({ kind, reason }: GuestConsole): string => `${tr(`px.co.kind.${kind}`)} · ${tr(reason === null ? "px.co.text" : `px.co.short.${reason}`)}`;

/* ---------------------------------------------------------------- Notice */

/** `here` is the node of a local connection, null when it is not known; undefined through the API. */
export function guestNotice(row: GuestRow, found: Pick<ProxmoxGuestDetail, "node" | "status" | "template" | "console">, here: string | null | undefined): ConsoleNotice {
  const { kind, mode, reason, url, command } = found.console;
  const node = clean(found.node);
  const state = guestState(found);
  const lines: Line[] = [
    { label: "px.d.machine", value: `${tr(`px.type.${row.type}`)} ${row.vmid}` },
    { label: "px.co.console", value: tr(`px.co.kind.${kind}`) },
    { label: "px.d.state", value: `${state.symbol} ${state.word}`, tone: state.tone },
    { label: "px.d.node", value: node },
  ];
  const address = { about: tr(kind === "container" ? "px.co.addressText" : "px.co.address"), url };
  if (reason === "template" || reason === "stopped") return { open: false, about: tr(`px.co.${reason}`), fix: tr(`px.co.${reason}Fix`), lines };
  if (reason === "no-serial") return { open: false, about: tr("px.co.noSerial"), fix: tr("px.co.noSerialFix", { node }), lines: [{ label: "px.d.command", value: `qm set ${row.vmid} --serial0 socket` }], address, rest: lines };
  if (here !== undefined && here !== found.node) return { open: false, about: tr("px.co.otherNode", { node }), fix: tr("px.co.otherNodeFix"), lines: [], address, rest: lines };
  const leave = here === undefined ? ESCAPE_NAME : row.type === "lxc" ? tr(mode === "shell" ? "px.co.leaveShell" : "px.co.leaveLxc") : LOCAL_CONSOLE.vm.leave;
  return { open: true, about: tr("px.co.about"), ...(asksContainerLogin(found.console) ? { fix: tr("px.co.loginLxc", { vmid: row.vmid }) } : {}), lines: [{ label: "px.co.leave", value: leave, tone: "warn" }, ...lines, ...(command ? [{ label: "px.d.command" as const, value: command }] : [])], address };
}

export function nodeNotice({ name, status, console: { url, command, online } }: Pick<ProxmoxNode, "name" | "status" | "console">, here: string | null | undefined): ConsoleNotice {
  const node = clean(name);
  const lines: Line[] = [{ label: "px.d.node", value: node }, { label: "px.d.state", value: online ? "✓ online" : status === "offline" ? tr("px.offline") : `? ${tr("px.state.unknown")}`, tone: online ? "ok" : "error" }];
  const address = { about: tr("px.co.addressText"), url };
  if (here === name) return { open: false, about: tr("px.co.here", { node }), fix: tr("px.co.hereFix"), lines };
  if (!online) return { open: false, about: tr("px.co.offline", { node }), fix: tr("px.co.offlineFix"), lines };
  if (here !== undefined) return { open: false, about: tr("px.co.otherNode", { node }), fix: tr("px.co.otherNodeFix"), lines, address };
  return { open: true, about: tr("px.co.about"), fix: tr("px.co.login"), lines: [{ label: "px.co.leave", value: ESCAPE_NAME, tone: "warn" }, ...lines, { label: "px.d.command", value: command }], address };
}

/** Reads the guest or the node again, as its state and its serial port may have changed. */
export async function readNotice(target: ConsoleTarget): Promise<ConsoleNotice> {
  if (target.kind === "guest" && target.row.status === "unknown") return { open: false, about: tr("px.co.unknown", { node: clean(target.row.node) }), fix: tr("px.co.offlineFix"), lines: [] };
  const connection = requireConnection(target.kind === "guest" ? target.row.connection : target.connection, proxmoxTuiDeps);
  const transport = openTransport(connection, proxmoxTuiDeps);
  const here = connection.mode === "local" ? listNodeAddresses(transport).then((nodes) => nodes.find((n) => n.local)?.name ?? null) : undefined;
  if (target.kind === "node") {
    const [node, own] = await Promise.all([requireNode(transport, connection.name, target.node), here]);
    return nodeNotice(node, own);
  }
  const [found, own] = await Promise.all([getGuest(transport, connection.name, target.row.vmid), here]);
  return guestNotice(target.row, found, own);
}

/* --------------------------------------------------------------- Session */

const attach = (target: ConsoleTarget): Promise<ConsoleEnd> => (target.kind === "guest"
  ? attachGuestConsole(requireConnection(target.row.connection, proxmoxTuiDeps), target.row.vmid, proxmoxTuiDeps)
  : attachNodeConsole(requireConnection(target.connection, proxmoxTuiDeps), target.node, proxmoxTuiDeps));

/** A refusal in the words of a session: the general ones speak of the address and of the token of the server. */
function sessionFailure(target: ConsoleTarget, e: unknown): Failure {
  const failure = failureOf(e);
  if (failure.kind === "unauthorized") return { ...failure, kind: "console-refused" };
  if (failure.kind === "forbidden") return { ...failure, kind: target.kind === "guest" ? "forbidden-console" : "forbidden-shell" };
  // The machine changed between the notice and the session.
  const reason = CONSOLE_REASONS.find((r) => r === failure.kind);
  if (reason) return { kind: `console-${reason}`, message: tr(reason === "no-serial" ? "px.co.noSerial" : `px.co.${reason}`) };
  return failure;
}

export type SessionOutcome = { ended: "escape" | "closed" | "not-needed" } | { failure: Failure };

/** Gives the terminal to the session and takes it back, whatever happens in between. Never throws. */
export async function runSession(renderer: CliRenderer, target: ConsoleTarget): Promise<SessionOutcome> {
  // Without the raw mode, Ctrl+C while it connects or asks for the password of sudo would end the TUI too.
  const stay = () => {};
  process.on("SIGINT", stay);
  let outcome: SessionOutcome;
  let away = false;
  try {
    await renderer.suspend();
    away = true;
    const { ended, message = "", exitCode } = await (proxmoxTuiDeps.openConsole ?? attach)(target);
    outcome = ended === "error" ? { failure: { kind: exitCode === undefined ? "console-broken" : "console-program", message: clean(message) } } : { ended };
  } catch (e) {
    outcome = { failure: sessionFailure(target, e) };
  }
  try {
    if (away && !renderer.isDestroyed) await renderer.resume();
  } catch (e) {
    outcome = { failure: failureOf(e) };
  } finally {
    process.off("SIGINT", stay);
  }
  return outcome;
}

/** The line that is left on the screen after a session that ended well. */
export const endLine = (ended: "escape" | "closed" | "not-needed", target: ConsoleTarget): string =>
  (ended === "not-needed" ? `○ ${tr("px.co.here", { node: targetLabel(target) })}` : `${ended === "escape" ? `✓ ${tr("px.co.left")}` : `○ ${tr("px.co.closed")}`} · ${targetLabel(target)}`);
