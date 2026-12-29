/** Mockup Inertia page for Docker log history source detail (spec 0115). */
import { Route } from "wouter";
import { LogHistorySourcePage } from "../../../web/src/modules/docker/LogHistorySourcePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerLogHistorySourcePage() {
  return (
    <MockupScreen>
      <Route path="/docker/logs/history/:kind/:ref" component={LogHistorySourcePage} />
    </MockupScreen>
  );
}
