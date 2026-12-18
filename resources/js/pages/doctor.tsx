/**
 * Mockup Inertia page for the Doctor module screen (spec 0082, T008).
 */
import { DoctorPage } from "../../../web/src/modules/doctor/DoctorPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupDoctorPage() {
  return (
    <MockupScreen>
      <DoctorPage />
    </MockupScreen>
  );
}
