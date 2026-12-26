/** Storybook stories for JobSection (spec 0093). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxJob, proxmoxJobs, proxmoxUncovered } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import type { LoadJobs } from "../../modules/proxmox/JobSection.tsx";
import { JobSection } from "../../modules/proxmox/JobSection.tsx";

const reads: LoadJobs = {
  jobs: async () => proxmoxJobs(),
  job: async (_connection, id) => proxmoxJob(proxmoxJobs().jobs.find((job) => job.id === id)),
  uncovered: async () => proxmoxUncovered({ guests: [] }),
};

const meta: Meta<typeof JobSection> = {
  title: "Proxmox/JobSection",
  component: JobSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined, load: reads },
};

export default meta;
type Story = StoryObj<typeof JobSection>;

/** Every machine is in a job: no notice. */
export const Default: Story = {};

/** Two machines are in no job. */
export const Uncovered: Story = { args: { load: { ...reads, uncovered: async () => proxmoxUncovered() } } };

export const Empty: Story = { args: { load: { ...reads, jobs: async () => proxmoxJobs({ jobs: [] }), uncovered: async () => proxmoxUncovered() } } };

/** The jobs were read and the check of the machines was not. */
export const UncoveredFailed: Story = {
  args: {
    load: {
      ...reads,
      uncovered: async () => {
        throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
      },
    },
  },
};

export const Loading: Story = { args: { load: { ...reads, jobs: () => new Promise<never>(() => undefined) } } };

export const Error: Story = {
  args: {
    load: {
      ...reads,
      jobs: async () => {
        throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
      },
    },
  },
};
