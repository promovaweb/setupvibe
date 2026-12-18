/** Storybook stories for display primitives in misc.tsx (spec 0082, T007). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { Cpu } from "lucide-react";
import { ErrorNote, Meter, Panel, PanelHeader, Segmented, Skeleton, StateBadge } from "./misc.tsx";

function MiscShowcase() {
  const [period, setPeriod] = useState("6h");
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Panel>
        <PanelHeader id="panel-cpu" title="Uso de recursos" icon={Cpu}>
          <StateBadge state="ok">Estável</StateBadge>
        </PanelHeader>
        <div className="flex flex-col gap-3 p-4">
          <Meter value={42} label="CPU 42%" tone="accent" />
          <Segmented
            label="Período"
            value={period}
            onChange={setPeriod}
            options={[
              { value: "1h", label: "1 h" },
              { value: "6h", label: "6 h" },
              { value: "24h", label: "24 h" },
            ]}
          />
          <Skeleton className="h-4 w-2/3" />
          <ErrorNote
            message="Leitura temporariamente indisponível."
            hint="Tente novamente em alguns segundos."
            retryLabel="Tentar novamente"
            onRetry={() => undefined}
          />
        </div>
      </Panel>
    </div>
  );
}

const meta: Meta<typeof Panel> = {
  title: "UI/Misc",
  component: Panel,
};

export default meta;
type Story = StoryObj<typeof Panel>;

export const Default: Story = {
  render: () => <MiscShowcase />,
};
