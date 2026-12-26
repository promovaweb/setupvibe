/**
 * Form of a new backup (spec 0092, T035): the guest, when the page has more
 * than one, where to keep the copy, how the guest is copied, compression,
 * notes and protection, with the rules of the command. The form leads to the
 * plan; leaving the plan without running it brings the form back as it was.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuest } from "../../lib/types.ts";
import { BACKUP_COMPRESSIONS, BACKUP_MODES, backupCreateRequest, backupStorages, focusField, taskData, taskLines, type BackupValues, type Places } from "./model.ts";
import { RadioCards } from "./RadioCards.tsx";

type FormGuest = Pick<ProxmoxGuest, "vmid" | "name" | "type" | "node" | "status">;

interface BackupFormProps {
  connection: string;
  /** Guests that can be backed up; with one only, there is nothing to choose. */
  guests: readonly FormGuest[];
  /** The guest of the page is already known, even when it is the only one of the server. */
  fixed?: boolean;
  /** Undefined while the server is not read, or when it could not be: the command then picks the only storage of the node. */
  places?: Pick<Places, "storage">;
  onClose(changed: boolean): void;
  /** Values the form opens with. */
  initial?: Partial<BackupValues>;
}

type Errors = Partial<Record<"vmid" | "storage", string>>;

export function BackupForm({ connection, guests, fixed, places, onClose, initial }: BackupFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const [values, setValues] = useState<BackupValues>({ vmid: fixed && guests[0] ? String(guests[0].vmid) : "", storage: "", mode: "snapshot", compress: "zstd", notes: "", protected: false, ...initial });
  const [errors, setErrors] = useState<Errors>({});
  const [planned, setPlanned] = useState<BackupValues>();

  const guest = guests.find((entry) => String(entry.vmid) === values.vmid);
  const storages = guest ? backupStorages(places?.storage ?? [], guest.node) : [];
  // The only storage of the node is already the answer.
  const chosen = storages.find((entry) => entry.name === values.storage) ?? (storages.length === 1 ? storages[0] : undefined);
  const compresses = chosen?.type !== "pbs";
  const loss = values.mode === "stop" && guest && guest.status !== "stopped" ? t(`pve.bk.stopWarn.${guest.type}`, { name: guest.name }) : undefined;
  const set = (change: Partial<BackupValues>) => {
    setValues((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found: Errors = {};
    if (!guest) found.vmid = "pve.e.backupGuest";
    else if (places && !chosen) found.storage = storages.length ? "pve.e.backupStorage" : "pve.e.backupNoStorage";
    setErrors(found);
    if (found.vmid) return focusField(event.currentTarget, "guest");
    if (found.storage) return focusField(event.currentTarget, "storage");
    setPlanned({ ...values, storage: chosen?.name ?? "", compress: compresses ? values.compress : undefined });
  };

  const name = guest?.name ?? "";
  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    return {
      title: planned.storage ? t("pve.bk.createPlan", { name, storage: planned.storage }) : t("pve.bk.createOf", { name, id: planned.vmid }),
      request: backupCreateRequest(connection, planned),
      warning: loss,
      done: t("pve.bk.created", { name }),
      summary: (view) => {
        const volid = taskData(view)?.backup?.volid;
        return [...(volid ? [`ID: ${volid}`] : []), ...taskLines(view, t)];
      },
    };
  }, [planned, connection, name, loss, t]);

  // The form is taller than its dialog, which would give the first focus to the box that scrolls.
  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), fixed ? "storage" : "guest");
  }, [editing, formId, fixed]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }
  return (
    <Dialog
      title={fixed && guest ? t("pve.bk.createOf", { name: guest.name, id: guest.vmid }) : t("pve.bk.create")}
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
        {fixed ? null : (
          <Field label={t("pve.bk.guest")} error={errors.vmid ? t(errors.vmid) : undefined}>
            {(tie) => (
              <Select {...tie} name="guest" value={values.vmid} onChange={(event) => set({ vmid: event.target.value, storage: "" })}>
                <option value="">{t("pve.choose")}</option>
                {guests.map((entry) => (
                  <option key={entry.vmid} value={entry.vmid}>
                    {`${entry.name} (${entry.vmid})`}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label={t("pve.storage")} help={t(!places ? "pve.bk.noPlaces" : guest ? "pve.bk.storageHelp" : "pve.bk.storageFirst")} error={errors.storage ? t(errors.storage) : undefined}>
          {(tie) => (
            <Select {...tie} name="storage" disabled={!guest || !places} value={chosen?.name ?? ""} onChange={(event) => set({ storage: event.target.value })}>
              {chosen && storages.length === 1 ? null : <option value="">{t("pve.choose")}</option>}
              {storages.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {entry.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <RadioCards label={t("pve.bk.mode")} value={values.mode} onChange={(mode) => set({ mode })} options={BACKUP_MODES.map((mode) => ({ value: mode, label: t(`pve.bk.mode.${mode}`), help: t(`pve.bk.mode.${mode}Help`) }))} />
        {loss ? (
          <Alert variant="warning" role="status">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{loss}</AlertDescription>
          </Alert>
        ) : null}
        {compresses ? (
          <Field label={t("pve.bk.compress")} help={t("pve.bk.compressHelp")}>
            {(tie) => (
              <Select {...tie} value={values.compress} onChange={(event) => set({ compress: event.target.value as BackupValues["compress"] })}>
                {BACKUP_COMPRESSIONS.map((compress) => (
                  <option key={compress} value={compress}>
                    {t(`pve.bk.compress.${compress}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <p role="status" className="pb-2 text-sm text-ink-2">
            {t("pve.bk.compressPbs")}
          </p>
        )}
        <Field label={t("pve.notes")} help={t("pve.bk.notesHelp")}>
          {(tie) => <Input {...tie} autoComplete="off" maxLength={1024} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />}
        </Field>
        <SwitchRow label={t("pve.bk.protect")} help={t("pve.bk.protectHelp")} checked={values.protected} onCheckedChange={(on) => set({ protected: on })} />
      </form>
    </Dialog>
  );
}
