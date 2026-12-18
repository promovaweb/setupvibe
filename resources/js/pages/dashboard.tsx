/**
 * Mockup Inertia page for the Dashboard screen (spec 0082, T008).
 */
import { DashboardPage } from "../../../web/src/features/dashboard/DashboardPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDashboardPage() {
  return (
    <MockupScreen>
      <DashboardPage />
    </MockupScreen>
  );
}
