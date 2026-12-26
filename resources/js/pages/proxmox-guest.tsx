/**
 * Mockup Inertia page for one VM or container of Proxmox (specs 0090 to 0092 and 0095 to 0097).
 * The snapshots, the backups, the bridges and the ISOs come from the mockup shell, which answers their routes.
 * `?cloudinit=no-drive` and `?cloudinit=pending` show the other states of the cloud-init.
 */
import { usePage } from "@inertiajs/react";
import { ApiError } from "../../../web/src/lib/api.ts";
import type { ProxmoxCloudInit, ProxmoxData, ProxmoxGuestData } from "../../../web/src/lib/types.ts";
import { GuestDetailPage } from "../../../web/src/modules/proxmox/GuestDetailPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupProxmoxGuestPage() {
  const { data, places, cloudInits } = usePage().props as unknown as { data: ProxmoxGuestData | null; places: ProxmoxData; cloudInits?: Record<string, ProxmoxCloudInit> };
  const asked = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("cloudinit");
  const cloudInit = asked ? cloudInits?.[asked] : undefined;
  const sample = data && cloudInit ? { ...data, guest: { ...data.guest, cloudInit } } : data;
  return (
    <MockupScreen>
      <GuestDetailPage connection="casa" vmid="100" load={async () => sample ?? Promise.reject(new ApiError(404, "not_found", "not_found"))} loadPlaces={async () => places} />
    </MockupScreen>
  );
}
