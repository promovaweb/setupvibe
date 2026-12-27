/** Removal of a bridge, a VLAN or a bond (spec 0099, T031): the plan tells what it has, which machines lose the network and what makes Proxmox refuse. */
import { useMemo } from "react";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxInterface } from "../../lib/types.ts";
import { guestNames } from "./model.ts";
import { networkRemoveRequest } from "./network.ts";
import { InterfaceFacts } from "./NetworkList.tsx";
import { NetworkOperation, PlanWarning, type NetworkAsk } from "./NetworkOperation.tsx";

interface NetworkRemoveDialogProps {
  connection: string;
  row: ProxmoxInterface;
  /** The interface the node is reached by was not identified. */
  managementUnknown?: boolean;
  onClose(changed: boolean): void;
}

export function NetworkRemoveDialog({ connection, row, managementUnknown, onClose }: NetworkRemoveDialogProps) {
  const { t } = useI18n();
  const ask = useMemo<NetworkAsk>(
    () => ({
      title: t("pve.nw.removeOf", { name: row.name }),
      node: row.node,
      destructive: true,
      request: networkRemoveRequest(connection, row),
      body: ({ interface: own = row, usedBy }) => {
        // A machine with two cards in the bridge is told once.
        const guests = usedBy?.guests.filter((guest, index, all) => all.findIndex((other) => other.vmid === guest.vmid) === index) ?? [];
        return (
          <>
            {managementUnknown ? <PlanWarning>{t("pve.nw.maybeTouches", { node: row.node })}</PlanWarning> : null}
            {guests.length ? <PlanWarning>{t("pve.nw.loseGuests", { names: guestNames(guests, t, 30) })}</PlanWarning> : null}
            {usedBy?.guestsNotRead.length ? <PlanWarning>{t("pve.nw.loseUnread", { ids: usedBy.guestsNotRead.join(", ") })}</PlanWarning> : null}
            {usedBy?.vlans.length ? <PlanWarning>{t("pve.nw.loseVlans", { names: usedBy.vlans.join(", ") })}</PlanWarning> : null}
            {usedBy?.parent ? <PlanWarning>{t("pve.nw.loseParent", { name: usedBy.parent })}</PlanWarning> : null}
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">{t("pve.nw.has")}</h3>
              <InterfaceFacts row={own} />
            </section>
            <p className="text-sm text-ink-2">{t("pve.nw.onlySaved")}</p>
          </>
        );
      },
      done: t("pve.nw.removed", { name: row.name }),
      lines: () => [t("pve.nw.stillPending")],
    }),
    [connection, row, managementUnknown, t],
  );
  return <NetworkOperation ask={ask} onClose={(changed) => onClose(changed)} />;
}
