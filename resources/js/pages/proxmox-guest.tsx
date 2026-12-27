/**
 * Mockup Inertia page for one VM or container of Proxmox (specs 0090 to 0092 and 0095 to 0098, 0104 and 0107).
 * The snapshots, the backups, the bridges, the ISOs and the history of use come from the mockup shell, which answers their routes.
 * `?cloudinit=no-drive`, `?cloudinit=pending` and `?cloudinit=own-files` show the other states of the cloud-init, and
 * `?console=no-serial`, `container`, `stopped`, `template` and `no-address` the ones of the console.
 */
import { usePage } from "@inertiajs/react";
import { ApiError } from "../../../web/src/lib/api.ts";
import type { ProxmoxCloudInit, ProxmoxData, ProxmoxGuestData, ProxmoxGuestDetail } from "../../../web/src/lib/types.ts";
import { GuestDetailPage } from "../../../web/src/modules/proxmox/GuestDetailPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

export default function MockupProxmoxGuestPage() {
  const { data, places, cloudInits, consoles } = usePage().props as unknown as { data: ProxmoxGuestData | null; places: ProxmoxData; cloudInits?: Record<string, ProxmoxCloudInit>; consoles?: Record<string, Partial<ProxmoxGuestDetail>> };
  const query = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
  const cloudInit = cloudInits?.[query.get("cloudinit") ?? ""];
  const sample = data && { ...data, guest: { ...data.guest, ...(cloudInit ? { cloudInit } : {}), ...consoles?.[query.get("console") ?? ""] } };
  return (
    <MockupScreen>
      <GuestDetailPage connection="casa" vmid="100" load={async () => sample ?? Promise.reject(new ApiError(404, "not_found", "not_found"))} loadPlaces={async () => places} />
    </MockupScreen>
  );
}
