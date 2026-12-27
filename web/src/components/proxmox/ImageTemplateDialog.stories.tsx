/** Storybook stories for ImageTemplateDialog (spec 0104). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBridges, proxmoxCluster, proxmoxDiskImages, proxmoxFiles, proxmoxFilesAnswer, proxmoxTemplateMade, proxmoxTemplateStopped } from "../../../tests/modules/fixtures.ts";
import { templateRequest, type TemplateStep, type TemplateValues } from "../../modules/proxmox/files.ts";
import { ImageTemplateDialog, TemplatePlanBody, TemplateSteps, TemplateStopped } from "../../modules/proxmox/ImageTemplateDialog.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const close = () => undefined;
const image = proxmoxDiskImages()[1]!;
const values: TemplateValues = { name: "ubuntu-24-04", vmid: "9001", storage: "local-lvm", memory: "2048", cores: "2", bridge: "vmbr0", disk: "20" };
const request = templateRequest("casa", image, values);
const plan = proxmoxFilesAnswer(proxmoxFiles(), request.command, request.args, request.options) as { vmid: number; diskGiB: number; imageDiskBytes: number; steps: TemplateStep[] };
const view = { title: "Criar modelo ubuntu-24-04", command: request, onClose: close };
const made = proxmoxTemplateMade().steps as TemplateStep[];
const stopped = proxmoxTemplateStopped();

const meta: Meta<typeof ImageTemplateDialog> = {
  title: "Proxmox/ImageTemplateDialog",
  component: ImageTemplateDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", image, places: proxmoxCluster(), onClose: close, loadBridges: async () => proxmoxBridges() },
};

export default meta;
type Story = StoryObj<typeof ImageTemplateDialog>;

/** The form, with a name taken from the one of the image. */
export const Default: Story = {};

export const Plan: Story = {
  render: () => (
    <StorageOperationView {...view} phase="plan">
      <TemplatePlanBody image={image} values={values} plan={plan} imageBytes={plan.imageDiskBytes} steps={plan.steps} />
    </StorageOperationView>
  ),
};

export const Done: Story = { render: () => <StorageOperationView {...view} phase="done" done="O modelo ubuntu-24-04 foi criado com o id 9001." result={<TemplateSteps steps={made} plan={plan} />} /> };

/** The disk could not grow: the VM stayed there, with the commands that finish it or take it out. */
export const StoppedMidway: Story = { render: () => <StorageOperationView {...view} phase="failed" failureTitle="A criação parou no meio. A VM 9001 ficou no servidor." failure={<TemplateStopped failure={stopped.failure} steps={stopped.steps as TemplateStep[]} plan={plan} />} /> };
