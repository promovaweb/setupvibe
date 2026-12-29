/** Storybook stories for MachinesTable (spec 0118, T058). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachinesTable } from "./MachinesTable.tsx";

const meta: Meta<typeof MachinesTable> = {
  title: "Machines/MachinesTable",
  component: MachinesTable,
};

export default meta;
type Story = StoryObj<typeof MachinesTable>;

export const Default: Story = {
  args: {
    machines: [
      {
        name: "web-1",
        address: "203.0.113.10",
        user: "deploy",
        port: 22,
        keyPath: "/home/ops/.ssh/id_ed25519",
        sshAlias: "web-1",
        tags: ["prod", "staycloud"],
        hostFingerprint: "SHA256:staycloudWeb1Fingerprint0123456789abcdef",
        previousAddress: null,
        lastState: { status: "up", tailscale: { installed: true, state: "Running", nodeId: "node-1", version: "1.104.6", ips: ["100.64.0.10"], dnsName: "web-1.staycloud.ts.net", tailnet: "staycloud.ts.net" } },
        lastCheckedAt: "2026-12-29T10:00:00.000Z",
        createdAt: "2026-12-28T08:00:00.000Z",
        updatedAt: "2026-12-29T10:00:00.000Z",
        origins: [{ machine: "web-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" }],
        links: [],
      },
    ],
    selected: new Set(["web-1"]),
    onSelectChange: () => {},
  },
};
