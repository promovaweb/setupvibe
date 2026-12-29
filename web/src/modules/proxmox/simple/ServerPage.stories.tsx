/** Stories of the server page (spec 0121): one story per group. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../../.storybook/decorators.tsx";
import { oficina, oficinaParts } from "./fixtures.ts";
import { ServerPage } from "./ServerPage.tsx";

const meta: Meta<typeof ServerPage> = {
  title: "Proxmox/Simple/ServerPage",
  component: ServerPage,
  decorators: [withMockService({ path: "/proxmox/pve-oficina", edition: "server" })],
  args: { server: oficina(), parts: oficinaParts },
};

export default meta;
type Story = StoryObj<typeof ServerPage>;

export const Machines: Story = { args: { group: "machines" } };
export const Storage: Story = { args: { group: "storage" } };
export const Backups: Story = { args: { group: "backups" } };
export const Network: Story = { args: { group: "network" } };
export const Advanced: Story = { args: { group: "advanced" } };
