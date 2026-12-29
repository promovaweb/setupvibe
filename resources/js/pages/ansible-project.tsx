/**
 * Mockup Inertia page for one project of Ansible (spec 0109). `?tab=secrets`,
 * `keys`, `doctor`, `playbooks`, `history` and the tools `galaxy`,
 * `modules`, `lint` and `templates` (spec 0113) open each part, `?env=homologacao` the other environment,
 * and `?show=` a state that is not one of the variants: `no-ansible`,
 * `missing-key`, `wrong-key`, `cut-rotation`, `gone`, `no-inventory`,
 * `no-lint`, `galaxy-empty` and `galaxy-offline`.
 */
import { useEffect } from "react";
import { usePage } from "@inertiajs/react";
import { useLocation } from "wouter";
import type { ProjectState } from "../../../mockup/data/ansible.ts";
import { ProjectPage } from "../../../web/src/modules/ansible/ProjectPage.tsx";
import { PROJECT_TABS, tabHref } from "../../../web/src/modules/ansible/routes.ts";
import type { AnsibleSample } from "../../../web/tests/modules/fixtures.ts";
import { MockupScreen, setMockupAnsible } from "../lib/mockup-shell.tsx";

const asked = () => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);

/** The router of the mockup starts without a query: the part and the environment it asks are opened once, in the path the page uses (spec 0111). */
function OpenAsked({ project }: { project: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    const tab = PROJECT_TABS.find((entry) => entry === asked().get("tab"));
    const environment = asked().get("env");
    if (tab || environment) navigate(tabHref({ project, environment: environment ?? "producao" }, tab ?? "machines"), { replace: true });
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
      <OpenAsked project={shown.project} />
      <ProjectPage project={shown.project} />
    </MockupScreen>
  );
}
