/**
 * Mockup Inertia page for the Machine module screen (spec 0082, T008).
 */
import { MachinePage } from "../../../web/src/modules/machine/MachinePage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupMachinePage() {
  return (
    <MockupScreen>
      <MachinePage />
    </MockupScreen>
  );
}
