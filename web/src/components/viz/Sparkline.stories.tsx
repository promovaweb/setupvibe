/** Storybook stories for Sparkline (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Sparkline } from "./Sparkline.tsx";

const meta: Meta<typeof Sparkline> = {
  title: "Viz/Sparkline",
  component: Sparkline,
};

export default meta;
type Story = StoryObj<typeof Sparkline>;

export const Default: Story = {
  args: {
    values: [24, 31, 29, 37, 45, 42, 51, 38, 44],
    max: 100,
    className: "max-w-xs text-chart-1",
  },
};
