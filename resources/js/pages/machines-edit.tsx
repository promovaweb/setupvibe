/** Mockup Inertia page for Machine edit (spec 0118). */
import { Route } from "wouter";
import { MachineEditPage } from "../../../web/src/modules/machines/MachineEditPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesEditPage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/edit" component={MachineEditPage} />
    </MockupScreen>
  );
}
