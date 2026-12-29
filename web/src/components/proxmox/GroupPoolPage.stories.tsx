/** Storybook stories for GroupPoolPage (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmox, proxmoxCluster } from "../../../tests/modules/fixtures.ts";
import { proxmoxGroupsRead, proxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadGroups } from "../../modules/proxmox/groups.ts";
import { GroupPoolPage, PoolUsage } from "../../modules/proxmox/GroupPoolPage.tsx";

const sample = proxmoxGroupsSample();
const read = (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
  const found = proxmoxGroupsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  if (found === undefined || typeof found === "string") throw new ApiError(404, "not_found", "not_found");
  return found;
}) as ReadGroups;
const load = async () => proxmox(proxmoxCluster());
const route = "/proxmox/:connection/groups/pools/:pool";

const meta: Meta<typeof GroupPoolPage> = {
  title: "Proxmox/GroupPoolPage",
  component: GroupPoolPage,
  decorators: inProxmox({ route, at: "/proxmox/casa/groups/pools/producao" }),
  args: { read, load },
};

export default meta;
type Story = StoryObj<typeof GroupPoolPage>;

/** The pool producao: summed use, two machines and a storage. */
export const Default: Story = {};

/** A pool with nothing in it. */
export const EmptyPool: Story = { decorators: inProxmox({ route, at: "/proxmox/casa/groups/pools/vazio" }) };

/** A pool that does not exist. */
export const NotFound: Story = { decorators: inProxmox({ route, at: "/proxmox/casa/groups/pools/outro" }) };

/** The meters alone, with a use that is not measured. */
export const Usage: Story = { render: () => <PoolUsage usage={{ cpuUsed: null, cores: 6, memUsedBytes: 4 * 1024 ** 3, memTotalBytes: 10 * 1024 ** 3, diskUsedBytes: 0, diskTotalBytes: 0 }} /> };
