/** Storybook stories for Input (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "./input.tsx";

const meta: Meta<typeof Input> = {
  title: "UI/Input",
  component: Input,
};

export default meta;
type Story = StoryObj<typeof Input>;

export const Default: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-3">
      <Input placeholder="Digite o nome do host..." defaultValue="vps-01" />
      <Input aria-invalid="true" defaultValue="valor-invalido" />
      <Input disabled defaultValue="Somente leitura" />
    </div>
  ),
};
