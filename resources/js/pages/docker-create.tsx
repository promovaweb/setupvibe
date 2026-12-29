/** Mockup Inertia page for Docker Swarm resource creation (spec 0114). */
import { CreatePage } from "../../../web/src/modules/docker/CreatePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerCreatePage() {
  return (
    <MockupScreen>
      <CreatePage />
    </MockupScreen>
  );
}
