/** Storybook stories for ImageDownloadDialog (specs 0095 and 0104). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCatalog, proxmoxCluster, proxmoxIsoUrl as url } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { ImageDownloadDialog } from "../../modules/proxmox/ImageDownloadDialog.tsx";

const meta: Meta<typeof ImageDownloadDialog> = {
  title: "Proxmox/ImageDownloadDialog",
  component: ImageDownloadDialog,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-image-download", description: "Download debian-13.2.0-amd64-netinst.iso to local on node pve1" }] })],
  args: { connection: "casa", places: proxmoxCluster(), onClose: () => undefined, loadCatalog: async () => proxmoxCatalog() },
};

export default meta;
type Story = StoryObj<typeof ImageDownloadDialog>;

/** By URL, still empty. */
export const Default: Story = {};

/** The name and the type come from the address; the checksum is open. */
export const Filled: Story = { args: { initial: { url, checksum: "677c4d57aa034dc192b5191870141057574c1b05df2b9569c0ee08aa4e32125d" } } };

const cluster = proxmoxCluster();
/** The server with the disk images turned on in its storages of files. */
const importing = { ...cluster, storage: cluster.storage.map((entry) => (entry.type === "dir" ? { ...entry, content: [...entry.content, "import"] } : entry)) };
/** The address of the fixtures with another file in the end. */
const urlOf = (file: string) => url.replace(/[^/]+$/, file);
const diskUrl = urlOf("debian-13-genericcloud-amd64.qcow2");

/** The extension of the address picks the disk image. */
export const DiskImage: Story = { args: { places: importing, initial: { url: diskUrl } } };

/** An .img chosen as a disk: the plan asks for the name with the extension of its format. */
export const DiskImg: Story = { args: { places: importing, initial: { url: urlOf("noble-server-cloudimg-amd64.img"), kind: "disk" } } };

/** No storage of the node takes disk images. */
export const NoDiskStorage: Story = { args: { initial: { url: diskUrl } } };

export const Catalog: Story = { args: { initial: { source: "catalog" } } };

/** The node never read its catalog. */
export const EmptyCatalog: Story = { args: { initial: { source: "catalog" }, loadCatalog: async () => proxmoxCatalog({ total: 0, templates: [] }) } };

export const LoadingCatalog: Story = { args: { initial: { source: "catalog" }, loadCatalog: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    initial: { source: "catalog" },
    loadCatalog: async () => {
      throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
    },
  },
};

/** Ask for the plan and confirm to follow the task. */
export const Running: Story = { decorators: [withMockService({ edition: "server", operationMode: "running", operationSteps: [{ id: "proxmox-image-download", description: "Download debian-13.2.0-amd64-netinst.iso to local on node pve1" }] })], args: { initial: { url } } };

/** Ask for the plan and confirm to see the volume and the task. */
export const Outcome: Story = {
  decorators: [
    withMockService({
      edition: "server",
      operationMode: "running",
      operationSteps: [{ id: "proxmox-image-download", description: "Download debian-13.2.0-amd64-netinst.iso to local on node pve1" }],
      operationOutcome: { status: "succeeded", exit_code: 0, result: { ok: true, data: { changed: true, upid: "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:download:debian:root@pam!setupvibe:", exitStatus: "OK", volume: "local:iso/debian-13.2.0-amd64-netinst.iso", log: [] } } },
    }),
  ],
  args: { initial: { url } },
};

/** Ask for the plan and confirm to see the message of Proxmox. */
export const TaskFailed: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "running", operationSteps: [{ id: "proxmox-image-download", description: "Download debian-13.2.0-amd64-netinst.iso to local on node pve1" }], operationOutcome: { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "The task failed in Proxmox: checksum mismatch" } } } })],
  args: { initial: { url } },
};
