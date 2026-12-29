/**
 * Import source picker (`/machines/import`, spec 0118, T059, AC-037).
 *
 * Lists the five passive import sources (`ssh-config`, `tailscale`, `swarm`,
 * `ansible`, `proxmox`) with direct links to `/machines/import/:source`.
 */
import { ArrowLeft, ArrowRight, Container, Download, FileCode2, Network, ServerCog, Waypoints } from "lucide-react";
import { Link } from "wouter";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineImportSource } from "../../lib/types.ts";
import { IMPORT_SOURCES } from "./model.ts";
import "./messages.ts";

const SOURCE_ICON: Record<MachineImportSource, typeof FileCode2> = {
  "ssh-config": FileCode2,
  tailscale: Network,
  swarm: Container,
  ansible: Waypoints,
  proxmox: ServerCog,
};

export function MachinesImportPage() {
  const { t } = useI18n();

  return (
    <>
      <PageHeader
        title={t("mach.import.title")}
        description={t("mach.import.sub")}
        icon={Download}
        actions={
          <Button variant="outline" asChild>
            <Link href="/machines">
              <ArrowLeft size={16} aria-hidden="true" />
              {t("mach.backList")}
            </Link>
          </Button>
        }
      />

      <div data-layout="fluid" style={enter(1)} className="enter-rise grid grid-cols-1 gap-gutter sm:grid-cols-2 xl:grid-cols-3">
        {IMPORT_SOURCES.map((source) => {
          const Icon = SOURCE_ICON[source];
          return (
            <Panel key={source} aria-labelledby={`sv-imp-${source}`} className="flex h-full flex-col justify-between">
              <PanelHeader id={`sv-imp-${source}`} title={t(`mach.import.src.${source}`)} icon={Icon} />
              <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                <p className="text-sm text-ink-2">{t(`mach.import.src.${source}.desc`)}</p>
                <div>
                  <Button variant="outline" asChild>
                    <Link
                      href={`/machines/import/${source}`}
                      aria-label={`${t("mach.import.open")}: ${t(`mach.import.src.${source}`)}`}
                    >
                      {t("mach.import.open")}
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
