/** Storybook stories for BackupRemoveDialog (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBackups } from "../../../tests/modules/fixtures.ts";
import { BackupRemoveDialog } from "../../modules/proxmox/BackupRemoveDialog.tsx";

const meta: Meta<typeof BackupRemoveDialog> = {
  title: "Proxmox/BackupRemoveDialog",
  component: BackupRemoveDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-backup-remove", description: "Remove the backup of vm 100" }] })],
  args: { connection: "casa", backup: proxmoxBackups().backups[2]!, name: "web", onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupRemoveDialog>;

export const Default: Story = {};

export const Error: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "error", operationError: "Permission check failed (/storage/local, Datastore.Allocate)" })],
};
