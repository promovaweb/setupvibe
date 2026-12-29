/** Mockup Inertia page for Machine key install (spec 0118). */
import { Route } from "wouter";
import { MachineKeyInstallPage } from "../../../web/src/modules/machines/MachineKeyInstallPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesKeyInstallPage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/keys/install" component={MachineKeyInstallPage} />
    </MockupScreen>
  );
}
