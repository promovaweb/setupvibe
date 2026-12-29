/** Storybook stories for ClusterSection (spec 0103). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxCluster, proxmoxClusterAlone, proxmoxClusterRead, proxmoxClusterSample, pveCluster, pveClusterNode, type ProxmoxClusterSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadCluster } from "../../modules/proxmox/cluster.ts";
import { ClusterDetailPage } from "../../modules/proxmox/ClusterDetailPage.tsx";
import { ClusterSection } from "../../modules/proxmox/ClusterSection.tsx";

const reads = (sample: ProxmoxClusterSample = proxmoxClusterSample()) => (async (connection, resource) => proxmoxClusterRead(sample, resource, connection)) as ReadCluster;
const failing = (kind: string): ReadCluster => async () => {
  throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
};
const inquorate = proxmoxClusterSample({ cluster: pveCluster([pveClusterNode(1), pveClusterNode(2, { online: false }), pveClusterNode(3, { online: false })]) });
const meta: Meta<typeof ClusterSection> = {
  title: "Proxmox/ClusterSection",
  component: ClusterSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof ClusterSection>;

/** The nodes, with the quorum and the votes in the header. */
export const Default: Story = {};

/** The node of the connection: Remove is off, with the reason. */
export const OpenNode: Story = { render: () => <ClusterDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/cluster/:tab/:item", at: "/proxmox/casa/cluster/nodes/pve1" }) };

export const HighAvailability: Story = { args: { tab: "ha" } };

export const OpenResource: Story = { render: () => <ClusterDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/cluster/:tab/:item", at: "/proxmox/casa/cluster/ha/100" }) };

export const Groups: Story = { args: { tab: "groups" } };

export const OpenGroup: Story = { render: () => <ClusterDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/cluster/:tab/:item", at: "/proxmox/casa/cluster/groups/principal" }) };

export const Options: Story = { args: { tab: "options" } };

/** A server in no cluster, with the two ways into one. */
export const Alone: Story = { args: { load: reads(proxmoxClusterAlone()) } };

export const NoQuorum: Story = { args: { load: reads(inquorate) } };

export const EmptyHighAvailability: Story = { args: { tab: "ha", load: reads(proxmoxClusterSample({ resources: [] })) } };

/** Proxmox VE 9 changed the groups for rules. */
export const GroupsGone: Story = { args: { tab: "groups", load: reads(proxmoxClusterSample({ groups: null })) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
