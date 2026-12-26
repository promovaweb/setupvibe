/** Storybook stories for CloudInitDumpDialog (spec 0097). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCloudInitDump, proxmoxGuest } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { CloudInitDumpDialog } from "../../modules/proxmox/CloudInitDumpDialog.tsx";

const meta: Meta<typeof CloudInitDumpDialog> = {
  title: "Proxmox/CloudInitDumpDialog",
  component: CloudInitDumpDialog,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", guest: proxmoxGuest().guest, custom: null, onClose: () => undefined, load: async (_connection, vmid, type) => proxmoxCloudInitDump(type, vmid) },
};

export default meta;
type Story = StoryObj<typeof CloudInitDumpDialog>;

/** The part of the user, with the password masked by the service. */
export const Default: Story = {};

/** The VM gets the files of the node, not this text. */
export const OwnFiles: Story = { args: { custom: "user=local:snippets/web.yml,network=local:snippets/web-net.yml" } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
    },
  },
};
