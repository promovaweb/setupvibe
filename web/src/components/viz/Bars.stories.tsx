/** Storybook stories for Bars (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Bars } from "./Bars.tsx";

const meta: Meta<typeof Bars> = {
  title: "Viz/Bars",
  component: Bars,
};

export default meta;
type Story = StoryObj<typeof Bars>;

export const Default: Story = {
  args: {
    chart: "cpu-cores",
    items: [
      { label: "Core 0", tick: "0", value: 28 },
      { label: "Core 1", tick: "1", value: 64 },
      { label: "Core 2", tick: "2", value: 42 },
      { label: "Core 3", tick: "3", value: 81 },
    ],
  },
  render: (args) => (
    <div className="max-w-sm rounded-lg border border-rule bg-raised p-4">
      <Bars {...args} />
    </div>
  ),
};
