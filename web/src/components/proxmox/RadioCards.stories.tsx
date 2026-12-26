/** Storybook stories for RadioCards (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { RadioCards } from "../../modules/proxmox/RadioCards.tsx";

const meta: Meta<typeof RadioCards> = {
  title: "Proxmox/RadioCards",
  component: RadioCards,
  decorators: [withMockService({ edition: "server" })],
  args: {
    label: "Como copiar",
    value: "snapshot",
    onChange: () => undefined,
    options: [
      { value: "snapshot", label: "Sem parar", help: "A máquina segue funcionando. Serve para quase todo caso." },
      { value: "stop", label: "Desligar", help: "A cópia mais segura, porque nada muda enquanto ela é feita." },
    ],
  },
};

export default meta;
type Story = StoryObj<typeof RadioCards>;

export const Default: Story = {};
