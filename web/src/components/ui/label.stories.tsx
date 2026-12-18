/** Storybook stories for Label (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Label } from "./label.tsx";

const meta: Meta<typeof Label> = {
  title: "UI/Label",
  component: Label,
};

export default meta;
type Story = StoryObj<typeof Label>;

export const Default: Story = {
  args: {
    children: "Endereço do serviço",
  },
};
