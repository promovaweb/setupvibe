/**
 * Shared sub-components for Proxmox cloud-init snippets (spec 0104, spec 0111).
 * Full-page detail lives in `SnippetDetailPage.tsx`.
 */
import { Info } from "lucide-react";
import { Link } from "wouter";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxSnippetContentData, ProxmoxSnippetUse } from "../../lib/types.ts";
import { machineName, partsText } from "./files.ts";
import { guestHref } from "./model.ts";

/** The machines that have the file, with the part each one takes from it. */
export function SnippetUsers({ usedBy, connection }: { usedBy: readonly ProxmoxSnippetUse[]; /** Links each one to its page; a dialog leaves it out. */ connection?: string }) {
  const { t } = useI18n();
  if (!usedBy.length) return <>{t("pve.fl.noneUses")}</>;
  return (
    <ul className="flex flex-col gap-1">
      {usedBy.map((guest) => (
        <li key={guest.vmid} className="flex flex-wrap items-baseline gap-x-2">
          {connection ? (
            <Link href={guestHref(connection, guest.vmid)} className="min-w-0 break-words text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
              {machineName(guest)}
            </Link>
          ) : (
            <span className="font-medium">{machineName(guest)}</span>
          )}
          <span className="text-ink-2">{partsText(guest.parts, t)}</span>
        </li>
      ))}
    </ul>
  );
}

export type LoadSnippetContent = (connection: string, volume: string, node: string) => Promise<ProxmoxSnippetContentData>;

/** What a plan says about the machines whose configuration was not read. */
export function UncheckedNote({ names }: { names: string }) {
  const { t } = useI18n();
  if (!names) return null;
  return (
    <Alert variant="warning" role="note">
      <Info aria-hidden="true" />
      <AlertDescription>{t("pve.fl.unchecked", { names })}</AlertDescription>
    </Alert>
  );
}
