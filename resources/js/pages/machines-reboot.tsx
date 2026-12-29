/** Mockup Inertia page for multi-machine safe reboot (spec 0119). */
import { MachinesRebootPage } from "../../../web/src/modules/machines/MachinesRebootPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesRebootPage() {
  return (
    <MockupScreen>
      <MachinesRebootPage />
    </MockupScreen>
  );
}
