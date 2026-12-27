/** Storybook stories for StorageDialog (spec 0100). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxStorageCreated, proxmoxStorages } from "../../../tests/modules/fixtures.ts";
import { StorageDialog } from "../../modules/proxmox/StorageDialog.tsx";

const row = (name: string) => proxmoxStorages().storages.find((entry) => entry.name === name)!;

const meta: Meta<typeof StorageDialog> = {
  title: "Proxmox/StorageDialog",
  component: StorageDialog,
  decorators: [withMockService({ edition: "server" })],
  args: {
    connection: "casa",
    nodes: ["pve1", "pve2", "pve3"],
    taken: proxmoxStorages().storages.map((entry) => entry.name),
    onClose: () => undefined,
    calls: { create: async (_connection, body) => proxmoxStorageCreated(body), secret: async (connection, storage) => ({ connection, storage, changed: true }) },
  },
};

export default meta;
type Story = StoryObj<typeof StorageDialog>;

/** The seven types, with a folder chosen. */
export const Default: Story = {};

export const CreateNfs: Story = { args: { initial: { type: "nfs", name: "nas2", fields: { server: "192.0.2.5", export: "/volume1/iso" }, contents: ["iso", "backup"] } } };

/** The password is asked, and never comes filled in. */
export const CreatePbs: Story = { args: { initial: { type: "pbs", name: "cofre2", fields: { server: "192.0.2.9", datastore: "casa", username: "backup@pbs" }, contents: ["backup"] } } };

export const Edit: Story = { args: { row: row("nas") } };

/** With a new password, which goes by its own route. */
export const EditPbs: Story = { args: { row: row("cofre") } };

/** The one of the system stays on, on every node. */
export const EditSystem: Story = { args: { row: row("local") } };
