/** Mockup Inertia page for Tailscale Network prepare (spec 0117). */
import { NetworkPreparePage } from "../../../web/src/modules/tailscale/NetworkPreparePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleNetworkPreparePage() {
  return (
    <MockupScreen>
      <NetworkPreparePage />
    </MockupScreen>
  );
}
