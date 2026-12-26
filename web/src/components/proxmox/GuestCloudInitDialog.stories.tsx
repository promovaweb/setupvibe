/** Storybook stories for GuestCloudInitDialog (spec 0097). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCloudInit, proxmoxCloudInitNoDrive, proxmoxGuest, proxmoxPublicKey } from "../../../tests/modules/fixtures.ts";
import { GuestCloudInitDialog } from "../../modules/proxmox/GuestCloudInitDialog.tsx";

const operationSteps = [{ id: "proxmox-guest-cloudinit-set", description: "Update the cloud-init of vm 100 (web)" }];

const meta: Meta<typeof GuestCloudInitDialog> = {
  title: "Proxmox/GuestCloudInitDialog",
  component: GuestCloudInitDialog,
  decorators: [withMockService({ edition: "server", operationSteps })],
  args: { connection: "casa", guest: proxmoxGuest().guest, cloudInit: proxmoxCloudInit(), onClose: () => undefined },
};

export default meta;
type Story = StoryObj<typeof GuestCloudInitDialog>;

/** The present values: nothing changed yet, so there is nothing to send. */
export const Default: Story = {};

/** The error tells the line and never repeats its text. */
export const InvalidKey: Story = { args: { initial: { keys: `${proxmoxPublicKey("a", "ana@notebook")}\nisto não é uma chave` } } };

/** The stored password can only be taken out. */
export const StoredPassword: Story = { args: { cloudInit: proxmoxCloudInit({ passwordSet: true }) } };

/** Two cards, the second one with fixed addresses in both families. */
export const TwoCards: Story = {
  args: { cloudInit: proxmoxCloudInit({ networks: [...proxmoxCloudInit().networks, { net: "net1", bridge: "vmbr1", configured: true, ip: "10.0.0.20/16", gateway: "10.0.0.1", ip6: "2001:db8:85a3:8d3:1319:8a2e:370:7348/64", gateway6: "2001:db8:85a3:8d3::1" }] }) },
};

/** No card to configure and a stored key that could not be read. */
export const WithoutCards: Story = { args: { cloudInit: proxmoxCloudInitNoDrive({ networks: [], sshKeys: [{ type: "unknown", comment: null, fingerprint: null, key: null }] }) } };

/** Ask for the plan and confirm to follow the task. */
export const Running: Story = { decorators: [withMockService({ edition: "server", operationMode: "running", operationSteps })], args: { initial: { user: "admin" } } };

/** Ask for the plan and confirm to see what changed. */
export const Outcome: Story = {
  decorators: [
    withMockService({
      edition: "server",
      operationMode: "running",
      operationSteps,
      operationOutcome: { status: "succeeded", exit_code: 0, result: { ok: true, data: { plan: { changes: [{ field: "user", from: "debian", to: "admin" }] }, changed: true, regenerated: true, upid: "UPID:pve1:0003A1B2:00F1E2D3:6766A1B2:qmconfig:100:root@pam!setupvibe:", exitStatus: "OK" } } },
    }),
  ],
  args: { initial: { user: "admin" } },
};

/** Ask for the plan and confirm to see the message of Proxmox. */
export const TaskFailed: Story = {
  decorators: [withMockService({ edition: "server", operationMode: "running", operationSteps, operationOutcome: { status: "failed", exit_code: 5, result: { ok: false, error: { code: 5, message: "The configuration was saved, but the image was not regenerated: the server took too long to answer" } } } })],
  args: { initial: { user: "admin" } },
};
