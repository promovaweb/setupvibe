/** Storybook stories for ConsoleAccess (spec 0098). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxConsole, proxmoxGuest, proxmoxNodeConsole } from "../../../tests/modules/fixtures.ts";
import { ConsoleAccess } from "../../modules/proxmox/ConsoleAccess.tsx";

const { guest: vm } = proxmoxGuest();
const { guest: container } = proxmoxGuest({ vmid: 101, name: "banco", type: "lxc" });

const meta: Meta<typeof ConsoleAccess> = {
  title: "Proxmox/ConsoleAccess",
  component: ConsoleAccess,
  decorators: [withMockService({ edition: "server" })],
  args: { guest: container, access: proxmoxConsole(container) },
};

export default meta;
type Story = StoryObj<typeof ConsoleAccess>;

/** A container that is on, whose console asks for its login. */
export const Default: Story = {};

/** A container in the shell mode: there is no login to speak of. */
export const ContainerShell: Story = { args: { guest: container, access: proxmoxConsole(container, { mode: "shell" }) } };

/** The graphical console by the link and the text one by the command. */
export const WithSerial: Story = { args: { guest: vm, access: proxmoxConsole(vm) } };

/** Only the graphical console, with the command that creates the serial port. */
export const WithoutSerial: Story = { args: { guest: vm, access: proxmoxConsole(vm, { serial: false }) } };

export const Stopped: Story = { args: { guest: vm, access: proxmoxConsole({ ...vm, status: "stopped" }) } };

export const Template: Story = { args: { guest: vm, access: proxmoxConsole({ ...vm, status: "stopped", template: true }) } };

/** A local connection whose node has no address: only the command. */
export const WithoutAddress: Story = { args: { guest: vm, access: proxmoxConsole(vm, { address: false }) } };

/** The compact piece of the card of a node. */
export const Node: Story = { render: () => <ConsoleAccess node={{ name: "pve1" }} access={proxmoxNodeConsole("pve1")} /> };

export const NodeWithoutAddress: Story = { render: () => <ConsoleAccess node={{ name: "pve1" }} access={proxmoxNodeConsole("pve1", { address: false })} /> };
