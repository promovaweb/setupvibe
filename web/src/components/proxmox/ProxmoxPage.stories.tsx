/** Storybook stories for ProxmoxPage (specs 0090, 0092, 0093, 0095, 0099 and 0100). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmox, proxmoxBackups, proxmoxConnection, proxmoxFailing, proxmoxImages, proxmoxInterface, proxmoxJob, proxmoxJobs, proxmoxNetwork, proxmoxStorage, proxmoxStorages, proxmoxUncovered } from "../../../tests/modules/fixtures.ts";
import { ProxmoxPage } from "../../modules/proxmox/ProxmoxPage.tsx";

const meta: Meta<typeof ProxmoxPage> = {
  title: "Proxmox/ProxmoxPage",
  component: ProxmoxPage,
  decorators: [
    // The shell gives the space between the panels of a page.
    (Story) => (
      <div className="flex flex-col gap-gutter">
        <Story />
      </div>
    ),
    withMockService({ edition: "server" }),
  ],
  args: { loadStorages: { storages: async () => proxmoxStorages(), storage: async (_connection, name) => proxmoxStorage(proxmoxStorages().storages.find((row) => row.name === name)!) }, loadNetwork: { network: async () => proxmoxNetwork(), interface: async (_connection, node, name) => proxmoxInterface(proxmoxNetwork().interfaces.find((row) => row.node === node && row.name === name)!) }, loadBackups: async () => proxmoxBackups(), loadImages: async () => proxmoxImages(), loadJobs: { jobs: async () => proxmoxJobs(), job: async (_connection, id) => proxmoxJob(proxmoxJobs().jobs.find((job) => job.id === id)), uncovered: async () => proxmoxUncovered() } },
};

export default meta;
type Story = StoryObj<typeof ProxmoxPage>;

export const Default: Story = {
  args: { load: async () => proxmox() },
};

export const SeveralServers: Story = {
  args: { load: async () => proxmox(proxmoxConnection({ tlsVerify: false }), proxmoxFailing(), proxmoxFailing("cliente", "forbidden")) },
};

export const Empty: Story = {
  args: { load: async () => ({ connections: [] }) },
};

export const Loading: Story = {
  args: { load: () => new Promise<never>(() => undefined) },
};

export const Error: Story = {
  args: {
    load: async () => {
      throw new globalThis.Error("story");
    },
  },
};
