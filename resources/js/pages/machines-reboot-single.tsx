/** Mockup Inertia page for single-machine safe reboot (spec 0119). */
import { Route } from "wouter";
import { MachineRebootPage } from "../../../web/src/modules/machines/MachineRebootPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesRebootSinglePage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/reboot" component={MachineRebootPage} />
    </MockupScreen>
  );
}
