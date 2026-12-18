/**
 * Mockup Inertia page for the QEMU module screen (spec 0082, T008).
 */
import { QemuPage } from "../../../web/src/modules/qemu/QemuPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupQemuPage() {
  return (
    <MockupScreen>
      <QemuPage />
    </MockupScreen>
  );
}
