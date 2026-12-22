/** Storybook stories for LogStream (spec 0087, T020). */
import type { Meta, StoryObj } from "@storybook/react";
import type { DockerLogLine } from "../../lib/types.ts";
import { LogStream } from "./log-stream.tsx";

const SAMPLE_LINES: DockerLogLine[] = [
  { ts: "2026-12-22T17:10:01.120Z", stream: "stdout", task: "app_web.1", node: "manager-01", line: "Listening on :8080" },
  { ts: "2026-12-22T17:10:02.450Z", stream: "stdout", task: "app_web.2", node: "worker-02", line: "GET /health 200 1.4ms" },
  { ts: "2026-12-22T17:10:03.890Z", stream: "stderr", task: "app_web.1", node: "manager-01", line: "WARN upstream timeout after 2000ms" },
  { ts: "2026-12-22T17:10:04.210Z", stream: "stdout", task: "app_web.2", node: "worker-02", line: "Retry succeeded on replica 2" },
];

const meta: Meta<typeof LogStream> = {
  title: "Data/LogStream",
  component: LogStream,
};

export default meta;
type Story = StoryObj<typeof LogStream>;

export const Default: Story = {
  render: () => <LogStream initialLines={SAMPLE_LINES} initialStatus="live" tail={200} />,
};

export const Loading: Story = {
  render: () => <LogStream initialLines={[]} initialStatus="loading" tail={200} />,
};

export const Empty: Story = {
  render: () => <LogStream initialLines={[]} initialStatus="live" tail={200} />,
};

export const Paused: Story = {
  render: () => (
    <LogStream
      initialLines={SAMPLE_LINES}
      initialStatus="live"
      initialPaused
      initialPendingCount={14}
      tail={200}
    />
  ),
};

export const Ended: Story = {
  render: () => <LogStream initialLines={SAMPLE_LINES} initialStatus="ended" tail={200} />,
};

export const ErrorState: Story = {
  render: () => (
    <LogStream
      initialLines={[]}
      initialStatus="error"
      initialError="No such container: web-1"
      tail={200}
    />
  ),
};

export const Forbidden: Story = {
  render: () => <LogStream initialLines={[]} initialStatus="forbidden" tail={200} />,
};
