/** Storybook stories for GuestMediaDialog (spec 0096). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGuest, proxmoxImages } from "../../../tests/modules/fixtures.ts";
import { GuestMediaDialog } from "../../modules/proxmox/GuestMediaDialog.tsx";

const { guest } = proxmoxGuest();
const drive = guest.disks.find((disk) => disk.cdrom)!;
const isos = proxmoxImages().images.filter((image) => image.kind === "iso" && image.node === "pve1");

const meta: Meta<typeof GuestMediaDialog> = {
  title: "Proxmox/GuestMediaDialog",
  component: GuestMediaDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-media", description: "Change the media of ide2 of vm 100 (web)" }] })],
  args: { connection: "casa", guest, drive, onClose: () => undefined, loadImages: async () => proxmoxImages({ images: isos }) },
};

export default meta;
type Story = StoryObj<typeof GuestMediaDialog>;

/** The present media is chosen and is not on the list of the node. */
export const Default: Story = {};

export const EmptyDrive: Story = { args: { drive: { id: "ide2", source: "none" } } };

/** A list longer than the box scrolls inside it. */
export const ManyIsos: Story = {
  args: { loadImages: async () => proxmoxImages({ images: Array.from({ length: 14 }, (_, index) => ({ ...isos[0]!, volume: `local:iso/imagem-${index + 1}.iso`, name: `imagem-${index + 1}.iso` })) }) },
};

/** The VM has no CD drive: one is made. */
export const Insert: Story = { args: { drive: undefined, guest: { ...guest, disks: guest.disks.filter((disk) => !disk.cdrom) } } };

export const NoIso: Story = { args: { loadImages: async () => proxmoxImages({ images: [] }) } };

export const Loading: Story = { args: { loadImages: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    loadImages: async () => {
      throw new globalThis.Error("story");
    },
  },
};
