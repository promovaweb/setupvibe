/** Mockup Inertia page for Machines keys list (spec 0118). */
import { MachineKeysView } from "../../../web/src/modules/machines/MachineKeysView.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesKeysPage() {
  return (
    <MockupScreen>
      <MachineKeysView />
    </MockupScreen>
  );
}
