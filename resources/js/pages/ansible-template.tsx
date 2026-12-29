/** Mockup Inertia page for one template of playbook of Ansible (spec 0113). The mockup shell answers every read and plan from the sample of the page props. */
import { usePage } from "@inertiajs/react";
import { TemplatePage } from "../../../web/src/modules/ansible/TemplatePage.tsx";
import type { AnsibleSample } from "../../../web/tests/modules/fixtures.ts";
import { MockupScreen, setMockupAnsible } from "../lib/mockup-shell.tsx";

export default function MockupAnsibleTemplatePage() {
  setMockupAnsible((usePage().props as unknown as { ansible: AnsibleSample }).ansible);
  return (
    <MockupScreen>
      <TemplatePage />
    </MockupScreen>
  );
}
