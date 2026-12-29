/** Mockup Inertia page for single-machine terminal CLI card (spec 0119). */
import { Route } from "wouter";
import { MachineTerminalPage } from "../../../web/src/modules/machines/MachineTerminalPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesTerminalPage() {
  return (
    <MockupScreen>
      <Route path="/machines/:name/terminal" component={MachineTerminalPage} />
    </MockupScreen>
  );
}
