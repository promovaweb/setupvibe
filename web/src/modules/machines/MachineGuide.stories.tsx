/** Storybook stories for MachineGuide (spec 0122). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachineGuide } from "./MachineGuide.tsx";

const meta: Meta<typeof MachineGuide> = {
  title: "Machines/MachineGuide",
  component: MachineGuide,
};

export default meta;
type Story = StoryObj<typeof MachineGuide>;

export const Default: Story = {
  args: {
    field: null,
    command: "ssh -p 2222 deploy@203.0.113.10",
    mode: "new",
  },
};

export const FieldFocused: Story = {
  args: {
    field: "address",
    command: "ssh deploy@203.0.113.10",
    mode: "new",
  },
};
