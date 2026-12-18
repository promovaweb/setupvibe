/** Storybook stories for UpdateBanner (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { UpdateBanner } from "./UpdateBanner.tsx";

const meta: Meta<typeof UpdateBanner> = {
  title: "Update/UpdateBanner",
  component: UpdateBanner,
  parameters: { layout: "fullscreen" },
};

export default meta;
type Story = StoryObj<typeof UpdateBanner>;

export const Default: Story = {
  decorators: [
    withMockService({
      version: "2.0.0-dev.95",
      system: {
        update: {
          current: "2.0.0-dev.95",
          latest: "2.0.0-dev.96",
          updateAvailable: true,
          source: "cache",
          installCommand: "setupvibe upgrade",
        },
      },
    }),
  ],
};

export const RestartRequired: Story = {
  decorators: [
    withMockService({
      version: "2.0.0-dev.95",
      system: {
        update: {
          current: "2.0.0-dev.95",
          latest: "2.0.0-dev.96",
          updateAvailable: false,
          source: "cache",
          installed: {
            version: "2.0.0-dev.96",
            restartRequired: true,
            restartCommand: "sudo systemctl restart setupvibe.service",
            restartMode: "systemd",
          },
        },
      },
    }),
  ],
};
