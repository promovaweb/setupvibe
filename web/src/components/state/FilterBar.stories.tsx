/** Storybook stories for FilterBar (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../ui/button.tsx";
import { FilterBar } from "./FilterBar.tsx";

const meta: Meta<typeof FilterBar> = {
  title: "State/FilterBar",
  component: FilterBar,
};

export default meta;
type Story = StoryObj<typeof FilterBar>;

export const Default: Story = {
  render: () => (
    <FilterBar
      param="q"
      label="Filtrar ferramentas"
      placeholder="Buscar por nome ou categoria..."
      aside="12 de 42 itens"
    >
      <Button variant="outline">Apenas instalados</Button>
    </FilterBar>
  ),
};
