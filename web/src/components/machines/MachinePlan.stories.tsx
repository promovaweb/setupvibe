/** Storybook stories for MachinePlan (spec 0118, T059). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachinePlan } from "./MachinePlan.tsx";

const meta: Meta<typeof MachinePlan> = {
  title: "Machines/MachinePlan",
  component: MachinePlan,
};

export default meta;
type Story = StoryObj<typeof MachinePlan>;

export const Default: Story = {
  args: {
    plan: {
      credential: { available: true, tailnet: "staycloud.ts.net", reason: null, next: null },
      machines: [
        {
          machine: "web-1",
          address: "203.0.113.10",
          action: "install",
          reason: null,
          message: "Instalar o Tailscale em web-1 e entrar na rede.",
          hint: null,
          system: { id: "debian", codename: "bookworm", name: "Debian 12" },
          method: "APT repository pkgs.tailscale.com",
          sudo: "nopasswd",
          tag: "tag:setupvibe",
          keyExpiry: "1 hour, single use",
          nodeId: null,
          steps: ["Add APT repository", "Install tailscale", "tailscale up"],
        },
        {
          machine: "db-1",
          address: "198.51.100.20",
          action: "refuse",
          reason: "sudo",
          message: "db-1 pede confirmação do sudo no terminal.",
          hint: "setupvibe server machines tailscale install db-1",
          system: { id: "ubuntu", codename: "noble", name: "Ubuntu 24.04" },
          method: null,
          sudo: "password",
          tag: "tag:setupvibe",
          keyExpiry: "1 hour, single use",
          nodeId: null,
          steps: [],
        },
      ],
      untouched: ["Nenhuma porta é fechada e o firewall não muda."],
    },
  },
};
