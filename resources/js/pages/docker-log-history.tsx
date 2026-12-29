/** Mockup Inertia page for Docker log history sources list (spec 0115). */
import { LogHistorySourcesPage } from "../../../web/src/modules/docker/LogHistorySourcesPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDockerLogHistoryPage() {
  return (
    <MockupScreen>
      <LogHistorySourcesPage />
    </MockupScreen>
  );
}
