/**
 * Updates of a node (spec 0106, T029): what waits, the notes of each package
 * when they are asked for, the refresh of the list and how a person installs
 * them. The web installs nothing: it hands over the command of the node.
 */
import { useMemo, useState } from "react";
import { CircleCheck, FileText, RefreshCw } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { dateTime } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxNodeUpdate, ProxmoxUpdateGuide } from "../../lib/types.ts";
import { Section } from "./AccessForm.tsx";
import { ClusterNotes } from "./ClusterOperation.tsx";
import { useRoomy } from "./BackupList.tsx";
import { usePhone } from "./GuestList.tsx";
import { planNotes, refreshRequest } from "./node.ts";
import { NodeOperation } from "./NodeOperation.tsx";
import { NodeRegion, useNodeResource, type NodePart } from "./NodeRegion.tsx";

/** Reads the list of packages again, with the plan and the result of every change. */
export function NodeRefreshDialog({ connection, node, onClose }: { connection: string; node: string; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  return (
    <NodeOperation
      title={t("pve.nd.refreshTitle", { name: node })}
      request={refreshRequest(connection, node)}
      body={(plan) => (
        <>
          <ClusterNotes notes={planNotes(plan.warning, t)} />
          <p>{t("pve.nd.refreshAbout")}</p>
        </>
      )}
      done={({ pending }) => ({ text: t("pve.nd.refreshDone"), more: typeof pending !== "number" ? undefined : pending === 0 ? t("pve.nd.upToDate", { name: node }) : pending === 1 ? t("pve.nd.n.update") : t("pve.nd.n.updates", { n: pending }) })}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}

/** Notes of the new version of a package, read when the person opens them. */
export function ChangelogDialog({ connection, node, load, name, onClose }: NodePart & { name: string; onClose(): void }) {
  const { t } = useI18n();
  const title = t("pve.nd.changelogOf", { name });
  const resource = useNodeResource(() => load(connection, node, "updates/changelog", { package: name }), [connection, node, name]);
  return (
    <Dialog variant="wide" title={title} onClose={onClose} footer={<Button variant="primary" onClick={onClose}>{t("op.close")}</Button>}>
      <NodeRegion node={node} resource={resource} need="Sys.Modify">
        {({ changelog }) =>
          changelog.trim() ? (
            <pre tabIndex={0} role="region" aria-label={title} className="max-h-[60vh] overflow-auto rounded-sm bg-well p-3 font-mono text-xs leading-5 whitespace-pre-wrap wrap-anywhere">
              {changelog}
            </pre>
          ) : (
            <p className="text-ink-2">{t("pve.nd.changelogEmpty")}</p>
          )
        }
      </NodeRegion>
    </Dialog>
  );
}

function Guide({ guide }: { guide: ProxmoxUpdateGuide }) {
  const { t } = useI18n();
  const { guests, kernel, reboot } = guide;
  const facts = [
    ...(kernel ? [t("pve.nd.installKernel", { version: kernel })] : reboot ? [t("pve.nd.installReboot")] : []),
    ...(guests.length ? [guests.length === 1 ? t("pve.nd.installGuest") : t("pve.nd.installGuests", { n: guests.length })] : []),
    ...planNotes(guide.warning, t),
    ...guide.notes,
  ];
  return (
    <Panel aria-labelledby="sv-nd-install" className="h-auto">
      <PanelHeader id="sv-nd-install" title={t("pve.nd.install")} icon={conceptIcon("terminal")} />
      <div className="flex flex-col gap-4 p-4">
        <p className="measure text-sm text-ink-2">{t("pve.nd.installAbout")}</p>
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title={t("pve.nd.openShell")}>
            <CopyCommand command={`setupvibe ${guide.console}`} label={t("pve.nd.openShell")} className="[&_code]:bg-well" />
          </Section>
          <Section title={t("pve.nd.runThere")}>
            <CopyCommand command={guide.command} label={t("pve.nd.runThere")} className="[&_code]:bg-well" />
          </Section>
        </div>
        {facts.length ? (
          <ul className="measure flex list-disc flex-col gap-1 pl-5 text-sm">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </Panel>
  );
}

export function NodeUpdates({ connection, node, load }: NodePart) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const roomy = useRoomy();
  const [refreshing, setRefreshing] = useState(false);
  const [notes, setNotes] = useState<string>();
  // The guide also reads the machines that are on, which a token may not see: without it, the list still shows.
  const resource = useNodeResource(() => load(connection, node, "updates", { plan: "true" }).catch(() => load(connection, node, "updates")), [connection, node]);
  const label = t("pve.nd.updatesOf", { name: node });
  const button = (update: ProxmoxNodeUpdate) => (
    <Button aria-label={t("pve.nd.changelogOf", { name: update.package })} onClick={() => setNotes(update.package)} className="px-3">
      <FileText size={16} aria-hidden="true" />
      {t("pve.nd.changelog")}
    </Button>
  );
  const installed = (update: ProxmoxNodeUpdate) => (update.installed === null ? <span className="text-ink-2">{t("pve.nd.fresh")}</span> : <span className="font-mono">{update.installed}</span>);

  const columns = useMemo<GridColumn<ProxmoxNodeUpdate>[]>(
    () => [
      {
        id: "package",
        header: "ID",
        accessorKey: "package",
        grow: true,
        cell: ({ row: { original } }) => (
          <span className="flex min-w-48 flex-col gap-0.5">
            <span className="font-mono font-medium wrap-anywhere">{original.package}</span>
            {original.title ? <span className="text-ink-2">{original.title}</span> : null}
            {original.reboot && !roomy ? <StatusBadge tone="warn">{t("pve.nd.needsReboot")}</StatusBadge> : null}
          </span>
        ),
      },
      { id: "installed", header: t("pve.nd.installed"), accessorFn: (update) => update.installed ?? "", cell: ({ row: { original } }) => installed(original) },
      { id: "version", header: t("pve.nd.newVersion"), accessorKey: "version", cell: ({ row: { original } }) => <span className="font-mono font-medium">{original.version}</span> },
      ...(roomy ? ([
      { id: "origin", header: t("pve.nd.origin"), accessorFn: (update) => update.origin ?? "—", nowrap: true },
      { id: "reboot", header: t("pve.nd.restart"), accessorKey: "reboot", cell: ({ row: { original } }) => (original.reboot ? <StatusBadge tone="warn">{t("pve.nd.needsReboot")}</StatusBadge> : "—") },
      ] satisfies GridColumn<ProxmoxNodeUpdate>[]) : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, roomy],
  );

  return (
    <>
      <Panel aria-labelledby="sv-nd-updates" className="h-auto min-w-0">
        <PanelHeader id="sv-nd-updates" title={t("pve.nd.tab.updates")} icon={conceptIcon("outdated")}>
          {resource.data ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-sm text-ink-2">{resource.data.refreshedAt ? t("pve.nd.refreshed", { date: dateTime(resource.data.refreshedAt, language) }) : t("pve.nd.neverRefreshed")}</span>
              <Button onClick={() => setRefreshing(true)}>
                <RefreshCw size={16} aria-hidden="true" />
                {t("pve.nd.refresh")}
              </Button>
            </div>
          ) : null}
        </PanelHeader>
        <NodeRegion inset node={node} resource={resource} rows={6}>
          {({ updates }) =>
            !updates.length ? (
              <EmptyNote framed={false} className="p-4" icon={CircleCheck} title={t("pve.nd.upToDate", { name: node })} body={t("pve.nd.upToDateBody")} />
            ) : phone ? (
              <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
                {updates.map((update) => (
                  <li key={update.package} className="flex flex-col items-start gap-2 border-b border-rule px-4 py-3 text-sm last:border-b-0">
                    <span className="font-mono text-base font-medium wrap-anywhere">{update.package}</span>
                    {update.title ? <span className="text-ink-2">{update.title}</span> : null}
                    <dl className="grid w-full grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
                      <dt className="text-ink-2">{t("pve.nd.installed")}</dt>
                      <dd className="wrap-anywhere">{installed(update)}</dd>
                      <dt className="text-ink-2">{t("pve.nd.newVersion")}</dt>
                      <dd className="font-mono font-medium wrap-anywhere">{update.version}</dd>
                    </dl>
                    {update.reboot ? <StatusBadge tone="warn">{t("pve.nd.needsReboot")}</StatusBadge> : null}
                    {button(update)}
                  </li>
                ))}
              </ul>
            ) : (
              <DataGrid flush label={label} columns={columns} rows={updates} rowId={(update) => update.package} actionsLabel={t("mod.actions")} actions={button} />
            )
          }
        </NodeRegion>
      </Panel>
      {resource.data?.guide && resource.data.updates.length ? <Guide guide={resource.data.guide} /> : null}
      {refreshing ? (
        <NodeRefreshDialog
          connection={connection}
          node={node}
          onClose={(changed) => {
            setRefreshing(false);
            if (changed) resource.reload();
          }}
        />
      ) : null}
      {notes ? <ChangelogDialog connection={connection} node={node} load={load} name={notes} onClose={() => setNotes(undefined)} /> : null}
    </>
  );
}
