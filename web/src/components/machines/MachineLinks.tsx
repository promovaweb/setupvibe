/**
 * Module links card for one managed SSH machine (spec 0118, T058, AC-030).
 *
 * Links directly to the Swarm node, Ansible host, Proxmox VM/Container and
 * Tailscale network device pages using the exact `webPath` returned by the API.
 */
import { ArrowUpRight, Container, Link2, Network, ServerCog, Waypoints } from "lucide-react";
import { Link } from "wouter";
import { Panel, PanelHeader } from "../ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ManagedMachineLink } from "../../lib/types.ts";
import "../../modules/machines/messages.ts";

export interface MachineLinksProps {
  links: ManagedMachineLink[];
}

const KIND_ICON = {
  swarm: Container,
  ansible: Waypoints,
  proxmox: ServerCog,
  tailscale: Network,
} as const;

export function MachineLinks({ links }: MachineLinksProps) {
  const { t } = useI18n();

  return (
    <Panel aria-labelledby="sv-mach-links-panel">
      <PanelHeader id="sv-mach-links-panel" title={t("mach.detail.linksTitle")} icon={Link2} />
      <div className="p-4">
        {links.length === 0 ? (
          <p className="text-sm text-ink-2">{t("mach.detail.noLinks")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-rule">
            {links.map((link) => {
              const Icon = KIND_ICON[link.kind];
              return (
                <li key={`${link.kind}:${link.ref}`} className="py-2.5 first:pt-0 last:pb-0">
                  <Link
                    href={link.webPath}
                    className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm text-ink no-underline transition-colors duration-(--dur-micro) hover:bg-well focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
                      <span className="min-w-0">
                        <span className="block font-medium text-ink">{t(`mach.link.${link.kind}`)}</span>
                        <span className="block truncate font-mono text-xs text-muted">{link.ref}</span>
                      </span>
                    </span>
                    <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Panel>
  );
}
