/** Storybook stories for GuestRemoveDialog (spec 0091). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { GuestRemoveDialog } from "../../modules/proxmox/GuestRemoveDialog.tsx";

const steps = [{ id: "proxmox-guest-remove", description: "Remove vm 102 (laboratorio) and its disks from node pve1" }];

const meta: Meta<typeof GuestRemoveDialog> = {
  title: "Proxmox/GuestRemoveDialog",
  component: GuestRemoveDialog,
  decorators: [withMockService({ edition: "server", operationSteps: steps })],
  args: { connection: "casa", guest: { vmid: 102, name: "laboratorio", type: "vm" }, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof GuestRemoveDialog>;

export const Default: Story = {};

export const Snapshot: Story = {
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-snapshot-remove", description: "Remove snapshot limpo of vm 102 (laboratorio)" }] })],
  args: { snapshot: "limpo" },
};

export const Error: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "error", operationError: "Permission check failed (/vms/102, VM.Allocate)" })],
};
