/** Storybook stories for CliCommandCard (spec 0117, T040). */
import type { Meta, StoryObj } from "@storybook/react";
import { CliCommandCard } from "./CliCommandCard.tsx";

const meta: Meta<typeof CliCommandCard> = {
  title: "Tailscale/CliCommandCard",
  component: CliCommandCard,
};

export default meta;
type Story = StoryObj<typeof CliCommandCard>;

export const Default: Story = {
  args: {
    title: "Gerar no terminal",
    description: "A chave é de uso único, pré-aprovada, leva a etiqueta tag:setupvibe e vence em 1 h.",
    command: "setupvibe server tailscale key create --reveal",
  },
};
