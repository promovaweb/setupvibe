/** Storybook stories for BackupRestoreDialog (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBackups, proxmoxConnection } from "../../../tests/modules/fixtures.ts";
import type { OperationView } from "../../lib/types.ts";
import { BackupRestoreDialog } from "../../modules/proxmox/BackupRestoreDialog.tsx";

const planned = (plan: Record<string, unknown>) => async () => ({ id: "plan-0", status: "planned", plan: { preview: true, data: { dryRun: true, plan, steps: [] } } }) as unknown as OperationView;
const never = () => new Promise<never>(() => undefined);
const refuse = async (): Promise<never> => {
  throw new globalThis.Error("story");
};
const [, container, vm] = proxmoxBackups().backups;

const meta: Meta<typeof BackupRestoreDialog> = {
  title: "Proxmox/BackupRestoreDialog",
  component: BackupRestoreDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-backup-restore", description: "Restore the backup to the new vm 104" }] })],
  args: { connection: "casa", backup: vm!, places: proxmoxConnection(), readPlan: planned({ vmid: 104, unique: true }), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupRestoreDialog>;

export const Default: Story = {};

/** A container names the storage of its disks. */
export const Container: Story = { args: { backup: container! } };

export const Replace: Story = { args: { initial: { force: true, vmid: "102" } } };

export const Loading: Story = { args: { readPlan: never } };

/** The next free id could not be read: the person types one. */
export const Error: Story = { args: { readPlan: refuse } };
