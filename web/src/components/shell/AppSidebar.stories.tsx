/** Storybook stories for AppSidebar (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { withMockService } from "../../../../.storybook/decorators.tsx";
import { navItems } from "../../app/modules.ts";
import type { ModuleEntry } from "../../lib/types.ts";
import { AppSidebar } from "./AppSidebar.tsx";

const MODULES: ModuleEntry[] = [
  { id: "inventory", title: "inventory", route: "/api/v1/inventory" },
  { id: "user", title: "user", route: "/api/v1/users" },
  { id: "doctor", title: "doctor", route: "/api/v1/doctor" },
  { id: "logs", title: "logs", route: "/api/v1/logs" },
  { id: "tailscale", title: "tailscale", route: "/api/v1/tailscale" },
  { id: "machine", title: "machine", route: "/api/v1/machine" },
  { id: "docker", title: "docker", route: "/api/v1/docker/info" },
  { id: "about", title: "about", route: "/api/v1/system" },
];

const ITEMS = navItems(MODULES, true, false, "server");

const meta: Meta<typeof AppSidebar> = {
  title: "Shell/AppSidebar",
  component: AppSidebar,
  decorators: [withMockService({ path: "/inventory" })],
};

export default meta;
type Story = StoryObj<typeof AppSidebar>;

export const Default: Story = {
  render: () => (
    <div className="h-[36rem] w-64">
      <AppSidebar items={ITEMS} counts={{ doctor: { n: 1, tone: "warn" } }} />
    </div>
  ),
};

export const Collapsed: Story = {
  render: () => (
    <div className="h-[36rem] w-16">
      <AppSidebar items={ITEMS} collapsed />
    </div>
  ),
};

export const Error: Story = {
  render: () => (
    <div className="h-[36rem] w-64">
      <AppSidebar
        items={ITEMS}
        counts={{
          inventory: { n: 2, tone: "error" },
          doctor: { n: 3, tone: "error" },
        }}
      />
    </div>
  ),
};
