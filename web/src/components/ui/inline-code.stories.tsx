/** Storybook stories for InlineCode (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { InlineCode } from "./inline-code.tsx";

const meta: Meta<typeof InlineCode> = {
  title: "UI/InlineCode",
  component: InlineCode,
};

export default meta;
type Story = StoryObj<typeof InlineCode>;

export const Default: Story = {
  args: {
    text: "Execute `setupvibe server doctor` ou `setupvibe server check` para validar o ambiente.",
  },
};
