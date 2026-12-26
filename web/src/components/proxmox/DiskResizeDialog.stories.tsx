/** Storybook stories for DiskResizeDialog (spec 0094). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { DiskResizeDialog } from "../../modules/proxmox/DiskResizeDialog.tsx";

const GIB = 1024 ** 3;

const meta: Meta<typeof DiskResizeDialog> = {
  title: "Proxmox/DiskResizeDialog",
  component: DiskResizeDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-resize", description: "Resize scsi0 of vm 100 (web)" }] })],
  args: { connection: "casa", guest: { vmid: 100, name: "web", type: "vm" }, disk: { id: "scsi0", source: "local-lvm:vm-100-disk-0", sizeBytes: 64 * GIB }, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof DiskResizeDialog>;

export const Default: Story = {};

export const Adding: Story = { args: { initial: { mode: "add", value: "10" } } };

/** The final size of the disk of a container. */
export const Final: Story = { args: { guest: { vmid: 101, name: "banco", type: "lxc" }, disk: { id: "rootfs", source: "local-lvm:vm-101-disk-0", sizeBytes: 16 * GIB }, initial: { mode: "final", value: "20" } } };
