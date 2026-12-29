/**
 * The page of a tag of Proxmox (spec 0108, T029;
 * `/proxmox/:connection/groups/tags/:tag`): its color, whether the datacenter
 * registered it, and the machines that have it in a grid whose rows can be
 * marked for an action on a group or for another tag.
 */
import { useMemo, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Link, useParams } from "wouter";
import { ActionText, PageHeader, enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { ErrorNote, Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { decodeSegment } from "../../lib/url.ts";
import { GroupActions, useGuestSelection } from "./BulkBar.tsx";
import { DetailSkeleton } from "./DetailSkeleton.tsx";
import type { ReadGroups } from "./groups.ts";
import { groupFailure } from "./GroupParts.tsx";
import { machinesText, TagChip } from "./GroupSection.tsx";
import { GuestActionDialog, type GuestAsk } from "./GuestActionDialog.tsx";
import { GuestList } from "./GuestList.tsx";
import type { GuestRow } from "./model.ts";
import { useNodeResource } from "./NodeRegion.tsx";
import { serverHref } from "./routes.ts";

export function GroupTagPage({ read = api.proxmoxGroupsRead }: { /** The stories give their own reads. */ read?: ReadGroups }) {
  const { t } = useI18n();
  const params = useParams<{ connection?: string; tag?: string }>();
  const connection = decodeSegment(params.connection);
  const tag = decodeSegment(params.tag);
  const [turn, setTurn] = useState(0);
  const [guestAsk, setGuestAsk] = useState<GuestAsk>();
  const detail = useNodeResource(() => read(connection, "tags/detail", { tag }), [connection, tag, turn]);
  const tags = useResource(() => read(connection, "tags").catch(() => undefined), [connection, turn]);
  const data = detail.data;
  const rows = useMemo<GuestRow[]>(() => (data?.guests ?? []).map((guest) => ({ ...guest, connection })), [data, connection]);
  const picked = useGuestSelection(rows);
  const failure = groupFailure(detail.failure, t, "tags");
  const reload = () => setTurn((value) => value + 1);
  const back = serverHref(connection, "groups");

  return (
    <>
      <PageHeader
        title={tag}
        icon={conceptIcon("version")}
        meta={
          data ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <TagChip tag={tag} color={data.color} />
              <span>{machinesText(data.guests.length, t)}</span>
              <span>{data.color ? t("pve.gr.color", { hex: data.color.background }) : t("pve.gr.noColor")}</span>
              {data.registered ? <StatusBadge tone="ok">{t("pve.gr.registered")}</StatusBadge> : null}
            </div>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={back}>
                <ArrowLeft size={16} aria-hidden="true" />
                <ActionText>{t("pve.gr.backGroups")}</ActionText>
              </Link>
            </Button>
            <Button onClick={reload}>
              <RefreshCw size={16} aria-hidden="true" />
              <ActionText>{t("mod.reload")}</ActionText>
            </Button>
          </div>
        }
      />

      {!data && detail.loading ? (
        <DetailSkeleton />
      ) : !data ? (
        <ErrorNote message={failure.title} hint={failure.hint} retryLabel={t("app.retry")} onRetry={detail.reload} />
      ) : (
        <Panel aria-labelledby="sv-pve-tag-guests" style={enter(1)} className="enter-rise h-auto">
          <PanelHeader id="sv-pve-tag-guests" title={t("pve.gr.tagMachinesTitle")} icon={conceptIcon("vm")} />
          {rows.length ? (
            <>
              <div className="px-4 pt-3">
                <GroupActions connection={connection} marked={picked.marked} tags={tags.data?.tags.map((entry) => entry.tag)} onClear={picked.clear} onChanged={reload} read={read} />
              </div>
              <GuestList rows={rows} label={t("pve.gr.tagMachines", { name: tag })} onAction={setGuestAsk} selection={picked.grid} />
            </>
          ) : (
            <EmptyNote framed={false} className="p-4" icon={conceptIcon("version")} title={t("pve.gr.notFound.tag")} body={t("pve.gr.notFoundTagBody", { name: connection, id: tag })} />
          )}
        </Panel>
      )}

      {guestAsk ? (
        <GuestActionDialog
          {...guestAsk}
          onClose={(changed) => {
            setGuestAsk(undefined);
            if (changed) reload();
          }}
        />
      ) : null}
    </>
  );
}
