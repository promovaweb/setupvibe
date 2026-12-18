/** Storybook stories for Tabs (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Container, Layers, Network } from "lucide-react";
import { Tabs, useTabsId } from "./tabs.tsx";

function TabsShowcase() {
  const base = useTabsId();
  const [current] = useState("containers");
  return (
    <Tabs
      base={base}
      label="Coleções do Docker"
      value={current}
      items={[
        { id: "containers", label: "Contêineres", href: "/docker/containers", icon: Container, count: 6 },
        { id: "images", label: "Imagens", href: "/docker/images", icon: Layers, count: 14 },
        { id: "networks", label: "Redes", href: "/docker/networks", icon: Network, count: 3 },
      ]}
    />
  );
}

const meta: Meta<typeof Tabs> = {
  title: "UI/Tabs",
  component: Tabs,
};

export default meta;
type Story = StoryObj<typeof Tabs>;

export const Default: Story = {
  render: () => <TabsShowcase />,
};
