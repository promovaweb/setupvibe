/**
 * Import source picker (`/machines/import`, spec 0118, T059, AC-037; spec
 * 0122, FR-010, AC-009).
 *
 * Each of the five passive sources (`ssh-config`, `tailscale`, `swarm`,
 * `ansible`, `proxmox`) says when to use it, what it brings and what it
 * needs, with one link to `/machines/import/:source`. A sixth card leads to
 * adding by hand, for the machine that is in no source yet.
 */
import { ArrowLeft, ArrowRight, Container, Download, FileCode2, Network, Plus, ServerCog, Waypoints } from "lucide-react";
import { Link } from "wouter";
import { PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { Button } from "../../components/ui/button.tsx";
import { InlineCode } from "../../components/ui/inline-code.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { MachineImportSource } from "../../lib/types.ts";
import { IMPORT_SOURCES } from "./model.ts";
import "./messages.ts";

export const SOURCE_ICON: Record<MachineImportSource, typeof FileCode2> = {
  "ssh-config": FileCode2,
  tailscale: Network,
  swarm: Container,
  ansible: Waypoints,
  proxmox: ServerCog,
};

function Facts({ prefix }: { prefix: string }) {
  const { t } = useI18n();
  return (
    <dl className="flex flex-col gap-2.5 text-sm">
      {(["when", "brings", "needs"] as const).map((part) => (
        <div key={part} className="flex flex-col gap-0.5">
          <dt className="text-xs font-medium text-ink-2">{t(`mach.src.${part}`)}</dt>
          <dd className="leading-relaxed text-ink">
            <InlineCode text={t(`${prefix}.${part}`)} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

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

      <div data-layout="fluid" className="grid grid-cols-1 items-stretch gap-gutter sm:grid-cols-2 xl:grid-cols-3">
        {IMPORT_SOURCES.map((source, index) => (
          <Panel key={source} data-import-card="" aria-labelledby={`sv-imp-${source}`} style={enter(index + 1)} className="enter-rise flex h-full flex-col">
            <PanelHeader id={`sv-imp-${source}`} title={t(`mach.import.src.${source}`)} icon={SOURCE_ICON[source]} />
            <div className="flex flex-1 flex-col justify-between gap-4 p-4">
              <Facts prefix={`mach.src.${source}`} />
              <div>
                <Button variant="outline" asChild>
                  <Link href={`/machines/import/${source}`} aria-label={`${t("mach.import.open")}: ${t(`mach.import.src.${source}`)}`}>
                    {t("mach.import.open")}
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </Panel>
        ))}
        <Panel data-import-card="" aria-labelledby="sv-imp-manual" style={enter(6)} className="enter-rise flex h-full flex-col border-dashed">
          <PanelHeader id="sv-imp-manual" title={t("mach.src.manual.title")} icon={Plus} />
          <div className="flex flex-1 flex-col justify-between gap-4 p-4">
            <Facts prefix="mach.src.manual" />
            <div>
              <Button variant="primary" asChild>
                <Link href="/machines/new">
                  <Plus size={16} aria-hidden="true" />
                  {t("mach.src.manual.title")}
                </Link>
              </Button>
            </div>
          </div>
        </Panel>
      </div>
    </>
  );
}
