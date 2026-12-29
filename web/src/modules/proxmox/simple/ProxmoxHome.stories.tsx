/** Stories of the simple `/proxmox` (spec 0121): the six scenarios of the mockup. Storybook shows them once `.storybook/main.ts` also lists the stories under `web/src/modules`. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../../.storybook/decorators.tsx";
import { oficina, semPermissao, semResposta, semVms, varios } from "./fixtures.ts";
import { ProxmoxHome } from "./ProxmoxHome.tsx";

const meta: Meta<typeof ProxmoxHome> = {
  title: "Proxmox/Simple/ProxmoxHome",
  component: ProxmoxHome,
  decorators: [withMockService({ path: "/proxmox", edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof ProxmoxHome>;

export const OneServer: Story = { args: { servers: [oficina()] } };
export const NoPermission: Story = { args: { servers: [semPermissao()] } };
export const NoGuests: Story = { args: { servers: [semVms()] } };
export const NoAnswer: Story = { args: { servers: [semResposta()] } };
export const SeveralServers: Story = { args: { servers: varios() } };
export const Loading: Story = { args: { servers: [], loading: true } };
