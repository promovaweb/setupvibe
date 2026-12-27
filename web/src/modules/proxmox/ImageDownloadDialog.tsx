/**
 * Download of an ISO, a container template or a disk image (specs 0095, T038,
 * and 0104, FR-007), made by the node itself: from an address, whose file name and type are deduced and may
 * be changed, or from the catalog of templates of Proxmox, which is read only
 * when it is chosen. A template that already is on the node is shown and not
 * offered. The form leads to the plan; leaving the plan without running it
 * brings the form back as it was.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ChevronDown, ListChecks, RefreshCw, SearchX } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { EmptyNote } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Segmented, Skeleton } from "../../components/ui/misc.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxCatalogData } from "../../lib/types.ts";
import { Meta } from "./Meta.tsx";
import { FILE_KINDS } from "./files.ts";
import { CHECKSUM_ALGORITHMS, DOWNLOAD_FIELDS, downloadRequest, failureKey, failureKind, fileOfUrl, focusField, imageStorages, isImg, kindOfFile, taskData, taskLines, validateDownload, type DownloadErrors, type DownloadValues, type ImageKind, type Places } from "./model.ts";
import { RadioCards } from "./RadioCards.tsx";
import { useNodeRead } from "./useNodeRead.ts";

interface ImageDownloadDialogProps {
  connection: string;
  places: Pick<Places, "nodes" | "storage">;
  onClose(changed: boolean): void;
  /** Values the form opens with. */
  initial?: Partial<DownloadValues>;
  loadCatalog?(connection: string, node: string): Promise<ProxmoxCatalogData>;
}

/** What the person gave; the name and the type stay undefined while they come from the address. */
type Typed = Omit<DownloadValues, "filename" | "kind"> & { filename?: string; kind?: DownloadValues["kind"] };

