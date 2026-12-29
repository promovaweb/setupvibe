/** Stories of ServerCard and PermissionFix (spec 0121): each state of one server. */
import type { Meta, StoryObj } from "@storybook/react";
import { galpao, oficina, semPermissao, semResposta } from "./fixtures.ts";
import { PermissionFix } from "./PermissionFix.tsx";
import { ServerCard } from "./ServerCard.tsx";

const meta: Meta<typeof ServerCard> = { title: "Proxmox/Simple/ServerCard", component: ServerCard };

export default meta;
type Story = StoryObj<typeof ServerCard>;

export const Connected: Story = { args: { server: oficina() } };
export const Checked: Story = { args: { server: oficina({ tls: { verify: true, validCertificate: true } }) } };
export const Cluster: Story = { args: { server: galpao() } };
export const NoPermission: Story = { args: { server: semPermissao() } };
export const NoAnswer: Story = { args: { server: semResposta() } };
export const PermissionViewOnly: Story = { render: () => <PermissionFix server={semPermissao()} /> };
export const PermissionManage: Story = { render: () => <PermissionFix server={semPermissao()} initialRole="PVEAdmin" /> };
export const PermissionTokenOnly: Story = {
  render: () => <PermissionFix server={{ ...semPermissao(), permission: { tokenId: "root@pam!setupvibe", user: "root@pam", userMissing: false } }} />,
};
