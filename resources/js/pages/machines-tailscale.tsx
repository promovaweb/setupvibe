/** Mockup Inertia page for Multi-machine Tailscale install (spec 0118). */
import { MachinesTailscalePage } from "../../../web/src/modules/machines/MachinesTailscalePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesTailscalePage() {
  return (
    <MockupScreen>
      <MachinesTailscalePage />
    </MockupScreen>
  );
}
