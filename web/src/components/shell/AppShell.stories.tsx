/** Storybook stories for AppShell (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Package } from "lucide-react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { SummaryStrip } from "../data/SummaryStrip.tsx";
import { AppShell } from "./AppShell.tsx";
import { PageHeader } from "./PageHeader.tsx";

const meta: Meta<typeof AppShell> = {
  title: "Shell/AppShell",
  component: AppShell,
  parameters: { layout: "fullscreen" },
  decorators: [withMockService({ path: "/inventory" })],
};

export default meta;
type Story = StoryObj<typeof AppShell>;

export const Default: Story = {
  render: () => (
    <AppShell>
      <PageHeader
        title="Inventário"
        description="Ferramentas gerenciadas nesta máquina com versões fixadas."
        icon={Package}
      />
      <SummaryStrip
        label="Resumo do inventário"
        figures={[
          { label: "Instalados", value: 12, tone: "ok" },
          { label: "Desatualizados", value: 1, tone: "warn" },
          { label: "Disponíveis", value: 8 },
        ]}
      />
    </AppShell>
  ),
};
