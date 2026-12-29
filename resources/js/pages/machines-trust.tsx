/** Mockup Inertia page for Machine host identity trust (spec 0118). */
import { Route } from "wouter";
import { MachineTrustPage } from "../../../web/src/modules/machines/MachineTrustPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesTrustPage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/trust" component={MachineTrustPage} />
    </MockupScreen>
  );
}
