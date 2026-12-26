/** Storybook stories for SnapshotActionDialog (spec 0091). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import type { OperationView } from "../../lib/types.ts";
import { SnapshotActionDialog } from "../../modules/proxmox/SnapshotActionDialog.tsx";

const steps = [{ id: "proxmox-snapshot-rollback", description: "Roll back to snapshot limpo of vm 100 (web)" }];
const planned = (warning: string) => async () => ({ id: "plan-0", status: "planned", plan: { preview: true, data: { dryRun: true, plan: { warning }, steps } } }) as unknown as OperationView;

const meta: Meta<typeof SnapshotActionDialog> = {
  title: "Proxmox/SnapshotActionDialog",
  component: SnapshotActionDialog,
  decorators: [withMockService({ edition: "server", operationSteps: steps })],
  args: { connection: "casa", vmid: 100, name: "web", snapshot: "limpo", readPlan: planned('Everything that changed after "limpo" will be lost.'), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof SnapshotActionDialog>;

export const Default: Story = {};

export const Error: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "error", operationError: "Permission check failed (/vms/100, VM.Snapshot.Rollback)" })],
};

/** Confirm to follow the task while Proxmox works. */
export const Running: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "running", operationSteps: steps })],
};

/** Confirm to see the outcome: the UPID, the end of the task and the state. */
export const Outcome: Story = {
  decorators: [
    withMockService({
      edition: "server",
      operationMode: "running",
      operationSteps: steps,
      operationOutcome: {
        status: "succeeded",
        exit_code: 0,
        result: { ok: true, data: { plan: { status: "running" }, changed: true, upid: "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:qmrollback:100:root@pam!setupvibe:", exitStatus: "OK", status: "stopped" } },
      },
    }),
  ],
};
