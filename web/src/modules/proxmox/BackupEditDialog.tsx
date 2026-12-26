/**
 * Edition of a backup (spec 0093, T038): its notes, in one line, and its
 * protection. Only what changed is sent. Taking the protection off lets the
 * retention delete the backup, so the plan asks the volume typed.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBackup } from "../../lib/types.ts";
import { backupUpdateRequest, focusField, oneLine, taskLines, type BackupEdition } from "./model.ts";

interface BackupEditDialogProps {
  connection: string;
  backup: Pick<ProxmoxBackup, "volid" | "notes" | "protected">;
  /** Name of the guest of the backup. */
  name: string;
  onClose(changed: boolean): void;
  /** Values the form opens with. */
  initial?: Partial<BackupEdition>;
}

export function BackupEditDialog({ connection, backup, name, onClose, initial }: BackupEditDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const { volid } = backup;
  const before: BackupEdition = { notes: oneLine(backup.notes), protected: backup.protected };
  const [values, setValues] = useState<BackupEdition>({ ...before, ...initial });
  const [planned, setPlanned] = useState<BackupEdition>();
  const request = backupUpdateRequest(connection, volid, before, values);
  const exposes = before.protected && !values.protected;

  const ask = useMemo<OperationAsk | undefined>(() => {
    const sent = planned && backupUpdateRequest(connection, volid, { notes: oneLine(backup.notes), protected: backup.protected }, planned);
    if (!sent) return undefined;
    const unprotects = sent.options?.confirm !== undefined;
    return {
      title: t(unprotects ? "pve.bk.unprotectOf" : "pve.bk.updateOf", { name }),
      request: sent,
      done: t("pve.bk.updated"),
      summary: (view) => taskLines(view, t),
      ...(unprotects ? { alert: true, warning: t("pve.bk.unprotectWarn"), confirmName: { expected: volid, label: t("pve.bk.type"), help: t("pve.bk.typeHelp", { id: volid }) } } : {}),
    };
  }, [planned, connection, volid, backup.notes, backup.protected, name, t]);

  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "notes");
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (request) setPlanned(values);
  };
  return (
    <Dialog
      title={t("pve.bk.editOf", { name })}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={!request}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.update")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-sm wrap-anywhere text-ink-2">{volid}</p>
        <Field label={t("pve.notes")} help={t(backup.notes?.trim().includes("\n") ? "pve.jb.linesHelp" : "pve.bk.notesHelp")}>
          {(tie) => <Input {...tie} name="notes" autoComplete="off" maxLength={1024} value={values.notes} onChange={(event) => setValues((current) => ({ ...current, notes: event.target.value }))} />}
        </Field>
        <SwitchRow label={t("pve.bk.protectedLabel")} help={t("pve.bk.protectHelp")} checked={values.protected} onCheckedChange={(on) => setValues((current) => ({ ...current, protected: on }))} />
        {exposes ? (
          <Alert variant="warning" role="status">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{t("pve.bk.unprotectWarn")}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
