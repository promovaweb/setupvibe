/**
 * The section Groups of a Proxmox server (spec 0108, T029;
 * `/proxmox/:connection/groups`): the resource pools in a grid of the full
 * width, whose whole row opens the page of the pool, and the tags in use, each
 * with how many machines have it and its color said in words, which open the
 * page of the tag. Under them, the tag rules of the datacenter, only read.
 * Each region has its own loading, empty and failure, with the privilege a
 * token lacks.
 */
import { useMemo, useState } from "react";
import { Plus, Tag } from "lucide-react";
import { Link } from "wouter";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import type { ProxmoxPoolSummary, ProxmoxTagRules, ProxmoxTagSummary } from "../../lib/types.ts";
import type { ReadGroups } from "./groups.ts";
import { groupFailure } from "./GroupParts.tsx";
import { usePhone } from "./GuestList.tsx";
import { useNodeResource } from "./NodeRegion.tsx";
import { PoolForm } from "./PoolDialog.tsx";
import { groupPoolHref, groupTagHref } from "./routes.ts";
import type { Translate } from "./network.ts";

interface GroupSectionProps {
  connection: string;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  order?: number;
  onChanged(): void;
  /** The reads of the section; the stories give their own. */
  read?: ReadGroups;
}

const skeleton = (
  <div className="flex flex-col gap-3 px-4 pb-4">
    {Array.from({ length: 3 }, (_, index) => (
      <Skeleton key={index} className="h-6 w-full" />
    ))}
  </div>
);

export const machinesText = (n: number, t: Translate) => t(n === 1 ? "pve.gr.machinesOne" : "pve.gr.machinesMany", { n });

/** A tag as a chip: the color of the datacenter when it has one, and always its name. */
export function TagChip({ tag, color }: { tag: string; color?: { background: string; text: string | null } | null }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-sm border border-rule bg-raised px-1.5 py-0.5 text-sm font-medium">
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-rule-strong bg-paper-3" style={color ? { backgroundColor: `#${color.background}` } : undefined} />
      <span className="min-w-0 wrap-anywhere">{tag}</span>
    </span>
  );
}

/** The pools under 40rem: one card each, the whole card a link, so a phone never scrolls sideways. */
export function PoolCards({ connection, pools, label }: { connection: string; pools: readonly ProxmoxPoolSummary[]; label: string }) {
  const { t } = useI18n();
  const count = (n: number, one: string, many: string) => `${n} ${t(n === 1 ? one : many)}`;
  return (
    <ul aria-label={label} className="flex flex-col border-t border-rule">
      {pools.map((pool) => (
        <li key={pool.poolid} data-row={`${connection}/${pool.poolid}`} className="relative flex flex-col gap-1 border-b border-rule px-4 py-3 last:border-b-0">
          <Link href={groupPoolHref(connection, pool.poolid)} className="font-medium wrap-anywhere text-ink no-underline after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">
            {pool.poolid}
          </Link>
          {pool.comment ? <span className="text-sm text-ink-2 wrap-anywhere">{pool.comment}</span> : null}
          <span className="num text-sm text-ink-2">{[count(pool.vms, "pve.gr.vmOne", "pve.gr.vms"), count(pool.containers, "pve.gr.ctOne", "pve.gr.containersLower"), count(pool.storages, "pve.gr.stOne", "pve.gr.storagesLower")].join(" · ")}</span>
        </li>
      ))}
    </ul>
  );
}

/** The rules of the datacenter for tags, in words. */
export function TagRules({ rules }: { rules: ProxmoxTagRules }) {
  const { t } = useI18n();
  const allow = rules.userAllow === "list" ? t("pve.gr.allow.list", { names: rules.userAllowList.join(", ") || "—" }) : t(`pve.gr.allow.${rules.userAllow}`);
  return (
    <section aria-labelledby="sv-pve-tag-rules" className="flex flex-col gap-1.5 border-t border-rule px-4 py-4 text-sm">
      <h3 id="sv-pve-tag-rules" className="font-medium">
        {t("pve.gr.rules")}
      </h3>
      <ul className="flex flex-col gap-1 text-ink-2">
        <li>{allow}</li>
        <li>{t(`pve.gr.order.${rules.ordering}`)}</li>
        <li>{rules.registeredTags.length ? t("pve.gr.registeredList", { names: rules.registeredTags.join(", ") }) : t("pve.gr.noRegistered")}</li>
      </ul>
      <p className="text-xs text-ink-2">{t("pve.gr.rulesNote")}</p>
    </section>
  );
}

