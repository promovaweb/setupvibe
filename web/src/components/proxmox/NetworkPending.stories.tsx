/** Storybook stories for NetworkPending and the dialog of its plan (spec 0099), one per state. The components live in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxNetwork, proxmoxNetworkPlans, PVE_DIGEST } from "../../../tests/modules/fixtures.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { NetworkOperationView } from "../../modules/proxmox/NetworkOperation.tsx";
import { NetworkPending, pendingAsk } from "../../modules/proxmox/NetworkPending.tsx";
import type { OperationState } from "../operation/useOperation.ts";

const noop = () => undefined;
const state = proxmoxNetwork().nodes[0]!;
const at = (phase: OperationState["phase"], extra: Partial<OperationState> = {}, plan: Record<string, unknown> = {}): OperationState => ({
  phase,
  planned: { id: "op-story", status: "planned", plan: { preview: true, data: { plan: { ...proxmoxNetworkPlans()["proxmox network apply"], ...plan } } } },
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
const failed = (message: string) => at("done", { view: { id: "op-story", status: "failed", exit_code: 2, result: { ok: false, error: { code: 2, message } } } });

function Applying({ op }: { op: OperationState }) {
  const { t } = useI18n();
  return <NetworkOperationView ask={pendingAsk("apply", "casa", state, t)} op={op} expect={PVE_DIGEST} onAllow={noop} onAgain={noop} onClose={noop} />;
}

const meta: Meta<typeof NetworkPending> = {
  title: "Proxmox/NetworkPending",
  component: NetworkPending,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", state, onChanged: noop },
};

export default meta;
type Story = StoryObj<typeof NetworkPending>;

/** The difference, with Apply and Discard. */
export const Default: Story = {};

export const Unknown: Story = { args: { state: { ...state, pending: null, pendingKnown: false } } };

export const NoPending: Story = { args: { state: { ...state, pending: null } } };

export const Plan: Story = { render: () => <Applying op={at("plan")} /> };

/** The changes touch the interface the node is reached by. */
export const PlanManagement: Story = { render: () => <Applying op={at("plan", {}, { touchesManagement: true })} /> };

export const ApplyRunning: Story = { render: () => <Applying op={at("running", { seconds: 6, view: { id: "op-story", status: "running" }, events: [{ message: "Task UPID:pve1:0001:srvreload::root@pam:" }] })} /> };

export const Applied: Story = {
  render: () => <Applying op={at("done", { view: { id: "op-story", status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, upid: "UPID:pve1:0001:srvreload::root@pam:", exitStatus: "OK", network: { node: "pve1", pending: null, pendingKnown: true, management: ["vmbr0"] } } } } })} />,
};

export const TaskFailed: Story = { render: () => <Applying op={failed("The task ended with: ifreload failed")} /> };

/** Another change came after the plan: nothing was sent. */
export const ChangedSincePlan: Story = { render: () => <Applying op={failed("The pending changes of node pve1 changed since the plan, so nothing was sent.")} /> };
