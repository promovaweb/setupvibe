/** Storybook stories for GuestConfigDialog (spec 0094). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxGuest, proxmoxSettings } from "../../../tests/modules/fixtures.ts";
import type { OperationView, ProxmoxGuestSettings } from "../../lib/types.ts";
import { GuestConfigDialog } from "../../modules/proxmox/GuestConfigDialog.tsx";

const planned = (config: ProxmoxGuestSettings) => async () => ({ id: "plan-0", status: "planned", plan: { preview: true, data: { dryRun: true, plan: { config }, steps: [] } } }) as unknown as OperationView;

const meta: Meta<typeof GuestConfigDialog> = {
  title: "Proxmox/GuestConfigDialog",
  component: GuestConfigDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-set", description: "Update vm 100 (web)" }] })],
  args: { connection: "casa", guest: proxmoxGuest().guest, readPlan: planned(proxmoxSettings()), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof GuestConfigDialog>;

/** A VM that is on: the button waits for a change. */
export const Default: Story = {};

/** A container that is off, with swap and without a limit of cores. */
export const Container: Story = {
  args: { guest: proxmoxGuest({ vmid: 101, name: "banco", type: "lxc", status: "stopped" }).guest, readPlan: planned(proxmoxSettings({ name: "banco", cores: null, memoryMiB: 2048, swapMiB: 512, description: null, onBoot: false })) },
};

/** Two sockets: the cores are the ones of each. */
export const Sockets: Story = { args: { readPlan: planned(proxmoxSettings({ cores: 2 })) } };

export const Loading: Story = { args: { readPlan: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: { readPlan: async () => ({ id: "plan-0", status: "failed", plan: null, result: { ok: false, error: { code: 1, message: "Permission check failed (/vms/100, VM.Audit)" } } }) as unknown as OperationView },
};
