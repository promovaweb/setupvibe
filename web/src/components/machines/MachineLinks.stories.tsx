/** Storybook stories for MachineLinks (spec 0118, T058). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachineLinks } from "./MachineLinks.tsx";

const meta: Meta<typeof MachineLinks> = {
  title: "Machines/MachineLinks",
  component: MachineLinks,
};

export default meta;
type Story = StoryObj<typeof MachineLinks>;

export const Default: Story = {
  args: {
    links: [
      { kind: "swarm", ref: "node-sw-1", webPath: "/docker/nodes/node-sw-1" },
      { kind: "ansible", ref: "infra/prod/web-1", webPath: "/ansible/infra/prod/machines/web-1" },
      { kind: "proxmox", ref: "staycloud/pve1/101", webPath: "/proxmox/staycloud/guests/101" },
      { kind: "tailscale", ref: "node-web-1", webPath: "/tailscale/network/devices/node-web-1" },
    ],
  },
};
