/** Mockup Inertia page for Machine detail (spec 0118). */
import { Route } from "wouter";
import { MachinePage } from "../../../web/src/modules/machines/MachinePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesDetailPage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name" component={MachinePage} />
    </MockupScreen>
  );
}
