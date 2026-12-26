/** Storybook stories for JobDetail (spec 0093). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxConnection, proxmoxJob, proxmoxJobs } from "../../../tests/modules/fixtures.ts";
import { JobDetail } from "../../modules/proxmox/JobList.tsx";

const [on, off] = proxmoxJobs().jobs;

const meta: Meta<typeof JobDetail> = {
  title: "Proxmox/JobDetail",
  component: JobDetail,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", job: on!, guests: proxmoxConnection().guests, closeHref: "?", onRun: () => undefined, onEdit: () => undefined, onRemove: () => undefined, load: async () => proxmoxJob() },
};

export default meta;
type Story = StoryObj<typeof JobDetail>;

export const Default: Story = {};

/** Off, of every guest but one. */
export const Off: Story = { args: { job: off!, load: async () => proxmoxJob(off!) } };

/** It names a guest that no longer exists. */
export const MissingGuest: Story = { args: { load: async () => proxmoxJob({ ...on!, selection: { kind: "vmid", vmids: [100, 555] } }) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new globalThis.Error("story");
    },
  },
};
