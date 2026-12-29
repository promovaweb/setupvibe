/** Storybook stories for MachineRunsTable (spec 0119, T044). */
import type { Meta, StoryObj } from "@storybook/react";
import { MachineRunsTable } from "./MachineRunsTable.tsx";

const meta: Meta<typeof MachineRunsTable> = {
  title: "Machines/MachineRunsTable",
  component: MachineRunsTable,
};

export default meta;
type Story = StoryObj<typeof MachineRunsTable>;

export const Default: Story = {
  args: {
    runs: [
      {
        id: "run-9a8b7c6d-1111-4000-8000-000000000001",
        machine: "web-1",
        action: "update",
        origin: "web",
        startedAt: "2026-12-29T10:15:00.000Z",
        finishedAt: "2026-12-29T10:16:12.000Z",
        code: 0,
        state: "ok",
        summary: "4 packages upgraded; reboot required.",
      },
      {
        id: "run-1f2e3d4c-2222-4000-8000-000000000002",
        machine: "db-1",
        action: "reboot",
        origin: "cli",
        startedAt: "2026-12-29T09:40:00.000Z",
        finishedAt: "2026-12-29T09:40:05.000Z",
        code: 0,
        state: "ok",
        summary: "Reboot requested on db-1.",
      },
      {
        id: "run-5a4b3c2d-3333-4000-8000-000000000003",
        machine: "db-1",
        action: "update",
        origin: "mcp",
        startedAt: "2026-12-29T08:10:00.000Z",
        finishedAt: "2026-12-29T08:10:14.000Z",
        code: 10,
        state: "failed",
        summary: "apt lock busy on db-1.",
      },
    ],
  },
};
