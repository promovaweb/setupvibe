/** Storybook stories for ImageSection (spec 0095). The component lives in web/src/modules/proxmox/. */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { proxmoxCluster, proxmoxDiskImages, proxmoxImages } from "../../../tests/modules/fixtures.ts";
import { ApiError } from "../../lib/api.ts";
import { ImageSection } from "../../modules/proxmox/ImageSection.tsx";

const meta: Meta<typeof ImageSection> = {
  title: "Proxmox/ImageSection",
  component: ImageSection,
  decorators: [withMockService({ edition: "server" })],
  args: { connection: "casa", places: proxmoxCluster(), onChanged: () => undefined },
};

export default meta;
type Story = StoryObj<typeof ImageSection>;

/** ISOs and container templates of a server. */
export const Default: Story = { args: { load: async () => proxmoxImages() } };

/** With disk images, each one with the action that makes a template of a VM (spec 0104). */
export const DiskImages: Story = { args: { load: async () => proxmoxImages({ images: [...proxmoxImages().images, ...proxmoxDiskImages()] }) } };

export const Empty: Story = { args: { load: async () => proxmoxImages({ images: [] }) } };

export const Loading: Story = { args: { load: () => new Promise<never>(() => undefined) } };

export const Error: Story = {
  args: {
    load: async () => {
      throw new ApiError(502, "timeout", "story", undefined, undefined, { kind: "timeout" });
    },
  },
};
