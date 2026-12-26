/**
 * Resources of a VM or container (spec 0094, T039): cores, memory, name,
 * description, automatic start and, in a container, swap. The present values
 * come from a dry run of the same command, because the detail of the guest
 * has neither the swap nor the cores of each socket. Only what changed is
 * sent, and the button waits for a change.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { ApiError } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { plan } from "../../lib/operations.ts";
import type { OperationRequest, OperationView, ProxmoxGuestDetail, ProxmoxGuestSettings } from "../../lib/types.ts";
import { focusField, planField, SETTINGS_FIELDS, settingsReadRequest, settingsRequest, settingsValues, taskLines, validateSettings, type SettingsErrors, type SettingsValues } from "./model.ts";

interface GuestConfigDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "type" | "status" | "cores" | "onBoot" | "description">;
  onClose(changed: boolean): void;
  /** The dry run that brings the present configuration; the stories give their own. */
  readPlan?(request: OperationRequest): Promise<OperationView>;
}

export function GuestConfigDialog({ connection, guest, onClose, readPlan = plan }: GuestConfigDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const { vmid, name } = guest;
  const [cause, setCause] = useState<string>();
  const [edited, setEdited] = useState<Partial<SettingsValues>>({});
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [planned, setPlanned] = useState<OperationRequest>();
  const present = useResource(async () => {
    setCause(undefined);
    try {
      const view = await readPlan(settingsReadRequest(connection, guest));
      const config = planField(view, "config") as ProxmoxGuestSettings | undefined;
      if (config) return config;
      setCause(view.result?.error?.message);
    } catch (error) {
      if (error instanceof ApiError && error.status) setCause(error.message);
    }
    throw new Error("The plan has no configuration.");
  }, [connection, vmid]);

  const before = useMemo(() => (present.data ? settingsValues(present.data) : undefined), [present.data]);
  const values = before && { ...before, ...edited };
  const request = before && values ? settingsRequest(connection, vmid, before, values) : undefined;
  const set = (change: Partial<SettingsValues>) => {
    setEdited((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
  };

  const ask = useMemo<OperationAsk | undefined>(() => planned && { title: t("pve.cf.updateOf", { name }), request: planned, done: t("pve.cf.done", { name }), summary: (view) => taskLines(view, t) }, [planned, name, t]);

  const editing = !ask && before !== undefined;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "cores");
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
    if (!before || !values || !request) return;
    const found = validateSettings(before, values);
    setErrors(found);
    const first = SETTINGS_FIELDS.find((field) => found[field]);
    if (first) return focusField(event.currentTarget, first);
    setPlanned(request);
  };
  const lxc = guest.type === "lxc";
  // The detail shows the total of a VM, and the command changes the cores of each socket.
  const sockets = !lxc && present.data?.cores && guest.cores ? guest.cores / present.data.cores : 1;
  const text = (field: "cores" | "memory" | "swap" | "name", label: string, help?: string) => (
    <Field label={label} help={help} error={errors[field] ? t(errors[field]) : undefined}>
      {(tie) => <Input {...tie} name={field} autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode={field === "name" ? undefined : "numeric"} className={field === "name" ? undefined : "num"} value={values![field]} onChange={(event) => set({ [field]: event.target.value })} />}
    </Field>
  );
  return (
    <Dialog
      title={t("pve.cf.editOf", { name, id: vmid })}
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
      {values ? (
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
          <div className={`grid gap-x-4 gap-y-3 ${lxc ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
            {text("cores", t("pve.coresLabel"), sockets > 1 ? t("pve.cf.perSocket", { n: sockets }) : t(before!.cores ? "pve.cr.coresHelp" : "pve.cf.noLimit"))}
            {text("memory", t("pve.cr.memory"), t("pve.cr.memoryHelp"))}
            {lxc ? text("swap", t("pve.cr.swap"), t("pve.cr.swapHelp")) : null}
          </div>
          {text("name", t("pve.f.name"), t("pve.cf.nameHelp"))}
          <Field label={t("pve.f.description")} help={t(present.data?.description?.trim().includes("\n") ? "pve.jb.linesHelp" : "pve.cf.descriptionHelp")}>
            {(tie) => <Input {...tie} name="description" autoComplete="off" maxLength={1024} value={values.description} onChange={(event) => set({ description: event.target.value })} />}
          </Field>
          <SwitchRow label={t("pve.cr.onboot")} help={t("pve.cr.onbootHelp")} checked={values.onboot} onCheckedChange={(onboot) => set({ onboot })} />
          {guest.status === "stopped" ? null : (
            <Alert variant="warning" role="status">
              <TriangleAlert aria-hidden="true" />
              <AlertDescription>{t("pve.cf.restartWarn")}</AlertDescription>
            </Alert>
          )}
        </form>
      ) : present.failed ? (
        <ErrorNote message={t("pve.cf.error")} hint={cause ?? t("pve.errorHint")} retryLabel={t("app.retry")} onRetry={present.reload} />
      ) : (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="skeleton-wait flex flex-col gap-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
      )}
    </Dialog>
  );
}
