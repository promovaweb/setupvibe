/** Storybook stories for GuestCloudInitSection (spec 0097). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmox, proxmoxCloudInit, proxmoxCloudInitDump, proxmoxCloudInitNoDrive, proxmoxCluster, proxmoxGuest } from "../../../tests/modules/fixtures.ts";
import { GuestCloudInitSection } from "../../modules/proxmox/GuestCloudInitSection.tsx";

const meta: Meta<typeof GuestCloudInitSection> = {
  title: "Proxmox/GuestCloudInitSection",
  component: GuestCloudInitSection,
  decorators: [withMockService({ edition: "server", operationSteps: [{ id: "proxmox-guest-cloudinit-regenerate", description: "Regenerate the cloud-init image of vm 100 (web)" }] })],
  args: { connection: "casa", guest: proxmoxGuest().guest, cloudInit: proxmoxCloudInit(), onChanged: () => undefined, loadPlaces: async () => proxmox(proxmoxCluster()), loadDump: async (_connection, vmid, type) => proxmoxCloudInitDump(type, vmid) },
};

export default meta;
type Story = StoryObj<typeof GuestCloudInitSection>;

/** Configured, with the image up to date. */
export const Default: Story = {};

/** The fields are kept and wait for a drive. */
export const WithoutDrive: Story = { args: { cloudInit: proxmoxCloudInitNoDrive() } };

export const Pending: Story = { args: { cloudInit: proxmoxCloudInit({ pending: ["user", "sshKeys", "network:net0"] }) } };

/** Every optional line: a stored password, a key that could not be read, two cards, the type and own files. */
export const Everything: Story = {
  args: {
    cloudInit: proxmoxCloudInit({
      passwordSet: true, type: "nocloud", custom: "user=local:snippets/web.yml", pending: null, warning: "The pending changes of cloud-init could not be read (forbidden).",
      sshKeys: [...proxmoxCloudInit().sshKeys, { type: "unknown", comment: null, fingerprint: null, key: null }],
      networks: [...proxmoxCloudInit().networks, { net: "net1", bridge: "vmbr1", configured: true, ip: "dhcp", gateway: null, ip6: "2001:db8:85a3:8d3:1319:8a2e:370:7348/64", gateway6: "2001:db8:85a3:8d3::1" }],
    }),
  },
};
