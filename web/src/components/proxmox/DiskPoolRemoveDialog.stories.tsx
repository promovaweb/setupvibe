/** Storybook stories for DiskPoolRemoveDialog (spec 0105). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxDisksAnswer, proxmoxDisksSample } from "../../../tests/modules/fixtures.ts";
import { TypedName } from "../../modules/proxmox/ClusterOperation.tsx";
import { poolRemoveRequest, type Cleanup, type DiskPlan } from "../../modules/proxmox/disks.ts";
import { DiskRefusal } from "../../modules/proxmox/DiskOperation.tsx";
import { DiskPoolRemoveDialog, PoolRemovalBody } from "../../modules/proxmox/DiskPoolRemoveDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxDisksSample();
const poolOf = (name: string) => sample.pools.find((pool) => pool.name === name)!;
const close = () => undefined;
const answer = (name: string, cleanup: Cleanup) => {
  const request = poolRemoveRequest("casa", poolOf(name), cleanup);
  return { request, ...proxmoxDisksAnswer(sample, request.command, request.args, request.options) };
};

const meta: Meta<typeof DiskPoolRemoveDialog> = {
  title: "Proxmox/DiskPoolRemoveDialog",
  component: DiskPoolRemoveDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", pool: poolOf("dados"), onClose: close },
};

export default meta;
type Story = StoryObj<typeof DiskPoolRemoveDialog>;

/** What else goes with the pool. */
export const Default: Story = {};

/** The data of a directory stay on the disk, unless the person says so. */
export const Directory: Story = { args: { pool: poolOf("copias") } };

export const Plan: Story = {
  render: () => {
    const { request, plan } = answer("dados", { config: false, disks: true });
    return (
      <StorageOperationView title="Remover o pool dados" phase="plan" destructive command={request} gate={{ ready: false, field: <TypedName name="dados" value="" onChange={close} /> }} onClose={close}>
        <PoolRemovalBody plan={plan as unknown as DiskPlan} />
      </StorageOperationView>
    );
  },
};

/** Machines have disks in it: there is no way on. */
export const WithMachines: Story = {
  render: () => {
    const { request, refused } = answer("tank", { config: true, disks: false });
    return (
      <StorageOperationView title="Remover o pool tank" phase="refused" destructive command={request} onClose={close}>
        <DiskRefusal message={refused} />
      </StorageOperationView>
    );
  },
};
