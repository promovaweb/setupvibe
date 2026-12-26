/** Storybook stories for BackupEditDialog (spec 0093). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBackups } from "../../../tests/modules/fixtures.ts";
import { BackupEditDialog } from "../../modules/proxmox/BackupEditDialog.tsx";

const [guarded, , plain] = proxmoxBackups().backups;

const meta: Meta<typeof BackupEditDialog> = {
  title: "Proxmox/BackupEditDialog",
  component: BackupEditDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-backup-update", description: "Update the backup of vm 100 (web)" }] })],
  args: { connection: "casa", backup: guarded!, name: "web", onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupEditDialog>;

export const Default: Story = {};

/** Without notes and without protection. */
export const Plain: Story = { args: { backup: plain! } };

/** The protection is being taken off. */
export const Unprotect: Story = { args: { initial: { protected: false } } };

/** Notes of several lines, written in Proxmox. */
export const SeveralLines: Story = { args: { backup: { ...guarded!, notes: "Antes de atualizar o PHP\nPedido do suporte" } } };
