/**
 * Upload of an ISO, a container template or a disk image (spec 0104, T030):
 * the file is picked or dropped, its extension tells the type, and only the
 * storages that take it are offered, with the space each one has. The form
 * leads to the plan, and comes back as it was when the plan is left.
 */
import { useId, useRef, useState, type DragEvent, type FormEvent } from "react";
import { ChevronDown, FileUp, ListChecks } from "lucide-react";
import { Button, buttonVariants } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxImageTargetsData, ProxmoxUpload } from "../../lib/types.ts";
import { destinationName, FILE_CONTENT, FILE_KINDS, isEither, isImageFile, kindOfUpload, nodesOf, targetsOf, uploadOf, validateUpload, type FileKind, type UploadValues } from "./files.ts";
import { ImageUploadRun } from "./ImageUploadRun.tsx";
import { CHECKSUM_ALGORITHMS, failureKey, failureKind, type Places } from "./model.ts";
import type { UploadCalls } from "./useImageUpload.ts";
import { useNodeRead } from "./useNodeRead.ts";

interface ImageUploadDialogProps {
  connection: string;
  places: Pick<Places, "guests">;
  onClose(changed: boolean): void;
  load?(connection: string): Promise<ProxmoxImageTargetsData>;
  calls?: UploadCalls;
  /** A file already picked; the stories give one. */
  initial?: File;
}

/** What the person changed; the rest comes from the file and from the storages. */
type Typed = Partial<Pick<UploadValues, "kind" | "node" | "storage" | "filename">> & Pick<UploadValues, "algorithm" | "checksum">;

