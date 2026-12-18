/** Storybook stories for TopBar (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { TopBar } from "./TopBar.tsx";

const meta: Meta<typeof TopBar> = {
  title: "Shell/TopBar",
  component: TopBar,
  parameters: { layout: "fullscreen" },
  decorators: [withMockService({ edition: "server", hostname: "vps-01" })],
};

export default meta;
type Story = StoryObj<typeof TopBar>;

export const Default: Story = {
  args: {
    current: "Inventário",
    menuOpen: false,
    onMenu: () => undefined,
    onShortcuts: () => undefined,
    onSettings: () => undefined,
  },
};
