/** The state of the cluster of Proxmox (spec 0103, T029): the quorum with its votes, the manager of the high availability and the options of the datacenter, with a mark on the ones that are not set. */
import { CircleAlert, Pencil } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { StatusBadge } from "../../components/state/StatusBadge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { MeterRow } from "../../components/viz/MeterRow.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxClusterOption, ProxmoxClusterReads, ProxmoxClusterStatus, ProxmoxHaStatus } from "../../lib/types.ts";
import { Part } from "./AccessParts.tsx";
import { defaultText, managerState, optionText } from "./cluster.ts";

export function Note({ children }: { children: string }) {
  return (
    <p role="note" className="flex items-start gap-2 text-sm text-warn">
      <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0 wrap-anywhere">{children}</span>
    </p>
  );
}

export function ClusterSummary({ cluster }: { cluster: ProxmoxClusterStatus }) {
  const { t } = useI18n();
  const { clustered, name, quorate, votes } = cluster;
  if (!clustered) {
    return (
      <div className="measure flex flex-col gap-1">
        <p className="font-medium">{t("pve.clu.alone")}</p>
        <p className="text-sm text-ink-2">{t("pve.clu.aloneBody")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="font-medium wrap-anywhere">{name}</span>
          <StatusBadge tone={quorate ? "ok" : "error"}>{t(quorate ? "pve.clu.quorate" : "pve.clu.inquorate")}</StatusBadge>
        </span>
        {votes ? <MeterRow bare className="w-full sm:w-64" label={t("pve.clu.votes")} value={t("pve.clu.votesOf", { total: votes.total, expected: votes.expected })} percent={votes.expected ? (votes.total / votes.expected) * 100 : 0} tone={quorate ? "ok" : "error"} /> : null}
      </div>
      {quorate ? null : <Note>{t("pve.clu.noQuorum", { needed: votes?.needed ?? "" })}</Note>}
    </div>
  );
}

/** Over the machines: who decides, and the agent of each node. */
export function ManagerState({ ha }: { ha: ProxmoxHaStatus | null }) {
  const { t } = useI18n();
  if (!ha) {
    return (
      <div className="border-t border-rule px-4 py-3">
        <Note>{t("pve.clu.haUnread")}</Note>
      </div>
    );
  }
  const manager = ha.masterState === null ? null : managerState(ha.masterState, t);
  return (
    <div className="border-t border-rule px-4 py-3">
      <Facts
        columns
        rows={[
          [t("pve.clu.master"), ha.master ?? t("pve.clu.noMaster")],
          [t("pve.clu.manager"), manager && <StatusBadge tone={manager.tone}>{manager.text}</StatusBadge>],
          [
            t("pve.clu.agents"),
            <span className="flex flex-wrap gap-x-4 gap-y-1.5">
              {ha.nodes.map(({ node, state }) => {
                const agent = managerState(state, t);
                return (
                  <span key={node} className="inline-flex items-center gap-2">
                    {node}
                    <StatusBadge tone={agent.tone}>{agent.text}</StatusBadge>
                  </span>
                );
              })}
            </span>,
          ],
        ]}
      />
    </div>
  );
}

function OptionValue({ option }: { option: ProxmoxClusterOption }) {
  const { t } = useI18n();
  const { name, value, isDefault } = option;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="min-w-0 wrap-anywhere whitespace-pre-line">{value === null ? optionText(name, defaultText(option.default, t), t) : optionText(name, value, t)}</span>
      {isDefault ? <StatusBadge tone="off">{t("pve.clu.isDefault")}</StatusBadge> : null}
    </span>
  );
}

export function ClusterOptions({ data, onEdit }: { data: ProxmoxClusterReads["cluster/options"]; onEdit(): void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-5 border-t border-rule p-4">
      {data.complete ? null : <Note>{t("pve.clu.incomplete")}</Note>}
      <Facts columns rows={data.options.map((option) => [t(`pve.clu.o.${option.name}`), <OptionValue option={option} />] as const)} />
      <Button className="self-start" onClick={onEdit}>
        <Pencil size={16} aria-hidden="true" />
        {t("pve.clu.editOptions")}
      </Button>
      {data.other.length ? (
        <Part title={t("pve.clu.other")}>
          {() => (
            <>
              <p className="text-sm text-ink-2">{t("pve.clu.otherHelp")}</p>
              <Facts columns rows={data.other.map(({ name, value }) => [name, <span className="font-mono wrap-anywhere">{value}</span>] as const)} />
            </>
          )}
        </Part>
      ) : null}
    </div>
  );
}
