/**
 * Media of the CD drive of a VM (spec 0096, T032): the present one and the
 * choice between none and an ISO of its node. A VM without a drive gets one,
 * in the position the form tells. Without an ISO on the node, and while they
 * cannot be read, the drive can still be emptied.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ArrowRight, Disc3, ListChecks, TriangleAlert } from "lucide-react";
import { Link } from "wouter";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuestDetail, ProxmoxImagesData } from "../../lib/types.ts";
import { failureKey, failureKind, mediaOf, mediaRequest, newDrive, taskLines, type GuestDisk } from "./model.ts";
import { serverHref } from "./routes.ts";
import { Meta } from "./Meta.tsx";
import { RadioCards } from "./RadioCards.tsx";
import { useNodeRead } from "./useNodeRead.ts";
import { usePlannedForm } from "./usePlannedForm.ts";

interface GuestMediaDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "node" | "status" | "disks">;
  /** The CD drive to change; without it, the VM gets one. */
  drive?: Pick<GuestDisk, "id" | "source">;
  onClose(changed: boolean): void;
  /** The read of the ISOs; the stories give their own. */
  loadImages?(connection: string, filter: { kind: "iso"; node: string }): Promise<ProxmoxImagesData>;
}

/** The value of "no media" on the list: a volume is never empty. */
const NONE = "";

export function GuestMediaDialog({ connection, guest, drive, onClose, loadImages = api.proxmoxImages }: GuestMediaDialogProps) {
  const { t, language } = useI18n();
  const formId = useId();
  const { vmid, name, node } = guest;
  const position = drive?.id ?? newDrive(guest.disks);
  const present = drive ? mediaOf(drive) : null;
  const [chosen, setChosen] = useState<string | undefined>(drive ? (present ?? NONE) : undefined);
  const { planned, setPlanned, leave, settle } = usePlannedForm<{ iso: string | null }>(onClose);
  const isos = useNodeRead(connection, node, () => loadImages(connection, { kind: "iso", node }));
  const images = isos.value?.images ?? [];
  const pending = !drive && guest.status !== "stopped" ? t("pve.md.pending") : undefined;
  const title = t(drive ? "pve.md.changeOf" : "pve.md.insertIn", { name });

  const ask = useMemo<OperationAsk | undefined>(
    () =>
      planned && position !== undefined
        ? {
            title,
            request: mediaRequest(connection, vmid, position, planned.iso),
            warning: pending,
            done: planned.iso === null ? t("pve.md.ejected", { drive: position }) : t("pve.md.changed", { drive: position, media: planned.iso }),
            summary: (view) => taskLines(view, t),
          }
        : undefined,
    [planned, title, connection, vmid, position, pending, t],
  );
  // The dialog would focus the first option, which is not the present media.
  const editing = !ask;
  useEffect(() => {
    if (editing) document.getElementById(formId)?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={settle} />
      </div>
    );
  }

  const same = chosen === undefined || chosen === (present ?? NONE);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!same && position !== undefined) setPlanned({ iso: chosen || null });
  };
  // The present media may be of another storage, or already gone from the node: it stays on the list all the same.
  const elsewhere = present !== null && !images.some((image) => image.volume === present);
  const options = [
    ...(drive ? [{ value: NONE, label: t("pve.md.none"), help: t(present === null ? "pve.md.currentHelp" : "pve.md.noneHelp") }] : []),
    ...(elsewhere ? [{ value: present, label: present, help: t("pve.md.currentHelp") }] : []),
    ...images.map((image) => ({
      value: image.volume,
      label: image.name,
      help: <Meta items={[image.storage, image.sizeBytes === null ? null : <span className="num">{bytes(image.sizeBytes, language)}</span>, image.volume === present ? t("pve.md.currentHelp") : null]} />,
    })),
  ];
  const reason = failureKey(failureKind(isos.cause));
  return (
    <Dialog
      title={title}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={same || position === undefined}>
            <ListChecks size={16} aria-hidden="true" />
            {t(drive ? "pve.update" : "pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        {drive ? (
          <dl className="rounded-md bg-well px-3 py-2.5">
            <dt className="text-sm text-ink-2">{t("pve.md.now", { drive: drive.id })}</dt>
            <dd className="font-medium wrap-anywhere">{present ?? t("pve.md.none")}</dd>
          </dl>
        ) : (
          <p className="text-sm text-ink-2">{position === undefined ? t("pve.md.full") : t("pve.md.creates", { drive: position })}</p>
        )}
        {options.length ? <RadioCards label={t("pve.md.pick")} name="media" scroll value={chosen ?? "-"} options={options} onChange={setChosen} /> : null}
        {isos.reading ? (
          <div role="status" aria-label={t("pve.cr.reading")} aria-busy="true" className="flex flex-col gap-2">
            {Array.from({ length: 2 }, (_, index) => (
              <Skeleton key={index} className="h-14 w-full" />
            ))}
          </div>
        ) : isos.failed ? (
          <ErrorNote message={t("pve.cr.isoError")} hint={`${t(reason)} ${t(`${reason}.fix`)}`} retryLabel={t("app.retry")} onRetry={isos.reload} className="py-2" />
        ) : images.length ? null : (
          <EmptyNote
            icon={Disc3}
            title={t("pve.md.noIso", { node })}
            body={t("pve.md.noIsoBody")}
            action={
              <Button asChild>
                <Link href={serverHref(connection, "images")}>
                  {t("pve.md.toImages")}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </Button>
            }
          />
        )}
        {pending && position !== undefined ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{pending}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
