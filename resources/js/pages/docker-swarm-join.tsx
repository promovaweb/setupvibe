/** Mockup Inertia page for Docker Swarm cluster join (spec 0114). */
import { JoinPage } from "../../../web/src/modules/docker/JoinPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerSwarmJoinPage() {
  return (
    <MockupScreen>
      <JoinPage />
    </MockupScreen>
  );
}
