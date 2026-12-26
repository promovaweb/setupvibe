/** Storybook stories for CloneDialog (spec 0091). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmox } from "../../../tests/modules/fixtures.ts";
import type { OperationView } from "../../lib/types.ts";
import { CloneDialog } from "../../modules/proxmox/CloneDialog.tsx";

const planned = async () => ({ id: "plan-0", status: "planned", plan: { preview: true, data: { dryRun: true, plan: { newid: 104 }, steps: [] } } }) as unknown as OperationView;
const never = () => new Promise<never>(() => undefined);
const refuse = async (): Promise<never> => {
  throw new globalThis.Error("story");
};

const meta: Meta<typeof CloneDialog> = {
  title: "Proxmox/CloneDialog",
  component: CloneDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-clone", description: "Clone vm 9000 (debian-13-modelo) to 104, linked" }] })],
  args: { connection: "casa", readPlan: planned, load: async () => proxmox(), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof CloneDialog>;

/** From a template: linked is the default. */
export const Default: Story = { args: { guest: { vmid: 9000, name: "debian-13-modelo", type: "vm", node: "pve1", template: true } } };

/** Outside a template only the full clone is available, with its storage. */
export const Full: Story = { args: { guest: { vmid: 100, name: "web", type: "vm", node: "pve1", template: false } } };

export const Loading: Story = { args: { ...Full.args, readPlan: never, load: never } };

/** Neither the next id nor the places could be read: the clone still goes with the defaults. */
export const Error: Story = { args: { ...Full.args, readPlan: refuse, load: refuse } };
