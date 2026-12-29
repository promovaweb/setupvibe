/** Mockup Inertia page for Machine key remove (spec 0118). */
import { Route } from "wouter";
import { MachineKeyRemovePage } from "../../../web/src/modules/machines/MachineKeyRemovePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesKeyRemovePage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/keys/remove" component={MachineKeyRemovePage} />
    </MockupScreen>
  );
}
