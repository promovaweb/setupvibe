/** Storybook stories for LocalKeysTable (spec 0118, T059). */
import type { Meta, StoryObj } from "@storybook/react";
import { LocalKeysTable } from "./LocalKeysTable.tsx";

const meta: Meta<typeof LocalKeysTable> = {
  title: "Machines/LocalKeysTable",
  component: LocalKeysTable,
};

export default meta;
type Story = StoryObj<typeof LocalKeysTable>;

export const Default: Story = {
  args: {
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
  },
};
