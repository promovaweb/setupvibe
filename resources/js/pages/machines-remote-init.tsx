/** Mockup Inertia page for single-machine SetupVibe remote init (spec 0119). */
import { Route } from "wouter";
import { MachineRemoteInitPage } from "../../../web/src/modules/machines/MachineRemoteInitPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesRemoteInitPage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/remote-init" component={MachineRemoteInitPage} />
    </MockupScreen>
  );
}
