/** The gate of the Ansible pages (spec 0109): the edition decides who has the module, as with Proxmox. */
import type { ComponentType } from "react";
import { ANSIBLE_EDITIONS } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { ofEdition } from "../../features/modules/MissingModule.tsx";

/** Renders the page on the editions that manage Ansible; the others get the missing-module page. */
export function ofAnsible(Page: ComponentType): ComponentType {
  const Listed = ofEdition("ansible", Page);
  return function AnsibleGate() {
    const { system } = useApp();
    return system && ANSIBLE_EDITIONS.has(system.edition) ? <Page /> : <Listed />;
  };
}
