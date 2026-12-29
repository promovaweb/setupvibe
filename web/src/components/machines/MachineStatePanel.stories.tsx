/** Storybook stories for MachineStatePanel (spec 0118, T058). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachineStatePanel } from "./MachineStatePanel.tsx";

const meta: Meta<typeof MachineStatePanel> = {
  title: "Machines/MachineStatePanel",
  component: MachineStatePanel,
};

export default meta;
type Story = StoryObj<typeof MachineStatePanel>;

export const Default: Story = {
  args: {
    machine: {
      name: "web-1",
      address: "203.0.113.10",
      user: "deploy",
      port: 22,
      keyPath: "/home/ops/.ssh/id_ed25519",
      sshAlias: null,
      tags: ["prod", "staycloud"],
      hostFingerprint: "SHA256:staycloudWeb1Fingerprint0123456789abcdef",
      previousAddress: null,
      lastState: {
        status: "up",
        system: { id: "debian", version: "12", name: "Debian GNU/Linux 12 (bookworm)", codename: "bookworm" },
        kernel: "6.1.0-28-amd64",
        uptimeSeconds: 172800,
        cpu: { cores: 4, load: [0.4, 0.35, 0.3] },
        memory: { totalKb: 8_388_608, availableKb: 5_242_880 },
        disk: { totalKb: 83_886_080, usedKb: 25_165_824, availableKb: 58_720_256 },
        updates: 2,
        docker: { installed: true, version: "Docker version 27.3.1" },
        swarm: "active",
        tailscale: { installed: true, state: "Running", nodeId: "node-1", version: "1.104.6", ips: ["100.64.0.10"], dnsName: "web-1.staycloud.ts.net", tailnet: "staycloud.ts.net" },
      },
      lastCheckedAt: "2026-12-29T10:00:00.000Z",
      createdAt: "2026-12-28T08:00:00.000Z",
      updatedAt: "2026-12-29T10:00:00.000Z",
      origins: [],
      links: [],
    },
  },
};
