/**
 * What leaves the cluster of Proxmox (spec 0103, T031): a machine out of the
 * high availability, a group and a node. The plan says the consequence before;
 * a group in use is refused with the resources to take out of it, and a node
 * asks its name or, when the connection cannot remove it, shows the `pvecm`.
 */
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxHaGroup } from "../../lib/types.ts";
import { groupRequest, itemId, itemTitle, nodeRemoveRequest, resourceRequest, usedByOf, type ClusterItem, type ClusterPlan } from "./cluster.ts";
import { ClusterNotes, ClusterOperation, Machines } from "./ClusterOperation.tsx";
import { GroupFacts, ResourceFacts } from "./ClusterForms.tsx";

export type ClusterRemoval = ClusterItem;

interface ClusterRemoveDialogProps {
  connection: string;
  removal: ClusterRemoval;
  onClose(changed: boolean): void;
}

/** What to take out of a group before removing it. */
export function GroupInUse({ name, resources }: { name: string; resources: readonly string[] }) {
  const { t } = useI18n();
  return (
    <>
      <p>{t("pve.clu.r.inUse", { name })}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {resources.map((sid) => (
          <li key={sid}>{sid}</li>
        ))}
      </ul>
    </>
  );
}

export function NodeRemovalBody({ name, plan }: { name: string; plan: ClusterPlan }) {
  const { t } = useI18n();
  const { votes, guests = [] } = plan;
  return (
    <>
      <ClusterNotes notes={[t("pve.clu.w.removed", { name })]} />
      <Machines title={t("pve.clu.w.removedGuests")} guests={guests} />
      {votes ? <p className="text-sm text-ink-2">{t("pve.clu.w.votesAfter", { total: votes.total, expected: votes.expected, needed: votes.needed })}</p> : null}
    </>
  );
}

export function ClusterRemoveDialog({ connection, removal, onClose }: ClusterRemoveDialogProps) {
  const { t } = useI18n();
  const name = itemId(removal);
  const common = { destructive: true, onEnd: (end: "cancelled" | "failed" | "done") => onClose(end !== "cancelled") };
  if (removal.kind === "node") {
    return <ClusterOperation {...common} title={t("pve.clu.t.removeNode", { name })} request={nodeRemoveRequest(connection, name)} guide={{ reason: t("pve.clu.r.remove") }} typed={name} body={(plan) => <NodeRemovalBody name={name} plan={plan} />} done={t("pve.clu.done.node", { name })} />;
  }
  if (removal.kind === "group") {
    return (
      <ClusterOperation
        {...common}
        title={t("pve.clu.t.removeGroup", { name })}
        request={groupRequest(connection, "remove", name)}
        body={() => <GroupFacts group={removal.row satisfies ProxmoxHaGroup} />}
        refusal={(message) => {
          const resources = usedByOf(message);
          return resources ? <GroupInUse name={name} resources={resources} /> : undefined;
        }}
        done={t("pve.clu.done.groupRemove", { name })}
      />
    );
  }
  const machine = itemTitle(removal);
  return <ClusterOperation {...common} title={t("pve.clu.t.take", { name: machine })} request={resourceRequest(connection, "remove", removal.row.vmid)} body={() => <ResourceFacts resource={removal.row} />} done={t("pve.clu.done.take", { name: machine })} />;
}
