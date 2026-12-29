/** Storybook stories for HostFingerprint (spec 0118, T059). */
import type { Meta, StoryObj } from "@storybook/react";
import { HostFingerprint } from "./HostFingerprint.tsx";

const meta: Meta<typeof HostFingerprint> = {
  title: "Machines/HostFingerprint",
  component: HostFingerprint,
};

export default meta;
type Story = StoryObj<typeof HostFingerprint>;

export const Confirm: Story = {
  args: {
    machineName: "db-1",
    keys: [
      {
        type: "ssh-ed25519",
        fingerprint: "SHA256:staycloudDb1ScannedKey0123456789abcdef",
        line: "198.51.100.20 ssh-ed25519 AAAA...",
      },
    ],
    onConfirm: () => {},
    onCancel: () => {},
  },
};

export const IdentityChanged: Story = {
  args: {
    machineName: "db-1",
    changed: {
      message: "Host key for 198.51.100.20 has changed.",
      hint: "ssh-keygen -R '[198.51.100.20]:2222'",
    },
  },
};
