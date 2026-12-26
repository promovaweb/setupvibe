/** Storybook stories for SnapshotForm (spec 0091). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { SnapshotForm } from "../../modules/proxmox/SnapshotForm.tsx";

const meta: Meta<typeof SnapshotForm> = {
  title: "Proxmox/SnapshotForm",
  component: SnapshotForm,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-snapshot-create", description: "Create snapshot of vm 100 (web)" }] })],
  args: { connection: "casa", existing: ["antes-upgrade", "limpo"], onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof SnapshotForm>;

/** A running VM: the memory can be kept. */
export const Default: Story = { args: { guest: { vmid: 100, name: "web", type: "vm", status: "running" } } };

export const Container: Story = { args: { guest: { vmid: 101, name: "banco", type: "lxc", status: "running" } } };

/** Submit to see the error in the field: the name is taken. */
export const Error: Story = { args: { guest: { vmid: 100, name: "web", type: "vm", status: "running" }, initial: { name: "limpo", description: "Depois de instalar", vmstate: true } } };
