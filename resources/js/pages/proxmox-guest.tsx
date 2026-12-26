/**
 * Mockup Inertia page for one VM or container of Proxmox (spec 0090).
 */
import { usePage } from "@inertiajs/react";
import { ApiError } from "../../../web/src/lib/api.ts";
import type { ProxmoxGuestData } from "../../../web/src/lib/types.ts";
import { GuestDetailPage } from "../../../web/src/modules/proxmox/GuestDetailPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupProxmoxGuestPage() {
  const data = usePage().props.data as ProxmoxGuestData | null;
  return (
    <MockupScreen>
      <GuestDetailPage connection="casa" vmid="100" load={async () => data ?? Promise.reject(new ApiError(404, "not_found", "not_found"))} />
    </MockupScreen>
  );
}
