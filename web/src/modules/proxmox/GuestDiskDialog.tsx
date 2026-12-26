/**
 * Disks of a VM or container (spec 0095, T039). Adding asks the storage and
 * the size and, by type, the bus of a VM or the mount path of a container.
 * Removing keeps the volume as an unused disk, unless the toggle asks to
 * delete it, which needs the id of the guest typed. An unused disk can only be
 * deleted, and a folder of the node only taken out.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { ErrorNote } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxData, ProxmoxGuestDetail } from "../../lib/types.ts";
import { cloneStorages, DISK_BUSES, DISK_FIELDS, diskAddRequest, diskRemoveRequest, focusField, taskData, taskLines, validateDisk, type DiskErrors, type DiskValues } from "./model.ts";

type DiskGuest = Pick<ProxmoxGuestDetail, "vmid" | "name" | "type" | "node" | "status" | "disks">;

interface GuestDiskDialogProps {
  connection: string;
  guest: DiskGuest;
  /** The disk to take out; without it, the form of a new one. */
  remove?: { id: string; /** Volume, or path on the node. */ source: string; /** Null on a folder of the node. */ storage: string | null; /** Already out of the guest. */ unused?: boolean };
  onClose(changed: boolean): void;
  /** The read of the storages; the mockup and the stories give their own. */
  load?(): Promise<ProxmoxData>;
  /** Values the form opens with. */
  initial?: Partial<DiskValues>;
}

export function GuestDiskDialog({ remove, load, initial, ...common }: GuestDiskDialogProps) {
  return remove ? <DiskRemove {...common} disk={remove} /> : <DiskAdd {...common} load={load} initial={initial} />;
}

function DiskRemove({ connection, guest, disk, onClose }: Pick<GuestDiskDialogProps, "connection" | "guest" | "onClose"> & { disk: NonNullable<GuestDiskDialogProps["remove"]> }) {
  const { t } = useI18n();
  const [chosen, setChosen] = useState(false);
  const { vmid, name, status } = guest;
  const { id, source, storage, unused = false } = disk;
  const destroy = unused || chosen;
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t(unused ? "pve.dk.deleteOf" : "pve.dk.removeOf", { disk: id, name }),
      request: diskRemoveRequest(connection, vmid, id, destroy),
      warning: [t(destroy ? "pve.dk.lost" : storage === null ? "pve.dk.folder" : "pve.dk.kept", { volume: source }), ...(status === "stopped" || unused ? [] : [t("pve.dk.inUse")])].join(" "),
      destructive: true,
      planOption: unused || storage === null ? undefined : { label: t("pve.dk.destroy"), help: t("pve.dk.destroyHelp"), checked: chosen, onChange: setChosen },
      confirmName: destroy ? { expected: String(vmid), label: t("pve.w.stopType"), help: t("pve.w.stopTypeHelp", { id: vmid, name }) } : undefined,
      done: t(destroy ? "pve.dk.destroyed" : "pve.dk.removed", { disk: id }),
      summary: (view) => {
        const kept = taskData(view)?.unused;
        return [...(kept ? [t("pve.dk.keptAs", { id: kept })] : []), ...taskLines(view, t)];
      },
    }),
    [connection, vmid, name, status, id, source, storage, unused, chosen, destroy, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}

