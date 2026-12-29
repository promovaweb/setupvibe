/** Mockup Inertia page for Docker Swarm config detail (spec 0114). */
import { Route } from "wouter";
import { ConfigPage } from "../../../web/src/modules/docker/ConfigPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerConfigPage() {
  return (
    <MockupScreen>
      <Route path="/docker/configs/:id" component={ConfigPage} />
    </MockupScreen>
  );
}
