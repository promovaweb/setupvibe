/** Storybook stories for ImageUploadDialog (spec 0104). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxFiles, proxmoxImageTargets, proxmoxUploadPlan } from "../../../tests/modules/fixtures.ts";
import type { ProxmoxUpload } from "../../lib/types.ts";
import { uploadCommand } from "../../modules/proxmox/files.ts";
import { ImageUploadDialog } from "../../modules/proxmox/ImageUploadDialog.tsx";
import { OVERWRITE_WORDS, UploadPlanBody, UploadProgress } from "../../modules/proxmox/ImageUploadRun.tsx";
import { Button } from "../ui/button.tsx";
import { StorageOperationView } from "../../modules/proxmox/StorageOperation.tsx";

const close = () => undefined;
const files = proxmoxFiles();
const { guests } = proxmoxCluster();
const SIZE = 620 * 1024 ** 2;
/** A file that only has its size: nothing reads it. */
const fileOf = (name: string, size = SIZE) => Object.defineProperty(new File([], name), "size", { value: size });
const uploadTo = (filename: string, kind: ProxmoxUpload["kind"]): ProxmoxUpload => ({ node: "pve1", storage: "local", filename, kind });
const planOf = (upload: ProxmoxUpload) => proxmoxUploadPlan(files, new URLSearchParams({ ...upload, size: String(SIZE) })).plan;
const noble = uploadTo("noble-minimal.qcow2", "disk");
const present = uploadTo("ubuntu-26.04-live-server-amd64.iso", "iso");
const view = (upload: ProxmoxUpload) => ({ title: `Enviar ${upload.filename}`, command: uploadCommand("casa", upload.filename, upload), onClose: close });
const sending = (sent: number) => ({
  body: <UploadProgress name={noble.filename} sent={sent} size={SIZE} writing={sent === SIZE} noteId="story-note" />,
  footer: (
    <Button disabled={sent === SIZE} aria-describedby="story-note">
      Cancelar
    </Button>
  ),
});

const meta: Meta<typeof ImageUploadDialog> = {
  title: "Proxmox/ImageUploadDialog",
  component: ImageUploadDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: { guests }, onClose: close, load: async () => proxmoxImageTargets(files) },
};

export default meta;
type Story = StoryObj<typeof ImageUploadDialog>;

/** Before a file is picked. */
export const Default: Story = {};

export const Picked: Story = { args: { initial: fileOf(noble.filename) } };

/** An `.img` may be an ISO or a disk: the person says which. */
export const Either: Story = { args: { initial: fileOf("noble.img") } };

export const WrongExtension: Story = { args: { initial: fileOf("fotos.zip") } };

export const NoSpace: Story = { args: { initial: fileOf("grande.qcow2", 90 * 1024 ** 3) } };

export const NoStorage: Story = { args: { initial: fileOf("noble.qcow2"), load: async () => proxmoxImageTargets(proxmoxFiles({ targets: [] })) } };

export const Plan: Story = { render: () => <StorageOperationView {...view(noble)} phase="plan" children={<UploadPlanBody plan={planOf(noble)} guests={guests} />} /> };

export const AlreadyExists: Story = {
  render: () => (
    <StorageOperationView {...view(present)} phase="plan" force={{ on: false, onChange: close }} words={OVERWRITE_WORDS}>
      <UploadPlanBody plan={planOf(present)} use={{ usedBy: [100], templates: [], unchecked: [] }} guests={guests} />
    </StorageOperationView>
  ),
};

export const Sending: Story = { render: () => <StorageOperationView {...view(noble)} phase="working" progress={sending(SIZE * 0.38)} /> };

/** Every byte left: Proxmox is writing the file, and nothing cuts it any more. */
export const Writing: Story = { render: () => <StorageOperationView {...view(noble)} phase="working" progress={sending(SIZE)} /> };

export const Cancelled: Story = { render: () => <StorageOperationView {...view(noble)} phase="cancelled" done="O envio foi cancelado." more="O arquivo não foi gravado no armazenamento." next={<Button>Voltar ao formulário</Button>} /> };
