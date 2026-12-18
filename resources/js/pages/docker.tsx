/**
 * Mockup Inertia page for the Docker module screen (spec 0082, T008).
 */
import { DockerPage } from "../../../web/src/modules/docker/DockerPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerPage() {
  return (
    <MockupScreen>
      <DockerPage />
    </MockupScreen>
  );
}
