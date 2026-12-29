/** Mockup Inertia page for Tailscale Network view (spec 0117). */
import { TailscalePage } from "../../../web/src/modules/tailscale/TailscalePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleNetworkPage() {
  return (
    <MockupScreen>
      <TailscalePage />
    </MockupScreen>
  );
}
