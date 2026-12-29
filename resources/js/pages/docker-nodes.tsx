/** Mockup Inertia page for Docker Swarm nodes collection (spec 0114). */
import { DockerPage } from "../../../web/src/modules/docker/DockerPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerNodesPage() {
  return (
    <MockupScreen>
      <DockerPage />
    </MockupScreen>
  );
}
