/** Storybook stories for BackupList (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBackups, proxmoxConnection } from "../../../tests/modules/fixtures.ts";
import { Panel } from "../ui/misc.tsx";
import { backupDetailHref } from "../../modules/proxmox/routes.ts";
import { BackupList } from "../../modules/proxmox/BackupList.tsx";

const meta: Meta<typeof BackupList> = {
  title: "Proxmox/BackupList",
  component: BackupList,
  decorators: [
    (Story) => (
      <Panel className="h-auto">
        <Story />
      </Panel>
    ),
    withMockService({ edition: "server" }),
  ],
  args: { connection: "casa", name: "casa", backups: proxmoxBackups().backups, guests: proxmoxConnection().guests, href: (backup) => backupDetailHref("casa", backup.node, backup.volid), onRestore: () => undefined, onRemove: () => undefined, onCreate: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupList>;

/** The newest one is protected: its Apagar is disabled. */
export const Default: Story = {};

export const Empty: Story = { args: { backups: [] } };

/** Volumes with no short name, and a file that does not tell its guest. */
export const LongIds: Story = {
  args: {
    backups: [
      { ...proxmoxBackups().backups[0]!, storage: "backups-do-escritorio-central", volid: "backups-do-escritorio-central:backup/vzdump-qemu-100-2026_12_20-03_00_00-antes-da-migracao-do-cluster.vma.zst" },
      { ...proxmoxBackups().backups[1]!, vmid: null, type: null, createdAt: null, size: null, volid: "local:backup/copia-antiga.bin" },
    ],
  },
};
