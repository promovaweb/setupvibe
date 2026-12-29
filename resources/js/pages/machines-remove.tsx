/** Mockup Inertia page for Machine remove (spec 0118). */
import { Route } from "wouter";
import { MachineRemovePage } from "../../../web/src/modules/machines/MachineRemovePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesRemovePage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/remove" component={MachineRemovePage} />
    </MockupScreen>
  );
}
