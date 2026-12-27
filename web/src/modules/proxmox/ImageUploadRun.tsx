/**
 * Plan, sending and end of an image that leaves the computer of the person
 * (spec 0104, T030). While the bytes leave, neither `Esc` nor a click outside
 * closes the dialog: only Cancel, which cuts the upload.
 */
import { useEffect, useId, useState } from "react";
import { TriangleAlert, X } from "lucide-react";
import { Facts } from "../../components/data/DetailPanel.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxGuest, ProxmoxUpload, ProxmoxUploadPlan } from "../../lib/types.ts";
import { uploadCommand, type ImageUse } from "./files.ts";
import { guestNames } from "./model.ts";
import { StorageOperationView, type StorageEnd } from "./StorageOperation.tsx";
import { useImageUpload, type UploadCalls } from "./useImageUpload.ts";

export const OVERWRITE_WORDS = { allow: "pve.fl.overwrite", allowHelp: "pve.fl.overwriteHelp", nothing: "pve.sg.nothing" };

type Guests = readonly Pick<ProxmoxGuest, "vmid" | "name">[];

/** Where the file goes and, when one with its name is there, who uses that one. */
export function UploadPlanBody({ plan, use, guests }: { plan: ProxmoxUploadPlan; use?: ImageUse; guests: Guests }) {
  const { t, language } = useI18n();
  const names = (ids: readonly number[] = []) => guestNames(ids.map((vmid) => ({ vmid, name: guests.find((guest) => guest.vmid === vmid)?.name ?? null })), t);
  const usedBy = names(use?.usedBy);
  const templates = names(use?.templates);
  return (
    <>
      <Facts
        stack
        rows={[
          [t("pve.fl.volume"), <span className="font-mono">{plan.volume}</span>],
          [t("pve.im.kind"), t(`pve.im.kind.${plan.kind}`)],
          [t("pve.node"), plan.node],
          [t("pve.fl.size"), <span className="num">{bytes(plan.sizeBytes, language)}</span>],
          [t("pve.fl.freeSpace"), plan.availableBytes === null ? null : <span className="num">{bytes(plan.availableBytes, language)}</span>],
        ]}
      />
      {plan.exists ? (
        <Alert variant="warning" role="note">
          <TriangleAlert aria-hidden="true" />
          <AlertDescription>{[t("pve.fl.exists"), ...(usedBy ? [t("pve.fl.existsUsed", { names: usedBy })] : []), ...(templates ? [t("pve.fl.existsTemplates", { names: templates })] : [])].join(" ")}</AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}

/** The bytes that left, in a bar and in words; once all of them did, Proxmox is writing the file. */
export function UploadProgress({ name, sent, size, writing, noteId }: { name: string; sent: number; size: number; writing: boolean; noteId: string }) {
  const { t, language } = useI18n();
  const percent = size ? Math.min(100, Math.floor((sent / size) * 100)) : 0;
  const amount = t("pve.fl.sentOf", { sent: bytes(sent, language), total: bytes(size, language) });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span role="status" className="flex items-center gap-2 font-medium">
          <span className="live-dot size-2 rounded-full bg-accent" aria-hidden="true" />
          {t(writing ? "pve.fl.writing" : "pve.fl.sending")}
        </span>
        <span className="num text-sm text-ink-2">{percent}%</span>
      </div>
      <div role="progressbar" aria-label={t("pve.fl.progress", { name })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${amount}, ${percent}%`} className="h-2 w-full overflow-hidden rounded-sm bg-paper-3">
        <div className="h-full origin-left bg-accent transition-transform duration-(--dur-short) ease-out" style={{ transform: `scaleX(${percent / 100})` }} />
      </div>
      <p className="num text-sm">{amount}</p>
      <p id={noteId} className="text-sm text-ink-2">
        {t(writing ? "pve.fl.writingHelp" : "pve.fl.stay")}
      </p>
    </div>
  );
}

interface ImageUploadRunProps {
  connection: string;
  file: File;
  upload: ProxmoxUpload;
  guests: Guests;
  calls?: UploadCalls;
  /** `back` asks for the form again. */
  onEnd(end: StorageEnd | "back"): void;
}

export function ImageUploadRun({ connection, file, upload, guests, calls, onEnd }: ImageUploadRunProps) {
  const { t } = useI18n();
  const noteId = useId();
  const [overwrite, setOverwrite] = useState(false);
  const run = useImageUpload(connection, file, upload, calls);
  const { phase, plan, use, sent } = run;
  const working = phase === "sending" || phase === "writing";
  const writing = phase === "writing";
  const name = upload.filename;

  // The browser closes a native dialog by the second Esc even when the first was refused: the key stops here.
  useEffect(() => {
    if (!working) return;
    const hold = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", hold, true);
    return () => window.removeEventListener("keydown", hold, true);
  }, [working]);


  return (
    <StorageOperationView
      title={t("pve.fl.uploadOf", { name })}
      phase={working ? "working" : phase}
      command={uploadCommand(connection, file.name, overwrite ? { ...upload, overwrite: "true" } : upload)}
      message={run.dropped ? t("pve.fl.dropped") : run.message}
      done={t(phase === "cancelled" ? "pve.fl.cancelled" : "pve.fl.uploaded", { name })}
      more={phase === "cancelled" ? t("pve.fl.cancelledBody") : undefined}
      force={plan?.exists ? { on: overwrite, onChange: setOverwrite } : undefined}
      words={OVERWRITE_WORDS}
      progress={{
        body: <UploadProgress name={name} sent={sent} size={file.size} writing={writing} noteId={noteId} />,
        footer: (
          <Button disabled={writing} aria-describedby={noteId} onClick={run.cancel}>
            <X size={16} aria-hidden="true" />
            {t("op.cancel")}
          </Button>
        ),
      }}
      next={phase === "cancelled" ? <Button onClick={() => onEnd("back")}>{t("pve.fl.sendAgain")}</Button> : undefined}
      onConfirm={() => run.send(overwrite)}
      onRetry={run.retry}
      onClose={() => onEnd(phase === "done" || phase === "cancelled" ? "done" : phase === "failed" ? "failed" : "cancelled")}
    >
      {phase === "plan" && plan ? (
        <UploadPlanBody plan={plan} use={use} guests={guests} />
      ) : undefined}
    </StorageOperationView>
  );
}
