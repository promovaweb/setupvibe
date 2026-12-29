/** Storybook stories for GroupTagPage (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxGroupsRead, proxmoxGroupsSample } from "../../../tests/modules/proxmox-groups-fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadGroups } from "../../modules/proxmox/groups.ts";
import { GroupTagPage } from "../../modules/proxmox/GroupTagPage.tsx";

const sample = proxmoxGroupsSample();
const read = (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
  const found = proxmoxGroupsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  if (found === undefined || typeof found === "string") throw new ApiError(404, "not_found", "not_found");
  return found;
}) as ReadGroups;
const route = "/proxmox/:connection/groups/tags/:tag";

const meta: Meta<typeof GroupTagPage> = {
  title: "Proxmox/GroupTagPage",
  component: GroupTagPage,
  decorators: inProxmox({ route, at: "/proxmox/casa/groups/tags/web" }),
  args: { read },
};

export default meta;
type Story = StoryObj<typeof GroupTagPage>;

/** The tag web, with its color and four machines. */
export const Default: Story = {};

/** A tag without a color of its own. */
export const WithoutColor: Story = { decorators: inProxmox({ route, at: "/proxmox/casa/groups/tags/producao" }) };

/** No machine has the tag. */
export const Missing: Story = { decorators: inProxmox({ route, at: "/proxmox/casa/groups/tags/antiga" }) };
