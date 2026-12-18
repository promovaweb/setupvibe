/** Storybook stories for BrandPanel (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { BrandPanel } from "./BrandPanel.tsx";

const meta: Meta<typeof BrandPanel> = {
  title: "Auth/BrandPanel",
  component: BrandPanel,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof BrandPanel>;

export const Default: Story = {
  args: {
    variant: "login",
    paused: false,
  },
};

export const Setup: Story = {
  args: {
    variant: "setup",
    paused: false,
  },
};

export const Paused: Story = {
  args: {
    variant: "login",
    paused: true,
  },
};
