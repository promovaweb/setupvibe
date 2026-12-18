/**
 * Mockup Inertia page for the Logs module screen (spec 0082, T008).
 */
import { LogsPage } from "../../../web/src/modules/logs/LogsPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupLogsPage() {
  return (
    <MockupScreen>
      <LogsPage />
    </MockupScreen>
  );
}
