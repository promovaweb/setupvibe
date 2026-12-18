/** Storybook stories for Button (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Settings } from "lucide-react";
import { Button } from "./button.tsx";

const meta: Meta<typeof Button> = {
  title: "UI/Button",
  component: Button,
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Default: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary">Confirmar</Button>
      <Button variant="outline">Verificar</Button>
      <Button variant="ghost">Cancelar</Button>
      <Button variant="danger">Remover</Button>
      <Button variant="outline" size="icon" aria-label="Configurações">
        <Settings size={16} aria-hidden="true" />
      </Button>
      <Button variant="primary" busy>
        Aplicando
      </Button>
      <Button variant="primary" success>
        Concluído
      </Button>
    </div>
  ),
};
