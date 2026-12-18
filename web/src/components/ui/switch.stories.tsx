/** Storybook stories for Switch and SwitchRow (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Container } from "lucide-react";
import { Switch, SwitchRow } from "./switch.tsx";

function SwitchShowcase() {
  const [docker, setDocker] = useState(true);
  const [api, setApi] = useState(false);
  return (
    <div className="flex max-w-md flex-col gap-4">
      <div className="flex items-center gap-4">
        <Switch aria-label="Ativado" defaultChecked />
        <Switch aria-label="Desativado" />
        <Switch aria-label="Compacto" size="sm" defaultChecked />
      </div>
      <SwitchRow
        icon={Container}
        label="Acesso Docker"
        help="Permite inspecionar contêineres e serviços locais."
        stateText={docker ? "Ativo" : "Desligado"}
        checked={docker}
        onCheckedChange={setDocker}
      />
      <SwitchRow
        label="API externa"
        help="Habilita chaves de API para integrações."
        stateText={api ? "Ativa" : "Desligada"}
        checked={api}
        onCheckedChange={setApi}
      />
    </div>
  );
}

const meta: Meta<typeof Switch> = {
  title: "UI/Switch",
  component: Switch,
};

export default meta;
type Story = StoryObj<typeof Switch>;

export const Default: Story = {
  render: () => <SwitchShowcase />,
};
