/** Storybook stories for ShortcutsDialog (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { navItems } from "../../app/modules.ts";
import type { ModuleEntry } from "../../lib/types.ts";
import { ShortcutsDialog } from "./ShortcutsDialog.tsx";

const MODULES: ModuleEntry[] = [
  { id: "inventory", title: "inventory", route: "/api/v1/inventory" },
  { id: "user", title: "user", route: "/api/v1/users" },
  { id: "doctor", title: "doctor", route: "/api/v1/doctor" },
  { id: "logs", title: "logs", route: "/api/v1/logs" },
];

const meta: Meta<typeof ShortcutsDialog> = {
  title: "Shell/ShortcutsDialog",
  component: ShortcutsDialog,
};

export default meta;
type Story = StoryObj<typeof ShortcutsDialog>;

export const Default: Story = {
  args: {
    items: navItems(MODULES, false, false, "server"),
    current: "dashboard",
    onClose: () => undefined,
  },
};
