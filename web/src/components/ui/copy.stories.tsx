/** Storybook stories for CopyCommand (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { CopyCommand } from "./copy.tsx";

const meta: Meta<typeof CopyCommand> = {
  title: "UI/CopyCommand",
  component: CopyCommand,
};

export default meta;
type Story = StoryObj<typeof CopyCommand>;

export const Default: Story = {
  args: {
    command: "setupvibe server doctor --fix",
    label: "Comando de diagnóstico",
    className: "max-w-lg",
  },
};
