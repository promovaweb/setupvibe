/** Storybook stories for NodeHistory (spec 0107). The component lives in web/src/modules/proxmox/. */
import type { Decorator, Meta, StoryObj } from "@storybook/react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxMetricsEmpty, proxmoxMetricsRead, proxmoxMetricsSample, type ProxmoxMetricsSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadMetrics } from "../../modules/proxmox/metrics.ts";
import { NodeHistory } from "../../modules/proxmox/NodeHistory.tsx";

/** Every read from a sample; `fails` says which ones do not come, by their metric or by their path. */
const reads = (sample: ProxmoxMetricsSample = proxmoxMetricsSample(), fails: Record<string, string> = {}): ReadMetrics =>
  (async (connection: string, resource: string, params: Record<string, string | number> = {}) => {
    const kind = fails[String(params.metric)] ?? fails[resource];
    if (kind) throw new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
    return proxmoxMetricsRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  }) as ReadMetrics;
/** The period is in the query, which the router of the shared decorator does not give to the component. */
const at = (searchPath = ""): Decorator[] => {
  const { hook, searchHook } = memoryLocation({ path: "/proxmox/casa", searchPath });
  return [
    (Story) => (
      <Router hook={hook} searchHook={searchHook}>
        <Story />
      </Router>
    ),
    withMockService({ edition: "server" }),
  ];
};

const meta: Meta<typeof NodeHistory> = {
  title: "Proxmox/NodeHistory",
  component: NodeHistory,
  decorators: at(),
  args: { connection: "casa", node: "pve1", load: reads() },
};

export default meta;
type Story = StoryObj<typeof NodeHistory>;

/** A day with the processor busy at night and half an hour without data. */
export const Day: Story = {};

export const Week: Story = { decorators: at("period=week") };

/** Each point is the highest value of its stretch. */
export const Peaks: Story = { decorators: at("value=max") };

export const NoData: Story = { args: { load: reads(proxmoxMetricsEmpty()) } };

/** The load does not come: the other charts go on. */
export const ErrorInOneChart: Story = { args: { load: reads(undefined, { load: "timeout" }) } };

export const Forbidden: Story = { args: { load: reads(undefined, { node: "forbidden", top: "forbidden" }) } };

export const Offline: Story = { args: { load: reads(undefined, { node: "unreachable", top: "unreachable" }) } };

export const Loading: Story = { args: { load: (() => new Promise(() => undefined)) as ReadMetrics } };
