/** Storybook stories for GroupSection (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGroupsEmpty, proxmoxGroupsRead, proxmoxGroupsSample, type ProxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadGroups } from "../../modules/proxmox/groups.ts";
import { GroupSection } from "../../modules/proxmox/GroupSection.tsx";

/** The reads of the groups in memory, from the samples of the tests. */
const reads = (sample: ProxmoxGroupsSample): ReadGroups =>
  (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
    const found = proxmoxGroupsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
    if (found === undefined || typeof found === "string") throw new ApiError(404, "not_found", "not_found");
    return found;
  }) as ReadGroups;
const failing = (error: ApiError): ReadGroups => (async () => { throw error; }) as ReadGroups;
const waiting: ReadGroups = (() => new Promise(() => undefined)) as ReadGroups;
const changed = () => undefined;

const meta: Meta<typeof GroupSection> = {
  title: "Proxmox/GroupSection",
  component: GroupSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", onChanged: changed, read: reads(proxmoxGroupsSample()) },
};

export default meta;
type Story = StoryObj<typeof GroupSection>;

/** Three pools and the tags in use, with the rules of the datacenter. */
export const Default: Story = {};

export const Empty: Story = { args: { read: reads(proxmoxGroupsEmpty()) } };

export const Loading: Story = { args: { read: waiting } };

/** The token cannot read the pools: the privilege it lacks. */
export const Forbidden: Story = { args: { read: failing(new ApiError(403, "forbidden", "forbidden", undefined, undefined, { privilege: "Pool.Audit on /" })) } };

/** The server does not answer: Try again. */
export const Unreachable: Story = { args: { read: failing(new ApiError(502, "proxmox_error", "proxmox_error", undefined, undefined, { kind: "unreachable" })) } };
