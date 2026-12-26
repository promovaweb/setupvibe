/** Storybook stories for BackupSection (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBackups, proxmoxCluster, proxmoxConnection } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { BackupSection } from "../../modules/proxmox/BackupSection.tsx";

const meta: Meta<typeof BackupSection> = {
  title: "Proxmox/BackupSection",
  component: BackupSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupSection>;

/** All the backups of a server. */
export const Default: Story = { args: { load: async () => proxmoxBackups() } };

/** Only the ones of a guest, on its page. */
export const OfGuest: Story = { args: { guest: proxmoxConnection().guests[0]!, load: async () => proxmoxBackups({ backups: proxmoxBackups().backups.filter((backup) => backup.vmid === 100) }) } };

export const Empty: Story = { args: { load: async () => proxmoxBackups({ backups: [] }) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
    },
  },
};
