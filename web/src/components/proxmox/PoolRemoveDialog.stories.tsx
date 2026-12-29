/** Storybook stories for PoolRemoveDialog (spec 0108). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { poolRemoveRequest } from "../../modules/proxmox/groups.ts";
import { GroupTyped } from "../../modules/proxmox/GroupParts.tsx";
import { PoolRemoveDialog } from "../../modules/proxmox/PoolRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const close = () => undefined;

const meta: Meta<typeof PoolRemoveDialog> = {
  title: "Proxmox/PoolRemoveDialog",
  component: PoolRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", poolid: "vazio", onClose: close },
};

export default meta;
type Story = StoryObj<typeof PoolRemoveDialog>;

/** An empty pool: the button waits for its name. */
export const Default: Story = {
  render: () => (
    <StorageOperationView title="Remover o pool vazio" phase="plan" destructive command={poolRemoveRequest("casa", "vazio")} gate={{ ready: false, field: <GroupTyped label="Digite vazio para confirmar" value="" onChange={close} /> }} onClose={close}>
      <p>O pool vazio deixa de existir. As máquinas e os armazenamentos não mudam.</p>
    </StorageOperationView>
  ),
};

/** A pool with members is refused, with the members. */
export const WithMembers: Story = {
  render: () => (
    <StorageOperationView title="Remover o pool producao" phase="refused" destructive command={poolRemoveRequest("casa", "producao")} onClose={close}>
      <p>O pool producao tem membros. Tire as máquinas e os armazenamentos antes de remover.</p>
      <ul aria-label="Membros do pool" className="flex flex-wrap gap-1.5">
        {["vm:100", "lxc:101", "storage:local-lvm"].map((member) => (
          <li key={member} className="num rounded-sm border border-rule bg-raised px-1.5 py-0.5 text-sm">
            {member}
          </li>
        ))}
      </ul>
    </StorageOperationView>
  ),
};
