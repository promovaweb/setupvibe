/** Storybook stories for StorageHistory (spec 0107). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxForecast, proxmoxMetricsRead, proxmoxMetricsSample, type ProxmoxMetricsSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxStorageForecast } from "../../lib/types.ts";
import type { ReadMetrics } from "../../modules/proxmox/metrics.ts";
import { StorageHistory } from "../../modules/proxmox/StorageHistory.tsx";

const GIB = 1024 ** 3;
/** Every read from a sample; `fails` says which ones do not come, by their metric or by their path. */
const reads = (sample: ProxmoxMetricsSample = proxmoxMetricsSample(), fails: Record<string, string> = {}): ReadMetrics =>
  (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
    const kind = fails[String(params.metric)] ?? fails[resource];
    if (kind) throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
    return proxmoxMetricsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  }) as ReadMetrics;
const only = (...storages: ProxmoxStorageForecast[]) => reads(proxmoxMetricsSample({ storages }));

const meta: Meta<typeof StorageHistory> = {
  title: "Proxmox/StorageHistory",
  component: StorageHistory,
  decorators: [
    (Story) => (
      <div className="rounded-lg border border-rule bg-raised">
        <Story />
      </div>
    ),
    withMockService({ edition: "server" }),
  ],
  args: { connection: "casa", load: reads() },
};

export default meta;
type Story = StoryObj<typeof StorageHistory>;

/** One fills in 23 days and the other is stable. */
export const Default: Story = {};

export const Filling: Story = { args: { load: only(proxmoxForecast("local-lvm", { state: "filling", perDayBytes: 4 * GIB, daysLeft: 23 })) } };

export const FillingInDays: Story = { args: { load: only(proxmoxForecast("local-lvm", { state: "filling", usedBytes: 480 * GIB, perDayBytes: 5 * GIB, daysLeft: 4 })) } };

export const FillingSlowly: Story = { args: { load: only(proxmoxForecast("local-lvm", { state: "filling", usedBytes: 200 * GIB, perDayBytes: 2 * GIB, daysLeft: 150 })) } };

export const Full: Story = { args: { load: only(proxmoxForecast("local-lvm", { state: "filling", usedBytes: 500 * GIB, perDayBytes: 2 * GIB, daysLeft: 0 })) } };

export const Stable: Story = { args: { load: only(proxmoxForecast("nas", { shared: true, usedBytes: 1200 * GIB, totalBytes: 4000 * GIB })) } };

export const Shrinking: Story = { args: { load: only(proxmoxForecast("backup", { state: "shrinking", perDayBytes: -2 * GIB })) } };

export const Insufficient: Story = { args: { load: only(proxmoxForecast("usb", { state: "insufficient", perDayBytes: null, historyDays: 2.4 })) } };

/** The chart does not come: the forecast stays. */
export const ErrorInOneChart: Story = { args: { load: reads(undefined, { usage: "timeout" }) } };

export const Forbidden: Story = { args: { load: reads(undefined, { forecast: "forbidden" }) } };

export const Loading: Story = { args: { load: (() => new Promise(() => undefined)) as ReadMetrics } };
