/**
 * Mockup Inertia page for the Docker stack detail screen (spec 0088, T021).
 */
import { StacksPage } from "../../../web/src/modules/docker/StacksPage.tsx";
import type { DockerStackDetail } from "../../../web/src/lib/types.ts";
import { MockupScreen } from "../lib/mockup-shell.tsx";

interface MockupDockerStackProps {
  stack?: {
    name: string;
    state: "ready" | "not_found" | "swarm_inactive" | "off" | "error";
    detail: DockerStackDetail | null;
    error?: string;
  };
}

export default function MockupDockerStackPage({ stack }: MockupDockerStackProps) {
  return (
    <MockupScreen>
      <StacksPage
        stackName={stack?.name ?? "portainer"}
        staticState={stack?.state ?? "ready"}
        staticDetail={stack?.detail ?? null}
        staticError={stack?.error}
      />
    </MockupScreen>
  );
}
