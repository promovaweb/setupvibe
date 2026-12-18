/**
 * Mockup Inertia page for the Settings screen (spec 0082, T008).
 */
import { SettingsPage } from "../../../web/src/features/settings/SettingsPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupSettingsPage() {
  return (
    <MockupScreen>
      <SettingsPage />
    </MockupScreen>
  );
}
