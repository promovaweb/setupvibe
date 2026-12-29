/** Mockup Inertia page for Tailscale Credential remove (spec 0117). */
import { CredentialRemovePage } from "../../../web/src/modules/tailscale/CredentialRemovePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleCredentialRemovePage() {
  return (
    <MockupScreen>
      <CredentialRemovePage />
    </MockupScreen>
  );
}
