/** Mockup Inertia page for one playbook of Ansible (spec 0110). The mockup shell answers every read and plan from the sample of the page props. */
import { usePage } from "@inertiajs/react";
import { PlaybookPage } from "../../../web/src/modules/ansible/PlaybookPage.tsx";
import type { AnsibleSample } from "../../../web/tests/modules/fixtures.ts";
import { MockupScreen, setMockupAnsible } from "../lib/mockup-shell.tsx";

export default function MockupAnsiblePlaybookPage() {
  setMockupAnsible((usePage().props as unknown as { ansible: AnsibleSample }).ansible);
  return (
    <MockupScreen>
      <PlaybookPage />
    </MockupScreen>
  );
}
