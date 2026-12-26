/** Storybook stories for SnapshotSection (spec 0091). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { ApiError } from "../../lib/api.ts";
import { proxmoxSnapshots } from "../../../tests/modules/fixtures.ts";
import { SnapshotSection } from "../../modules/proxmox/SnapshotSection.tsx";

const meta: Meta<typeof SnapshotSection> = {
  title: "Proxmox/SnapshotSection",
  component: SnapshotSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", guest: { vmid: 100, name: "web", type: "vm", status: "running", template: false }, onChanged: () => undefined },
};

export default meta;
type Story = StoryObj<typeof SnapshotSection>;

export const Default: Story = { args: { load: async () => proxmoxSnapshots() } };

export const Empty: Story = { args: { load: async () => proxmoxSnapshots({ snapshots: [] }) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
    },
  },
};
