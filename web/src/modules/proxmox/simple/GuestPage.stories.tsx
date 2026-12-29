/** Stories of the page of a VM (spec 0121): on, off, this machine and its shutdown confirmation, plus the list of VMs. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../../.storybook/decorators.tsx";
import { galpao, oficinaGuests } from "./fixtures.ts";
import { GuestPage } from "./GuestPage.tsx";
import { GuestTable } from "./GuestTable.tsx";

const [thisMachine, off] = oficinaGuests();
const on = galpao().guests[0]!;

const meta: Meta<typeof GuestPage> = {
  title: "Proxmox/Simple/GuestPage",
  component: GuestPage,
  decorators: [withMockService({ path: "/proxmox/pve-oficina/guests/100", edition: "server" })],
  args: { serverUrl: "https://192.168.10.5:8006" },
};

export default meta;
type Story = StoryObj<typeof GuestPage>;

export const Running: Story = { args: { guest: on } };
export const Stopped: Story = { args: { guest: off! } };
export const ThisMachine: Story = { args: { guest: thisMachine! } };
export const ThisMachineShutdown: Story = { args: { guest: thisMachine!, confirming: true } };
export const List: Story = { render: () => <GuestTable guests={oficinaGuests()} /> };
