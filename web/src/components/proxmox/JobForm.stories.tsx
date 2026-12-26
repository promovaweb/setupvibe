/** Storybook stories for JobForm (spec 0093). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxConnection, proxmoxJobs } from "../../../tests/modules/fixtures.ts";
import { JobForm } from "../../modules/proxmox/JobForm.tsx";

const steps = [{ id: "backup-job", description: "Create a backup job of 100,101 to local, mon..fri 02:00" }];
const [on, off] = proxmoxJobs().jobs;

const meta: Meta<typeof JobForm> = {
  title: "Proxmox/JobForm",
  component: JobForm,
  decorators: [withMockService({ edition: "server", operationSteps: steps })],
  args: { connection: "casa", places: proxmoxCluster(), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof JobForm>;

export const Default: Story = {};

/** From the notice of the machines without a backup. */
export const Chosen: Story = { args: { places: proxmoxConnection(), initial: { vmids: [102, 103] } } };

/** With the present values: the button waits for a change. */
export const Edit: Story = { args: { job: on! } };

/** Every guest but one, with the machines off during the copy. */
export const EditAll: Story = { args: { job: off! } };

/** A Proxmox Backup Server compresses by itself. */
export const BackupServer: Story = { args: { initial: { storage: "cofre", schedule: "02:00", pick: "pool", pool: "producao", retention: "all" } } };

/** No active storage takes backups. */
export const NoStorage: Story = { args: { places: { ...proxmoxConnection(), storage: [] } } };
