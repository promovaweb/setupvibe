/**
 * A larger disk of a VM or container (spec 0094, T039): how much to add or
 * the final size, in whole GiB, with the size before and after. A disk never
 * shrinks, and inside a VM the partition is made larger apart; both are said
 * before the plan.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input } from "../../components/ui/field.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuestDetail } from "../../lib/types.ts";
import { focusField, resizeOf, resizeRequest, taskData, taskLines, toGib, type GuestDisk, type ResizeMode } from "./model.ts";
import { RadioCards } from "./RadioCards.tsx";

interface DiskResizeDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "type">;
  disk: Pick<GuestDisk, "id" | "source"> & { sizeBytes: number };
  onClose(changed: boolean): void;
  /** Values the form opens with. */
  initial?: { mode: ResizeMode; value: string };
}

export function DiskResizeDialog({ connection, guest, disk, onClose, initial }: DiskResizeDialogProps) {
  const { t, language } = useI18n();
  const formId = useId();
  const [mode, setMode] = useState<ResizeMode>(initial?.mode ?? "add");
  const [value, setValue] = useState(initial?.value ?? "");
  const [error, setError] = useState<string>();
  const [planned, setPlanned] = useState<string>();
  const gib = (size: number) => `${size.toLocaleString(language, { maximumFractionDigits: 2 })} GiB`;
  const current = gib(toGib(disk.sizeBytes));
  const result = resizeOf(mode, value, disk.sizeBytes);
  const title = t("pve.rs.title", { disk: disk.id, name: guest.name });
  const warning = `${t("pve.rs.warn")}${guest.type === "vm" ? ` ${t("pve.rs.warnVm")}` : ""}`;

  const ask = useMemo<OperationAsk | undefined>(
    () =>
      planned === undefined
        ? undefined
        : {
            title,
            request: resizeRequest(connection, guest.vmid, disk.id, planned),
            warning,
            done: t("pve.rs.done", { disk: disk.id }),
            summary: (view) => {
              const size = taskData(view)?.disk?.sizeBytes;
              return [...(size ? [t("pve.rs.now", { size: gib(toGib(size)) })] : []), ...taskLines(view, t)];
            },
          },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planned, title, warning, connection, guest.vmid, disk.id, t],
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
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if ("size" in result) return setPlanned(result.size);
    setError(result.error);
    focusField(event.currentTarget, "size");
  };
  return (
    <Dialog
      title={title}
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
        <p className="text-sm wrap-anywhere text-ink-2">{disk.source}</p>
        <RadioCards
          label={t("pve.rs.mode")}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setValue("");
            setError(undefined);
          }}
          options={(["add", "final"] as const).map((option) => ({ value: option, label: t(`pve.rs.${option}`), help: t(`pve.rs.${option}Help`) }))}
        />
        <Field label={t(`pve.rs.${mode}Label`)} help={t("pve.rs.sizeHelp")} error={error ? t(error, { size: current }) : undefined}>
          {(tie) => (
            <Input
              {...tie}
              name="size"
              className="num"
              inputMode="numeric"
              autoComplete="off"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError(undefined);
              }}
            />
          )}
        </Field>
        <dl aria-live="polite" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-well px-3 py-2.5">
          <div className="flex flex-col">
            <dt className="text-sm text-ink-2">{t("pve.rs.before")}</dt>
            <dd className="num font-medium">{current}</dd>
          </div>
          <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-ink-2" />
          <div className="flex flex-col">
            <dt className="text-sm text-ink-2">{t("pve.rs.after")}</dt>
            <dd className="num font-medium">{"size" in result ? gib(result.nextGiB) : "—"}</dd>
          </div>
        </dl>
        <Alert variant="warning" role="note">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{warning}</AlertDescription>
        </Alert>
      </form>
    </Dialog>
  );
}