/** The tags in use, each a link to its page. */
export function TagList({ connection, tags }: { connection: string; tags: readonly ProxmoxTagSummary[] }) {
  const { t } = useI18n();
  return (
    <ul className="grid gap-2 px-4 pt-3 pb-4 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
      {tags.map((entry) => (
        <li key={entry.tag} className="min-w-0">
          <Link href={groupTagHref(connection, entry.tag)} className="flex h-full min-w-0 flex-col gap-1.5 rounded-md border border-rule px-3 py-2.5 text-ink no-underline transition-colors duration-(--dur-micro) hover:border-rule-strong hover:bg-well focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <span className="flex min-w-0 items-center justify-between gap-2">
              <TagChip tag={entry.tag} color={entry.color} />
              <span className="num shrink-0 text-sm text-ink-2">{machinesText(entry.count, t)}</span>
            </span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-2">
              <span>{entry.color ? t("pve.gr.color", { hex: entry.color.background }) : t("pve.gr.noColor")}</span>
              {entry.registered ? <StatusBadge tone="ok">{t("pve.gr.registered")}</StatusBadge> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function GroupSection({ connection, turn = 0, order = 2, onChanged, read = api.proxmoxGroupsRead }: GroupSectionProps) {
  const { t } = useI18n();
  const [creating, setCreating] = useState(false);
  const phone = usePhone();
  const pools = useNodeResource(() => read(connection, "pools"), [connection, turn]);
  const tags = useNodeResource(() => read(connection, "tags"), [connection, turn]);
  const poolsFailure = groupFailure(pools.failure, t);
  const tagsFailure = groupFailure(tags.failure, t, "tags");
  const poolsId = `sv-pve-pools-${connection}`;
  const tagsId = `sv-pve-tags-${connection}`;

  const columns = useMemo<GridColumn<ProxmoxPoolSummary>[]>(
    () => [
      { id: "poolid", header: "ID", accessorKey: "poolid", nowrap: true },
      { id: "comment", header: t("pve.gr.comment"), accessorKey: "comment", grow: true, cell: (cell) => cell.row.original.comment || "—" },
      { id: "vms", header: t("pve.gr.vms"), accessorKey: "vms", numeric: true },
      { id: "containers", header: t("pve.gr.containers"), accessorKey: "containers", numeric: true },
      { id: "storages", header: t("pve.gr.storages"), accessorKey: "storages", numeric: true },
    ],
    [t],
  );

  return (
    <div style={enter(order)} className="enter-rise flex min-w-0 flex-col gap-gutter">
      <Panel aria-labelledby={poolsId} className="h-auto min-w-0">
        <PanelHeader id={poolsId} title={t("pve.gr.pools")} icon={conceptIcon("bundles")}>
          <Button onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" />
            {t("pve.gr.newPool")}
          </Button>
        </PanelHeader>
        <div className="pt-3">
          <RegionState
            loading={pools.loading}
            failed={pools.failed}
            ready={!!pools.data}
            empty={pools.data?.pools.length === 0}
            skeleton={skeleton}
            error={poolsFailure.title}
            errorHint={poolsFailure.hint}
            onRetry={pools.reload}
            whenEmpty={<EmptyNote framed={false} className="border-t border-rule p-4" icon={conceptIcon("bundles")} title={t("pve.gr.noPools")} body={t("pve.gr.noPoolsBody")} />}
          >
            {phone ? (
              <PoolCards connection={connection} pools={pools.data?.pools ?? []} label={t("pve.gr.poolsOf", { name: connection })} />
            ) : (
            <DataGrid flush label={t("pve.gr.poolsOf", { name: connection })} columns={columns} rows={pools.data?.pools ?? []} rowId={(pool) => `${connection}/${pool.poolid}`} href={(pool) => groupPoolHref(connection, pool.poolid)} link="poolid" />
            )}
          </RegionState>
        </div>
      </Panel>

      <Panel aria-labelledby={tagsId} className="h-auto min-w-0">
        <PanelHeader id={tagsId} title={t("pve.gr.tags")} icon={conceptIcon("version")} />
        <RegionState
          loading={tags.loading}
          failed={tags.failed}
          ready={!!tags.data}
          skeleton={<div className="pt-3">{skeleton}</div>}
          error={tagsFailure.title}
          errorHint={tagsFailure.hint}
          onRetry={tags.reload}
        >
          {tags.data?.tags.length ? <TagList connection={connection} tags={tags.data.tags} /> : <EmptyNote framed={false} className="p-4" icon={Tag} title={t("pve.gr.noTags")} body={t("pve.gr.noTagsBody")} />}
          {tags.data ? <TagRules rules={tags.data.rules} /> : null}
        </RegionState>
      </Panel>

      {creating ? (
        <PoolForm
          connection={connection}
          taken={pools.data?.pools.map((pool) => pool.poolid)}
          onClose={(changed) => {
            setCreating(false);
            if (changed) onChanged();
          }}
        />
      ) : null}
    </div>
  );
}
