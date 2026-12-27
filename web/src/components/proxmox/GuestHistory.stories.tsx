/** Storybook stories for GuestHistory (spec 0107). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxMetricsEmpty, proxmoxMetricsRead, proxmoxMetricsSample, type ProxmoxMetricsSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { GuestHistory } from "../../modules/proxmox/GuestHistory.tsx";
import type { ReadMetrics } from "../../modules/proxmox/metrics.ts";

/** Every read from a sample; `fails` says which ones do not come, by their metric or by their path. */
const reads = (sample: ProxmoxMetricsSample = proxmoxMetricsSample(), fails: Record<string, string> = {}): ReadMetrics =>
  (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
    const kind = fails[String(params.metric)] ?? fails[resource];
    if (kind) throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
    return proxmoxMetricsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  }) as ReadMetrics;
const guest = { vmid: 100, node: "pve1", status: "running", template: false };

const meta: Meta<typeof GuestHistory> = {
  title: "Proxmox/GuestHistory",
  component: GuestHistory,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", guest, load: reads() },
};

export default meta;
type Story = StoryObj<typeof GuestHistory>;

export const On: Story = {};

/** Off during the whole period: one state in the place of four empty charts. */
export const Off: Story = { args: { guest: { ...guest, status: "stopped" }, load: reads(proxmoxMetricsEmpty()) } };

/** Off now, and it was on in the period. */
export const OffNow: Story = { args: { guest: { ...guest, status: "stopped" } } };

export const NodeOffline: Story = { args: { guest: { ...guest, status: "unknown" } } };

export const Forbidden: Story = { args: { load: reads(undefined, { guest: "forbidden" }) } };
