/** Storybook stories for JobRemoveDialog (spec 0093). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxJob, proxmoxJobs } from "../../../tests/modules/fixtures.ts";
import { JobRemoveDialog } from "../../modules/proxmox/JobRemoveDialog.tsx";

const meta: Meta<typeof JobRemoveDialog> = {
  title: "Proxmox/JobRemoveDialog",
  component: JobRemoveDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "backup-job", description: "Remove the backup job backup-1a2b3c4d-5e6f" }] })],
  args: { connection: "casa", job: proxmoxJobs().jobs[0]!, onClose: () => undefined, load: async () => proxmoxJob() },
};

export default meta;
type Story = StoryObj<typeof JobRemoveDialog>;

export const Default: Story = {};

/** The machines could not be read: the loss is told without their names. */
export const NoNames: Story = {
  args: {
    load: async () => {
      throw new globalThis.Error("story");
    },
  },
};

export const Error: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "error", operationError: "Permission check failed (/, Sys.Modify)" })],
};
