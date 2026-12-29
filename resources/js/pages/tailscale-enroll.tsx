/** Mockup Inertia page for Tailscale Enroll page (spec 0117). */
import { EnrollPage } from "../../../web/src/modules/tailscale/EnrollPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleEnrollPage() {
  return (
    <MockupScreen>
      <EnrollPage />
    </MockupScreen>
  );
}
