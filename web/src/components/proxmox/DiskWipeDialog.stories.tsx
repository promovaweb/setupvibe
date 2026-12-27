/** Storybook stories for DiskWipeDialog (spec 0105). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxDisksAnswer, proxmoxDisksSample } from "../../../tests/modules/fixtures.ts";
import { TypedName } from "../../modules/proxmox/ClusterOperation.tsx";
import { wipeCommand, wipeRequest, type DiskPlan } from "../../modules/proxmox/disks.ts";
import { DiskRefusal, NodeCommand } from "../../modules/proxmox/DiskOperation.tsx";
import { DiskWipeDialog, WipeBody } from "../../modules/proxmox/DiskWipeDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const sample = proxmoxDisksSample({ local: true });
const disk = sample.disks.find((row) => row.path === "/dev/sdf")!;
const worn = sample.disks.find((row) => row.path === "/dev/sdd")!;
const close = () => undefined;
const planOf = (row: typeof disk) => {
  const request = wipeRequest("casa", row);
  return proxmoxDisksAnswer(sample, request.command, request.args, request.options).plan as unknown as DiskPlan;
};

const meta: Meta<typeof DiskWipeDialog> = {
  title: "Proxmox/DiskWipeDialog",
  component: DiskWipeDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", disk, onClose: close },
};

export default meta;
type Story = StoryObj<typeof DiskWipeDialog>;

/** The plan, which waits for the path; this disk reports no serial number. */
export const Default: Story = {
  render: () => (
    <StorageOperationView title="Limpar /dev/sdf" phase="plan" destructive action="Limpar o disco" command={wipeRequest("casa", disk)} gate={{ ready: false, field: <TypedName name={disk.path} value="" onChange={close} /> }} onClose={close}>
      <WipeBody plan={planOf(disk)} />
    </StorageOperationView>
  ),
};

/** With an API token, the line to run on the node takes the place of the button. */
export const ByToken: Story = {
  render: () => (
    <StorageOperationView title="Limpar /dev/sdd" phase="guide" destructive command={wipeRequest("casa", worn)} onClose={close}>
      <WipeBody plan={planOf(worn)} />
      <NodeCommand node="pve1" command={wipeCommand(worn)} />
    </StorageOperationView>
  ),
};

/** Another disk took the path after a restart. */
export const RefusedChanged: Story = {
  render: () => (
    <StorageOperationView title="Limpar /dev/sdd" phase="refused" destructive command={wipeRequest("casa", worn)} onClose={close}>
      <DiskRefusal message="/dev/sdd is not the disk of the plan: expected the serial number S6PTNM0R700001, and found ZGY0AAAA. Nothing was sent: see the disks again." />
    </StorageOperationView>
  ),
};

export const Running: Story = { render: () => <StorageOperationView title="Limpar /dev/sdf" phase="working" destructive command={wipeRequest("casa", disk)} seconds={12} onClose={close} /> };
