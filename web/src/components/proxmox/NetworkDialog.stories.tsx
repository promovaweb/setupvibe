/** Storybook stories for NetworkDialog (spec 0099). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxNetwork } from "../../../tests/modules/fixtures.ts";
import { NetworkDialog } from "../../modules/proxmox/NetworkDialog.tsx";

const row = (node: string, name: string) => proxmoxNetwork().interfaces.find((entry) => entry.node === node && entry.name === name)!;

const meta: Meta<typeof NetworkDialog> = {
  title: "Proxmox/NetworkDialog",
  component: NetworkDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", network: proxmoxNetwork(), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof NetworkDialog>;

/** A new bridge, with the next free name. */
export const Default: Story = {};

export const CreateBond: Story = { args: { initial: { type: "bond", members: ["eno4", "eno5"], bondMode: "active-backup", bondPrimary: "eno4" } } };

export const CreateVlan: Story = { args: { initial: { type: "vlan", vlanDevice: "vmbr1", vlanId: "30" } } };

export const Edit: Story = { args: { row: row("pve1", "vmbr1") } };

/** The interface the node is reached by asks one more confirmation. */
export const Management: Story = { args: { row: row("pve1", "vmbr0"), initial: { comment: "Gerência" } } };

export const Physical: Story = { args: { row: row("pve1", "eno4") } };

/** The address comes from the network, and any change asks a fixed one. */
export const FromDhcp: Story = { args: { row: row("pve3", "vmbr9") } };
