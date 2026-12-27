/**
 * The files of cloud-init of a server on /proxmox (spec 0104, T029), under its
 * images: a grid of the full width whose whole row opens the file
 * (`?cifile=`) and, under 40rem, a list of cards with the same link. It reads
 * the files and the storages that take them; without the second, the page
 * only does not know that none does.
 */
import { useId, useMemo, useState } from "react";
import { FileCog, Plus, WifiOff } from "lucide-react";
import { Link } from "wouter";
import { useApp } from "../../app/state.tsx";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { CopyCommand } from "../../components/ui/copy.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { commandLine } from "../../lib/operations.ts";
import type { ProxmoxConnection, ProxmoxImageTargetsData, ProxmoxSnippet, ProxmoxSnippetsData } from "../../lib/types.ts";
import { useUrlState } from "../../lib/url.ts";
import { enableSnippets, machineName, snippetId, targetsOf } from "./files.ts";
import { usePhone } from "./GuestList.tsx";
import { Meta } from "./Meta.tsx";
import { failureKey, failureKind, guestNames, type Places } from "./model.ts";
import { SnippetDetail, UncheckedNote, type LoadSnippetContent } from "./SnippetDetail.tsx";
import { SnippetDialog } from "./SnippetDialog.tsx";
import { SnippetRemoveDialog } from "./SnippetRemoveDialog.tsx";

/** The three reads of the section; the stories give their own. */
export interface LoadSnippets {
  snippets(connection: string): Promise<ProxmoxSnippetsData>;
  targets(connection: string): Promise<ProxmoxImageTargetsData>;
  content: LoadSnippetContent;
}
const READS: LoadSnippets = { snippets: (connection) => api.proxmoxSnippets(connection), targets: api.proxmoxImageTargets, content: api.proxmoxSnippetContent };

