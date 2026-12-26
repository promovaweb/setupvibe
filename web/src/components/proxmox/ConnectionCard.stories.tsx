/** Storybook stories for ConnectionCard (spec 0090). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxConnection, proxmoxFailing } from "../../../tests/modules/fixtures.ts";
import { ConnectionCard } from "../../modules/proxmox/ConnectionCard.tsx";

const meta: Meta<typeof ConnectionCard> = {
  title: "Proxmox/ConnectionCard",
  component: ConnectionCard,
  decorators: [withMockService({ edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof ConnectionCard>;

const actions = { onTest: () => undefined, onRemove: () => undefined };

export const Default: Story = {
  args: { connection: proxmoxConnection(), ...actions },
};

export const Empty: Story = {
  args: { connection: proxmoxConnection({ guests: [], testedAt: null, version: null }), ...actions },
};

export const Local: Story = {
  args: { connection: proxmoxConnection({ name: "local", mode: "local", url: null, tokenId: null }), ...actions },
};

export const Unverified: Story = {
  args: { connection: proxmoxConnection({ tlsVerify: false }), ...actions },
};

export const Error: Story = {
  args: { connection: proxmoxFailing(), ...actions },
};

export const NoPermission: Story = {
  args: { connection: proxmoxFailing("cliente", "forbidden"), ...actions },
};
