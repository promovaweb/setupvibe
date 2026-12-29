/** Mockup Inertia page for Tailscale Credential view (spec 0117). */
import { TailscalePage } from "../../../web/src/modules/tailscale/TailscalePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleCredentialPage() {
  return (
    <MockupScreen>
      <TailscalePage />
    </MockupScreen>
  );
}
