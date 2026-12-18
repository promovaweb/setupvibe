/** Storybook stories for Ring (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Cpu, HardDrive, MemoryStick } from "lucide-react";
import { Ring } from "./Ring.tsx";

const meta: Meta<typeof Ring> = {
  title: "Viz/Ring",
  component: Ring,
};

export default meta;
type Story = StoryObj<typeof Ring>;

export const Default: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <Ring value={37} label="CPU 37%" tone="accent">
        <Cpu size={18} aria-hidden="true" />
      </Ring>
      <Ring value={52} label="Memória 52%" tone="ok">
        <MemoryStick size={18} aria-hidden="true" />
      </Ring>
      <Ring value={78} label="Disco 78%" tone="warn">
        <HardDrive size={18} aria-hidden="true" />
      </Ring>
    </div>
  ),
};

export const Error: Story = {
  render: () => (
    <Ring value={94} label="Disco 94%" tone="error">
      <HardDrive size={18} aria-hidden="true" />
    </Ring>
  ),
};
