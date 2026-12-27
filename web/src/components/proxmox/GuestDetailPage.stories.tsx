/** Storybook stories for GuestDetailPage (specs 0090 to 0092 and 0095). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ApiError } from "../../lib/api.ts";
import { proxmox, proxmoxBackups, proxmoxCluster, proxmoxGuest, proxmoxMetricsRead, proxmoxMetricsSample, proxmoxSnapshots } from "../../../tests/modules/fixtures.ts";
import { GuestDetailPage } from "../../modules/proxmox/GuestDetailPage.tsx";
import type { ReadMetrics } from "../../modules/proxmox/metrics.ts";

/** The history of use, from the sample of the tests (spec 0107). */
const loadMetrics = (async (connection: string, resource: string, params: Record<string, string | number> = {}) => proxmoxMetricsRead(proxmoxMetricsSample(), resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection)) as ReadMetrics;

const meta: Meta<typeof GuestDetailPage> = {
  title: "Proxmox/GuestDetailPage",
  component: GuestDetailPage,
  decorators: [
    // The shell gives the space between the panels of a page.
    (Story) => (
      <div className="flex flex-col gap-gutter">
        <Story />
      </div>
    ),
    withMockService({ edition: "server" }),
  ],
  args: { connection: "casa", vmid: "100", loadMetrics, loadSnapshots: async () => proxmoxSnapshots(), loadBackups: async (_connection, vmid) => proxmoxBackups({ backups: proxmoxBackups().backups.filter((backup) => backup.vmid === vmid) }), loadPlaces: async () => proxmox(proxmoxCluster()) },
};

const guestHardware = () => {
  const { disks, networks } = proxmoxGuest().guest;
  return proxmoxGuest({
    disks: [...disks, { id: "scsi1", source: "local-lvm:vm-100-disk-1", storage: "local-lvm", sizeBytes: 50 * 1024 ** 3, cdrom: false, mountPoint: null }],
    unusedDisks: [{ id: "unused0", volume: "local-lvm:vm-100-disk-7" }],
    networks: [...networks, { ...networks[0]!, id: "net1", mac: "BC:24:11:0A:1B:3E", bridge: "vmbr1", vlan: null, firewall: false, ip: null, ip6: null }],
  });
};

export default meta;
type Story = StoryObj<typeof GuestDetailPage>;

export const Default: Story = {
  args: { load: async () => proxmoxGuest() },
};

/** A disk that can go away, an unused one and two cards (spec 0095). */
export const Hardware: Story = { args: { load: async () => guestHardware() } };

/** Stopped: Remover is released, and there is no snapshot and no backup yet; the other node is offline, so there is nowhere to migrate. */
export const Empty: Story = {
  args: { loadSnapshots: async () => proxmoxSnapshots({ snapshots: [] }), loadBackups: async () => proxmoxBackups({ backups: [] }), loadPlaces: async () => proxmox(), load: async () => proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, disks: [], networks: [], description: null, tags: [] }) },
};

export const Template: Story = {
  args: { loadSnapshots: async () => proxmoxSnapshots({ snapshots: [] }), load: async () => proxmoxGuest({ vmid: 9000, name: "debian-13-modelo", template: true, status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null }) },
};

export const Loading: Story = {
  args: { load: () => new Promise<never>(() => undefined) },
};

export const Error: Story = {
  args: {
    load: async () => {
      throw new ApiError(503, "unavailable", "story", undefined, undefined, { kind: "unreachable" });
    },
  },
};

export const Missing: Story = {
  args: {
    load: async () => {
      throw new ApiError(404, "not_found", "story");
    },
  },
};
