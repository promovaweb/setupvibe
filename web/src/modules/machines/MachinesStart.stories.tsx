/** Storybook stories for MachinesStart (spec 0122). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachinesStart } from "./MachinesStart.tsx";

const meta: Meta<typeof MachinesStart> = {
  title: "Machines/MachinesStart",
  component: MachinesStart,
};

export default meta;
type Story = StoryObj<typeof MachinesStart>;

export const Default: Story = {};
