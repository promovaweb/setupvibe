/** Mockup Inertia page for Tailscale Network entry key command (spec 0117). */
import { NetworkKeyPage } from "../../../web/src/modules/tailscale/NetworkKeyPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleNetworkKeyPage() {
  return (
    <MockupScreen>
      <NetworkKeyPage />
    </MockupScreen>
  );
}
