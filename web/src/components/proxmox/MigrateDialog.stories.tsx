/** Storybook stories for MigrateDialog (spec 0092). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster } from "../../../tests/modules/fixtures.ts";
import type { OperationView } from "../../lib/types.ts";
import { MigrateDialog } from "../../modules/proxmox/MigrateDialog.tsx";

const planned = (plan: Record<string, unknown>) => async () => ({ id: "plan-0", status: "planned", plan: { preview: true, data: { dryRun: true, plan, steps: [] } } }) as unknown as OperationView;
const never = () => new Promise<never>(() => undefined);
const cluster = proxmoxCluster();
const refused = async () => ({ id: "plan-0", status: "failed", plan: null, result: { ok: false, error: { code: 2, message: "Proxmox does not allow vm 100 on node pve3: unavailable storages: nas. Allowed: none." } } }) as unknown as OperationView;

const meta: Meta<typeof MigrateDialog> = {
  title: "Proxmox/MigrateDialog",
  component: MigrateDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-migrate", description: "Migrate vm 100 (web) from pve1 to pve3, online" }] })],
  args: { connection: "casa", guest: cluster.guests[0]!, places: cluster, readPlan: planned({ mode: "online", needsLocalDisks: false, localDisks: [] }), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof MigrateDialog>;

export const Default: Story = {};

/** The disks only exist on this node: the copy has to be accepted. */
export const LocalDisks: Story = { args: { readPlan: planned({ mode: "online", needsLocalDisks: true, localDisks: [{ volid: "local-lvm:vm-100-disk-0", sizeBytes: 34359738368 }, { volid: "local-lvm:vm-100-cloudinit", sizeBytes: 4194304 }] }) } };

export const Container: Story = { args: { guest: cluster.guests[1]!, readPlan: planned({ mode: "restart", needsLocalDisks: false, localDisks: null }) } };

export const Loading: Story = { args: { readPlan: never } };

/** Proxmox does not take the guest on the node. */
export const Refused: Story = { args: { readPlan: refused } };
