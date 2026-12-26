/**
 * Mockup Inertia page for one VM or container of Proxmox (specs 0090 and 0091).
 * The snapshots come from the mockup shell, which answers their route.
 */
import { usePage } from "@inertiajs/react";
import { ApiError } from "../../../web/src/lib/api.ts";
import type { ProxmoxData, ProxmoxGuestData } from "../../../web/src/lib/types.ts";
import { GuestDetailPage } from "../../../web/src/modules/proxmox/GuestDetailPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupProxmoxGuestPage() {
  const { data, places } = usePage().props as unknown as { data: ProxmoxGuestData | null; places: ProxmoxData };
  return (
    <MockupScreen>
      <GuestDetailPage connection="casa" vmid="100" load={async () => data ?? Promise.reject(new ApiError(404, "not_found", "not_found"))} loadPlaces={async () => places} />
    </MockupScreen>
  );
}
