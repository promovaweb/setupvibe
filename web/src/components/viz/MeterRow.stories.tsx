/** Storybook stories for MeterRow (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { HardDrive, MemoryStick } from "lucide-react";
import { MeterRow } from "./MeterRow.tsx";

const meta: Meta<typeof MeterRow> = {
  title: "Viz/MeterRow",
  component: MeterRow,
};

export default meta;
type Story = StoryObj<typeof MeterRow>;

export const Default: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4 rounded-lg border border-rule bg-raised p-4">
      <MeterRow label="Memória" icon={MemoryStick} value="6,1 GB de 16 GB" percent={38} />
      <MeterRow label="Disco /" icon={HardDrive} value="82 GB de 100 GB" percent={82} />
      <MeterRow label="Swap" value="1,9 GB de 2 GB" percent={95} />
    </div>
  ),
};
