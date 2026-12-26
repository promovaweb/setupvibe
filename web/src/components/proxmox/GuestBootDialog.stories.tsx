/** Storybook stories for GuestBootDialog (spec 0096). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGuest } from "../../../tests/modules/fixtures.ts";
import { GuestBootDialog } from "../../modules/proxmox/GuestBootDialog.tsx";

const guest = {
  ...proxmoxGuest({ status: "stopped" }).guest,
  bootDevices: [
    { id: "scsi0", kind: "disk" as const, label: "local-lvm:vm-100-disk-0" },
    { id: "scsi1", kind: "disk" as const, label: "local-lvm:vm-100-disk-1" },
    { id: "ide2", kind: "cdrom" as const, label: "empty" },
    { id: "net0", kind: "net" as const, label: "vmbr0" },
    { id: "usb0", kind: "usb" as const, label: "host=0951:1666" },
  ],
};

const meta: Meta<typeof GuestBootDialog> = {
  title: "Proxmox/GuestBootDialog",
  component: GuestBootDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-boot", description: "Set the boot order of vm 100 (web)" }] })],
  args: { connection: "casa", guest, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof GuestBootDialog>;

export const Default: Story = {};

/** The VM uses the default of Proxmox. */
export const NoOrder: Story = { args: { guest: { ...guest, bootOrder: [] } } };

/** The new order applies at the next start. */
export const Running: Story = { args: { guest: { ...guest, status: "running" } } };

export const NoDisk: Story = { args: { guest: { ...guest, bootOrder: ["net0"] } } };

export const NoDevices: Story = { args: { guest: { ...guest, bootOrder: [], bootDevices: [] } } };
