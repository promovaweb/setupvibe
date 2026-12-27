/** Storybook stories for StorageRemoveDialog (spec 0100). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxStorage, proxmoxStorages } from "../../../tests/modules/fixtures.ts";
import { storageRemoveRequest } from "../../modules/proxmox/storage.ts";
import { RemovalBody, RemovalRefusal, StorageRemoveDialog } from "../../modules/proxmox/StorageRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const row = (name: string) => proxmoxStorages().storages.find((entry) => entry.name === name)!;
const close = () => undefined;

const meta: Meta<typeof StorageRemoveDialog> = {
  title: "Proxmox/StorageRemoveDialog",
  component: StorageRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", row: row("nas"), onClose: close },
};

export default meta;
type Story = StoryObj<typeof StorageRemoveDialog>;

/** What stops showing, and the backup job left without a destination. */
export const Default: Story = {
  render: () => (
    <StorageOperationView title="Remover nas" phase="plan" destructive command={storageRemoveRequest("casa", "nas")} onClose={close}>
      <RemovalBody row={row("nas")} storage={proxmoxStorage(row("nas")).storage} />
    </StorageOperationView>
  ),
};

/** Disks of machines keep it from being removed. */
export const Refused: Story = {
  render: () => (
    <StorageOperationView title="Remover local-lvm" phase="refused" destructive command={storageRemoveRequest("casa", "local-lvm")} onClose={close}>
      <RemovalRefusal name="local-lvm" message="local-lvm is not removed: these machines have disks in it: vm 100 (web), lxc 101 (banco). Move or remove their disks first." />
    </StorageOperationView>
  ),
};
