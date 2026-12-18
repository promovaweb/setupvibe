/** Storybook stories for ViewTabs (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { MemoryRouter } from "../../../../.storybook/decorators.tsx";
import { navItems } from "../../app/modules.ts";
import { ShellViewContext, ViewTabs } from "./ViewTabs.tsx";

const DOCKER_ITEM = navItems(
  [{ id: "docker", title: "docker", route: "/api/v1/docker/info" }],
  true,
  false,
  "server",
).find((entry) => entry.id === "docker");

const meta: Meta<typeof ViewTabs> = {
  title: "Shell/ViewTabs",
  component: ViewTabs,
};

export default meta;
type Story = StoryObj<typeof ViewTabs>;

export const Default: Story = {
  render: () => (
    <MemoryRouter initialPath="/docker/containers">
      <ShellViewContext.Provider value={{ item: DOCKER_ITEM, collapsed: true }}>
        <ViewTabs />
      </ShellViewContext.Provider>
    </MemoryRouter>
  ),
};
