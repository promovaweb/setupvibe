/**
 * Restart or shutdown of a node (spec 0106, T031): the machines that are on and
 * what Proxmox does with them, the quorum and the connection that goes through
 * the node. The name is typed again, and losing the quorum waits for one more
 * confirmation. Proxmox gives no task for it, so the result says what was sent.
 */
import { CircleCheck, CircleX, Info } from "lucide-react";
import { useI18n } from "../../lib/i18n.tsx";
import { Section } from "./AccessForm.tsx";
import { ClusterNotes } from "./ClusterOperation.tsx";
import { fateLines, powerNotes, powerRequest, quorumText, type NodePlan, type PowerAction } from "./node.ts";
import { NodeOperation } from "./NodeOperation.tsx";

/** What the plan of the power says before the confirmation. */
export function PowerBody({ plan, action }: { plan: NodePlan; action: PowerAction }) {
  const { t } = useI18n();
  const guests = plan.guests ?? [];
  const lost = plan.quorum?.kept === false && plan.quorum.after !== null;
  const Icon = lost ? CircleX : plan.quorum?.clustered && plan.quorum.after !== null ? CircleCheck : Info;
  return (
    <>
      <ClusterNotes notes={powerNotes(plan, action, t)} />
      {guests.length ? (
        <Section title={t("pve.nd.machines")}>
          <ul aria-label={t("pve.nd.machines")} className="flex max-h-40 flex-col gap-1 overflow-y-auto text-sm">
            {guests.map((guest) => (
              <li key={guest.vmid} className="flex flex-wrap items-baseline gap-x-2">
                <span className="num text-ink-2">
                  {t(`pve.type.${guest.type}`)} {guest.vmid}
                </span>
                <span className="font-medium">{guest.name}</span>
                {guest.ha ? <span className="text-ink-2">{t("pve.nd.inHa")}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section title={t(guests.length ? "pve.nd.fate" : "pve.nd.machines")}>
        <div className="flex flex-col gap-1 text-sm">
          {fateLines(plan, action, t).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </Section>
      <Section title={t("pve.nd.quorum")}>
        <div className="flex items-start gap-2 text-sm">
          <Icon size={16} aria-hidden="true" className={lost ? "mt-0.5 shrink-0 text-error" : Icon === CircleCheck ? "mt-0.5 shrink-0 text-ok" : "mt-0.5 shrink-0 text-ink-2"} />
          <div className="flex flex-col gap-1">
            <p className={lost ? "font-medium text-error" : undefined}>{quorumText(plan, t)}</p>
            {lost ? <p>{t("pve.nd.q.effect")}</p> : null}
          </div>
        </div>
      </Section>
    </>
  );
}

interface NodePowerDialogProps {
  connection: string;
  node: string;
  action: PowerAction;
  /** `lost` when the connection goes down with the node. */
  onClose(sent: boolean, lost: boolean): void;
}

export function NodePowerDialog({ connection, node, action, onClose }: NodePowerDialogProps) {
  const { t } = useI18n();
  return (
    <NodeOperation
      title={t(`pve.nd.p.${action}`, { name: node })}
      request={powerRequest(connection, node, action)}
      body={(plan) => <PowerBody plan={plan} action={action} />}
      allow={{ option: "allow-quorum-loss", label: "pve.nd.allowQuorum", help: "pve.nd.allowQuorumHelp" }}
      typed={node}
      action={t(`pve.nd.p.go.${action}`)}
      destructive
      done={(_run, plan) => ({ text: t("pve.nd.powerDone", { name: node }), more: t(plan?.throughNode ? "pve.nd.powerLost" : `pve.nd.powerMore.${action}`) })}
      onEnd={(end, plan) => onClose(end !== "cancelled", end === "done" && plan?.throughNode === true)}
    />
  );
}
