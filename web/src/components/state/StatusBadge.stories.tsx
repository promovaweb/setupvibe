/** Storybook stories for StatusBadge (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { StatusBadge } from "./StatusBadge.tsx";

const meta: Meta<typeof StatusBadge> = {
  title: "State/StatusBadge",
  component: StatusBadge,
};

export default meta;
type Story = StoryObj<typeof StatusBadge>;

export const Default: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <StatusBadge tone="ok">Instalado</StatusBadge>
      <StatusBadge tone="warn">Desatualizado</StatusBadge>
      <StatusBadge tone="error">Falhou</StatusBadge>
      <StatusBadge tone="off">Disponível</StatusBadge>
    </div>
  ),
};

export const Error: Story = {
  args: {
    tone: "error",
    children: "Falha na verificação",
  },
};
