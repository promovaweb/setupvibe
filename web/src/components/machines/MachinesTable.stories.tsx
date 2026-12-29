/** Storybook stories for MachinesTable (spec 0118, T058; spec 0122, T005). */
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
        lastState: {
          status: "up",
          system: { id: "debian", version: "12", name: "Debian GNU/Linux 12 (bookworm)", codename: "bookworm" },
          uptimeSeconds: 172800,
          cpu: { cores: 4, load: [0.35, 0.42, 0.38] },
          memory: { totalKb: 8_388_608, availableKb: 5_242_880 },
          disk: { totalKb: 83_886_080, usedKb: 25_165_824, availableKb: 58_720_256 },
          updates: 3,
          docker: { installed: true, version: "27.3.1" },
          swarm: "active",
          tailscale: { installed: true, state: "Running", nodeId: "node-1", version: "1.104.6", ips: ["100.64.0.10"], dnsName: "web-1.staycloud.ts.net", tailnet: "staycloud.ts.net" },
          missing: {},
        },
        lastCheckedAt: "2026-12-29T10:00:00.000Z",
        createdAt: "2026-12-28T08:00:00.000Z",
        updatedAt: "2026-12-29T10:00:00.000Z",
        origins: [{ machine: "web-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" }],
        links: [],
        nextStep: { id: "updates", level: "warn", command: "setupvibe server machines update web-1" },
      },
      {
        name: "new-1",
        address: "203.0.113.30",
        user: "deploy",
        port: 22,
        keyPath: null,
        sshAlias: null,
        tags: ["staycloud"],
        hostFingerprint: null,
        previousAddress: null,
        lastState: null,
        lastCheckedAt: null,
        createdAt: "2026-12-29T09:00:00.000Z",
        updatedAt: "2026-12-29T09:00:00.000Z",
        origins: [{ machine: "new-1", kind: "manual", ref: "manual", importedAt: "2026-12-29T09:00:00.000Z" }],
        links: [],
        nextStep: { id: "identity-unknown", level: "warn", command: "setupvibe server machines trust new-1" },
      },
    ],
    selected: new Set(["web-1"]),
    onSelectChange: () => {},
    onStep: () => {},
  },
};