export function ImageDownloadDialog({ connection, places, onClose, initial, loadCatalog = api.proxmoxImageCatalog }: ImageDownloadDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const nodes = places.nodes.filter((node) => node.status === "online");
  const [typed, setTyped] = useState<Typed>(() => ({ source: "url", node: nodes[0]?.name ?? "", storage: "", url: "", algorithm: "sha256", checksum: "", template: "", ...initial }));
  const [section, setSection] = useState("");
  const [errors, setErrors] = useState<DownloadErrors>({});
  const [planned, setPlanned] = useState<DownloadValues>();

  const fromCatalog = typed.source === "catalog";
  const catalog = useNodeRead(connection, fromCatalog ? typed.node : "", () => loadCatalog(connection, typed.node));
  const templates = catalog.value?.templates ?? [];
  const sections = [...new Set(templates.flatMap((entry) => entry.section ?? []))].sort();
  const listed = templates.filter((entry) => !section || entry.section === section);

  const filename = typed.filename ?? fileOfUrl(typed.url);
  const kind: DownloadValues["kind"] = typed.kind ?? kindOfFile(filename.trim()) ?? "";
  const storages = imageStorages(places.storage, typed.node, fromCatalog ? "template" : kind || undefined);
  // The only one is already the answer; a choice that does not take this image is no longer one.
  const storage = storages.find((name) => name === typed.storage) ?? (storages.length === 1 ? storages[0]! : "");
  const template = listed.find((entry) => entry.template === typed.template && entry.volume === null)?.template ?? "";
  const values: DownloadValues = { ...typed, filename, kind, storage, template };
  const img = isImg(filename.trim());
  // No storage of the node takes disk images: only another node or another address gets out of it.
  const noDisk = !fromCatalog && kind === "disk" && typed.node !== "" && !storages.length;
  const stuck = noDisk || (fromCatalog && (catalog.reading || catalog.failed || !catalog.value?.total));

  const set = (change: Partial<Typed>) => {
    setTyped((current) => ({ ...current, ...change }));
    // The address may bring another name, and both decide the type and the storage.
    const touched = new Set<string>(["url", "filename", "kind", "node", "source"].some((field) => field in change) ? [...Object.keys(change), "filename", "kind", "storage", "template"] : Object.keys(change));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !touched.has(field))));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (stuck) return;
    const found = validateDownload(values);
    setErrors(found);
    const first = DOWNLOAD_FIELDS.find((field) => found[field]);
    if (first === "template") return event.currentTarget.querySelector<HTMLElement>('[name="template"]:not(:disabled)')?.focus();
    if (first) return focusField(event.currentTarget, first);
    setPlanned(values);
  };

  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    const name = planned.source === "catalog" ? planned.template : planned.filename.trim();
    return {
      title: t("pve.im.downloadOf", { name }),
      request: downloadRequest(connection, planned),
      done: t("pve.im.downloaded", { name }),
      summary: (view) => {
        const volume = taskData(view)?.volume;
        return [...(volume ? [t("pve.im.volume", { volume })] : []), ...taskLines(view, t)];
      },
    };
  }, [planned, connection, t]);

  // The form may be taller than its dialog, which would give the first focus to the box that scrolls.
  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), fromCatalog ? "node" : "url");
    // Only when the form opens: changing the source keeps the focus on its control.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }

  const message = (field: keyof DownloadErrors) => (errors[field] ? t(errors[field]) : undefined);
  const reason = failureKey(failureKind(catalog.cause));
  const plain = { autoComplete: "off", autoCapitalize: "none", spellCheck: false } as const;

  const byUrl = (
    <>
      <Field label={t("pve.im.url")} help={t("pve.im.urlHelp")} error={message("url")}>
        {(tie) => <Input {...tie} {...plain} name="url" inputMode="url" placeholder="https://" value={typed.url} onChange={(event) => set({ url: event.target.value })} />}
      </Field>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[2fr_1fr]">
        <Field label={t("pve.im.filename")} help={t(kind === "disk" && img ? "pve.fl.downloadImg" : "pve.im.filenameHelp")} error={message("filename")}>
          {(tie) => <Input {...tie} {...plain} name="filename" value={filename} onChange={(event) => set({ filename: event.target.value, kind: undefined })} />}
        </Field>
        <Field label={t("pve.im.kind")} help={t(img ? "pve.fl.kindEither" : "pve.im.kindHelp")} error={message("kind")}>
          {(tie) => (
            <Select {...tie} name="kind" value={kind} onChange={(event) => set({ kind: event.target.value as ImageKind })}>
              {kind ? null : <option value="">{t("pve.choose")}</option>}
              {FILE_KINDS.map((entry) => (
                <option key={entry} value={entry}>
                  {t(`pve.im.kind.${entry}`)}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <details className="group text-sm" open={!!initial?.checksum || !!errors.checksum || undefined}>
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-sm font-medium text-ink-2 transition-colors duration-(--dur-micro) hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
          {t("pve.im.checksumTitle")}
          <ChevronDown size={15} aria-hidden="true" className="transition-transform duration-(--dur-short) ease-out group-open:rotate-180" />
        </summary>
        <div className="grid gap-x-4 gap-y-3 pt-3 sm:grid-cols-[1fr_2fr]">
          <Field label={t("pve.im.algorithm")} help={t("pve.im.algorithmHelp")}>
            {(tie) => (
              <Select {...tie} value={typed.algorithm} onChange={(event) => set({ algorithm: event.target.value as DownloadValues["algorithm"] })}>
                {CHECKSUM_ALGORITHMS.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry.toUpperCase().replace("SHA", "SHA-")}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.im.checksum")} help={t("pve.im.checksumHelp")} error={message("checksum")}>
            {(tie) => <Input {...tie} {...plain} name="checksum" className="num" value={typed.checksum} onChange={(event) => set({ checksum: event.target.value })} />}
          </Field>
        </div>
      </details>
    </>
  );

  const byCatalog = !typed.node ? null : catalog.reading ? (
    <div role="status" aria-label={t("pve.im.catalogReading")} aria-busy="true" className="flex flex-col gap-3">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  ) : catalog.failed ? (
    <ErrorNote message={t("pve.im.catalogError")} hint={`${t(reason)} ${t(`${reason}.fix`)}`} retryLabel={t("app.retry")} onRetry={catalog.reload} className="py-2" />
  ) : !catalog.value?.total ? (
    <EmptyNote
      icon={SearchX}
      title={t("pve.im.catalogEmpty", { node: typed.node })}
      body={
        <>
          {t("pve.im.catalogEmptyBody")} <code className="font-mono whitespace-nowrap text-ink">pveam update</code>
        </>
      }
      action={
        <Button onClick={catalog.reload}>
          <RefreshCw size={16} aria-hidden="true" />
          {t("pve.cr.readAgain")}
        </Button>
      }
    />
  ) : (
    <>
      <Field label={t("pve.im.section")} help={t("pve.im.sectionHelp")}>
        {(tie) => (
          <Select {...tie} value={section} onChange={(event) => setSection(event.target.value)}>
            <option value="">{t("pve.im.allSections")}</option>
            {sections.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div>
        <RadioCards
          label={t("pve.im.template")}
          name="template"
          scroll
          value={template}
          onChange={(next) => set({ template: next })}
          options={listed.map((entry) => ({
            value: entry.template,
            label: entry.package ?? entry.template,
            disabled: entry.volume !== null,
            help: (
              <>
                {entry.headline}
                <Meta items={[entry.version ? t("pve.im.version", { version: entry.version }) : null, entry.section, entry.volume === null ? null : <span className="font-medium text-ink">{t("pve.im.already")}</span>]} />
              </>
            ),
          }))}
        />
        {errors.template ? (
          <p role="alert" className="text-sm text-error">
            {message("template")}
          </p>
        ) : null}
      </div>
    </>
  );

  return (
    <Dialog
      variant="wide"
      title={t("pve.im.download")}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={stuck}>
            <ListChecks size={16} aria-hidden="true" />
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5 pb-1">
          <span aria-hidden="true" className="text-sm font-medium">
            {t("pve.im.source")}
          </span>
          <Segmented label={t("pve.im.source")} value={typed.source} onChange={(source) => set({ source })} options={(["url", "catalog"] as const).map((value) => ({ value, label: t(`pve.im.source.${value}`) }))} />
        </div>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label={t("pve.node")} help={t(nodes.length ? "pve.im.nodeHelp" : "pve.cr.noNode")} error={message("node")}>
            {(tie) => (
              <Select {...tie} name="node" value={typed.node} onChange={(event) => set({ node: event.target.value })}>
                {typed.node ? null : <option value="">{t("pve.choose")}</option>}
                {nodes.map((node) => (
                  <option key={node.name} value={node.name}>
                    {node.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.storage")} help={t(storages.length || !typed.node ? "pve.im.storageHelp" : "pve.im.noStorage")} error={noDisk ? t("pve.fl.noTarget") : message("storage")}>
            {(tie) => (
              <Select {...tie} name="storage" value={storage} onChange={(event) => set({ storage: event.target.value })}>
                {storage ? null : <option value="">{t("pve.choose")}</option>}
                {storages.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {fromCatalog ? byCatalog : byUrl}
      </form>
    </Dialog>
  );
}
