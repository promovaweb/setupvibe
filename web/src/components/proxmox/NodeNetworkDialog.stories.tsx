/** Storybook stories for NodeNetworkDialog (spec 0106). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxNodeAnswer, proxmoxNodeSample } from "../../../tests/modules/fixtures.ts";
import type { OperationRequest } from "../../lib/types.ts";
import { dnsRequest, timezoneRequest, type NodePlan } from "../../modules/proxmox/node.ts";
import { DnsForm, NetworkBody, NodeNetworkDialog, TimezoneForm } from "../../modules/proxmox/NodeNetworkDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxNodeSample();
const close = () => undefined;
const planOf = ({ command, args, options }: OperationRequest) => proxmoxNodeAnswer(sample, command, args, options as Record<string, string | true>).plan as unknown as NodePlan;
const dns = dnsRequest("casa", "pve1", { servers: sample.dns.servers, search: "casa.lan" }, { servers: ["192.168.1.1", "9.9.9.9"], search: "casa.lan" });
const time = timezoneRequest("casa", "pve1", "Europe/Lisbon");

const meta: Meta<typeof NodeNetworkDialog> = {
  title: "Proxmox/NodeNetworkDialog",
  component: NodeNetworkDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", node: "pve1", dns: sample.dns, onClose: close },
};

export default meta;
type Story = StoryObj<typeof NodeNetworkDialog>;

/** The DNS of the node, as it is: the button waits for a change. */
export const Default: Story = {};

export const FieldError: Story = { render: () => <DnsForm node="pve1" dns={sample.dns} initial={{ servers: ["192.168.1.1", "1.1.1", "1.1.1.1"], search: "casa.lan" }} onSubmit={close} onCancel={close} /> };

export const DnsPlan: Story = {
  render: () => (
    <StorageOperationView title="DNS de pve1" phase="plan" command={dns} onClose={close}>
      <NetworkBody plan={planOf(dns)} />
    </StorageOperationView>
  ),
};

export const Timezone: Story = { render: () => <TimezoneForm node="pve1" timezone="America/Sao_Paulo" onSubmit={close} onCancel={close} /> };

export const TimezonePlan: Story = {
  render: () => (
    <StorageOperationView title="Fuso horário de pve1" phase="plan" command={time} onClose={close}>
      <NetworkBody plan={planOf(time)} />
    </StorageOperationView>
  ),
};
