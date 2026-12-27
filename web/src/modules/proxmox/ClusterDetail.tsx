/** One line of the cluster of Proxmox beside its list (spec 0103, T029), with the actions it takes. A node that cannot leave keeps Remove off, with the reason tied to it. */
import { useId } from "react";
import { ArrowRightLeft, Pencil, Power, Trash2 } from "lucide-react";
import { DetailPanel, Facts } from "../../components/data/DetailPanel.tsx";
import { Button } from "../../components/ui/button.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { conceptIcon } from "../../lib/icons.ts";
import { Part } from "./AccessParts.tsx";
import { itemTitle, TAB_ICONS, type ClusterItem, type HaMove } from "./cluster.ts";
import { GroupNodes, Links, NodeState, ResourceState } from "./ClusterList.tsx";

interface ClusterDetailProps {
  item: ClusterItem;
  /** The server is in no cluster: its node has nothing to leave. */
  alone: boolean;
  closeHref: string;
  onEdit(): void;
  onMove(move: HaMove): void;
  onRemove(): void;
}

function Act({ icon: Icon, danger, children, ...props }: { icon: typeof Pencil; danger?: boolean; children: string; onClick(): void; disabled?: boolean; "aria-describedby"?: string }) {
  return (
    <Button variant={danger ? "danger" : "outline"} {...props}>
      <Icon size={16} aria-hidden="true" />
      {children}
    </Button>
  );
}

export function ClusterDetail({ item, alone, closeHref, onEdit, onMove, onRemove }: ClusterDetailProps) {
  const { t } = useI18n();
  const why = useId();
  const panel = { title: itemTitle(item), icon: conceptIcon(TAB_ICONS[item.kind === "node" ? "nodes" : item.kind === "resource" ? "ha" : "groups"]), closeHref, closeLabel: t("detail.close") };
  if (item.kind === "node") {
    const { row } = item;
    const kept = row.local ? "pve.clu.whyLocal" : row.online ? "pve.clu.whyOnline" : undefined;
    return (
      <DetailPanel {...panel} footer={alone ? undefined : <Act icon={Trash2} danger disabled={kept !== undefined} aria-describedby={kept && why} onClick={onRemove}>{t("pve.removeShort")}</Act>}>
        <div className="flex flex-col gap-4">
        <Facts
          rows={[
            [t("pve.clu.state"), <NodeState node={row} />],
            ...(row.local ? [[t("pve.clu.connection"), t("pve.clu.local")] as const] : []),
            [t("pve.clu.corosync"), row.id],
            [t("pve.clu.address"), row.address && <span className="num">{row.address}</span>],
            [t("pve.clu.nodeVotes"), row.votes],
            [t("pve.clu.links"), <Links links={row.links} />],
          ]}
        />
        {kept && !alone ? <p id={why} className="text-sm text-ink-2">{t(kept)}</p> : null}
        </div>
      </DetailPanel>
    );
  }
  const edit = <Act icon={Pencil} onClick={onEdit}>{t("pve.edit")}</Act>;
  if (item.kind === "group") {
    const { row } = item;
    return (
      <DetailPanel {...panel} footer={<>{edit}<Act icon={Trash2} danger onClick={onRemove}>{t("pve.removeShort")}</Act></>}>
        <div className="flex flex-col gap-4">
        <Facts rows={[[t("pve.clu.nodes"), <GroupNodes nodes={row.nodes} />], [t("pve.clu.restricted"), t(row.restricted ? "pve.clu.yes" : "pve.clu.no")], [t("pve.clu.nofailback"), t(row.nofailback ? "pve.clu.yes" : "pve.clu.no")], [t("pve.clu.comment"), row.comment]]} />
        <Part title={t("pve.clu.usedBy")} empty={row.usedBy.length ? undefined : t("pve.clu.unused")}>
          {(id) => (
            <ul aria-labelledby={id} className="flex flex-col gap-1 text-sm">
              {row.usedBy.map((sid) => (
                <li key={sid}>{sid}</li>
              ))}
            </ul>
          )}
        </Part>
        </div>
      </DetailPanel>
    );
  }
  const { row } = item;
  return (
    <DetailPanel
      {...panel}
      footer={
        <>
          {edit}
          <Act icon={ArrowRightLeft} onClick={() => onMove("migrate")}>{t("pve.clu.migrate")}</Act>
          <Act icon={Power} onClick={() => onMove("relocate")}>{t("pve.clu.relocate")}</Act>
          <Act icon={Trash2} danger onClick={onRemove}>{t("pve.clu.take")}</Act>
        </>
      }
    >
      <Facts
        rows={[
          [t("pve.clu.type"), t(`pve.clu.type.${row.type}`)],
          [t("pve.clu.requested"), <ResourceState state={row.state} />],
          [t("pve.clu.current"), <ResourceState state={row.status} />],
          [t("pve.clu.node"), row.node],
          [t("pve.clu.group"), row.group],
          [t("pve.clu.maxRestart"), row.maxRestart],
          [t("pve.clu.maxRelocate"), row.maxRelocate],
          [t("pve.clu.comment"), row.comment],
        ]}
      />
    </DetailPanel>
  );
}
