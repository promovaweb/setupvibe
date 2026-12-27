/** Storybook stories for NodePage (spec 0106). The component lives in web/src/modules/proxmox/. */
import type { Decorator, Meta, StoryObj } from "@storybook/react";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxMetricsRead, proxmoxMetricsSample, proxmoxNodeCalm, proxmoxNodeRead, proxmoxNodeSample, type ProxmoxNodeSample } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ReadMetrics } from "../../modules/proxmox/metrics.ts";
import type { ReadNode } from "../../modules/proxmox/node.ts";
import { NodePage } from "../../modules/proxmox/NodePage.tsx";

const failure = (kind: string) => new ApiError(502, "proxmox_error", "story", undefined, undefined, { kind });
/** Every read of the node from a sample; `fails` says which ones do not come, `all` for every one. */
const reads = (sample: ProxmoxNodeSample = proxmoxNodeSample(), fails: Record<string, string> = {}): ReadNode =>
  (async (connection: string, _node: string, resource: string, params: Record<string, string | number> = {}) => {
    const kind = fails[resource] ?? fails.all;
    if (kind) throw failure(kind);
    return proxmoxNodeRead(sample, resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection);
  }) as ReadNode;
/** The history of use, from the sample of the tests (spec 0107). */
const loadMetrics = (async (connection: string, resource: string, params: Record<string, string | number> = {}) => proxmoxMetricsRead(proxmoxMetricsSample(), resource, new URLSearchParams(Object.entries(params).map(([key, value]) => [key, String(value)])), connection)) as ReadMetrics;
/** The tab and the open task are in the query, which the router of the shared decorator does not give to the page. */
const at = (searchPath = ""): Decorator[] => {
  const { hook, searchHook } = memoryLocation({ path: "/proxmox/casa/node/pve1", searchPath });
  return [
    (Story) => (
      <Router hook={hook} searchHook={searchHook}>
        <div className="flex flex-col gap-gutter">
          <Story />
        </div>
      </Router>
    ),
    withMockService({ edition: "server" }),
  ];
};
const failed = proxmoxNodeSample().tasks[2]!.upid;

const meta: Meta<typeof NodePage> = {
  title: "Proxmox/NodePage",
  component: NodePage,
  decorators: at(),
  args: { connection: "casa", node: "pve1", load: reads(), loadMetrics },
};

export default meta;
type Story = StoryObj<typeof NodePage>;

/** The summary, with each notice and the way to its tab. */
export const Default: Story = {};

export const NothingToDo: Story = { args: { load: reads(proxmoxNodeCalm()) } };

/** The use over time and the top consumers (spec 0107); each state is in the stories of NodeHistory. */
export const History: Story = { decorators: at("tab=history") };

export const Services: Story = { decorators: at("tab=services") };

export const Updates: Story = { decorators: at("tab=updates") };

export const UpToDate: Story = { decorators: at("tab=updates"), args: { load: reads(proxmoxNodeCalm()) } };

export const NetworkAndTime: Story = { decorators: at("tab=network") };

export const Certificates: Story = { decorators: at("tab=certificates") };

export const Logs: Story = { decorators: at("tab=log") };

export const LogsWithoutLines: Story = { decorators: at("tab=log&service=nginx") };

export const Tasks: Story = { decorators: at("tab=tasks") };

/** A backup that failed, with its log. */
export const TaskDetail: Story = { decorators: at(`tab=tasks&task=${encodeURIComponent(failed)}`) };

export const NoTasks: Story = { decorators: at("tab=tasks"), args: { load: reads(proxmoxNodeSample({ tasks: [] })) } };

export const Offline: Story = { args: { load: reads(undefined, { all: "unreachable" }) } };

export const Forbidden: Story = { args: { load: reads(undefined, { all: "forbidden" }) } };

/** The token reads the node, but not its log. */
export const LogForbidden: Story = { decorators: at("tab=log"), args: { load: reads(undefined, { log: "forbidden" }) } };

export const Missing: Story = { args: { load: reads(undefined, { all: "not-found" }) } };

/** After the restart of the node the connection goes through. */
export const ConnectionLost: Story = { args: { lost: "reboot", load: reads(undefined, { all: "unreachable" }) } };

export const Loading: Story = { args: { load: (() => new Promise(() => undefined)) as ReadNode } };
