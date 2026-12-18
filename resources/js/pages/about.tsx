/**
 * Mockup Inertia page for the About module screen (spec 0082, T008).
 */
import { AboutPage } from "../../../web/src/modules/about/AboutPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupAboutPage() {
  return (
    <MockupScreen>
      <AboutPage />
    </MockupScreen>
  );
}
