/** Mockup Inertia page for New SSH key CLI command (spec 0118). */
import { MachineKeyNewPage } from "../../../web/src/modules/machines/MachineKeyNewPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesKeyNewPage() {
  return (
    <MockupScreen>
      <MachineKeyNewPage />
    </MockupScreen>
  );
}
