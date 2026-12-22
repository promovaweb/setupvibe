/**
 * Mockup Inertia page for the Docker live logs screen (spec 0087, T020).
 */
import { DockerLogsPage } from "../../../web/src/modules/docker/LogsPage.tsx";
import type { DockerLogLine } from "../../../web/src/lib/types.ts";
import type { LogStreamStatus } from "../../../web/src/components/data/log-stream.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

interface MockupDockerLogsProps {
  logs?: {
    kind: "container" | "service";
    refId: string;
    name: string;
    status: LogStreamStatus;
    lines: DockerLogLine[];
    error?: string;
  };
}

export default function MockupDockerLogsPage({ logs }: MockupDockerLogsProps) {
  return (
    <MockupScreen>
      <DockerLogsPage
        kind={logs?.kind ?? "service"}
        refId={logs?.refId ?? "svc_app_web"}
        name={logs?.name ?? "app_web"}
        streamProps={{
          initialStatus: logs?.status ?? "live",
          initialLines: logs?.lines ?? [],
          initialError: logs?.error,
        }}
      />
    </MockupScreen>
  );
}
