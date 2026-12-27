/** Storybook stories for AccessSection (spec 0101). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxAccess, proxmoxAccessEmpty, proxmoxAccessRead, proxmoxConnection, proxmoxEffective, type ProxmoxAccessSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxAccessRoleData, ProxmoxAccessUserData } from "../../lib/types.ts";
import type { ReadAccess } from "../../modules/proxmox/access.ts";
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
const at = (path: string) => [withMockService({ edition: "server", path })];

const meta: Meta<typeof AccessSection> = {
  title: "Proxmox/AccessSection",
  component: AccessSection,
  decorators: at("/"),
  args: { connection: "casa", places: proxmoxConnection(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof AccessSection>;

/** The users: the one of the connection, one that is off and one that expired. */
export const Default: Story = {};

/** A user with a group, a token and permissions of both. */
export const OpenUser: Story = { decorators: at("/?tab=users&access=casa%2Fana%40pve") };

/** A token, whose effective permissions are read on demand. */
export const OpenToken: Story = { decorators: at("/?tab=tokens&access=casa%2Fana%40pve!deploy") };

export const Groups: Story = { decorators: at("/?tab=groups") };

/** A role of its own, with its privileges by area and where it is used. */
export const OpenRole: Story = { decorators: at("/?tab=roles&access=casa%2FSetupVibe") };

export const Tokens: Story = { decorators: at("/?tab=tokens") };

export const Permissions: Story = { decorators: at("/?tab=permissions") };

/** The token of the connection does not see everything. */
export const Partial: Story = { args: { load: reads(proxmoxAccess({ complete: false })) } };

export const Empty: Story = { args: { load: reads(proxmoxAccessEmpty()) } };

export const Loading: Story = { args: { load: { ...reads(), list: () => new Promise<never>(() => undefined) } } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
