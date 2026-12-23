/**
 * Mockup Inertia page for the Docker stack sources selection screen (spec 0089, T024–T026).
 */
import { StackSourcesPage } from "../../../web/src/modules/docker/StackSourcesPage.tsx";
import type { DockerStack, DockerStackCandidatesResult } from "../../../web/src/lib/types.ts";
import { MockupScreen } from "../lib/mockup-shell.tsx";

interface MockupDockerStackSourcesProps {
  sources?: {
    state: "ready" | "empty" | "swarm_inactive" | "off" | "error";
    stacks?: DockerStack[];
    candidates?: DockerStackCandidatesResult;
    error?: string;
  };
}

export default function MockupDockerStackSourcesPage({ sources }: MockupDockerStackSourcesProps) {
  return (
    <MockupScreen>
      <StackSourcesPage
        staticState={sources?.state ?? "ready"}
        staticStacks={sources?.stacks}
        staticCandidates={sources?.candidates}
        staticError={sources?.error}
      />
    </MockupScreen>
  );
}
