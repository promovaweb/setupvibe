/**
 * The configuration Proxmox generates for a VM (spec 0097, T034), in its three
 * parts. The service already masked every password, and the text is shown as it
 * came. A VM with files of its own gets those instead, which is said above.
 */
import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxCloudInitDump, ProxmoxCloudInitDumpType, ProxmoxGuestDetail } from "../../lib/types.ts";
import { failureKey, failureKind } from "./model.ts";
import { useNodeRead } from "./useNodeRead.ts";

const PARTS = [["user", "pve.ci.user"], ["network", "pve.cr.g.network"], ["meta", "pve.ci.part.meta"]] as const;

export type LoadCloudInitDump = (connection: string, vmid: number, type: ProxmoxCloudInitDumpType) => Promise<ProxmoxCloudInitDump>;

interface CloudInitDumpDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name">;
  /** Files of the node that the VM uses instead of the generated ones. */
  custom: string | null;
  onClose(): void;
  /** The read of one part; the stories give their own. */
  load?: LoadCloudInitDump;
}

export function CloudInitDumpDialog({ connection, guest, custom, onClose, load = api.proxmoxCloudInitDump }: CloudInitDumpDialogProps) {
  const { t } = useI18n();
  const [part, setPart] = useState<ProxmoxCloudInitDumpType>("user");
  const dump = useNodeRead(connection, `${guest.vmid}/${part}`, () => load(connection, guest.vmid, part));
  const reason = failureKey(failureKind(dump.cause));
  return (
    <Dialog variant="wide" title={t("pve.ci.dumpOf", { name: guest.name })} onClose={onClose} footer={<Button onClick={onClose}>{t("op.close")}</Button>}>
      <div className="flex flex-col gap-3">
        <Segmented<ProxmoxCloudInitDumpType> label={t("pve.ci.part")} value={part} onChange={setPart} options={PARTS.map(([value, label]) => ({ value, label: t(label) }))} />
        {custom ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription className="wrap-anywhere">{t("pve.ci.customWarn", { files: custom })}</AlertDescription>
          </Alert>
        ) : null}
        {dump.failed ? (
          <ErrorNote message={t("pve.ci.dumpError")} hint={`${t(reason)} ${t(`${reason}.fix`)}`} retryLabel={t("app.retry")} onRetry={dump.reload} className="py-2" />
        ) : dump.value ? (
          // The keyboard scrolls it: the text may be longer and wider than its box.
          <pre role="region" aria-label={t(PARTS.find(([value]) => value === part)![1])} tabIndex={0} className="max-h-[26rem] min-h-40 overflow-auto rounded-md border border-rule bg-well px-3 py-2.5 font-mono text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {dump.value.text}
          </pre>
        ) : (
          <div role="status" aria-label={t("pve.cr.reading")} aria-busy="true">
            <Skeleton className="h-40 w-full" />
          </div>
        )}
      </div>
    </Dialog>
  );
}
