/** Mockup Inertia page for Docker Swarm node detail (spec 0114). */
import { Route } from "wouter";
import { NodePage } from "../../../web/src/modules/docker/NodePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerNodePage() {
  return (
    <MockupScreen>
      <Route path="/docker/nodes/:id" component={NodePage} />
    </MockupScreen>
  );
}
