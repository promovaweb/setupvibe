/** Storybook stories for GuestDetailPage (specs 0090 to 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ApiError } from "../../lib/api.ts";
import { proxmox, proxmoxBackups, proxmoxCluster, proxmoxGuest, proxmoxSnapshots } from "../../../tests/modules/fixtures.ts";
import { GuestDetailPage } from "../../modules/proxmox/GuestDetailPage.tsx";

const meta: Meta<typeof GuestDetailPage> = {
  title: "Proxmox/GuestDetailPage",
  component: GuestDetailPage,
  decorators: [
    // The shell gives the space between the panels of a page.
    (Story) => (
      <div className="flex flex-col gap-gutter">
        <Story />
      </div>
    ),
    withMockService({ edition: "server" }),
  ],
  args: { connection: "casa", vmid: "100", loadSnapshots: async () => proxmoxSnapshots(), loadBackups: async (_connection, vmid) => proxmoxBackups({ backups: proxmoxBackups().backups.filter((backup) => backup.vmid === vmid) }), loadPlaces: async () => proxmox(proxmoxCluster()) },
};

export default meta;
type Story = StoryObj<typeof GuestDetailPage>;

export const Default: Story = {
  args: { load: async () => proxmoxGuest() },
};

/** Stopped: Remover is released, and there is no snapshot and no backup yet; the other node is offline, so there is nowhere to migrate. */
export const Empty: Story = {
  args: { loadSnapshots: async () => proxmoxSnapshots({ snapshots: [] }), loadBackups: async () => proxmoxBackups({ backups: [] }), loadPlaces: async () => proxmox(), load: async () => proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, disks: [], networks: [], description: null, tags: [] }) },
};

export const Template: Story = {
  args: { loadSnapshots: async () => proxmoxSnapshots({ snapshots: [] }), load: async () => proxmoxGuest({ vmid: 9000, name: "debian-13-modelo", template: true, status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null }) },
};

export const Loading: Story = {
  args: { load: () => new Promise<never>(() => undefined) },
};

export const Error: Story = {
  args: {
    load: async () => {
      throw new ApiError(503, "unavailable", "story", undefined, undefined, { kind: "unreachable" });
    },
  },
};

export const Missing: Story = {
  args: {
    load: async () => {
      throw new ApiError(404, "not_found", "story");
    },
  },
};
