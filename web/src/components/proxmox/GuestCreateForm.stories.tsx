/** Storybook stories for GuestCreateForm (spec 0094). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxBridges, proxmoxCluster, proxmoxConnection, proxmoxImages } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { GuestCreateForm } from "../../modules/proxmox/GuestCreateForm.tsx";

const never = () => new Promise<never>(() => undefined);
const refuse = (kind: string) => async (): Promise<never> => {
  throw new ApiError(502, kind, "story", undefined, undefined, { kind });
};

const meta: Meta<typeof GuestCreateForm> = {
  title: "Proxmox/GuestCreateForm",
  component: GuestCreateForm,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-vm-create", description: "Create vm 104 (web01)" }] })],
  args: {
    kind: "vm",
    servers: [proxmoxCluster()],
    onClose: () => undefined,
    loadImages: async (_connection, filter) => proxmoxImages({ images: proxmoxImages().images.filter((image) => image.kind === filter.kind && image.node === filter.node) }),
    loadBridges: async (_connection, node) => proxmoxBridges({ bridges: proxmoxBridges().bridges.filter((bridge) => bridge.node === node) }),
  },
};

export default meta;
type Story = StoryObj<typeof GuestCreateForm>;

/** A new VM, still without media. */
export const Default: Story = {};

/** Ready for the plan. */
export const Filled: Story = { args: { initial: { name: "web01", disk: "32", image: "local:iso/debian-13.1.0-amd64-netinst.iso", bios: "ovmf", agent: true } } };

export const Container: Story = { args: { kind: "ct" } };

/** A fixed address shows its fields. */
export const FixedAddress: Story = { args: { kind: "ct", initial: { name: "app01", disk: "8", address: "fixed", ip: "192.168.1.50/24", gateway: "192.168.1.1" } } };

/** With more than one server the form asks which. */
export const SeveralServers: Story = { args: { servers: [proxmoxCluster(), proxmoxConnection({ name: "escritorio" })] } };

export const Loading: Story = { args: { loadImages: never, loadBridges: never } };

/** No ISO: the VM goes without media. */
export const NoIso: Story = { args: { loadImages: async () => proxmoxImages({ images: [] }) } };

/** No template: nothing to create from. */
export const NoTemplate: Story = { args: { kind: "ct", loadImages: async () => proxmoxImages({ images: [] }) } };

export const Error: Story = { args: { loadImages: refuse("timeout"), loadBridges: refuse("unreachable") } };

const ready = { name: "web01", disk: "32", image: "local:iso/debian-13.1.0-amd64-netinst.iso", start: true };

/** Ask for the plan and confirm to see the id, the task and the state of the new VM. */
export const Outcome: Story = {
  decorators: [
    withMockService({
      edition: "server",
      operationMode: "running",
      operationSteps: [{ id: "proxmox-vm-create", description: "Create vm 104 (web01)" }],
      operationOutcome: {
        status: "succeeded",
        exit_code: 0,
        result: { ok: true, data: { changed: true, upid: "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:qmcreate:104:root@pam!setupvibe:", exitStatus: "OK", guest: { vmid: 104, name: "web01", status: "running" }, log: [] } },
      },
    }),
  ],
  args: { initial: ready },
};

/** Ask for the plan and confirm to see the message of Proxmox. */
export const TaskFailed: Story = {
  decorators: [
    withMockService({
      edition: "server",
      operationMode: "running",
      operationSteps: [{ id: "proxmox-vm-create", description: "Create vm 104 (web01)" }],
      operationOutcome: { status: "failed", exit_code: 1, result: { ok: false, error: { code: 1, message: "The task failed in Proxmox: lvcreate 'pve/vm-104-disk-0' error: not enough free space" } } },
    }),
  ],
  args: { initial: ready },
};
