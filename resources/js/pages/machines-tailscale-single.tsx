/** Mockup Inertia page for Single machine Tailscale page (spec 0118). */
import { Route } from "wouter";
import { MachineTailscalePage } from "../../../web/src/modules/machines/MachineTailscalePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesTailscaleSinglePage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/tailscale" component={MachineTailscalePage} />
    </MockupScreen>
  );
}
