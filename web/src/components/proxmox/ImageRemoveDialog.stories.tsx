/** Storybook stories for ImageRemoveDialog (spec 0095). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxImages } from "../../../tests/modules/fixtures.ts";
import type { OperationView } from "../../lib/types.ts";
import { ImageRemoveDialog } from "../../modules/proxmox/ImageRemoveDialog.tsx";

const planOf = (usedBy: number[]) => ({ id: "story", status: "planned", plan: { preview: true, data: { dryRun: true, steps: [], plan: { usedBy, unchecked: [] } } } }) as unknown as OperationView;

const meta: Meta<typeof ImageRemoveDialog> = {
  title: "Proxmox/ImageRemoveDialog",
  component: ImageRemoveDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-image-remove", description: "Delete local:iso/debian-13.1.0-amd64-netinst.iso from node pve1" }] })],
  args: { connection: "casa", image: proxmoxImages().images[0]!, guests: proxmoxCluster().guests, onClose: () => undefined, readPlan: async () => planOf([]) },
};

export default meta;
type Story = StoryObj<typeof ImageRemoveDialog>;

export const Default: Story = {};

/** The ISO is in the CD drive of a VM. */
export const InUse: Story = { args: { readPlan: async () => planOf([100]) } };

export const Error: Story = { decorators: [withMockService({ edition: "server", operationMode: "error", operationError: "Permission check failed (/storage/local, Datastore.Allocate)" })] };
