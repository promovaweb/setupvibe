/** Start, stop, restart or reload of a service of a node (spec 0106, T030): an essential one waits for one more confirmation, because the connection may drop. */
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxNodeService } from "../../lib/types.ts";
import { ClusterNotes } from "./ClusterOperation.tsx";
import { planNotes, serviceRequest, serviceTone, type NodePlan, type ServiceAction } from "./node.ts";
import { NodeOperation } from "./NodeOperation.tsx";

/** What the plan of a service says before the confirmation. */
export function ServiceBody({ plan }: { plan: NodePlan }) {
  const { t } = useI18n();
  const service = plan.service;
  if (!service) return null;
  return (
    <>
      <ClusterNotes notes={planNotes(plan.warning, t)} />
      <Facts
        rows={[
          [t("pve.node"), plan.node],
          [t("pve.nd.service"), <span className="font-mono">{service.name}</span>],
          [t("pve.nd.description"), service.description],
          [t("pve.nd.state"), <StatusBadge tone={serviceTone(service.state)}>{t(`pve.nd.s.${service.state}`)}</StatusBadge>],
        ]}
      />
    </>
  );
}

interface NodeServiceDialogProps {
  connection: string;
  node: string;
  service: ProxmoxNodeService;
  action: ServiceAction;
  onClose(changed: boolean): void;
}

export function NodeServiceDialog({ connection, node, service, action, onClose }: NodeServiceDialogProps) {
  const { t } = useI18n();
  return (
    <NodeOperation
      title={t("pve.nd.aOf", { action: t(`pve.nd.a.${action}`), name: service.name })}
      request={serviceRequest(connection, node, service.name, action)}
      body={(plan) => <ServiceBody plan={plan} />}
      allow={action === "restart" || action === "reload" ? { option: "allow-essential", label: `pve.nd.allow.${action}`, help: "pve.nd.allowEssential" } : undefined}
      nothing="pve.nd.serviceNothing"
      done={({ followed }) => (followed === false ? { text: t("pve.nd.notFollowed"), more: t("pve.nd.notFollowedMore") } : { text: t(`pve.nd.done.${action}`, { name: service.name }) })}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}
