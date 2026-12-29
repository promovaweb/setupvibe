/** Storybook stories for Docker log history banners and notices (spec 0115, AC-020). */
import type { Meta, StoryObj } from "@storybook/react";
import { GapNotice, SensitiveDataNotice } from "../../modules/docker/LogHistoryDialogs.tsx";
import type { DockerLogHistoryGap } from "../../lib/types.ts";

interface LogHistoryBannerProps {
  warning?: string;
  gaps?: DockerLogHistoryGap[];
}

function LogHistoryNotices({ warning, gaps = [] }: LogHistoryBannerProps) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <SensitiveDataNotice warning={warning} />
      <GapNotice gaps={gaps} />
    </div>
  );
}

const meta: Meta<typeof LogHistoryNotices> = {
  title: "Docker/LogHistoryNotices",
  component: LogHistoryNotices,
};

export default meta;
type Story = StoryObj<typeof LogHistoryNotices>;

export const Default: Story = {
  args: {
    warning: "Logs may contain sensitive data (tokens, headers, query parameters).",
    gaps: [
      {
        id: 1,
        from_ts: "2026-12-28T08:00:00.000Z",
        to_ts: "2026-12-28T09:15:00.000Z",
        reason: "engine_log_rotated",
        recorded_at: "2026-12-28T09:16:00.000Z",
      },
    ],
  },
};

export const WarningOnly: Story = {
  args: {
    warning: "Logs may contain sensitive data.",
    gaps: [],
  },
};

/** A reason the screen does not know yet reads as the generic one, never as a raw code. */
export const UnknownReason: Story = {
  args: {
    warning: "Logs may contain sensitive data.",
    gaps: [
      {
        id: 2,
        from_ts: "2026-12-28T12:00:00.000Z",
        to_ts: "2026-12-28T12:30:00.000Z",
        reason: "something_new",
        recorded_at: "2026-12-28T12:31:00.000Z",
      },
    ],
  },
};
