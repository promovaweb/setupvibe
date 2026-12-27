/**
 * Services of a node (spec 0106, T029): state, start on boot and the actions of
 * each one. An essential service never stops from here, and the note over the
 * list, tied to the button that is off, says why. Under 40rem the table is a
 * list of cards with the same actions.
 */
import { useId, useMemo, useState } from "react";
import { Lock, Play, RefreshCw, RotateCcw, Square, type LucideIcon } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxNodeService } from "../../lib/types.ts";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { actionsOf, serviceTone, type ServiceAction } from "./node.ts";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";
import { NodeServiceDialog } from "./NodeServiceDialog.tsx";

const ICONS: Record<ServiceAction, LucideIcon> = { start: Play, stop: Square, restart: RotateCcw, reload: RefreshCw };

function Essential() {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-2">
      <Lock size={12} strokeWidth={2.5} aria-hidden="true" />
      {t("pve.nd.essential")}
    </span>
  );
}

export function NodeServices({ connection, node, load }: NodePart) {
  const { t } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const noteId = useId();
  const [asked, setAsked] = useState<{ service: ProxmoxNodeService; action: ServiceAction }>();
  const resource = useNodeResource(() => load(connection, node, "services"), [connection, node]);
  const label = t("pve.nd.servicesOf", { name: node });

  const state = (service: ProxmoxNodeService) => <StatusBadge tone={serviceTone(service.state)}>{t(`pve.nd.s.${service.state}`)}</StatusBadge>;
  const buttons = (service: ProxmoxNodeService, words: boolean) => (
    <span className={words ? "flex flex-wrap gap-2" : "flex justify-end gap-1"}>
      {actionsOf(service).map((action) => {
        const Icon = ICONS[action];
        const kept = action === "stop" && service.essential;
        const name = t("pve.nd.aOf", { action: t(`pve.nd.a.${action}`), name: service.name });
        return (
          <Button key={action} variant={words ? "outline" : "ghost"} size={words ? "md" : "icon"} title={words ? undefined : t(`pve.nd.a.${action}`)} aria-label={name} disabled={kept} aria-describedby={kept ? noteId : undefined} onClick={() => setAsked({ service, action })} className={words ? "px-3" : undefined}>
            <Icon size={16} aria-hidden="true" />
            {words ? t(`pve.nd.a.${action}`) : null}
          </Button>
        );
      })}
    </span>
  );

  const columns = useMemo<GridColumn<ProxmoxNodeService>[]>(
    () => [
      {
        id: "name",
        header: "ID",
        accessorKey: "name",
        cell: ({ row: { original } }) => (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-mono font-medium whitespace-nowrap">{original.name}</span>
            {original.essential ? <Essential /> : null}
          </span>
        ),
      },
      { id: "description", header: t("pve.nd.description"), accessorKey: "description", grow: true },
      { id: "state", header: t("pve.nd.state"), accessorKey: "state", cell: ({ row: { original } }) => state(original) },
      { id: "boot", header: t("pve.nd.boot"), accessorFn: ({ enabled }) => t(enabled === null ? "pve.nd.bySystemd" : enabled ? "pve.nd.yes" : "pve.nd.no"), nowrap: true },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  return (
    <Panel aria-labelledby="sv-nd-services" className="h-auto min-w-0">
      <PanelHeader id="sv-nd-services" title={t("pve.nd.tab.services")} icon={conceptIcon("services")} />
      <NodeRegion inset node={node} resource={resource} rows={8}>
        {({ services }) =>
          services.length ? (
            <>
              <p id={noteId} className="measure px-4 pt-1 text-sm text-ink-2">
                {t("pve.nd.essentialNote")}
              </p>
              {phone ? (
                <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
                  {services.map((service) => (
                    <li key={service.name} className="flex flex-col gap-2 border-b border-rule px-4 py-3 text-sm last:border-b-0">
                      <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span className="flex flex-wrap items-center gap-x-2">
                          <span className="font-mono text-base font-medium">{service.name}</span>
                          {service.essential ? <Essential /> : null}
                        </span>
                        {state(service)}
                      </span>
                      <span className="text-ink-2">
                        {service.description}
                        {service.enabled === null ? null : <span className="block">{t(service.enabled ? "pve.nd.bootOn" : "pve.nd.bootOff")}</span>}
                      </span>
                      {buttons(service, true)}
                    </li>
                  ))}
                </ul>
              ) : (
                <DataGrid flush label={label} columns={columns} rows={services} rowId={(service) => service.name} actionsLabel={t("mod.actions")} actions={(service) => (roomy ? <span className="inline-flex pr-3 *:flex-nowrap">{buttons(service, true)}</span> : buttons(service, false))} />
              )}
            </>
          ) : (
            <EmptyNote framed={false} className="p-4" icon={conceptIcon("services")} title={t("pve.nd.noServices")} />
          )
        }
      </NodeRegion>
      {asked ? (
        <NodeServiceDialog
          connection={connection}
          node={node}
          {...asked}
          onClose={(changed) => {
            setAsked(undefined);
            if (changed) resource.reload();
          }}
        />
      ) : null}
    </Panel>
  );
}
