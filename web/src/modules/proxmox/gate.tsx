/**
 * The gate of the Proxmox pages (spec 0090). The list of modules of the
 * service comes from the screens of the TUI, and the edition decides who has
 * Proxmox; until the TUI registers its screen, the edition alone answers.
 */
import type { ComponentType } from "react";
import { PROXMOX_EDITIONS } from "../../app/modules.ts";
import { useApp } from "../../app/state.tsx";
import { ofEdition } from "../../features/modules/MissingModule.tsx";

/** Renders the page on the editions that manage Proxmox; the others get the missing-module page. */
export function ofProxmox(Page: ComponentType): ComponentType {
  const Listed = ofEdition("proxmox", Page);
  return function ProxmoxGate() {
    const { system } = useApp();
    return system && PROXMOX_EDITIONS.has(system.edition) ? <Page /> : <Listed />;
  };
}
