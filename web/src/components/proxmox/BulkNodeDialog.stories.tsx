/** Storybook stories for BulkNodeDialog (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGroupsAnswer, proxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import type { ProxmoxNodeGuestsAction, ProxmoxNodeGuestsPlan } from "../../lib/types.ts";
import { NodeGuestsDialog, NodeGuestsPlanBody } from "../../modules/proxmox/BulkNodeDialog.tsx";
import { nodeGuestsRequest } from "../../modules/proxmox/groups.ts";
import { GroupTyped } from "../../modules/proxmox/GroupParts.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxGroupsSample();
const close = () => undefined;
function Plan({ action, title, button }: { action: ProxmoxNodeGuestsAction; title: string; button: string }) {
  const request = nodeGuestsRequest("casa", "pve1", action, { target: action === "migrate" ? "pve3" : "", workers: "", localDisks: false });
  const plan = proxmoxGroupsAnswer(sample, request.command, request.args, request.options).plan as ProxmoxNodeGuestsPlan;
  return (
    <StorageOperationView title={title} phase="plan" destructive={action !== "start"} action={button} command={request} gate={action === "start" ? undefined : { ready: false, field: <GroupTyped label="Digite pve1 para confirmar" value="" onChange={close} /> }} onClose={close}>
      <NodeGuestsPlanBody plan={plan} />
    </StorageOperationView>
  );
}

const meta: Meta<typeof NodeGuestsDialog> = {
  title: "Proxmox/BulkNodeDialog",
  component: NodeGuestsDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", node: "pve1", action: "migrate", targets: ["pve2", "pve3"], onClose: close },
};

export default meta;
type Story = StoryObj<typeof NodeGuestsDialog>;

/** Migrate all asks the target node first. */
export const Default: Story = {};

export const StartAll: Story = { render: () => <Plan action="start" title="Ligar todas as máquinas de pve1" button="Ligar todas" /> };

/** Shut down all waits for the name of the node. */
export const StopAll: Story = { render: () => <Plan action="stop" title="Desligar todas as máquinas de pve1" button="Desligar todas" /> };

/** A machine with a local disk cannot go. */
export const MigrateAll: Story = { render: () => <Plan action="migrate" title="Migrar todas as máquinas de pve1" button="Migrar todas" /> };
