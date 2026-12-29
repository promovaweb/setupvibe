/** Mockup Inertia page for single-machine action history (spec 0119). */
import { Route } from "wouter";
import { MachineRunsPage } from "../../../web/src/modules/machines/MachineRunsPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesRunsSinglePage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/runs" component={MachineRunsPage} />
    </MockupScreen>
  );
}
