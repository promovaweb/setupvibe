/**
 * The cloud-init drive of a VM (spec 0097, T034). Adding asks only the
 * storage, among the ones of the node that take disks of VMs. Removing deletes
 * the volume, which Proxmox makes again from the fields, so it asks no text.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { HardDrive, ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxCloudInit, ProxmoxData, ProxmoxGuestDetail } from "../../lib/types.ts";
import { cloudInitDriveRequest, driveLines } from "./cloudinit.ts";
import { usePlaces } from "./GuestDiskDialog.tsx";
import { cloneStorages, focusField, taskLines } from "./model.ts";
import { usePlannedForm } from "./usePlannedForm.ts";

interface CloudInitDriveDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "node" | "status">;
  /** The drive to take out; without it, the VM gets one. */
  remove?: NonNullable<ProxmoxCloudInit["drive"]>;
  onClose(changed: boolean): void;
  /** The read of the storages; the mockup and the stories give their own. */
  load?(): Promise<ProxmoxData>;
}

export function CloudInitDriveDialog({ remove, load, ...common }: CloudInitDriveDialogProps) {
  return remove ? <DriveRemove {...common} drive={remove} /> : <DriveAdd {...common} load={load} />;
}

function DriveRemove({ connection, guest, drive, onClose }: Pick<CloudInitDriveDialogProps, "connection" | "guest" | "onClose"> & { drive: NonNullable<ProxmoxCloudInit["drive"]> }) {
  const { t } = useI18n();
  const { vmid, name, status } = guest;
  const { volume } = drive;
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.ci.removeOf", { name }),
      request: cloudInitDriveRequest(connection, vmid, null),
      warning: [t("pve.ci.removeLoss", { volume }), ...(status === "stopped" ? [] : [t("pve.ci.driveWaits")])].join(" "),
      destructive: true,
      done: t("pve.ci.removed"),
      summary: (view) => [...driveLines(view, t), ...taskLines(view, t)],
    }),
    [connection, vmid, name, status, volume, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}

function DriveAdd({ connection, guest, onClose, load = api.proxmox }: Omit<CloudInitDriveDialogProps, "remove">) {
  const { t } = useI18n();
  const formId = useId();
  const { vmid, name, node } = guest;
  const [chosen, setChosen] = useState("");
  const [missing, setMissing] = useState(false);
  const { planned, setPlanned, leave, settle } = usePlannedForm<string>(onClose);
  const places = usePlaces(connection, load);
  const storages = cloneStorages(places.data?.storage ?? [], node, "vm");
  const storage = storages.find((entry) => entry === chosen) ?? (storages.length === 1 ? storages[0]! : "");
  const title = t("pve.ci.addTo", { name });
  const waits = guest.status === "stopped" ? undefined : t("pve.ci.driveWaits");

  const ask = useMemo<OperationAsk | undefined>(
    () => (planned ? { title, request: cloudInitDriveRequest(connection, vmid, planned), warning: waits, done: t("pve.ci.added", { name }), summary: (view) => [...driveLines(view, t), ...taskLines(view, t)] } : undefined),
    [planned, title, connection, vmid, name, waits, t],
  );
  // The field shows up when the storages are read.
  const ready = !ask && storages.length > 0;
  useEffect(() => {
    if (ready) focusField(document.getElementById(formId), "storage");
  }, [ready, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={settle} />
      </div>
    );
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!storages.length) return;
    if (storage) return setPlanned(storage);
    setMissing(true);
    focusField(event.currentTarget, "storage");
  };
  return (
    <Dialog
      title={title}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!storages.length}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        {places.data ? (
          storages.length ? (
            <>
              <Field label={t("pve.storage")} help={t("pve.cr.storageHelp")} error={missing && !storage ? t("pve.e.createStorage") : undefined}>
                {(tie) => (
                  <Select {...tie} name="storage" value={storage} onChange={(event) => setChosen(event.target.value)}>
                    {storage ? null : <option value="">{t("pve.choose")}</option>}
                    {storages.map((entry) => (
                      <option key={entry} value={entry}>
                        {entry}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              {waits ? (
                <Alert variant="warning" role="note">
                  <TriangleAlert aria-hidden="true" />
                  <AlertDescription>{waits}</AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : (
            <EmptyNote icon={HardDrive} title={t("pve.ci.noStorage")} body={t("pve.cr.noStorage")} />
          )
        ) : places.failed ? (
          <ErrorNote message={t("pve.dk.placesError")} hint={t("pve.errorHint")} retryLabel={t("app.retry")} onRetry={places.reload} className="py-2" />
        ) : (
          <div role="status" aria-label={t("pve.cr.reading")} aria-busy="true" className="flex flex-col gap-3">
            <Skeleton className="h-14 w-full" />
          </div>
        )}
      </form>
    </Dialog>
  );
}
