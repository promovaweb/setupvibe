/**
 * Mockup Inertia page that edits a Proxmox server (spec 0120).
 * The default variant opens the form filled in; the error variant has the certificate of the server expired; the empty one has no server.
 * Saving answers at once, and an address with "fora" fails the test, so "Salvar assim mesmo" shows; it saves without the test.
 */
import { usePage } from "@inertiajs/react";
import { ApiError } from "../../../web/src/lib/api.ts";
import type { ProxmoxConnectionEdit, ProxmoxData } from "../../../web/src/lib/types.ts";
import { ConnectionEditPage } from "../../../web/src/modules/proxmox/ConnectionEditPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

async function save(_name: string, body: ProxmoxConnectionEdit) {
  if (body.test !== false && body.url?.includes("fora")) throw new ApiError(502, "network_or_api", "The server did not answer. Nothing was saved.", undefined, undefined, { kind: "unreachable", saved: false });
  return { changed: true };
}

export default function MockupProxmoxConnectionEditPage() {
  const data = usePage().props.data as ProxmoxData | null;
  return (
    <MockupScreen>
      <ConnectionEditPage connection="casa" load={async () => data ?? Promise.reject(new Error("mockup"))} save={save} />
    </MockupScreen>
  );
}
