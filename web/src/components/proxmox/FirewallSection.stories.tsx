/** Storybook stories for FirewallSection (spec 0102). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxCluster, proxmoxFirewall, proxmoxFirewallEmpty, proxmoxFirewallRead, type ProxmoxFirewallSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxFirewallGroupData, ProxmoxFirewallIpsetData, ProxmoxFirewallQuery } from "../../lib/types.ts";
import type { ReadFirewall } from "../../modules/proxmox/firewall.ts";
import { FirewallDetailPage } from "../../modules/proxmox/FirewallDetailPage.tsx";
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

const meta: Meta<typeof FirewallSection> = {
  title: "Proxmox/FirewallSection",
  component: FirewallSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof FirewallSection>;

/** The rules of the datacenter, with the one that covers the management. */
export const Default: Story = {};

export const OpenRule: Story = { render: () => <FirewallDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/firewall/:tab/:item", at: "/proxmox/casa/firewall/rules/0" }) };

/** A group with its rules and where it is used. */
export const OpenGroup: Story = { render: () => <FirewallDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/firewall/:tab/:item", at: "/proxmox/casa/firewall/groups/web" }) };

export const Aliases: Story = { args: { tab: "aliases" } };

/** An IP set with its entries. */
export const OpenIpset: Story = { render: () => <FirewallDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/firewall/:tab/:item", at: "/proxmox/casa/firewall/ipsets/gerencia" }) };

export const Options: Story = { args: { tab: "options" } };

/** A node, whose log is read on demand. */
export const NodeOptions: Story = { args: { scope: { kind: "node", node: "pve1" }, tab: "options" } };

export const Machine: Story = { args: { scope: { kind: "guest", vmid: 100 } } };

/** The firewall of this machine is off. */
export const MachineOff: Story = { args: { scope: { kind: "guest", vmid: 101 } } };

export const NodeOffline: Story = { args: { scope: { kind: "node", node: "pve2" } } };

/** Nothing yet: the firewall is off and no rule covers the management. */
export const Empty: Story = { args: { load: reads(proxmoxFirewallEmpty()) } };

/** The rules exist, but the firewall of the datacenter is off. */
export const FirewallOff: Story = { args: { load: reads(off()) } };

export const Loading: Story = { args: { load: { ...reads(), read: () => new Promise<never>(() => undefined) } } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
