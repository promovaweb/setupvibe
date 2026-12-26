/** Storybook stories for BackupForm (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster } from "../../../tests/modules/fixtures.ts";
import { BackupForm } from "../../modules/proxmox/BackupForm.tsx";

const steps = [{ id: "proxmox-backup-create", description: "Back up vm 100 (web) to local, mode snapshot" }];
const cluster = proxmoxCluster();

const meta: Meta<typeof BackupForm> = {
  title: "Proxmox/BackupForm",
  component: BackupForm,
  decorators: [withMockService({ edition: "server", operationSteps: steps })],
  args: { connection: "casa", guests: cluster.guests.slice(0, 1), fixed: true, places: cluster, onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof BackupForm>;

export const Default: Story = {};

/** From the page of the servers: the guest is chosen first. */
export const ChooseGuest: Story = { args: { guests: cluster.guests.slice(0, 3), fixed: false } };

/** The guest stays off during the copy. */
export const StopMode: Story = { args: { initial: { mode: "stop", storage: "local" } } };

/** A Proxmox Backup Server compresses by itself. */
export const BackupServer: Story = { args: { initial: { storage: "cofre" } } };

/** The storages were not read: the command picks the only one of the node. */
export const NoPlaces: Story = { args: { places: undefined } };
