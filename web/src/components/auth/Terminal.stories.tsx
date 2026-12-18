/** Storybook stories for Terminal (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Terminal } from "./Terminal.tsx";

const meta: Meta<typeof Terminal> = {
  title: "Auth/Terminal",
  component: Terminal,
};

export default meta;
type Story = StoryObj<typeof Terminal>;

export const Default: Story = {
  args: {
    variant: "login",
  },
  render: (args) => (
    <div className="max-w-md rounded-md bg-veil p-4">
      <Terminal {...args} />
    </div>
  ),
};

export const Setup: Story = {
  args: {
    variant: "setup",
  },
  render: (args) => (
    <div className="max-w-md rounded-md bg-veil p-4">
      <Terminal {...args} />
    </div>
  ),
};
