/** Storybook stories for OperationDialog (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { OperationDialog, type OperationAsk } from "./OperationDialog.tsx";

const INSTALL_ASK: OperationAsk = {
  title: "Instalar btop, jq",
  request: { command: ["install"], args: ["btop", "jq"] },
  done: "Ferramentas instaladas com sucesso.",
};

const meta: Meta<typeof OperationDialog> = {
  title: "Operation/OperationDialog",
  component: OperationDialog,
};

export default meta;
type Story = StoryObj<typeof OperationDialog>;

export const Default: Story = {
  decorators: [withMockService({ operationMode: "plan" })],
  args: {
    ask: INSTALL_ASK,
    onClose: () => undefined,
  },
};

export const Loading: Story = {
  decorators: [withMockService({ operationMode: "loading" })],
  args: {
    ask: INSTALL_ASK,
    onClose: () => undefined,
  },
};

export const Error: Story = {
  decorators: [
    withMockService({
      operationMode: "error",
      operationError: "Não foi possível gerar o plano de instalação.",
    }),
  ],
  args: {
    ask: INSTALL_ASK,
    onClose: () => undefined,
  },
};
