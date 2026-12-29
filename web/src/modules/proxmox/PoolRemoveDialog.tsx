/**
 * The removal of a resource pool of Proxmox (spec 0108, T030). Proxmox only
 * removes an empty pool: with members, the plan is refused and the dialog lists
 * them, one per line, so the person knows what to take out first. An empty pool
 * waits for its name typed again; the machines and storages never change.
 */
import { useI18n } from "../../lib/i18n.tsx";
import { poolRemoveRequest } from "./groups.ts";
import { GroupOperation } from "./GroupParts.tsx";
import { Section } from "./AccessForm.tsx";

/** The members a refusal names: `Pool "x" is not empty (vm:100, lxc:101, storage:local-lvm).` */
export function refusedMembers(message: string | undefined): string[] {
  const inside = message?.match(/not empty \(([^)]*)\)/)?.[1];
  return inside ? inside.split(",").map((entry) => entry.trim()).filter(Boolean) : [];
}

export function PoolRemoveDialog({ connection, poolid, onClose }: { connection: string; poolid: string; /** True when the pool was removed. */ onClose(removed: boolean): void }) {
  const { t } = useI18n();
  return (
    <GroupOperation
      title={t("pve.gr.removeT", { name: poolid })}
      request={poolRemoveRequest(connection, poolid)}
      destructive
      typed={{ label: t("pve.gr.typeName", { name: poolid }), expected: poolid }}
      body={() => <p>{t("pve.gr.removeWhat", { name: poolid })}</p>}
      refusal={(message) => {
        const members = refusedMembers(message);
        if (!members.length) return message ? <p>{message}</p> : null;
        return (
          <>
            <p>{t("pve.gr.removeRefused", { name: poolid })}</p>
            <Section title={t("pve.gr.removeMembers")}>
              <ul aria-label={t("pve.gr.removeMembers")} className="flex flex-wrap gap-1.5">
                {members.map((member) => (
                  <li key={member} className="num rounded-sm border border-rule bg-raised px-1.5 py-0.5 text-sm">
                    {member}
                  </li>
                ))}
              </ul>
            </Section>
          </>
        );
      }}
      done={() => t("pve.gr.removed", { name: poolid })}
      onEnd={(end) => onClose(end === "done")}
    />
  );
}
