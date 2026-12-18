/** Storybook stories for ModuleMap (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { ModuleMap } from "./ModuleMap.tsx";

const meta: Meta<typeof ModuleMap> = {
  title: "Auth/ModuleMap",
  component: ModuleMap,
};

export default meta;
type Story = StoryObj<typeof ModuleMap>;

export const Default: Story = {
  render: () => (
    <div className="flex h-[26rem] w-full max-w-[26rem] rounded-md bg-veil p-4">
      <ModuleMap />
    </div>
  ),
};
