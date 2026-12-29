/** Storybook stories for MachinesOverview (spec 0122). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachinesOverview } from "./MachinesOverview.tsx";

const meta: Meta<typeof MachinesOverview> = {
  title: "Machines/MachinesOverview",
  component: MachinesOverview,
};

export default meta;
type Story = StoryObj<typeof MachinesOverview>;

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
        lastState: { status: "up", updates: 3 },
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
    runs: [
      {
        id: "r1",
        machine: "web-1",
        action: "update",
        origin: "web",
        startedAt: "2026-12-29T09:00:00.000Z",
        finishedAt: "2026-12-29T09:02:00.000Z",
        code: 0,
        state: "ok",
        summary: "4 pacotes atualizados.",
      },
    ],
    onTarget: () => {},
  },
};
