/** Storybook stories for AccessDialog (spec 0101). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxAccess, proxmoxAccessRead, proxmoxConnection, proxmoxTokenCreated, proxmoxUserCreated } from "../../../tests/modules/fixtures.ts";
import { tokenCreateRequest, type AccessItem, type ReadAccess } from "../../modules/proxmox/access.ts";
import { AccessDialog } from "../../modules/proxmox/AccessDialog.tsx";
import { TokenResult } from "../../modules/proxmox/AccessTokenForm.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxAccess();
const read = (async (_connection, resource) => proxmoxAccessRead(sample, resource)) as ReadAccess;
const close = () => undefined;
const user = (userid: string): AccessItem => ({ kind: "user", row: sample.users.find((row) => row.userid === userid)! });

const meta: Meta<typeof AccessDialog> = {
  title: "Proxmox/AccessDialog",
  component: AccessDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxConnection(), kind: "user", read, onClose: close, calls: { user: async (_connection, body) => proxmoxUserCreated(body), token: async (_connection, body) => proxmoxTokenCreated(body) } },
};

export default meta;
type Story = StoryObj<typeof AccessDialog>;

/** A new user, whose password is asked because its realm keeps it. */
export const Default: Story = {};

/** Without a password: it is changed on the node. */
export const EditUser: Story = { args: { item: user("ana@pve") } };

export const NewGroup: Story = { args: { kind: "group" } };

/** The privileges by area, some of them chosen. */
export const NewRole: Story = { args: { kind: "role", initial: { name: "Ligar", privileges: ["VM.Audit", "VM.PowerMgmt"] } } };

export const NewToken: Story = { args: { kind: "token", initial: { userid: "ana@pve", name: "ci" } } };

/** The one time the secret is on the page. */
export const TokenCreated: Story = {
  render: () => (
    <StorageOperationView title="Criar ana@pve!ci" phase="done" once command={tokenCreateRequest("casa", { userid: "ana@pve", name: "ci" })} done="O token ana@pve!ci foi criado." result={<TokenResult answer={proxmoxTokenCreated({ userid: "ana@pve", name: "ci" })} />} onClose={close} />
  ),
};

export const NewPermission: Story = { args: { kind: "permission", initial: { path: "/vms/100", roleid: "PVEVMUser", type: "group", subject: "operadores" } } };
