/**
 * Mockup Inertia page for the Proxmox screen (specs 0090, 0092 to 0095 and 0099 to 0105, and 0107).
 * The backups, the backup jobs, the images, the catalog, the bridges, the network, the storages, the access, the firewall, the cluster, the files, the disks and the history of the storages come from the mockup shell, which answers their routes.
 * By default the first server is of a token, which reads no content of cloud-init and wipes no disk; `?mode=local` makes it a local connection.
 */
import { usePage } from "@inertiajs/react";
import type { ProxmoxData } from "../../../web/src/lib/types.ts";
import { ProxmoxPage } from "../../../web/src/modules/proxmox/ProxmoxPage.tsx";
import { isLocalMode, MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupProxmoxPage() {
  const sample = usePage().props.data as ProxmoxData | null;
  const data = sample && isLocalMode() ? { ...sample, connections: sample.connections.map((entry, index) => (index ? entry : { ...entry, mode: "local" as const, url: null, tokenId: null })) } : sample;
  return (
    <MockupScreen>
      <ProxmoxPage load={async () => data ?? Promise.reject(new Error("mockup"))} />
    </MockupScreen>
  );
}