export function ImageUploadDialog({ connection, places, onClose, load = api.proxmoxImageTargets, calls, initial }: ImageUploadDialogProps) {
  const { t, language } = useI18n();
  const formId = useId();
  const ran = useRef(false);
  const [file, setFile] = useState(initial);
  const [typed, setTyped] = useState<Typed>({ algorithm: "sha256", checksum: "" });
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [over, setOver] = useState(false);
  const [sending, setSending] = useState<ProxmoxUpload>();
  const read = useNodeRead(connection, "targets", () => load(connection));

  const kind: UploadValues["kind"] = typed.kind ?? (file && kindOfUpload(file.name)) ?? "";
  const all = read.value?.targets ?? [];
  const targets = kind ? targetsOf(all, FILE_CONTENT[kind]) : [...new Set([...targetsOf(all, "iso"), ...targetsOf(all, "import")])];
  const nodes = nodesOf(targets);
  const node = nodes.find((name) => name === typed.node) ?? nodes[0] ?? "";
  const here = targets.filter((entry) => entry.node === node);
  const fits = (free: number | null) => free === null || !file || free >= file.size;
  const target = here.find((entry) => entry.storage === typed.storage) ?? here.find((entry) => fits(entry.availableBytes)) ?? here[0];
  const filename = typed.filename ?? (file ? destinationName(file.name, kind) : "");
  const values: UploadValues = { ...typed, kind, node, storage: target?.storage ?? "", filename: filename.trim() };
  const errors = validateUpload(file, values, target, (size) => bytes(size, language));
  const accepted = file !== undefined && !errors.file;
  const ready = accepted && kind !== "" && target !== undefined && !Object.keys(errors).length;

  const set = (change: Partial<Typed>) => setTyped((current) => ({ ...current, ...change }));
  const pick = (next: File | undefined) => {
    if (!next) return;
    setFile(next);
    // The name and the type are of the file that was there before.
    set({ kind: undefined, filename: undefined });
  };
  const drop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    pick(event.dataTransfer.files[0]);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) setSending(uploadOf({ ...values, kind: kind as FileKind }));
  };

  if (sending && file) {
    return (
      <ImageUploadRun
        connection={connection}
        file={file}
        upload={sending}
        guests={places.guests}
        calls={calls}
        onEnd={(end) => {
          if (end === "done") return onClose(true);
          ran.current ||= end !== "cancelled";
          setSending(undefined);
        }}
      />
    );
  }

  const leave = () => onClose(ran.current);
  const message = (field: "filename" | "checksum") => (errors[field] && left.has(field) ? t(errors[field].key, errors[field].values) : undefined);
  const touch = (field: string) => () => setLeft((current) => new Set(current).add(field));
  const reason = failureKey(failureKind(read.cause));
  const plain = { autoComplete: "off", autoCapitalize: "none", spellCheck: false } as const;
  const choices = !accepted ? null : (
    <>
      <Field label={t("pve.im.kind")} help={t(isEither(file.name) ? "pve.fl.kindEither" : "pve.fl.kindHelp")}>
        {(tie) => (
          <Select {...tie} name="kind" value={kind} disabled={!isEither(file.name)} onChange={(event) => set({ kind: event.target.value as FileKind, filename: undefined })}>
            {kind ? null : <option value="">{t("pve.choose")}</option>}
            {FILE_KINDS.filter((entry) => !isEither(file.name) || entry !== "template").map((entry) => (
              <option key={entry} value={entry}>
                {t(`pve.im.kind.${entry}`)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {target ? (
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label={t("pve.node")}>
            {(tie) => (
              <Select {...tie} name="node" value={node} onChange={(event) => set({ node: event.target.value, storage: undefined })}>
                {nodes.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.storage")} error={errors.storage ? t(errors.storage.key, errors.storage.values) : undefined}>
            {(tie) => (
              <Select {...tie} name="storage" value={target.storage} onChange={(event) => set({ storage: event.target.value })}>
                {here.map((entry) => (
                  <option key={entry.storage} value={entry.storage}>
                    {entry.availableBytes === null ? entry.storage : t("pve.fl.free", { name: entry.storage, size: bytes(entry.availableBytes, language) })}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
      ) : (
        <p role="alert" className="text-sm text-error">
          {t("pve.fl.noTarget")}
        </p>
      )}
      <Field label={t("pve.fl.filename")} help={t(kind === "disk" && isEither(file.name) ? "pve.fl.filenameImg" : "pve.fl.filenameHelp")} error={message("filename")}>
        {(tie) => <Input {...tie} {...plain} name="filename" value={filename} onChange={(event) => set({ filename: event.target.value })} onBlur={touch("filename")} />}
      </Field>
      <details className="group text-sm">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
          {t("pve.im.checksumTitle")}
          <ChevronDown size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
        </summary>
        <div className="grid gap-x-4 gap-y-3 pt-3 sm:grid-cols-[1fr_2fr]">
          <Field label={t("pve.im.algorithm")}>
            {(tie) => (
              <Select {...tie} value={typed.algorithm} onChange={(event) => set({ algorithm: event.target.value as UploadValues["algorithm"] })}>
                {CHECKSUM_ALGORITHMS.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry.toUpperCase().replace("SHA", "SHA-")}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.fl.checksum")} help={t("pve.fl.checksumHelp")} error={message("checksum")}>
            {(tie) => <Input {...tie} {...plain} name="checksum" className="font-mono" value={typed.checksum} onChange={(event) => set({ checksum: event.target.value })} onBlur={touch("checksum")} />}
          </Field>
        </div>
      </details>
    </>
  );

  return (
    <Dialog
      variant="wide"
      title={t("pve.fl.uploadTitle")}
      onClose={leave}
      footer={
        <>
          <Button onClick={leave}>{t("op.cancel")}</Button>
          {read.value ? (
            <Button type="submit" form={formId} variant="primary" disabled={!ready}>
              <ListChecks size={16} aria-hidden="true" />
              {t("pve.f.plan")}
            </Button>
          ) : null}
        </>
      }
    >
      {read.failed ? (
        <ErrorNote message={t("pve.fl.targetsError")} hint={`${t(reason)} ${t(`${reason}.fix`)}`} retryLabel={t("app.retry")} onRetry={read.reload} />
      ) : !read.value ? (
        <div role="status" aria-label={t("app.loading")} aria-busy="true" className="flex flex-col gap-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : (
        <form id={formId} noValidate autoComplete="off" onSubmit={submit} className="flex flex-col gap-3 wrap-anywhere">
          <Field label={t("pve.fl.file")} help={t("pve.fl.fileHelp")} error={errors.file ? t(errors.file.key, errors.file.values) : undefined}>
            {(tie) => (
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={drop}
                className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md border border-dashed border-rule-strong bg-paper px-4 py-4 transition-colors duration-(--dur-micro)", over && "border-accent bg-well", errors.file && "border-error")}
              >
                <FileUp size={20} aria-hidden="true" className="shrink-0 text-muted" />
                <div className="min-w-0 flex-1 basis-48">
                  {file ? (
                    <>
                      <p className="font-medium wrap-anywhere">{file.name}</p>
                      <p className="num text-sm text-ink-2">{bytes(file.size, language)}</p>
                    </>
                  ) : (
                    <p className="text-sm text-ink-2">{t("pve.fl.drop")}</p>
                  )}
                </div>
                {/* The field itself takes the keyboard; the label is what is seen of it. */}
                <input
                  {...tie}
                  type="file"
                  name="file"
                  accept=".iso,.img,.gz,.xz,.zst,.qcow2,.raw,.vmdk"
                  className="peer sr-only"
                  onClick={(event) => {
                    // The same file may be picked again after a change on the disk.
                    event.currentTarget.value = "";
                  }}
                  onChange={(event) => pick(event.target.files?.[0])}
                />
                <label htmlFor={tie.id} className={cn(buttonVariants(), "cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus")}>
                  {t(file ? "pve.fl.pickOther" : "pve.fl.pick")}
                </label>
              </div>
            )}
          </Field>
          {file && isImageFile(file.name) ? choices : null}
        </form>
      )}
    </Dialog>
  );
}
