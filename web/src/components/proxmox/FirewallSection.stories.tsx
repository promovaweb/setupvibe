/** Storybook stories for FirewallSection (spec 0102). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxFirewall, proxmoxFirewallEmpty, proxmoxFirewallRead, type ProxmoxFirewallSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxFirewallGroupData, ProxmoxFirewallIpsetData, ProxmoxFirewallQuery } from "../../lib/types.ts";
import type { ReadFirewall } from "../../modules/proxmox/firewall.ts";
import { FirewallSection, type LoadFirewall } from "../../modules/proxmox/FirewallSection.tsx";

const query = (level: ProxmoxFirewallQuery = {}) => new URLSearchParams(Object.entries(level).map(([key, value]) => [key, String(value)]));
const reads = (sample: ProxmoxFirewallSample = proxmoxFirewall()): LoadFirewall => ({
  read: (async (connection, resource, level) => proxmoxFirewallRead(sample, resource, undefined, query(level), connection)) as ReadFirewall,
  group: async (connection, group) => proxmoxFirewallRead(sample, "groups", group, query(), connection) as ProxmoxFirewallGroupData,
  ipset: async (connection, name, level) => proxmoxFirewallRead(sample, "ipsets", name, query(level), connection) as ProxmoxFirewallIpsetData,
});
/** Every rule stays, and the firewall of the datacenter is off. */
const off = (): ProxmoxFirewallSample => {
  const sample = proxmoxFirewall();
  return { ...sample, cluster: { ...sample.cluster, enabled: false } };
};
const failing = (kind: string): LoadFirewall => ({
  ...reads(),
  read: async () => {
    throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
  },
});
const at = (path: string) => [withMockService({ edition: "server", path })];

const meta: Meta<typeof FirewallSection> = {
  title: "Proxmox/FirewallSection",
  component: FirewallSection,
  decorators: at("/"),
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof FirewallSection>;

/** The rules of the datacenter, with the one that covers the management. */
export const Default: Story = {};

export const OpenRule: Story = { decorators: at("/?fwitem=casa%2F0") };

/** A group with its rules and where it is used. */
export const OpenGroup: Story = { decorators: at("/?fwtab=groups&fwitem=casa%2Fweb") };

export const Aliases: Story = { decorators: at("/?fwtab=aliases") };

/** An IP set with its entries. */
export const OpenIpset: Story = { decorators: at("/?fwtab=ipsets&fwitem=casa%2Fgerencia") };

export const Options: Story = { decorators: at("/?fwtab=options") };

/** A node, whose log is read on demand. */
export const NodeOptions: Story = { decorators: at("/?fw=casa%2Fnode%2Fpve1&fwtab=options") };

export const Machine: Story = { decorators: at("/?fw=casa%2Fguest%2F100") };

/** The firewall of this machine is off. */
export const MachineOff: Story = { decorators: at("/?fw=casa%2Fguest%2F101") };

export const NodeOffline: Story = { decorators: at("/?fw=casa%2Fnode%2Fpve2") };

/** Nothing yet: the firewall is off and no rule covers the management. */
export const Empty: Story = { args: { load: reads(proxmoxFirewallEmpty()) } };

/** The rules exist, but the firewall of the datacenter is off. */
export const FirewallOff: Story = { args: { load: reads(off()) } };

export const Loading: Story = { args: { load: { ...reads(), read: () => new Promise<never>(() => undefined) } } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
