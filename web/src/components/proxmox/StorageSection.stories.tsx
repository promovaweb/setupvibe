/** Storybook stories for StorageSection (spec 0100). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxMetricsRead, proxmoxMetricsSample, proxmoxStorage, proxmoxStorages } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxStoragesData } from "../../lib/types.ts";
import type { ReadMetrics } from "../../modules/proxmox/metrics.ts";
import { StorageDetailPage } from "../../modules/proxmox/StorageDetailPage.tsx";
import { StorageSection, type LoadStorages } from "../../modules/proxmox/StorageSection.tsx";

/** The history of use, from the sample of the tests (spec 0107). */
const loadMetrics = (async (connection: string, resource: string, params: Record<string, string | number> = {}) => proxmoxMetricsRead(proxmoxMetricsSample(), resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection)) as ReadMetrics;
const reads = (data: ProxmoxStoragesData = proxmoxStorages()): LoadStorages => ({
  storages: async () => data,
  storage: async (_connection, name) => proxmoxStorage(data.storages.find((row) => row.name === name)!),
  metrics: loadMetrics,
});
const failing = (code: string): LoadStorages => ({
  ...reads(),
  storages: async () => {
    throw new ApiError(502, code, "story", undefined, undefined, { kind: code });
  },
});

const meta: Meta<typeof StorageSection> = {
  title: "Proxmox/StorageSection",
  component: StorageSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", nodes: ["pve1", "pve2", "pve3"], onChanged: () => undefined, load: reads() },
};

export default meta;
type Story = StoryObj<typeof StorageSection>;

/** The one of the system, one with disks, one inactive on a node, one off, one only read and an offline node. */
export const Default: Story = {};

/** The detail of the Proxmox Backup Server, which only says that there is a password. */
export const Open: Story = { render: () => <StorageDetailPage />, decorators: inProxmox({ route: "/proxmox/:connection/storage/:storage", at: "/proxmox/casa/storage/cofre" }) };

export const Empty: Story = { args: { load: reads(proxmoxStorages({ storages: [], offlineNodes: [] })) } };

export const Loading: Story = { args: { load: { ...reads(), storages: () => new Promise<never>(() => undefined) } } };

export const Error: Story = { args: { load: failing("timeout") } };

export const Forbidden: Story = { args: { load: failing("forbidden") } };
