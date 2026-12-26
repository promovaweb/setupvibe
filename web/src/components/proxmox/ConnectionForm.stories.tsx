/** Storybook stories for ConnectionForm (spec 0090). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ApiError } from "../../lib/api.ts";
import { ConnectionForm } from "../../modules/proxmox/ConnectionForm.tsx";

const meta: Meta<typeof ConnectionForm> = {
  title: "Proxmox/ConnectionForm",
  component: ConnectionForm,
  decorators: [withMockService({ edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof ConnectionForm>;

const noop = () => undefined;

export const Default: Story = {
  args: { onAdded: noop, onCancel: noop, add: async () => undefined, initial: { name: "casa", tokenId: "root@pam!setupvibe" } },
};

export const Empty: Story = {
  args: { onAdded: noop, add: async () => undefined },
};

export const LocalMode: Story = {
  args: { onAdded: noop, add: async () => undefined, initial: { mode: "local" } },
};

export const Unverified: Story = {
  args: { onAdded: noop, add: async () => undefined, initial: { insecure: true } },
};

/** Every addition is refused because the name is taken: fill the form and send it. */
export const Error: Story = {
  args: {
    onAdded: noop,
    add: async () => {
      throw new ApiError(409, "conflict", "conflict", undefined, undefined, { field: "name" });
    },
    initial: { name: "casa", mode: "local" },
  },
};