interface SnippetSectionProps {
  connection: string;
  /** By a token the content is neither read nor written. */
  mode: ProxmoxConnection["mode"];
  places: Places;
  /** The page shows more than one server: the title says whose files these are. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  onChanged(): void;
  load?: LoadSnippets;
}

type Asked = { action: "create" } | { action: "edit"; snippet: ProxmoxSnippet; content: string } | { action: "remove"; snippet: ProxmoxSnippet };

export function SnippetSection({ connection, mode, places, several, turn = 0, order = 11, onChanged, load = READS }: SnippetSectionProps) {
  const { t, language } = useI18n();
  const { system } = useApp();
  const phone = usePhone();
  const url = useUrlState();
  const whyId = useId();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<Asked>();
  const resource = useResource(async () => {
    try {
      const [data, targets] = await Promise.all([load.snippets(connection), load.targets(connection).catch(() => undefined)]);
      return { ...data, targets: targets?.targets };
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const data = resource.data;
  const rows = data?.snippets ?? [];
  const byToken = mode === "api";
  const takes = data?.targets && targetsOf(data.targets, "snippets");
  const none = !rows.length && takes?.length === 0;
  const open = rows.find((row) => snippetId(connection, row) === url.get("cifile"));
  const label = t("pve.fl.snippetsOf", { name: connection });
  const href = (row: ProxmoxSnippet) => url.href({ cifile: snippetId(connection, row) });
  const size = (row: ProxmoxSnippet) => (row.sizeBytes === null ? "—" : bytes(row.sizeBytes, language));
  const users = (row: ProxmoxSnippet) => (row.usedBy.length ? <Meta items={row.usedBy.map(machineName)} /> : <span className="text-ink-2">{t("pve.fl.noneUses")}</span>);
  const unchecked = guestNames((data?.unchecked ?? []).map((vmid) => ({ vmid, name: places.guests.find((guest) => guest.vmid === vmid)?.name ?? null })), t);
  const columns = useMemo<GridColumn<ProxmoxSnippet>[]>(
    () => [
      { id: "name", header: "ID", accessorKey: "name", grow: true, cell: (cell) => <span className="inline-block min-w-32 font-medium wrap-anywhere">{cell.row.original.name}</span> },
      { id: "storage", header: t("pve.storage"), accessorKey: "storage" },
      { id: "node", header: t("pve.node"), accessorKey: "node" },
      { id: "sizeBytes", header: t("pve.fl.size"), accessorKey: "sizeBytes", numeric: true, nowrap: true, cell: (cell) => size(cell.row.original) },
      { id: "usedBy", header: t("pve.fl.usedBy"), accessorFn: (row) => row.usedBy.length, cell: (cell) => users(cell.row.original) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language],
  );
  const create = (variant?: "primary") => (
    <Button variant={variant} disabled={byToken} aria-describedby={byToken ? whyId : undefined} onClick={() => setAsked({ action: "create" })}>
      <Plus size={16} aria-hidden="true" />
      {t("pve.fl.new")}
    </Button>
  );
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-snippets-${connection}`;
  const enable = enableSnippets(connection, places.storage);

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter xl:flex-row xl:items-start">
      <Panel aria-labelledby={titleId} className="h-auto w-full min-w-0 flex-1">
        <PanelHeader id={titleId} title={several ? label : t("pve.fl.snippets")} icon={FileCog}>
          {rows.length ? create() : null}
        </PanelHeader>
        {data && byToken && !none ? (
          <p id={whyId} className="measure px-4 pt-1 text-sm text-ink-2">
            {t("pve.fl.localOnly")}
          </p>
        ) : null}
        <div className={data ? "pt-3" : "p-4"}>
          <RegionState
            loading={resource.loading}
            failed={resource.failed}
            ready={data !== undefined}
            empty={!rows.length}
            skeleton={
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            }
            error={t(reason)}
            errorHint={t(reason === "pve.err.forbidden" ? "pve.fl.allocate" : `${reason}.fix`)}
            onRetry={resource.reload}
            whenEmpty={
              none ? (
                <EmptyNote
                  framed={false}
                  className="p-4"
                  icon={FileCog}
                  title={t("pve.fl.noStorage")}
                  body={
                    enable ? (
                      <>
                        {t("pve.fl.noStorageBody")}
                        <CopyCommand command={commandLine(system?.edition ?? "", enable)} className="mt-2" />
                      </>
                    ) : (
                      t("pve.fl.noStorageHand")
                    )
                  }
                />
              ) : (
                <EmptyNote framed={false} className="p-4" icon={FileCog} title={t("pve.fl.none")} body={[t("pve.fl.noneBody"), ...(byToken ? [t("pve.fl.allocate")] : [])].join(" ")} action={create("primary")} />
              )
            }
          >
            {phone ? (
              <ul aria-label={label} className="flex flex-col border-t border-rule">
                {rows.map((row) => (
                  <li key={snippetId(connection, row)} className="relative flex flex-col gap-1 border-b border-rule px-4 py-3 last:border-b-0">
                    {/* The link covers the whole card. */}
                    <Link href={href(row)} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
                      {row.name}
                    </Link>
                    <Meta className="text-sm text-ink-2" items={[row.storage, row.node, <span className="num">{size(row)}</span>]} />
                    <div className="text-sm">
                      <span className="text-ink-2">{t("pve.fl.usedBy")}</span> {users(row)}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <DataGrid<ProxmoxSnippet> flush className="mt-0" label={label} columns={columns} rows={rows} rowId={(row) => snippetId(connection, row)} activeId={open && snippetId(connection, open)} href={href} link="name" />
            )}
          </RegionState>
          {unchecked ? (
            <div className="p-4">
              <UncheckedNote names={unchecked} />
            </div>
          ) : null}
          {data?.offlineNodes.length ? (
            <p className="flex items-start gap-2 border-t border-rule px-4 py-3 text-sm text-ink-2">
              <WifiOff size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
              {t("pve.sg.offline", { names: data.offlineNodes.join(", ") })}
            </p>
          ) : null}
        </div>
      </Panel>
      {open ? (
        <SnippetDetail
          key={snippetId(connection, open)}
          connection={connection}
          snippet={open}
          closeHref={url.href({ cifile: null })}
          turn={turn}
          load={load.content}
          onEdit={(content) => setAsked({ action: "edit", snippet: open, content })}
          onRemove={() => setAsked({ action: "remove", snippet: open })}
        />
      ) : null}
      {asked?.action === "create" ? <SnippetDialog connection={connection} targets={takes ?? []} onClose={close} /> : null}
      {asked?.action === "edit" ? <SnippetDialog connection={connection} snippet={asked.snippet} content={asked.content} targets={[]} onClose={close} /> : null}
      {asked?.action === "remove" ? <SnippetRemoveDialog connection={connection} snippet={asked.snippet} guests={places.guests} onClose={close} /> : null}
    </div>
  );
}
