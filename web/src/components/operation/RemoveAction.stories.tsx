/** Storybook stories for RemoveAction (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { removal, RemoveAction } from "./RemoveAction.tsx";

const meta: Meta<typeof RemoveAction> = {
  title: "Operation/RemoveAction",
  component: RemoveAction,
  decorators: [withMockService({ operationMode: "plan" })],
};

export default meta;
type Story = StoryObj<typeof RemoveAction>;

export const Default: Story = {
  args: {
    label: "Remover btop",
    ask: removal(
      "Remover btop",
      { command: ["remove"], args: ["btop"] },
      "O binário btop será removido do ambiente gerenciado.",
      "btop removido.",
    ),
    onDone: () => undefined,
  },
};
