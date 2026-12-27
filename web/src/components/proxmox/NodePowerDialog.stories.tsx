/** Storybook stories for NodePowerDialog (spec 0106). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxNodeAnswer, proxmoxNodeSample, PVE_QUORUM_LOST, type ProxmoxNodeSample } from "../../../tests/modules/fixtures.ts";
import { TypedName } from "../../modules/proxmox/ClusterOperation.tsx";
import { powerRequest, type NodePlan, type PowerAction } from "../../modules/proxmox/node.ts";
import { NodePowerDialog, PowerBody } from "../../modules/proxmox/NodePowerDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const close = () => undefined;
const planOf = (action: PowerAction, extra: Partial<ProxmoxNodeSample> = {}) => {
  const { command, args, options } = powerRequest("casa", "pve1", action);
  return proxmoxNodeAnswer(proxmoxNodeSample(extra), command, args, options as Record<string, string | true>).plan as unknown as NodePlan;
};
const words = { allow: "pve.nd.allowQuorum", allowHelp: "pve.nd.allowQuorumHelp", nothing: "pve.nd.nothing" };
function Plan({ action, extra, force }: { action: PowerAction; extra?: Partial<ProxmoxNodeSample>; force?: boolean }) {
  const reboot = action === "reboot";
  return (
    <StorageOperationView
      title={reboot ? "Reiniciar pve1" : "Desligar pve1"}
      phase="plan"
      destructive
      action={reboot ? "Reiniciar o nó" : "Desligar o nó"}
      command={powerRequest("casa", "pve1", action)}
      words={words}
      force={force ? { on: false, onChange: close } : undefined}
      gate={{ ready: false, field: <TypedName name="pve1" value="" onChange={close} /> }}
      onClose={close}
    >
      <PowerBody plan={planOf(action, extra)} action={action} />
    </StorageOperationView>
  );
}

const meta: Meta<typeof NodePowerDialog> = {
  title: "Proxmox/NodePowerDialog",
  component: NodePowerDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", node: "pve1", action: "reboot", onClose: close },
};

export default meta;
type Story = StoryObj<typeof NodePowerDialog>;

/** The machines that are on and what happens to them; the button waits for the name. */
export const Default: Story = { render: () => <Plan action="reboot" /> };

export const Shutdown: Story = { render: () => <Plan action="shutdown" /> };

/** Another node is off already: one more confirmation. */
export const QuorumLost: Story = { render: () => <Plan action="reboot" extra={{ quorum: PVE_QUORUM_LOST }} force /> };

export const ConnectionDrops: Story = { render: () => <Plan action="reboot" extra={{ throughNode: true }} /> };

export const NoMachines: Story = { render: () => <Plan action="shutdown" extra={{ guests: [] }} /> };

/** Proxmox gives no task: the result says what was sent. */
export const Sent: Story = {
  render: () => (
    <StorageOperationView title="Reiniciar pve1" phase="done" command={powerRequest("casa", "pve1", "reboot")} done="O pedido foi enviado a pve1." more="O Proxmox não acompanha o reinício por uma tarefa. Leia o nó de novo em alguns minutos." onClose={close} />
  ),
};
