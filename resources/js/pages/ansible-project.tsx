/**
 * Mockup Inertia page for one project of Ansible (spec 0109). `?tab=secrets`,
 * `keys` and `doctor` open each part, `?env=homologacao` the other environment,
 * and `?show=` a state that is not one of the variants: `no-ansible`,
 * `missing-key`, `wrong-key`, `cut-rotation`, `gone` and `no-inventory`.
 */
import { useEffect } from "react";
import { usePage } from "@inertiajs/react";
import { useLocation } from "wouter";
import type { ProjectState } from "../../../mockup/data/ansible.ts";
import { ProjectPage } from "../../../web/src/modules/ansible/ProjectPage.tsx";
import type { AnsibleSample } from "../../../web/tests/modules/fixtures.ts";
import { MockupScreen, setMockupAnsible } from "../lib/mockup-shell.tsx";

const asked = () => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);

/** The router of the mockup starts without a query: what the address asks is opened once. */
function OpenAsked() {
  const [path, navigate] = useLocation();
  useEffect(() => {
    const kept = new URLSearchParams([...asked()].filter(([name]) => ["tab", "env", "group", "host", "secret", "filter"].includes(name))).toString();
    if (kept) navigate(`${path}?${kept}`, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function MockupAnsibleProjectPage() {
  const props = usePage().props as unknown as { ansible: AnsibleSample; project: string; states: Record<ProjectState, { ansible: AnsibleSample; project: string }> };
  const shown = props.states[asked().get("show") as ProjectState] ?? props;
  setMockupAnsible(shown.ansible);
  return (
    <MockupScreen>
      <OpenAsked />
      <ProjectPage project={shown.project} />
    </MockupScreen>
  );
}
