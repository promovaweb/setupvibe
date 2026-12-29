/** Storybook stories for AccessSection (spec 0101). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxAccess, proxmoxAccessEmpty, proxmoxAccessRead, proxmoxConnection, proxmoxEffective, type ProxmoxAccessSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxAccessRoleData, ProxmoxAccessUserData } from "../../lib/types.ts";
import type { ReadAccess } from "../../modules/proxmox/access.ts";
import { AccessDetailPage } from "../../modules/proxmox/AccessDetailPage.tsx";
import { AccessSection, type LoadAccess } from "../../modules/proxmox/AccessSection.tsx";

const reads = (sample: ProxmoxAccessSample = proxmoxAccess()): LoadAccess => ({
  list: (async (_connection, resource) => proxmoxAccessRead(sample, resource)) as ReadAccess,
  user: async (_connection, userid) => proxmoxAccessRead(sample, "users", userid) as ProxmoxAccessUserData,
  role: async (_connection, roleid) => proxmoxAccessRead(sample, "roles", roleid) as ProxmoxAccessRoleData,
  effective: async (_connection, subject, path) => proxmoxEffective(sample, subject, path)!,
});
const failing = (kind: string): LoadAccess => ({
  ...reads(),
  list: async () => {
    throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
  },
});

const meta: Meta<typeof AccessSection> = {
  title: "Proxmox/AccessSection",
  component: AccessSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxConnection(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof AccessSection>;

/** The users: the one of the connection, one that is off and one that expired. */
export const Default: Story = {};

/** A user with a group, a token and permissions of both. */
export const OpenUser: Story = { render: () => <AccessDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/access/:tab/:item", at: "/proxmox/casa/access/users/ana%40pve" }) };

/** A token, whose effective permissions are read on demand. */
export const OpenToken: Story = { render: () => <AccessDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/access/:tab/:item", at: "/proxmox/casa/access/tokens/ana%40pve!deploy" }) };

export const Groups: Story = { args: { tab: "groups" } };

/** A role of its own, with its privileges by area and where it is used. */
export const OpenRole: Story = { render: () => <AccessDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/access/:tab/:item", at: "/proxmox/casa/access/roles/SetupVibe" }) };

export const Tokens: Story = { args: { tab: "tokens" } };

export const Permissions: Story = { args: { tab: "permissions" } };

/** The token of the connection does not see everything. */
export const Partial: Story = { args: { load: reads(proxmoxAccess({ complete: false })) } };

export const Empty: Story = { args: { load: reads(proxmoxAccessEmpty()) } };

export const Loading: Story = { args: { load: { ...reads(), list: () => new Promise<never>(() => undefined) } } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
