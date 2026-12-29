/** Mockup Inertia page for single-machine package update (spec 0119). */
import { Route } from "wouter";
import { MachineUpdatePage } from "../../../web/src/modules/machines/MachineUpdatePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesUpdateSinglePage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/update" component={MachineUpdatePage} />
    </MockupScreen>
  );
}
