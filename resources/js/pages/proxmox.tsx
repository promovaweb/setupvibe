/**
 * Mockup Inertia page for the Proxmox screen (specs 0090, 0092 to 0095, 0099 and 0100).
 * The backups, the backup jobs, the images, the catalog, the bridges, the network and the storages come from the mockup shell, which answers their routes.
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
