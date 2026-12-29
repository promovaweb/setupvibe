/** Mockup Inertia page for Machines list (spec 0118). */
import { MachinesView } from "../../../web/src/modules/machines/MachinesView.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesIndexPage() {
  return (
    <MockupScreen>
      <MachinesView />
    </MockupScreen>
  );
}
