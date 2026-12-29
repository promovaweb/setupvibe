/** Storybook stories for BackupDetailPage (spec 0092, spec 0111). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { inProxmox } from "../../../../.storybook/proxmox-service.tsx";
import { proxmoxBackups } from "../../../tests/modules/fixtures.ts";
import { backupDetailHref } from "../../modules/proxmox/routes.ts";
import { BackupDetailPage } from "../../modules/proxmox/BackupDetailPage.tsx";

const meta: Meta<typeof BackupDetailPage> = {
  title: "Proxmox/BackupDetail",
  component: BackupDetailPage,
  decorators: inProxmox({ route: "/proxmox/:connection/backups/:node/:volid", at: backupDetailHref("casa", proxmoxBackups().backups[0]!.node, proxmoxBackups().backups[0]!.volid) }),
};

export default meta;
type Story = StoryObj<typeof BackupDetailPage>;

export const Default: Story = {};

/** The item is gone: the page says so and leads to the list. */
export const Missing: Story = { decorators: inProxmox({ route: "/proxmox/:connection/backups/:node/:volid", at: backupDetailHref("casa", "pve1", "local:backup/antigo.vma.zst") }) };
