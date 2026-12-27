/** Storybook stories for ClusterSection (spec 0103). The component lives in web/src/modules/proxmox/. */
import type { Decorator, Meta, StoryObj } from "@storybook/react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxClusterAlone, proxmoxClusterRead, proxmoxClusterSample, pveCluster, pveClusterNode, type ProxmoxClusterSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadCluster } from "../../modules/proxmox/cluster.ts";
import { ClusterSection } from "../../modules/proxmox/ClusterSection.tsx";

const reads = (sample: ProxmoxClusterSample = proxmoxClusterSample()) => (async (connection, resource) => proxmoxClusterRead(sample, resource, connection)) as ReadCluster;
const failing = (kind: string): ReadCluster => async () => {
  throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
};
const inquorate = proxmoxClusterSample({ cluster: pveCluster([pveClusterNode(1), pveClusterNode(2, { online: false }), pveClusterNode(3, { online: false })]) });
/** The tab and the open line are in the query, which the router of the shared decorator does not give to the page. */
const at = (path: string): Decorator[] => {
  const [pathname, searchPath] = path.split("?");
  const { hook, searchHook } = memoryLocation({ path: pathname, searchPath });
  return [
    (Story) => (
      <Router hook={hook} searchHook={searchHook}>
        <Story />
      </Router>
    ),
    withMockService({ edition: "server" }),
  ];
};

const meta: Meta<typeof ClusterSection> = {
  title: "Proxmox/ClusterSection",
  component: ClusterSection,
  decorators: at("/"),
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof ClusterSection>;

/** The nodes, with the quorum and the votes in the header. */
export const Default: Story = {};

/** The node of the connection: Remove is off, with the reason. */
export const OpenNode: Story = { decorators: at("/?clitem=casa%2Fpve1") };

export const HighAvailability: Story = { decorators: at("/?cltab=ha") };

export const OpenResource: Story = { decorators: at("/?cltab=ha&clitem=casa%2F100") };

export const Groups: Story = { decorators: at("/?cltab=groups") };

export const OpenGroup: Story = { decorators: at("/?cltab=groups&clitem=casa%2Fprincipal") };

export const Options: Story = { decorators: at("/?cltab=options") };

/** A server in no cluster, with the two ways into one. */
export const Alone: Story = { args: { load: reads(proxmoxClusterAlone()) } };

export const NoQuorum: Story = { args: { load: reads(inquorate) } };

export const EmptyHighAvailability: Story = { decorators: at("/?cltab=ha"), args: { load: reads(proxmoxClusterSample({ resources: [] })) } };

/** Proxmox VE 9 changed the groups for rules. */
export const GroupsGone: Story = { decorators: at("/?cltab=groups"), args: { load: reads(proxmoxClusterSample({ groups: null })) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
