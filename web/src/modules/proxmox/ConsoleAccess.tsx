/**
 * Way to the console of a guest and to the shell of a node (spec 0098, T027):
 * a link to the web interface of Proxmox, in another tab, and the command
 * that opens the text session in a terminal. The web opens no session.
 *
 * `ConsoleAccess` is the block of the detail of a guest or, with `node`, the
 * compact piece of the card of a node. `ConsoleLink` is the same action in
 * the header of the page; disabled, both are tied to the reason in the block.
 */
import type { ReactNode } from "react";
import { ChevronDown, ExternalLink, SquareTerminal } from "lucide-react";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { addWebMessages } from "../../i18n/web-messages.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuestConsole, ProxmoxGuestDetail, ProxmoxNode, ProxmoxNodeConsole } from "../../lib/types.ts";
import { consoleMessages } from "./console-messages.ts";

addWebMessages(consoleMessages);

/** The reason why the console does not open, in the block of the guest. */
const REASON_ID = "sv-pve-console-reason";

/** Why nothing opens now; a VM without a serial port still has the graphical console. */
const offReason = (access: ProxmoxGuestConsole) => (access.reason === "stopped" || access.reason === "template" ? access.reason : undefined);

/** Whether the console that opens is the one of a container that asks for its login; the shell mode has none. */
const asksContainerLogin = ({ mode, text }: ProxmoxGuestConsole) => text && (mode === "tty" || mode === "console");

/** A link that looks like a button and opens another tab, without handing it this page. */
function TabLink({ href, name, children }: { href: string; name: string; children: ReactNode }) {
  return (
    <Button asChild>
      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={name}>
        <SquareTerminal size={16} aria-hidden="true" />
        {children}
        <ExternalLink size={14} aria-hidden="true" className="text-ink-2" />
      </a>
    </Button>
  );
}

/** Abrir console: nothing without an address and, on a machine that is off or a template, disabled but still in the reach of the keyboard. */
export function ConsoleLink({ access, children }: { access: ProxmoxGuestConsole; /** The visible words, when the header hides them on a phone. */ children?: ReactNode }) {
  const { t } = useI18n();
  const words = children ?? t("pve.co.open");
  if (offReason(access)) {
    return (
      <Button asChild className="hover:border-rule-strong hover:bg-raised active:translate-y-0 active:scale-100">
        <a role="link" aria-disabled="true" aria-describedby={REASON_ID} tabIndex={0}>
          <SquareTerminal size={16} aria-hidden="true" />
          {words}
        </a>
      </Button>
    );
  }
  return access.url === null ? null : (
    <TabLink href={access.url} name={t("pve.co.openName")}>
      {words}
    </TabLink>
  );
}

/** What a command does and the command, to copy. */
function Command({ about, command, label }: { about: string; command: string; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="measure text-sm text-ink-2">{about}</p>
      {/* The panel has the colour of the block of `CopyCommand`: the well sets the command apart. The button keeps its width when it says it copied. */}
      <CopyCommand command={command} label={label} className="[&_button]:min-w-30 [&_code]:bg-well" />
    </div>
  );
}

function GuestConsole({ guest, access }: { guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "node">; access: ProxmoxGuestConsole }) {
  const { t } = useI18n();
  const off = offReason(access);
  return (
    <Panel aria-labelledby="sv-pve-console" className="h-auto">
      <PanelHeader id="sv-pve-console" title={t("pve.co.title")} icon={SquareTerminal}>
        <ConsoleLink access={access} />
      </PanelHeader>
      <div className="flex flex-col gap-4 p-4">
        <div className="measure flex flex-col gap-1 text-sm">
          <p className="font-medium">{t(`pve.co.kind.${access.kind}`)}</p>
          <p id={off ? REASON_ID : undefined} className="text-ink-2">
            {t(off ? `pve.co.${off}` : access.url === null ? "pve.co.noAddress" : access.kind === "serial" ? "pve.co.loginSerial" : "pve.co.login")}
          </p>
          {asksContainerLogin(access) ? <p className="text-ink-2">{t("pve.co.loginContainer", { vmid: guest.vmid })}</p> : null}
        </div>
        {access.reason === "no-serial" ? <Command about={t("pve.co.noSerial", { node: guest.node })} command={`qm set ${guest.vmid} --serial0 socket`} label={t("pve.co.serialCommand")} /> : null}
        {access.text && access.command !== null ? <Command about={t("pve.co.command")} command={access.command} label={t("pve.co.commandOf", { name: guest.name })} /> : null}
      </div>
    </Panel>
  );
}

/** The shell in the card of a node: the link and, one click away, the command. An offline node has neither. */
function NodeShell({ name, access }: { name: string; access: ProxmoxNodeConsole }) {
  const { t } = useI18n();
  if (!access.online) return null;
  const command = <Command about={t("pve.co.shellCommand")} command={access.command} label={t("pve.co.shellCommandOf", { name })} />;
  if (access.url === null) {
    return (
      <div className="mt-auto flex flex-col gap-2 pt-1">
        <p className="text-sm text-ink-2">{t("pve.co.noAddress")}</p>
        {command}
      </div>
    );
  }
  return (
    <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
      <TabLink href={access.url} name={t("pve.co.shellName", { name })}>
        {t("pve.co.shell")}
      </TabLink>
      {/* Open, it takes the whole line under the link. */}
      <details className="group min-w-0 text-sm open:w-full">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink [&::-webkit-details-marker]:hidden">
          {t("pve.co.shellTerminal")}
          <ChevronDown size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
        </summary>
        <div className="pt-2">{command}</div>
      </details>
    </div>
  );
}

type ConsoleAccessProps = { guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "node">; access: ProxmoxGuestConsole } | { node: Pick<ProxmoxNode, "name">; access: ProxmoxNodeConsole };

export function ConsoleAccess(props: ConsoleAccessProps) {
  return "guest" in props ? <GuestConsole guest={props.guest} access={props.access} /> : <NodeShell name={props.node.name} access={props.access} />;
}
