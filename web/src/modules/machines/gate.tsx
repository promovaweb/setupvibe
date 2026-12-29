/**
 * Edition gate for the managed SSH machines pages (spec 0118, DEC-002).
 * Renders the page on Remote, Server, Linux and Omarchy; other editions get
 * the missing-module page.
 */
import type { ComponentType } from "react";
import { MACHINES_EDITIONS } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { ofEdition } from "../../features/modules/MissingModule.tsx";

export function ofMachines(Page: ComponentType): ComponentType {
  const Listed = ofEdition("machines", Page);
  return function MachinesGate() {
    const { system } = useApp();
    return system && MACHINES_EDITIONS.has(system.edition) ? <Page /> : <Listed />;
  };
}
