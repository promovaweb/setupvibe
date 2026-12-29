/** Mockup Inertia page for Docker Swarm secret detail (spec 0114). */
import { Route } from "wouter";
import { SecretPage } from "../../../web/src/modules/docker/SecretPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerSecretPage() {
  return (
    <MockupScreen>
      <Route path="/docker/secrets/:id" component={SecretPage} />
    </MockupScreen>
  );
}
