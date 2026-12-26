/** Storybook stories for BackupDetail (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBackups, proxmoxConnection } from "../../../tests/modules/fixtures.ts";
import { BackupDetail } from "../../modules/proxmox/BackupList.tsx";

const [locked, , free] = proxmoxBackups().backups;

const meta: Meta<typeof BackupDetail> = {
  title: "Proxmox/BackupDetail",
  component: BackupDetail,
  decorators: [withMockService({ edition: "server" })],
  args: { backup: free!, guests: proxmoxConnection().guests, closeHref: "/proxmox", onEdit: () => undefined, onRestore: () => undefined, onRemove: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupDetail>;

export const Default: Story = {};

export const Protected: Story = { args: { backup: locked! } };

/** Proxmox does not tell the type: the restore is refused with the reason. */
export const UnknownType: Story = { args: { backup: { ...free!, vmid: null, type: null } } };
