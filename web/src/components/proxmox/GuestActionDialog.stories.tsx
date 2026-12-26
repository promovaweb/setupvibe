/** Storybook stories for GuestActionDialog (spec 0090). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { GuestActionDialog } from "../../modules/proxmox/GuestActionDialog.tsx";

const meta: Meta<typeof GuestActionDialog> = {
  title: "Proxmox/GuestActionDialog",
  component: GuestActionDialog,
  decorators: [withMockService({ edition: "server" })],
};

export default meta;
type Story = StoryObj<typeof GuestActionDialog>;

const ask = { connection: "casa", vmid: 100, name: "web", onClose: () => undefined };
const steps = [{ id: "proxmox-guest-shutdown", description: "Shut down vm 100 (web) on node pve1" }];

export const Default: Story = {
  decorators: [withMockService({ edition: "server", operationSteps: steps })],
  args: { ...ask, action: "shutdown" },
};

export const ForceStop: Story = {
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-stop", description: "Stop vm 100 (web) on node pve1" }] })],
  args: { ...ask, action: "stop" },
};

/** The guest is already in the state asked: the plan has no step. */
export const Empty: Story = {
  decorators: [withMockService({ edition: "server", operationSteps: [] })],
  args: { ...ask, action: "start" },
};

export const Error: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "error", operationError: "Permission check failed (/vms/100, VM.PowerMgmt)" })],
  args: { ...ask, action: "shutdown" },
};

/** Confirm to see what Proxmox answered: the UPID, the end of the task and the new state. */
export const Outcome: Story = {
  decorators: [
    withMockService({
      edition: "server",
      operationMode: "running",
      operationSteps: steps,
      operationOutcome: {
        status: "succeeded",
        exit_code: 0,
        result: { ok: true, data: { plan: { status: "running" }, changed: true, upid: "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:qmshutdown:100:root@pam!setupvibe:", exitStatus: "OK", status: "stopped", log: [] } },
      },
    }),
  ],
  args: { ...ask, action: "shutdown" },
};
