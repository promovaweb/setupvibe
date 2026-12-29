/**
 * One Proxmox server on `/proxmox` (spec 0121): a single card with its name,
 * its one state, CPU, memory, disk and how many VMs are on. The card opens
 * the server; editing, testing, the shell and removing sit in its menu. A
 * cluster lists its nodes inside the card, as rows, not as cards of their
 * own. Without permission or without an answer, the card says so in one line
 * and the step to fix it lives in the block above (PermissionFix) or in the
 * card itself (try again).
 */
import { MoreHorizontal, Pencil, PlugZap, RefreshCw, ShieldAlert, SquareTerminal, Trash2, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { Button } from "../../../components/ui/button.tsx";
import { DropdownMenu, HeaderIcon, PANEL_TITLE } from "../../../components/ui/misc.tsx";
import { MeterRow } from "../../../components/viz/MeterRow.tsx";
import { bytes } from "../../../lib/format.ts";
import { conceptIcon } from "../../../lib/icons.ts";
import { ServerStateBadge } from "./Badges.tsx";
import { useSimpleText } from "./messages.ts";
import { serverPath, serverUse, share, type SimpleNode, type SimpleServer } from "./model.ts";

const VmIcon = conceptIcon("vm");

export type ServerAction = "edit" | "test" | "shell" | "remove" | "retry" | "tls";

interface ServerCardProps {
  server: SimpleServer;
  /** Where the card leads; by default the page of the server. */
  href?: string;
  onAction?(action: ServerAction): void;
}

export function ServerMenu({ server, onAction, labelled }: { server: SimpleServer; onAction?(action: ServerAction): void; /** Shows the word beside the icon, where the menu stands alone (the server page). */ labelled?: boolean }) {
  const { s } = useSimpleText();
  const act = (action: ServerAction) => () => onAction?.(action);
  return (
    <DropdownMenu
      label={s("actions", { name: server.name })}
      trigger={
        <>
          <MoreHorizontal size={18} aria-hidden="true" />
          {labelled ? s("actionsShort") : null}
        </>
      }
      items={[
        { label: s("edit"), icon: Pencil, onSelect: act("edit") },
        { label: s("test"), icon: PlugZap, onSelect: act("test") },
        ...(server.state === "unreachable" ? [] : [{ label: s("shell"), icon: SquareTerminal, onSelect: act("shell") }]),
        { label: s("remove"), icon: Trash2, onSelect: act("remove") },
      ]}
    />
  );
}

/** The offer of the PE1 path when the check is off and the certificate is already valid; a quiet line, not a band. */
export function TlsNotice({ server, onAction }: { server: SimpleServer; onAction?(action: ServerAction): void }) {
  const { s } = useSimpleText();
  if (server.tls.verify || server.state !== "connected") return null;
  return (
    <p data-tls-notice="" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
      <ShieldAlert size={15} aria-hidden="true" className="shrink-0 text-warn" />
      <span>{s("tls.off")}</span>
      {server.tls.validCertificate ? (
        <>
          <span>{s("tls.valid")}</span>
          <button type="button" onClick={() => onAction?.("tls")} className="font-medium text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {s("tls.on")}
          </button>
        </>
      ) : null}
    </p>
  );
}

function NodeRow({ node, server }: { node: SimpleNode; server: string }) {
  const { s, language } = useSimpleText();
  return (
    <li className="grid min-w-0 gap-x-6 gap-y-2 border-t border-rule-soft py-3 first:border-t-0 first:pt-0 @xl:grid-cols-[minmax(8rem,1fr)_minmax(0,2fr)_minmax(0,2fr)] @xl:items-center">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Link href={`${serverPath(server)}/node/${encodeURIComponent(node.name)}`} className="font-medium break-words text-ink no-underline hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          {node.name}
        </Link>
        {node.online ? null : <span className="text-sm text-error">{s("nodeOff")}</span>}
      </div>
      {node.online ? (
        <>
          <MeterRow label={s("cpu")} meterLabel={`${s("cpu")} ${node.name}`} percent={node.cpu * 100} />
          <MeterRow label={s("memory")} meterLabel={`${s("memory")} ${node.name}`} value={s("of", { used: bytes(node.memUsedBytes, language), total: bytes(node.memTotalBytes, language) })} percent={share(node.memUsedBytes, node.memTotalBytes)} />
        </>
      ) : null}
    </li>
  );
}

export function ServerCard({ server, href = serverPath(server.name), onAction }: ServerCardProps) {
  const { s, language } = useSimpleText();
  const use = serverUse(server);
  const on = server.guests.filter((guest) => guest.status === "running").length;
  const cluster = server.nodes.length > 1;
  return (
    <article aria-label={server.name} data-server={server.name} className="@container relative flex h-full min-w-0 flex-col gap-4 rounded-lg border border-rule bg-raised p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <HeaderIcon icon={conceptIcon("proxmox")} />
          <h2 className={`${PANEL_TITLE} min-w-0 text-lg break-words`}>
            <Link href={href} className="text-ink no-underline hover:underline hover:decoration-rule-strong hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {server.name}
            </Link>
          </h2>
          <ServerStateBadge state={server.state} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button asChild className="max-sm:hidden">
            <Link href={href}>{s("open")}</Link>
          </Button>
          <ServerMenu server={server} onAction={onAction} />
        </div>
      </div>

      {server.state === "connected" ? (
        <div className="grid gap-x-8 gap-y-4 @lg:grid-cols-2 @4xl:grid-cols-4">
          <MeterRow icon={conceptIcon("cpu")} label={s("cpu")} meterLabel={`${s("cpu")} ${server.name}`} value={s("cores", { n: use.cores })} percent={use.cpu} />
          <MeterRow icon={conceptIcon("memory")} label={s("memory")} meterLabel={`${s("memory")} ${server.name}`} value={s("of", { used: bytes(use.memUsed, language), total: bytes(use.memTotal, language) })} percent={share(use.memUsed, use.memTotal)} />
          <MeterRow icon={conceptIcon("disk")} label={s("disk")} meterLabel={`${s("disk")} ${server.name}`} value={s("of", { used: bytes(use.diskUsed, language), total: bytes(use.diskTotal, language) })} percent={share(use.diskUsed, use.diskTotal)} />
          <div data-running="" className="flex min-w-0 flex-col gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium">
              <VmIcon size={14} aria-hidden="true" className="shrink-0 text-muted" />
              {s("running")}
            </span>
            <span className="num text-xl leading-6 font-semibold">{server.guests.length ? s("runningValue", { on, total: server.guests.length }) : s("noGuestsShort")}</span>
          </div>
        </div>
      ) : null}

      {server.state === "connected" && cluster ? (
        <section aria-label={`${s("nodes")} ${server.name}`} className="flex flex-col gap-2">
          <h3 className="text-sm font-medium text-ink-2">{s("nodes")}</h3>
          <ul className="flex flex-col">
            {server.nodes.map((node) => (
              <NodeRow key={node.name} node={node} server={server.name} />
            ))}
          </ul>
        </section>
      ) : null}

      {server.state === "no-permission" ? <p className="text-sm text-ink-2">{s("perm.hidden")}</p> : null}

      {server.state === "unreachable" ? (
        <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
          <div className="flex min-w-0 items-start gap-2 text-sm">
            <TriangleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-error" />
            <div className="min-w-0">
              <p className="font-medium text-ink">{server.failure?.kind === "other" ? server.failure.cause : s(server.failure?.kind === "refused" ? "down.refused" : "down.timeout", { url: server.url, n: server.failure?.seconds ?? 10 })}</p>
              {server.failure?.kind === "other" ? (server.failure.fix ? <p className="text-ink-2">{server.failure.fix}</p> : null) : <p className="text-ink-2">{s(server.failure?.kind === "refused" ? "down.refusedFix" : "down.timeoutFix")}</p>}
            </div>
          </div>
          <Button onClick={() => onAction?.("retry")} className="self-start @lg:self-center">
            <RefreshCw size={16} aria-hidden="true" />
            {s("down.retry")}
          </Button>
        </div>
      ) : null}

      <TlsNotice server={server} onAction={onAction} />
    </article>
  );
}
