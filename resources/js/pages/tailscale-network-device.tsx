/** Mockup Inertia page for Tailscale Network device detail (spec 0117). */
import { Route } from "wouter";
import { NetworkDevicePage } from "../../../web/src/modules/tailscale/NetworkDevicePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupTailscaleNetworkDevicePage() {
  return (
    <MockupScreen>
      <Route path="/tailscale/network/devices/:id" component={NetworkDevicePage} />
    </MockupScreen>
  );
}