function DiskAdd({ connection, guest, onClose, load = api.proxmox, initial }: Omit<GuestDiskDialogProps, "remove">) {
  const { t } = useI18n();
  const formId = useId();
  const vm = guest.type === "vm";
  const [typed, setTyped] = useState<DiskValues>(() => ({ storage: "", size: "", bus: "scsi", ssd: false, discard: false, path: "", backup: true, ...initial }));
  const [errors, setErrors] = useState<DiskErrors>({});
  const [planned, setPlanned] = useState<DiskValues>();
  const places = useResource(async () => {
    const found = (await load()).connections.find((entry) => entry.name === connection);
    if (!found || found.error) throw new Error("The server could not be read.");
    return found;
  }, [connection]);
  const storages = cloneStorages(places.data?.storage ?? [], guest.node, guest.type);
  const storage = storages.find((name) => name === typed.storage) ?? (storages.length === 1 ? storages[0]! : "");
  const values = { ...typed, storage };
  const title = t("pve.dk.addTo", { name: guest.name });

  const set = (change: Partial<DiskValues>) => {
    setTyped((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!places.data) return;
    const found = validateDisk(values, guest);
    setErrors(found);
    const first = DISK_FIELDS.find((field) => found[field]);
    if (first) return focusField(event.currentTarget, first);
    setPlanned(values);
  };
  const ask = useMemo<OperationAsk | undefined>(
    () =>
      planned && {
        title,
        request: diskAddRequest(connection, guest, planned),
        warning: guest.status === "stopped" ? undefined : t("pve.dk.pending"),
        done: t("pve.dk.added", { name: guest.name }),
        summary: (view) => {
          const id = taskData(view)?.disk?.id;
          return [...(id ? [t("pve.dk.id", { id })] : []), ...taskLines(view, t)];
        },
      },
    [planned, title, connection, guest, t],
  );
  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "size");
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }
  const message = (field: keyof DiskErrors) => (errors[field] ? t(errors[field].key, errors[field].values) : undefined);
  const reading = !places.data;
  return (
    <Dialog
      title={title}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={reading}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        {places.failed && reading ? (
          <ErrorNote message={t("pve.dk.placesError")} hint={t("pve.errorHint")} retryLabel={t("app.retry")} onRetry={places.reload} className="py-2" />
        ) : (
          <Field label={t("pve.storage")} help={reading ? undefined : t(storages.length ? "pve.cr.storageHelp" : "pve.cr.noStorage")} error={message("storage")}>
            {(tie) => (
              <Select {...tie} name="storage" aria-busy={reading || undefined} disabled={reading} value={storage} onChange={(event) => set({ storage: event.target.value })}>
                {storage ? null : <option value="">{t(reading ? "pve.cr.reading" : "pve.choose")}</option>}
                {storages.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className={vm ? "grid gap-x-4 gap-y-3 sm:grid-cols-2" : "contents"}>
          <Field label={t("pve.cr.size")} help={t("pve.cr.sizeHelp")} error={message("size")}>
            {(tie) => <Input {...tie} name="size" className="num" inputMode="numeric" autoComplete="off" value={values.size} onChange={(event) => set({ size: event.target.value })} />}
          </Field>
          {vm ? (
            <Field label={t("pve.dk.bus")} help={t("pve.dk.busHelp")}>
              {(tie) => (
                <Select {...tie} value={values.bus} onChange={(event) => set({ bus: event.target.value as DiskValues["bus"] })}>
                  {DISK_BUSES.map((bus) => (
                    <option key={bus} value={bus}>
                      {t(`pve.dk.bus.${bus}`)}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : (
            <Field label={t("pve.dk.path")} help={t("pve.dk.pathHelp")} error={message("path")}>
              {(tie) => <Input {...tie} name="path" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="/dados" value={values.path} onChange={(event) => set({ path: event.target.value })} />}
            </Field>
          )}
        </div>
        {vm ? (
          <>
            {values.bus === "virtio" ? null : <SwitchRow label={t("pve.dk.ssd")} help={t("pve.dk.ssdHelp")} checked={values.ssd} onCheckedChange={(ssd) => set({ ssd })} />}
            <SwitchRow label={t("pve.dk.discard")} help={t("pve.dk.discardHelp")} checked={values.discard} onCheckedChange={(discard) => set({ discard })} />
          </>
        ) : (
          <SwitchRow label={t("pve.dk.backup")} help={t("pve.dk.backupHelp")} checked={values.backup} onCheckedChange={(backup) => set({ backup })} />
        )}
        {guest.status === "stopped" ? null : (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{t("pve.dk.pending")}</AlertDescription>
          </Alert>
        )}
      </form>
    </Dialog>
  );
}
