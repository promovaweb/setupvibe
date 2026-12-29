/** Mockup Inertia page for Tailscale Credential connect (spec 0117). */
import { CredentialConnectPage } from "../../../web/src/modules/tailscale/CredentialConnectPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleCredentialConnectPage() {
  return (
    <MockupScreen>
      <CredentialConnectPage />
    </MockupScreen>
  );
}
