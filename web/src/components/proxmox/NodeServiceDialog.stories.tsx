/** Storybook stories for NodeServiceDialog (spec 0106). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxNodeAnswer, proxmoxNodeSample } from "../../../tests/modules/fixtures.ts";
import { serviceRequest, type NodePlan, type ServiceAction } from "../../modules/proxmox/node.ts";
import { NodeServiceDialog, ServiceBody } from "../../modules/proxmox/NodeServiceDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxNodeSample();
const chrony = sample.services.find((service) => service.name === "chrony")!;
const close = () => undefined;
const request = (name: string, action: ServiceAction) => serviceRequest("casa", "pve1", name, action);
const planOf = (name: string, action: ServiceAction) => {
  const asked = request(name, action);
  return proxmoxNodeAnswer(sample, asked.command, asked.args, asked.options).plan as unknown as NodePlan;
};
const words = { allow: "pve.nd.allow.restart", allowHelp: "pve.nd.allowEssential", nothing: "pve.nd.serviceNothing" };

const meta: Meta<typeof NodeServiceDialog> = {
  title: "Proxmox/NodeServiceDialog",
  component: NodeServiceDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", node: "pve1", service: chrony, action: "restart", onClose: close },
};

export default meta;
type Story = StoryObj<typeof NodeServiceDialog>;

/** The plan of a common service. */
export const Default: Story = {
  render: () => (
    <StorageOperationView title="Reiniciar chrony" phase="plan" command={request("chrony", "restart")} onClose={close}>
      <ServiceBody plan={planOf("chrony", "restart")} />
    </StorageOperationView>
  ),
};

/** The connection depends on it: the button waits for one more confirmation. */
export const Essential: Story = {
  render: () => (
    <StorageOperationView title="Reiniciar pveproxy" phase="plan" command={request("pveproxy", "restart")} words={words} force={{ on: false, onChange: close }} onClose={close}>
      <ServiceBody plan={planOf("pveproxy", "restart")} />
    </StorageOperationView>
  ),
};

/** The service changed after the list was read. */
export const Refused: Story = {
  render: () => <StorageOperationView title="Recarregar postfix" phase="refused" command={request("postfix", "reload")} message="postfix não está ativo, e o Proxmox não recarrega um serviço parado. Inicie-o." onClose={close} />,
};

export const Running: Story = { render: () => <StorageOperationView title="Reiniciar chrony" phase="working" command={request("chrony", "restart")} seconds={3} onClose={close} /> };

export const Done: Story = { render: () => <StorageOperationView title="Reiniciar chrony" phase="done" command={request("chrony", "restart")} done="chrony reiniciado." onClose={close} /> };
