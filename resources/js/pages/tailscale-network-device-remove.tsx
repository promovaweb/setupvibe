/** Mockup Inertia page for Tailscale Network device remove (spec 0117). */
import { Route } from "wouter";
import { NetworkDeviceRemovePage } from "../../../web/src/modules/tailscale/NetworkDeviceRemovePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleNetworkDeviceRemovePage() {
  return (
    <MockupScreen>
      <Route path="/tailscale/network/devices/:id/remove" component={NetworkDeviceRemovePage} />
    </MockupScreen>
  );
}
