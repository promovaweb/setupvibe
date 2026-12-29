/** Storybook stories for SwarmUnavailablePanel (spec 0114, AC-027). */
import type { Meta, StoryObj } from "@storybook/react";
import { SwarmUnavailablePanel } from "../../modules/docker/DockerPage.tsx";

const meta: Meta<typeof SwarmUnavailablePanel> = {
  title: "Docker/SwarmUnavailablePanel",
  component: SwarmUnavailablePanel,
};

export default meta;
type Story = StoryObj<typeof SwarmUnavailablePanel>;

export const Default: Story = {
  args: {
    swarmState: "worker",
    reason: "This machine is a Swarm worker. Run manager reads on a manager node.",
    managers: ["10.0.0.1:2377", "10.0.0.2:2377"],
  },
};

export const Inactive: Story = {
  args: {
    swarmState: "inactive",
    reason: "Docker Swarm is not active on this machine.",
    managers: [],
  },
};
