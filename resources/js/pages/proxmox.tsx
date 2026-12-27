/**
 * Mockup Inertia page for the Proxmox screen (specs 0090, 0092 to 0095 and 0099 to 0103).
 * The backups, the backup jobs, the images, the catalog, the bridges, the network, the storages, the access, the firewall and the cluster come from the mockup shell, which answers their routes.
 */
import { usePage } from "@inertiajs/react";
import type { ProxmoxData } from "../../../web/src/lib/types.ts";
import { ProxmoxPage } from "../../../web/src/modules/proxmox/ProxmoxPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupProxmoxPage() {
  const data = usePage().props.data as ProxmoxData | null;
  return (
    <MockupScreen>
      <ProxmoxPage load={async () => data ?? Promise.reject(new Error("mockup"))} />
    </MockupScreen>
  );
}
