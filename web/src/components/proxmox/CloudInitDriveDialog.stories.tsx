/** Storybook stories for CloudInitDriveDialog (spec 0097). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmox, proxmoxCloudInit, proxmoxCluster, proxmoxGuest } from "../../../tests/modules/fixtures.ts";
import { CloudInitDriveDialog } from "../../modules/proxmox/CloudInitDriveDialog.tsx";

const meta: Meta<typeof CloudInitDriveDialog> = {
  title: "Proxmox/CloudInitDriveDialog",
  component: CloudInitDriveDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-cloudinit-drive", description: "Add the cloud-init drive ide2 to vm 100 (web)" }] })],
  args: { connection: "casa", guest: proxmoxGuest().guest, onClose: () => undefined, load: async () => proxmox(proxmoxCluster()) },
};

export default meta;
type Story = StoryObj<typeof CloudInitDriveDialog>;

/** The only storage of the node that takes disks of VMs is already chosen. */
export const Default: Story = {};

/** With more than one storage nothing is chosen. */
export const ManyStorages: Story = {
  args: {
    load: async () => {
      const base = proxmoxCluster();
      return proxmox({ ...base, storage: [...base.storage, { ...base.storage.find((entry) => entry.name === "local-lvm")!, name: "ssd" }] });
    },
  },
};

export const Remove: Story = {
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-cloudinit-drive", description: "Remove the cloud-init drive ide0 of vm 100 (web)" }] })],
  args: { remove: proxmoxCloudInit().drive! },
};

export const NoStorage: Story = { args: { load: async () => proxmox({ ...proxmoxCluster(), storage: [] }) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new globalThis.Error("story");
    },
  },
};
