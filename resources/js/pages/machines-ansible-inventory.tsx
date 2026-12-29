/** Mockup Inertia page for exporting machines to Ansible inventory (spec 0119). */
import { MachinesAnsibleInventoryPage } from "../../../web/src/modules/machines/MachinesAnsibleInventoryPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesAnsibleInventoryPage() {
  return (
    <MockupScreen>
      <MachinesAnsibleInventoryPage />
    </MockupScreen>
  );
}
