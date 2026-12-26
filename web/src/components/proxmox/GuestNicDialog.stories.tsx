/** Storybook stories for GuestNicDialog (spec 0095). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBridges, proxmoxGuest } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { GuestNicDialog } from "../../modules/proxmox/GuestNicDialog.tsx";

const meta: Meta<typeof GuestNicDialog> = {
  title: "Proxmox/GuestNicDialog",
  component: GuestNicDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-nic-add", description: "Add a network card on vmbr0 to vm 100 (web)" }] })],
  args: { connection: "casa", guest: proxmoxGuest().guest, mode: "add", onClose: () => undefined, loadBridges: async () => proxmoxBridges() },
};

export default meta;
type Story = StoryObj<typeof GuestNicDialog>;

const card = proxmoxGuest().guest.networks[0]!;
const container = { ...proxmoxGuest().guest, vmid: 101, name: "banco", type: "lxc" as const, networks: [{ ...card, name: "eth0", model: "veth", ip: "192.168.1.50/24", gateway: "192.168.1.1" }] };

/** A new card of a VM. */
export const Default: Story = {};

export const Container: Story = { args: { guest: container, initial: { address: "fixed", ip: "10.0.0.5/24" } } };

/** Atualizar waits for a change. */
export const Edit: Story = { args: { mode: "edit", nic: card } };

export const EditContainer: Story = { args: { guest: container, mode: "edit", nic: container.networks[0] } };

/** The only card: the machine is left without a network. */
export const Remove: Story = { decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-nic-remove", description: "Take net0 out of vm 100 (web)" }] })], args: { mode: "remove", nic: card } };

export const Loading: Story = { args: { loadBridges: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    loadBridges: async () => {
      throw new ApiError(502, "unreachable", "story", undefined, undefined, { kind: "unreachable" });
    },
  },
};
