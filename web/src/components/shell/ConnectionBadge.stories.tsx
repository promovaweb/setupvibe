/** Storybook stories for ConnectionBadge (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ConnectionBadge } from "./ConnectionBadge.tsx";

const meta: Meta<typeof ConnectionBadge> = {
  title: "Shell/ConnectionBadge",
  component: ConnectionBadge,
};

export default meta;
type Story = StoryObj<typeof ConnectionBadge>;

export const Default: Story = {
  decorators: [withMockService({ connection: "connected" })],
};

export const Error: Story = {
  decorators: [withMockService({ connection: "disconnected" })],
};
