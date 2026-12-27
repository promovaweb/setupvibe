/** Storybook stories for DiskPoolDialog (spec 0105). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxDisksAnswer, proxmoxDisksEmpty, proxmoxDisksSample, pvePhysicalDisk } from "../../../tests/modules/fixtures.ts";
import { newPool, poolCreateRequest, shownCommand, type DiskPlan, type PoolValues } from "../../modules/proxmox/disks.ts";
import { DiskPoolDialog, PoolCreationBody } from "../../modules/proxmox/DiskPoolDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxDisksSample();
const close = () => undefined;
const four = proxmoxDisksEmpty({ disks: ["g", "h", "i", "j"].map((letter) => pvePhysicalDisk(`/dev/sd${letter}`)) }).disks;

const meta: Meta<typeof DiskPoolDialog> = {
  title: "Proxmox/DiskPoolDialog",
  component: DiskPoolDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), disks: sample.disks, pools: sample.pools, onClose: close },
};

export default meta;
type Story = StoryObj<typeof DiskPoolDialog>;

/** The kinds, and the disks without use. */
export const Default: Story = {};

export const Directory: Story = { args: { initial: { kind: "directory", name: "arquivos", devices: ["/dev/sdd"] } } };

/** The usable size follows the disks and the level. */
export const Zfs: Story = { args: { initial: { kind: "zfs", name: "rapido", devices: ["/dev/sdd", "/dev/sde"], raid: "mirror" } } };

/** Too few disks for the level. */
export const ZfsTooFew: Story = { args: { initial: { kind: "zfs", name: "rapido", devices: ["/dev/sdd"], raid: "raidz" } } };

/** The pairs follow the order in which the disks were chosen. */
export const ZfsPairs: Story = { args: { disks: four, initial: { kind: "zfs", name: "rapido", devices: four.map((disk) => disk.path), raid: "raid10", compression: "zstd" } } };

export const NameInUse: Story = { args: { initial: { name: "dados", devices: ["/dev/sdd"] } } };

/** What the pool will be, with each disk by its serial number. */
export const Plan: Story = {
  render: () => {
    const values: PoolValues = { ...newPool("pve1"), kind: "zfs", name: "rapido", devices: ["/dev/sde", "/dev/sdd"] };
    const request = poolCreateRequest("casa", values, values.devices.map((path) => sample.disks.find((disk) => disk.node === "pve1" && disk.path === path)!));
    return (
      <StorageOperationView title="Criar o pool rapido" phase="plan" command={shownCommand(request)} onClose={close}>
        <PoolCreationBody plan={proxmoxDisksAnswer(sample, request.command, request.args, request.options).plan as unknown as DiskPlan} />
      </StorageOperationView>
    );
  },
};

export const NoFreeDisk: Story = { args: { disks: sample.disks.filter((disk) => !disk.unused) } };
