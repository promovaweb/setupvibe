/**
 * Mockup Inertia page for the Login screen (spec 0082, T008).
 */
import { LoginPage } from "../../../web/src/features/auth/LoginPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupLoginPage() {
  return (
    <MockupScreen chrome="auth">
      <LoginPage />
    </MockupScreen>
  );
}
