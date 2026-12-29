/** Stories of NextStepButton (spec 0122): a step to resolve and a machine in order. */
import type { Meta, StoryObj } from "@storybook/react";
import { NextStepButton } from "./NextStepButton.tsx";

const meta: Meta<typeof NextStepButton> = { title: "Machines/NextStepButton", component: NextStepButton };

export default meta;
type Story = StoryObj<typeof NextStepButton>;

export const Default: Story = {
  args: { name: "web-1", step: { id: "identity-unknown", level: "warn", command: "setupvibe server machines trust web-1" }, onStep: () => {} },
};

export const Updates: Story = {
  args: { name: "web-2", step: { id: "updates", level: "warn", command: "setupvibe server machines update web-2" }, onStep: () => {} },
};

export const InOrder: Story = {
  args: { name: "db-1", step: { id: "ok", level: "ok", command: "setupvibe server machines status db-1" }, onStep: () => {} },
};
