/** Storybook stories for GuestDetailPage (spec 0090). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ApiError } from "../../lib/api.ts";
import { proxmoxGuest } from "../../../tests/modules/fixtures.ts";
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
  args: { connection: "casa", vmid: "100" },
};

export default meta;
type Story = StoryObj<typeof GuestDetailPage>;

export const Default: Story = {
  args: { load: async () => proxmoxGuest() },
};

export const Empty: Story = {
  args: { load: async () => proxmoxGuest({ status: "stopped", cpu: null, memUsedBytes: null, uptimeSeconds: null, disks: [], networks: [], description: null, tags: [] }) },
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
