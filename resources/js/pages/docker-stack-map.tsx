/**
 * Mockup Inertia page for the Docker stack visual topology map screen (spec 0089, T027).
 */
import { StackMapPage } from "../../../web/src/modules/docker/StackMapPage.tsx";
import type { DockerStackDetail, DockerStackGraph } from "../../../web/src/lib/types.ts";
import { MockupScreen } from "../lib/mockup-shell.tsx";

interface MockupDockerStackMapProps {
  map?: {
    name: string;
    state: "ready" | "not_found" | "swarm_inactive" | "off" | "error";
    graph?: DockerStackGraph;
    detail?: DockerStackDetail;
    error?: string;
  };
}

export default function MockupDockerStackMapPage({ map }: MockupDockerStackMapProps) {
  return (
    <MockupScreen>
      <StackMapPage
        stackName={map?.name ?? "n8n-v3"}
        staticState={map?.state ?? "ready"}
        staticGraph={map?.graph}
        staticDetail={map?.detail}
        staticError={map?.error}
      />
    </MockupScreen>
  );
}
