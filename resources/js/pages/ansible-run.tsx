/**
 * Mockup Inertia page for one run of Ansible (spec 0110). `?show=` opens a
 * state that is not one of the variants: `running`, `succeeded`,
 * `simulated`, `cancelled`, `timed-out`, `interrupted` and `adhoc`.
 */
import { useEffect } from "react";
import { usePage } from "@inertiajs/react";
import { useLocation } from "wouter";
import type { RunState } from "../../../mockup/data/ansible.ts";
import { RunPage } from "../../../web/src/modules/ansible/RunPage.tsx";
import type { AnsibleSample } from "../../../web/tests/modules/fixtures.ts";
import { MockupScreen, setMockupAnsible } from "../lib/mockup-shell.tsx";

function OpenAsked({ states }: { states: Record<RunState, string> }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    const at = states[new URLSearchParams(window.location.search).get("show") as RunState];
    if (at) navigate(at, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function MockupAnsibleRunPage() {
  const { ansible, states } = usePage().props as unknown as { ansible: AnsibleSample; states: Record<RunState, string> };
  setMockupAnsible(ansible);
  return (
    <MockupScreen>
      <OpenAsked states={states} />
      <RunPage />
    </MockupScreen>
  );
}
