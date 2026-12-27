/** Storybook stories for DiskInitDialog (spec 0105). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxDisksAnswer, proxmoxDisksEmpty, proxmoxDisksSample, pvePhysicalDisk, type ProxmoxDisksSample } from "../../../tests/modules/fixtures.ts";
import { initRequest, type DiskPlan } from "../../modules/proxmox/disks.ts";
import { DiskInitDialog, InitBody } from "../../modules/proxmox/DiskInitDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxDisksSample();
const disk = sample.disks.find((row) => row.path === "/dev/sdd")!;
const close = () => undefined;
const view = (from: ProxmoxDisksSample, path: string) => {
  const request = initRequest("casa", from.disks.find((row) => row.path === path)!);
  return (
    <StorageOperationView title={`Inicializar ${path}`} phase="plan" command={request} onClose={close}>
      <InitBody plan={proxmoxDisksAnswer(from, request.command, request.args, request.options).plan as unknown as DiskPlan} />
    </StorageOperationView>
  );
};

const meta: Meta<typeof DiskInitDialog> = {
  title: "Proxmox/DiskInitDialog",
  component: DiskInitDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", disk, onClose: close },
};

export default meta;
type Story = StoryObj<typeof DiskInitDialog>;

/** The plan, with the whole identity of the disk. */
export const Default: Story = { render: () => view(sample, "/dev/sdd") };

/** Nothing can check that the disk is still the same one. */
export const WithoutSerial: Story = { render: () => view(proxmoxDisksEmpty({ disks: [pvePhysicalDisk("/dev/sdg", { serial: null })] }), "/dev/sdg") };

export const Done: Story = { render: () => <StorageOperationView title="Inicializar /dev/sdd" phase="done" command={initRequest("casa", disk)} done="/dev/sdd foi inicializado." onClose={close} /> };
