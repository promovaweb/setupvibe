/**
 * Restore of a backup (spec 0092, T036): to a new id, filled with the next
 * free one, or over a guest that is stopped, whose disks are lost. The
 * storage of the disks must be named for a container, because Proxmox would
 * otherwise pick one by itself. Replacing shows the loss the plan announces
 * and asks the id typed.
 */
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ListChecks } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { plan } from "../../lib/operations.ts";
import type { OperationRequest, OperationView, ProxmoxBackup } from "../../lib/types.ts";
import { backupGuestName, backupType, cloneStorages, focusField, planField, restoreRequest, taskData, taskLines, validateRestore, type Places, type RestoreErrors, type RestoreValues } from "./model.ts";

/** The loss the command always announces, which has its translation here; any other is shown as it came. */
const KNOWN_LOSS = /^The present disks of (?:vm|lxc) \d+ \(.*\) are deleted and replaced by the ones of the backup\. This cannot be undone\.$/;

type ReadPlan = (request: OperationRequest) => Promise<OperationView>;

/** Plan and run of a restore over a guest: the button waits for the loss on the screen and for the id typed. */
function ReplaceDialog({ connection, backup, values, name, readPlan, onClose }: { connection: string; backup: ProxmoxBackup; values: RestoreValues; name: string; readPlan: ReadPlan; onClose(changed: boolean): void }) {
  const { t } = useI18n();
  const id = values.vmid.trim();
  // The operation dialog does not hand its plan over: the warning comes from a dry run of the same request, and until it answers the sentence of this action is shown.
  const warning = useResource(async () => planField(await readPlan(restoreRequest(connection, backup.volid, values)), "warning"), [connection, backup.volid, values]).data;
  const loss = typeof warning === "string" && warning && !KNOWN_LOSS.test(warning) ? warning : t("pve.bk.replaceLoss", { name });
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.bk.replaceTitle", { name, id }),
      request: restoreRequest(connection, backup.volid, values),
      warning: loss,
      alert: true,
      confirmName: { expected: id, label: t("pve.w.stopType"), help: t("pve.w.stopTypeHelp", { id, name }) },
      done: t("pve.bk.replaced", { name }),
      summary: (view) => taskLines(view, t),
    }),
    [connection, backup.volid, values, name, id, loss, t],
  );
  return <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />;
}

interface BackupRestoreDialogProps {
  connection: string;
  backup: ProxmoxBackup;
  /** Undefined while the server is not read, or when it could not be. */
  places?: Places;
  /** `restored` is the new guest of a restore to a free id. */
  onClose(changed: boolean, restored?: { vmid: number; name: string }): void;
  /** The dry runs that tell the next free id and the loss; the stories give their own. */
  readPlan?: ReadPlan;
  /** Values the form opens with. */
  initial?: Partial<RestoreValues>;
}

export function BackupRestoreDialog({ connection, backup, places, onClose, readPlan = plan, initial }: BackupRestoreDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const type = backupType(backup) ?? "vm";
  const [values, setValues] = useState<RestoreValues>({ vmid: "", storage: "", force: false, ...initial });
  const [errors, setErrors] = useState<RestoreErrors>({});
  const [planned, setPlanned] = useState<RestoreValues>();
  const next = useResource(async () => {
    const id = planField(await readPlan(restoreRequest(connection, backup.volid)), "vmid");
    if (typeof id !== "number") throw new Error("The plan has no next id.");
    return String(id);
  }, [connection, backup.volid]);

  // The free id fills the field once, and never over what the person typed or over the id of the guest to replace.
  const idTouched = useRef(Boolean(initial?.vmid));
  useEffect(() => {
    if (next.data && !idTouched.current) setValues((current) => (current.force ? current : { ...current, vmid: next.data! }));
  }, [next.data]);

  const guests = places?.guests;
  const target = values.force ? guests?.find((guest) => String(guest.vmid) === values.vmid.trim()) : undefined;
  // Proxmox replaces a guest on the node where it is; a new one is born where the backup is.
  const storages = cloneStorages(places?.storage ?? [], target?.node ?? backup.node, type);
  const storage = storages.includes(values.storage) ? values.storage : type === "lxc" && storages.length === 1 ? storages[0]! : "";
  const set = (change: Partial<RestoreValues>) => {
    setValues((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
  };
  const replace = (force: boolean) => {
    idTouched.current = false;
    const original = guests?.some((guest) => guest.vmid === backup.vmid && guest.type === type) ? String(backup.vmid) : "";
    set({ force, vmid: force ? original : (next.data ?? "") });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const sent = { ...values, storage };
    const found = validateRestore(sent, type, guests);
    setErrors(found);
    if (found.vmid) return focusField(event.currentTarget, "vmid");
    if (found.storage) return focusField(event.currentTarget, "storage");
    setPlanned(sent);
  };

  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned || planned.force) return undefined;
    const id = planned.vmid.trim();
    return {
      title: t("pve.bk.restorePlan", { id }),
      request: restoreRequest(connection, backup.volid, planned),
      done: t("pve.bk.restored", { id }),
      summary: (view) => taskLines(view, t),
    };
  }, [planned, connection, backup.volid, t]);

  if (planned) {
    return (
      <div className="contents wrap-anywhere">
        {ask ? (
          <OperationDialog
            ask={ask}
            onClose={(changed, view) => {
              if (!changed) return setPlanned(undefined);
              const guest = view?.status === "succeeded" ? taskData(view)?.guest : undefined;
              onClose(true, guest && { vmid: guest.vmid, name: guest.name || String(guest.vmid) });
            }}
          />
        ) : (
          <ReplaceDialog connection={connection} backup={backup} values={planned} name={target?.name || planned.vmid.trim()} readPlan={readPlan} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
        )}
      </div>
    );
  }

  const text = (error: RestoreErrors["vmid"]) => (error ? t(error.key, error.values) : undefined);
  return (
    <Dialog
      title={t("pve.bk.restoreOf", { name: backupGuestName(backup, guests ?? [], t) })}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary">
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm wrap-anywhere text-ink-2">{backup.volid}</p>
        <Field label={t("pve.cl.id")} help={t(values.force ? "pve.bk.idReplace" : next.failed ? "pve.bk.idFailed" : next.loading ? "pve.cl.idReading" : "pve.cl.idHelp")} error={text(errors.vmid)}>
          {(tie) => (
            <Input
              {...tie}
              name="vmid"
              className="num"
              inputMode="numeric"
              autoComplete="off"
              value={values.vmid}
              onChange={(event) => {
                idTouched.current = true;
                set({ vmid: event.target.value });
              }}
            />
          )}
        </Field>
        <Field label={t("pve.storage")} help={t(!places ? "pve.bk.noPlaces" : type === "lxc" ? "pve.bk.restoreStorageLxc" : "pve.bk.restoreStorage")} error={text(errors.storage)}>
          {(tie) => (
            <Select {...tie} name="storage" value={storage} onChange={(event) => set({ storage: event.target.value })}>
              {type === "lxc" && storage && storages.length === 1 ? null : <option value="">{t(type === "lxc" ? "pve.choose" : "pve.bk.sameStorage")}</option>}
              {storages.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <SwitchRow label={t("pve.bk.replace")} help={t("pve.bk.replaceHelp")} checked={values.force} onCheckedChange={replace} />
      </form>
    </Dialog>
  );
}
