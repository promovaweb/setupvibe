/**
 * Form of a new snapshot (spec 0091, T035): name, description and, only on a
 * VM that is running, whether to keep the memory. The rules are the ones of
 * the command. The form leads to the plan; leaving the plan without running
 * it brings the form back as it was.
 */
import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ListChecks } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuest } from "../../lib/types.ts";
import { snapshotCreateRequest, snapshotNameError, taskLines, type SnapshotValues } from "./model.ts";

interface SnapshotFormProps {
  connection: string;
  guest: Pick<ProxmoxGuest, "vmid" | "name" | "type" | "status">;
  /** Names already taken. */
  existing: readonly string[];
  onClose(changed: boolean): void;
  /** Values the form opens with. */
  initial?: Partial<SnapshotValues>;
}

export function SnapshotForm({ connection, guest, existing, onClose, initial }: SnapshotFormProps) {
  const { t } = useI18n();
  const formId = useId();
  const nameField = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<SnapshotValues>({ name: "", description: "", vmstate: false, ...initial });
  const [error, setError] = useState<string>();
  const [planned, setPlanned] = useState<SnapshotValues>();
  const { vmid } = guest;
  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    const snapshot = planned.name.trim();
    return {
      title: t("pve.sn.createPlan", { snapshot }),
      request: snapshotCreateRequest(connection, vmid, planned),
      done: t("pve.sn.created", { snapshot }),
      summary: (view) => taskLines(view, t),
    };
  }, [planned, connection, vmid, t]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = snapshotNameError(values.name, existing);
    setError(found);
    if (found) return nameField.current?.focus();
    setPlanned(values);
  };

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }
  return (
    <Dialog
      title={t("pve.sn.createOf", { name: guest.name, id: vmid })}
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
        <Field label={t("pve.f.name")} help={t("pve.sn.nameHelp")} error={error ? t(error) : undefined}>
          {(tie) => (
            <Input
              {...tie}
              ref={nameField}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={values.name}
              onChange={(event) => {
                setValues({ ...values, name: event.target.value });
                setError(undefined);
              }}
            />
          )}
        </Field>
        <Field label={t("pve.f.description")} help={t("pve.sn.descriptionHelp")}>
          {(tie) => <Input {...tie} autoComplete="off" value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} />}
        </Field>
        {guest.type === "vm" && guest.status === "running" ? (
          <SwitchRow label={t("pve.sn.keepMemory")} help={t("pve.sn.keepMemoryHelp")} checked={values.vmstate} onCheckedChange={(vmstate) => setValues({ ...values, vmstate })} />
        ) : null}
      </form>
    </Dialog>
  );
}
