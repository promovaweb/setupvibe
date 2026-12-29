/** Mockup Inertia page for Import preview by source (spec 0118). */
import { Route } from "wouter";
import { MachinesImportSourcePage } from "../../../web/src/modules/machines/MachinesImportSourcePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesImportSourcePage() {
  return (
    <MockupScreen>
      <Route path="/machines/import/:source" component={MachinesImportSourcePage} />
    </MockupScreen>
  );
}
