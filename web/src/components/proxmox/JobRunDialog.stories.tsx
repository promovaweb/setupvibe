/** Storybook stories for JobRunDialog (spec 0096), one per state of the operation. The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxJobRun, proxmoxJobRuns } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { ProxmoxJobNodeResult, ProxmoxJobRunPlan } from "../../lib/types.ts";
import type { OperationState } from "../operation/useOperation.ts";
import { JobRunView } from "../../modules/proxmox/JobRunDialog.tsx";

const noop = () => undefined;
const at = (phase: OperationState["phase"], plan: ProxmoxJobRunPlan | null = proxmoxJobRun(), extra: Partial<OperationState> = {}): OperationState => ({
  phase,
  planned: plan ? { id: "op-story", status: "planned", plan: { preview: true, data: { plan } } } : undefined,
  view: undefined,
  events: [],
  seconds: 0,
  busyWith: undefined,
  error: undefined,
  asksSudo: false,
  sudoIssue: undefined,
  sudoAgain: false,
  confirm: noop,
  watch: noop,
  retry: noop,
  ...extra,
});
const ended = (runs: ProxmoxJobNodeResult[]): OperationState =>
  at("done", proxmoxJobRun(), { view: { id: "op-story", status: runs.every((run) => run.ok) ? "succeeded" : "failed", exit_code: runs.every((run) => run.ok) ? 0 : 5, result: { ok: runs.every((run) => run.ok), data: { runs } } } });

const meta: Meta<typeof JobRunView> = {
  title: "Proxmox/JobRunDialog",
  component: JobRunView,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", job: { id: "backup-1a2b3c4d-5e6f" }, guests: proxmoxCluster().guests, onClose: noop, op: at("plan") },
};

export default meta;
type Story = StoryObj<typeof JobRunView>;

/** The plan, by node. */
export const Default: Story = {};

/** A job that is off, with a node offline and a machine that no longer exists. */
export const Off: Story = {
  args: { op: at("plan", proxmoxJobRun({ job: { enabled: false }, mode: "stop", warning: "The job is off; running it now does not turn it on. Node pve2 is offline: 200 stay out. No longer exist: 777. Each guest stays off while its backup is copied." })) },
};

export const Loading: Story = { args: { op: at("planning", null) } };

export const Refused: Story = {
  args: { op: at("refused", null, { planned: { id: "op-story", status: "failed", plan: null, result: { ok: false, error: { code: 4, message: "The backup job backup-1a2b3c4d-5e6f covers no VM or container that exists." } } } }) },
};

/** Another run is going on in the service. */
export const Busy: Story = { args: { op: at("busy", null) } };

/** The first node ended and the second one is being copied. */
export const Running: Story = {
  args: { op: at("running", proxmoxJobRun(), { seconds: 84, view: { id: "op-story", status: "running" }, events: [{ message: "Task UPID:pve1:0009:vzdump::root@pam:" }, { message: "Task UPID:pve3:000A:vzdump::root@pam:" }] }) },
};

export const Done: Story = { args: { op: ended(proxmoxJobRuns().map((run) => ({ ...run, ok: true, message: "OK" }))) } };

/** One node failed: its line has the message and the other one stays. */
export const PartialFailure: Story = { args: { op: ended(proxmoxJobRuns()) } };

export const Error: Story = { args: { op: at("error", null, { error: new ApiError(0, "network", "") }) } };
