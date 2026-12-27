/**
 * Cloud-init of a VM on its detail (spec 0097, T034): the drive, the fields it
 * carries and, with it, what is not in the image yet. The fields stay without
 * a drive, so they are shown and edited all the same. The page reads the guest
 * again after each result.
 */
import { useMemo, useState } from "react";
import { FileCog, Plus, TriangleAlert } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader } from "../../components/ui/misc.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxCloudInit, ProxmoxData, ProxmoxGuestDetail } from "../../lib/types.ts";
import { cloudInitRegenerateRequest, fieldNames, networkParts, readWarning } from "./cloudinit.ts";
import { CloudInitDriveDialog } from "./CloudInitDriveDialog.tsx";
import { CloudInitDumpDialog, type LoadCloudInitDump } from "./CloudInitDumpDialog.tsx";
import { customParts, PART_LABELS, PARTS } from "./files.ts";
import { GuestCloudInitDialog } from "./GuestCloudInitDialog.tsx";
import { Meta } from "./Meta.tsx";

interface GuestCloudInitSectionProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "node" | "status">;
  cloudInit: ProxmoxCloudInit;
  /** Something ran: the page reads the guest again. */
  onChanged(): void;
  /** The read of the storages a new drive may use. */
  loadPlaces?(): Promise<ProxmoxData>;
  loadDump?: LoadCloudInitDump;
}

function RegenerateDialog({ connection, guest, pending, onClose }: Pick<GuestCloudInitSectionProps, "connection" | "guest"> & { pending: string[] | null; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const { vmid, name, status } = guest;
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.ci.regenerateOf", { name }),
      request: cloudInitRegenerateRequest(connection, vmid),
      warning: [pending?.length ? t("pve.ci.enters", { fields: fieldNames(pending, t) }) : t("pve.ci.noPending"), ...(status === "stopped" ? [] : [t("pve.ci.nextStart")])].join(" "),
      done: t("pve.ci.regenerated"),
    }),
    [connection, vmid, name, status, pending, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}

export function GuestCloudInitSection({ connection, guest, cloudInit, onChanged, loadPlaces, loadDump }: GuestCloudInitSectionProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState<"edit" | "dump" | "regenerate" | "add" | "remove">();
  const { drive, sshKeys, networks, pending, warning } = cloudInit;
  const close = (changed: boolean) => {
    setOpen(undefined);
    if (changed) onChanged();
  };
  const files = customParts(cloudInit);
  const own = PARTS.filter((part) => files[part]);
  const keys = sshKeys.length ? (
    <>
      <span>{t("pve.ci.keyCount", { n: sshKeys.length })}</span>
      <ul className="mt-1 flex flex-col gap-1.5">
        {sshKeys.map((key, index) => (
          <li key={key.fingerprint ?? index}>{key.key === null ? t("pve.ci.unreadKey") : <Meta items={[<span className="font-mono">{key.type}</span>, key.comment]} />}</li>
        ))}
      </ul>
    </>
  ) : (
    t("pve.ci.validNone")
  );
  return (
    <Panel aria-labelledby="sv-pve-cloudinit" className="h-auto">
      <PanelHeader id="sv-pve-cloudinit" title="Cloud-init" icon={FileCog}>
        {guest.status === "unknown" ? null : (
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setOpen("edit")}>{t("pve.edit")}</Button>
            {drive ? (
              <>
                <Button onClick={() => setOpen("dump")}>{t("pve.ci.dump")}</Button>
                <Button onClick={() => setOpen("regenerate")}>{t("pve.ci.regenerate")}</Button>
                <Button onClick={() => setOpen("remove")}>{t("pve.ci.remove")}</Button>
              </>
            ) : (
              <Button onClick={() => setOpen("add")}>
                <Plus size={16} aria-hidden="true" />
                {t("pve.ci.add")}
              </Button>
            )}
          </div>
        )}
      </PanelHeader>
      <div className="flex flex-col gap-4 p-4 wrap-anywhere">
        {drive ? null : <p className="measure text-sm text-ink-2">{t("pve.ci.noDriveBody")}</p>}
        {pending?.length ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{t("pve.ci.pending", { fields: fieldNames(pending, t) })}</AlertDescription>
          </Alert>
        ) : null}
        {warning ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{readWarning(warning, t)}</AlertDescription>
          </Alert>
        ) : null}
        <Facts
          columns
          rows={[
            [t("pve.ci.drive"), drive ? <Meta className="font-mono" items={[drive.id, drive.volume]} /> : t("pve.ci.noDrive")],
            [t("pve.ci.user"), cloudInit.user ?? t("pve.ci.userDefault")],
            [t("pve.ci.password"), t(cloudInit.passwordSet ? "pve.ci.passwordSet" : "pve.ci.noPassword")],
            [t("pve.ci.keys"), keys],
            ...networks.map((card) => [t("pve.ci.networkOf", { net: card.net }), <Meta key={card.net} items={[card.bridge, ...networkParts(card, t)]} />] as const),
            [t("pve.ci.nameserver"), cloudInit.nameserver ? <span className="num">{cloudInit.nameserver}</span> : t("pve.ci.fromNode")],
            [t("pve.ci.searchdomain"), cloudInit.searchdomain ?? t("pve.ci.fromNode")],
            [t("pve.ci.upgrade"), t(cloudInit.upgrade ? "vm.d.yes" : "vm.d.no")],
            ...(cloudInit.type ? [[t("pve.im.kind"), cloudInit.type] as const] : []),
            ...(own.length
              ? [
                  [
                    t("pve.fl.own"),
                    <ul className="flex flex-col gap-1.5">
                      {own.map((part) => (
                        <li key={part}>
                          <span className="block text-ink-2">{t(PART_LABELS[part])}</span>
                          <span className="font-mono">{files[part]}</span>
                          {cloudInit.customFiles?.[part]?.exists === false ? <span className="block text-warn">{t("pve.fl.ownMissing")}</span> : null}
                        </li>
                      ))}
                    </ul>,
                  ] as const,
                ]
              : []),
          ]}
        />
      </div>
      {open === "edit" ? <GuestCloudInitDialog connection={connection} guest={guest} cloudInit={cloudInit} onClose={close} /> : null}
      {open === "dump" ? <CloudInitDumpDialog connection={connection} guest={guest} custom={cloudInit.custom} load={loadDump} onClose={() => close(false)} /> : null}
      {open === "regenerate" ? <RegenerateDialog connection={connection} guest={guest} pending={pending} onClose={close} /> : null}
      {open === "add" ? <CloudInitDriveDialog connection={connection} guest={guest} load={loadPlaces} onClose={close} /> : null}
      {open === "remove" && drive ? <CloudInitDriveDialog connection={connection} guest={guest} remove={drive} onClose={close} /> : null}
    </Panel>
  );
}
