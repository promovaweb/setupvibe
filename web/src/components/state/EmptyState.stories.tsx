/** Storybook stories for EmptyState (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Package } from "lucide-react";
import { Button } from "../ui/button.tsx";
import { EmptyState } from "./EmptyState.tsx";

const meta: Meta<typeof EmptyState> = {
  title: "State/EmptyState",
  component: EmptyState,
};

export default meta;
type Story = StoryObj<typeof EmptyState>;

export const Default: Story = {
  args: {
    icon: Package,
    title: "Nenhum item encontrado",
    reason: "Os filtros aplicados não correspondem a nenhuma ferramenta deste inventário.",
    action: <Button variant="outline">Limpar filtros</Button>,
  },
};

export const Empty: Story = {
  args: {
    title: "Nada registrado ainda",
    reason: "Execute uma operação para ver o histórico aparecer aqui.",
    framed: true,
  },
};
