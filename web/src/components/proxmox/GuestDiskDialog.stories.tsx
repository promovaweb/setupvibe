/** Storybook stories for GuestDiskDialog (specs 0095 and 0096). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmox, proxmoxCluster, proxmoxGuest } from "../../../tests/modules/fixtures.ts";
import { GuestDiskDialog } from "../../modules/proxmox/GuestDiskDialog.tsx";

const meta: Meta<typeof GuestDiskDialog> = {
  title: "Proxmox/GuestDiskDialog",
  component: GuestDiskDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-disk-add", description: "Add a disk of 50 GiB to vm 100 (web)" }] })],
  args: { connection: "casa", guest: proxmoxGuest().guest, onClose: () => undefined, load: async () => proxmox(proxmoxCluster()) },
};

export default meta;
type Story = StoryObj<typeof GuestDiskDialog>;

const container = { ...proxmoxGuest().guest, vmid: 101, name: "banco", type: "lxc" as const, disks: [] };
const data = { id: "scsi1", source: "local-lvm:vm-100-disk-1", storage: "local-lvm" };
/** The cluster with a second storage for disks on pve1. */
const movable = async () => {
  const base = proxmoxCluster();
  const lvm = base.storage.find((entry) => entry.name === "local-lvm")!;
  return proxmox({ ...base, storage: [...base.storage, { ...lvm, name: "ssd" }, { ...lvm, name: "vms", content: ["images"] }] });
};
const removing = (description: string) => withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-disk-remove", description }] });

/** A new disk of a VM. */
export const Default: Story = {};

/** The mount path takes the place of the bus. */
export const Container: Story = { args: { guest: container, initial: { size: "20", path: "/dados" } } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new globalThis.Error("story");
    },
  },
};

/** The volume stays, unless the toggle asks to delete it. */
export const Remove: Story = { decorators: [removing("Take scsi1 out of vm 100 (web)")], args: { remove: data } };

/** Already out of the VM: it can only be deleted. */
export const RemoveUnused: Story = { decorators: [removing("Delete unused0 of vm 100 (web) and its volume")], args: { remove: { id: "unused0", source: "local-lvm:vm-100-disk-7", storage: "local-lvm", unused: true } } };

/** A folder of the node, in a container. */
export const RemoveFolder: Story = { decorators: [removing("Take mp0 out of ct 101 (banco)")], args: { guest: container, remove: { id: "mp0", source: "/srv/fotos", storage: null } } };

const moving = withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-disk-move", description: "Move scsi1 of vm 100 (web) to ssd" }] });

export const Move: Story = { decorators: [moving], args: { move: data, load: movable } };

/** Without a format, and with the only other storage already chosen. */
export const MoveContainer: Story = { decorators: [moving], args: { guest: { ...container, status: "stopped" }, move: { id: "rootfs", source: "local-lvm:vm-101-disk-0", storage: "local-lvm" }, load: movable } };

/** The node has no other storage for the disk. */
export const MoveNowhere: Story = { args: { move: data } };
