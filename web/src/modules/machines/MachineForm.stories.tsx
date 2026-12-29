/** Storybook stories for MachineForm (spec 0122). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachineForm } from "./MachineForm.tsx";

const meta: Meta<typeof MachineForm> = {
  title: "Machines/MachineForm",
  component: MachineForm,
};

export default meta;
type Story = StoryObj<typeof MachineForm>;

export const Default: Story = {
  args: {
    mode: "new",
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
        lastState: null,
        lastCheckedAt: null,
        createdAt: "2026-12-28T08:00:00.000Z",
        updatedAt: "2026-12-29T10:00:00.000Z",
        origins: [{ machine: "web-1", kind: "manual", ref: "manual", importedAt: "2026-12-28T08:00:00.000Z" }],
        links: [],
      },
    ],
    keys: [
      {
        name: "id_ed25519",
        privatePath: "/home/ops/.ssh/id_ed25519",
        publicPath: "/home/ops/.ssh/id_ed25519.pub",
        type: "ed25519",
        fingerprint: "SHA256:staycloudDeployKey0123456789abcdef",
        comment: "ops@staycloud",
        hasPassphrase: false,
        inAgent: true,
        publicOnly: false,
        machines: ["web-1"],
      },
    ],
    cancelHref: "/machines",
    onSubmit: () => {},
  },
};
