/** Storybook stories for SummaryStrip (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { AlertTriangle, CheckCircle2, Package, RefreshCw } from "lucide-react";
import { SummaryStrip } from "./SummaryStrip.tsx";

const meta: Meta<typeof SummaryStrip> = {
  title: "Data/SummaryStrip",
  component: SummaryStrip,
};

export default meta;
type Story = StoryObj<typeof SummaryStrip>;

export const Default: Story = {
  args: {
    label: "Resumo do inventário",
    figures: [
      { label: "Instalados", value: 18, icon: CheckCircle2, tone: "ok" },
      { label: "Desatualizados", value: 2, icon: RefreshCw, tone: "warn", href: "/inventory" },
      { label: "Disponíveis", value: 14, icon: Package },
    ],
  },
};

export const Error: Story = {
  args: {
    label: "Resumo com falhas",
    figures: [
      { label: "Instalados", value: 12, icon: CheckCircle2, tone: "ok" },
      { label: "Falhas", value: 3, icon: AlertTriangle, tone: "error", detail: "Requer atenção" },
      { label: "Pendentes", value: 4, icon: Package, tone: "off" },
    ],
  },
};
