/** Storybook stories for PolicyDiff (spec 0117, T041). */
import type { Meta, StoryObj } from "@storybook/react";
import { PolicyDiff } from "./PolicyDiff.tsx";

const meta: Meta<typeof PolicyDiff> = {
  title: "Tailscale/PolicyDiff",
  component: PolicyDiff,
};

export default meta;
type Story = StoryObj<typeof PolicyDiff>;

export const Default: Story = {
  args: {
    policy: {
      tailnet: "exemplo.ts.net",
      tag: "tag:setupvibe",
      status: "missing",
      changed: true,
      diff: '  "tagOwners": {\n+   "tag:setupvibe": [],\n  }',
      snippet: '"tagOwners": {\n  "tag:setupvibe": []\n}',
      validation: { ok: true },
      written: false,
    },
  },
};

export const PasteOnly: Story = {
  args: {
    policy: {
      tailnet: "exemplo.ts.net",
      tag: "tag:setupvibe",
      status: "manual",
      changed: true,
      reason: "A leitura da política não trouxe ETag. Cole o trecho no painel do Tailscale.",
      snippet: '"tagOwners": {\n  "tag:setupvibe": []\n}',
      written: false,
    },
  },
};
