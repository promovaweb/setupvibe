/** Storybook stories for Distribution (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Distribution } from "./Distribution.tsx";

const meta: Meta<typeof Distribution> = {
  title: "Viz/Distribution",
  component: Distribution,
};

export default meta;
type Story = StoryObj<typeof Distribution>;

export const Default: Story = {
  args: {
    label: "Estado do inventário",
    parts: [
      { key: "ok", label: "Instalados", value: 18, tone: "ok" },
      { key: "warn", label: "Desatualizados", value: 3, tone: "warn" },
      { key: "off", label: "Disponíveis", value: 9, tone: "off" },
    ],
  },
};

export const Error: Story = {
  args: {
    label: "Estado do inventário com falhas",
    parts: [
      { key: "ok", label: "Instalados", value: 12, tone: "ok" },
      { key: "warn", label: "Desatualizados", value: 2, tone: "warn" },
      { key: "error", label: "Falhas", value: 4, tone: "error" },
    ],
  },
};
