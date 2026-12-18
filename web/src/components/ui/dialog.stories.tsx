/** Storybook stories for Dialog (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./button.tsx";
import { Dialog } from "./dialog.tsx";

const meta: Meta<typeof Dialog> = {
  title: "UI/Dialog",
  component: Dialog,
};

export default meta;
type Story = StoryObj<typeof Dialog>;

export const Default: Story = {
  render: () => (
    <Dialog
      title="Confirmar operação"
      closeLabel="Fechar"
      onClose={() => undefined}
      footer={
        <>
          <Button variant="outline">Cancelar</Button>
          <Button variant="primary">Confirmar</Button>
        </>
      }
    >
      <p className="text-sm text-ink-2">
        O comando será executado no serviço local com registro em tempo real.
      </p>
    </Dialog>
  ),
};
