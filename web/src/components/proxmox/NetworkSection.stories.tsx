/** Storybook stories for NetworkSection (spec 0099). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxInterface, proxmoxNetwork } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxNetworkData } from "../../lib/types.ts";
import { NetworkSection, type LoadNetwork } from "../../modules/proxmox/NetworkSection.tsx";

const reads = (data: ProxmoxNetworkData = proxmoxNetwork()): LoadNetwork => ({
  network: async () => data,
  interface: async (_connection, node, name) => proxmoxInterface(data.interfaces.find((row) => row.node === node && row.name === name)!, {}, data.interfaces),
});
const failing = (code: string): LoadNetwork => ({
  ...reads(),
  network: async () => {
    throw new ApiError(502, code, "story", undefined, undefined, { kind: code });
  },
});
const all = proxmoxNetwork();

const meta: Meta<typeof NetworkSection> = {
  title: "Proxmox/NetworkSection",
  component: NetworkSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof NetworkSection>;

/** One node with pending changes, one without and one offline. */
export const Default: Story = {};

export const NoPending: Story = { args: { load: reads({ ...all, interfaces: all.interfaces.filter((row) => row.node === "pve3"), nodes: all.nodes.filter((state) => state.node === "pve3"), offlineNodes: [] }) } };

/** The connection cannot tell what is pending nor by which interface the node is reached. */
export const PendingUnknown: Story = { args: { load: reads({ ...all, interfaces: all.interfaces.map((row) => ({ ...row, pending: false, management: false })), nodes: all.nodes.map((state) => ({ ...state, pending: null, pendingKnown: false, management: [] })) }) } };

/** The token does not see the bridges. */
export const HiddenBridges: Story = { args: { load: reads({ ...all, interfaces: all.interfaces.filter((row) => row.type === "eth") }) } };

export const Empty: Story = { args: { load: reads({ ...all, interfaces: [] }) } };

export const EveryNodeOffline: Story = { args: { load: reads({ connection: "casa", interfaces: [], nodes: [], offlineNodes: ["pve1", "pve2"] }) } };

export const Loading: Story = { args: { load: { ...reads(), network: () => new Promise<never>(() => undefined) } } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
