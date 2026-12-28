/** Mockup Inertia page for the projects of Ansible (spec 0109). The mockup shell answers every read and plan from the sample of the page props. */
import { usePage } from "@inertiajs/react";
import { AnsiblePage } from "../../../web/src/modules/ansible/AnsiblePage.tsx";
import type { AnsibleSample } from "../../../web/tests/modules/fixtures.ts";
import { MockupScreen, setMockupAnsible } from "../lib/mockup-shell.tsx";

export default function MockupAnsiblePage() {
  setMockupAnsible((usePage().props as unknown as { ansible: AnsibleSample }).ansible);
  return (
    <MockupScreen>
      <AnsiblePage />
    </MockupScreen>
  );
}
