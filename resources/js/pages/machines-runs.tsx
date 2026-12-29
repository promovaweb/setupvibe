/** Mockup Inertia page for all-machines action history (spec 0119). */
import { MachinesRunsView } from "../../../web/src/modules/machines/MachinesRunsView.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinesRunsPage() {
  return (
    <MockupScreen>
      <MachinesRunsView />
    </MockupScreen>
  );
}
