/** Storybook stories for Count (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Count } from "./Count.tsx";

const meta: Meta<typeof Count> = {
  title: "Viz/Count",
  component: Count,
};

export default meta;
type Story = StoryObj<typeof Count>;

export const Default: Story = {
  args: {
    value: 42,
    from: 0,
    format: (n: number) => `${Math.round(n)}%`,
    className: "font-display text-2xl font-bold text-ink",
  },
};
