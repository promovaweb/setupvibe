/** Storybook stories for DetailPanel (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Package } from "lucide-react";
import { Button } from "../ui/button.tsx";
import { DetailPanel, Facts } from "./DetailPanel.tsx";

const meta: Meta<typeof DetailPanel> = {
  title: "Data/DetailPanel",
  component: DetailPanel,
};

export default meta;
type Story = StoryObj<typeof DetailPanel>;

export const Default: Story = {
  render: () => (
    <DetailPanel
      title="Docker Engine"
      icon={Package}
      closeHref="/inventory"
      closeLabel="Fechar detalhes"
      footer={
        <>
          <Button variant="primary">Atualizar</Button>
          <Button variant="outline">Verificar</Button>
        </>
      }
    >
      <Facts
        rows={[
          ["Estado", "Instalado"],
          ["Versão", "27.1.0"],
          ["Método", "native"],
          ["Categoria", "DevOps"],
        ]}
      />
    </DetailPanel>
  ),
};
