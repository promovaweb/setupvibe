/** Storybook stories for DiskSection (spec 0105). The component lives in web/src/modules/proxmox/. */
import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { useScreenState } from "../../lib/url.ts";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxCluster, proxmoxDisksEmpty, proxmoxDisksRead, proxmoxDisksSample, pvePhysicalDisk, type ProxmoxDisksSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxDiskData, ProxmoxDiskPoolData, ProxmoxDiskPoolsData, ProxmoxDisksData } from "../../lib/types.ts";
import type { ReadDisks } from "../../modules/proxmox/disks.ts";
import { DiskDetailPage, PoolDetailPage } from "../../modules/proxmox/DiskDetailPage.tsx";
import { DiskSection } from "../../modules/proxmox/DiskSection.tsx";

const none = new URLSearchParams();
const reads = (sample: ProxmoxDisksSample = proxmoxDisksSample()): ReadDisks => ({
  disks: async (connection) => proxmoxDisksRead(sample, "disks", none, connection) as ProxmoxDisksData,
  disk: async (connection, node, disk) => proxmoxDisksRead(sample, "disks/detail", new URLSearchParams({ node, disk }), connection) as ProxmoxDiskData,
  pools: async (connection) => proxmoxDisksRead(sample, "disk-pools", none, connection) as ProxmoxDiskPoolsData,
  pool: async (connection, { node, kind, name }) => proxmoxDisksRead(sample, "disk-pools/detail", new URLSearchParams({ node, kind, name }), connection) as ProxmoxDiskPoolData,
});
const fail = (kind: string) => async () => {
  throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
};
const forever = () => new Promise<never>(() => undefined);
const meta: Meta<typeof DiskSection> = {
  title: "Proxmox/DiskSection",
  component: DiskSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof DiskSection>;

/** The pools in cards and the disks in a table. */
export const Default: Story = {};

/** The filter is in the history, not in the address. */
export const OnlyFree: Story = {
  render: function OnlyFree(args) {
    const { set } = useScreenState();
    useEffect(() => {
      set({ free: "1" });
      return () => set({ free: null });
    }, []);
    return <DiskSection {...args} />;
  },
};

/** A failing disk, with SMART in a table. */
export const Smart: Story = { render: () => <DiskDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/disks/device/:node/:path", at: "/proxmox/casa/disks/device/pve1/%2Fdev%2Fsde" }) };

/** The disk of the system: SMART of an NVMe is text, and there is no action. */
export const SystemDisk: Story = { render: () => <DiskDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/disks/device/:node/:path", at: "/proxmox/casa/disks/device/pve1/%2Fdev%2Fnvme0n1" }) };

/** A disk in use: the actions are off, with its owner. */
export const DiskInUse: Story = { render: () => <DiskDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/disks/device/:node/:path", at: "/proxmox/casa/disks/device/pve1/%2Fdev%2Fsda" }) };

/** Without serial number nor SMART. */
export const WithoutSmart: Story = { render: () => <DiskDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/disks/device/:node/:path", at: "/proxmox/casa/disks/device/pve1/%2Fdev%2Fsdf" }) };

export const SmartTookTooLong: Story = { render: () => <DiskDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/disks/device/:node/:path", at: "/proxmox/casa/disks/device/pve1/%2Fdev%2Fsdd", disks: proxmoxDisksSample({ pools: [], healthNotRead: ["pve1"], disks: [pvePhysicalDisk("/dev/sdd", { healthy: null, smart: { available: false, health: null, healthy: null, type: null, attributes: [], text: null, reason: "smartctl timed out" } })] }) }) };

/** A pool of ZFS, with the errors of each disk. */
export const ZfsPool: Story = { render: () => <PoolDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/disks/pool/:pool", at: "/proxmox/casa/disks/pool/pve1%2Fzfs%2Ftank" }) };

export const Empty: Story = { args: { load: reads(proxmoxDisksEmpty({ offlineNodes: ["pve2"] })) } };

export const NoPools: Story = { args: { load: reads(proxmoxDisksEmpty({ disks: [pvePhysicalDisk("/dev/sdb")] })) } };

export const PoolsNotRead: Story = { args: { load: { ...reads(), pools: fail("timeout") } } };

export const Loading: Story = { args: { load: { ...reads(), disks: forever } } };

export const Error: Story = { args: { load: { ...reads(), disks: fail("timeout") } } };

export const Forbidden: Story = { args: { load: { ...reads(), disks: fail("forbidden") } } };
