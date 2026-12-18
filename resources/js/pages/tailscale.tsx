/**
 * Mockup Inertia page for the Tailscale module screen (spec 0082, T008).
 */
import { TailscalePage } from "../../../web/src/modules/tailscale/TailscalePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscalePage() {
  return (
    <MockupScreen>
      <TailscalePage />
    </MockupScreen>
  );
}
