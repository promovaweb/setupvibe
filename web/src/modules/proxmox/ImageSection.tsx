/**
 * The ISOs, container templates and disk images of a server on /proxmox (specs
 * 0095, T038, and 0104, T029),
 * under its storage: its own read, so a failure here leaves the rest of the
 * page, a grid of the full width with the action that deletes each image and,
 * on a disk image, the one that makes a template of a VM, and the download or
 * the upload of a new one. An image has no detail: the row already says all
 * of it. Under 40rem the grid is a list of cards.
 */
import { useMemo, useState } from "react";
import { Disc3, Download, LayoutTemplate, Trash2, Upload } from "lucide-react";
import { DataGrid, type GridColumn } from "../../components/data/DataGrid.tsx";
import { enter } from "../../components/shell/PageHeader.tsx";
import { EmptyNote, RegionState } from "../../components/state/RegionState.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Panel, PanelHeader, Skeleton } from "../../components/ui/misc.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxImage, ProxmoxImagesData } from "../../lib/types.ts";
import { usePhone } from "./GuestList.tsx";
import { ImageDownloadDialog } from "./ImageDownloadDialog.tsx";
import { ImageRemoveDialog } from "./ImageRemoveDialog.tsx";
import { ImageTemplateDialog } from "./ImageTemplateDialog.tsx";
import { ImageUploadDialog } from "./ImageUploadDialog.tsx";
import { Meta } from "./Meta.tsx";
import { failureKey, failureKind, imageId, type Places } from "./model.ts";

interface ImageSectionProps {
  connection: string;
  /** The server as the page read it: nodes, storages and the names of the VMs. */
  places: Places;
  /** The page shows more than one server: the title says whose images these are. */
  several?: boolean;
  /** Changes each time the page is read again; the section follows it. */
  turn?: number;
  /** Place in the entrance of the page. */
  order?: number;
  /** An action ran: the page reads its data and this section again. */
  onChanged(): void;
  load?(connection: string): Promise<ProxmoxImagesData>;
}

export function ImageSection({ connection, places, several, turn = 0, order = 6, onChanged, load = api.proxmoxImages }: ImageSectionProps) {
  const { t, language } = useI18n();
  const phone = usePhone();
  const [failure, setFailure] = useState<unknown>();
  const [asked, setAsked] = useState<{ action: "download" | "upload" } | { action: "remove" | "template"; image: ProxmoxImage }>();
  const resource = useResource(async () => {
    try {
      return await load(connection);
    } catch (cause) {
      setFailure(cause);
      throw cause;
    }
  }, [connection, turn]);

  const images = resource.data?.images ?? [];
  const label = t("pve.im.of", { name: connection });
  const size = (image: ProxmoxImage) => (image.sizeBytes === null ? "—" : bytes(image.sizeBytes, language));
  const kind = (image: ProxmoxImage) => <Meta items={[t(`pve.im.kind.${image.kind}`), image.format ? <span className="font-mono text-ink-2">{image.format}</span> : null]} />;
  const columns = useMemo<GridColumn<ProxmoxImage>[]>(
    () => [
      { id: "name", header: t("pve.im.name"), accessorKey: "name", grow: true, cell: (cell) => <span className="inline-block min-w-48 font-medium wrap-anywhere">{cell.row.original.name}</span> },
      { id: "kind", header: t("pve.im.kind"), accessorFn: (image) => t(`pve.im.kind.${image.kind}`), nowrap: true, cell: (cell) => kind(cell.row.original) },
      { id: "storage", header: t("pve.storage"), accessorKey: "storage" },
      { id: "node", header: t("pve.node"), accessorKey: "node" },
      { id: "sizeBytes", header: t("pve.bk.size"), accessorKey: "sizeBytes", numeric: true, nowrap: true, cell: (cell) => size(cell.row.original) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, language],
  );
  const actions = (image: ProxmoxImage) => (
    <div className="flex justify-end">
      {image.kind === "disk" ? (
        <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.fl.template")} aria-label={t("pve.fl.templateFrom", { name: image.name })} onClick={() => setAsked({ action: "template", image })}>
          <LayoutTemplate size={16} aria-hidden="true" />
        </Button>
      ) : null}
      {remove(image)}
    </div>
  );
  const remove = (image: ProxmoxImage) => (
    <Button variant="ghost" size="icon" className="pointer-coarse:size-11" title={t("pve.im.removeShort")} aria-label={t("pve.im.removeId", { volume: image.volume, node: image.node })} onClick={() => setAsked({ action: "remove", image })}>
      <Trash2 size={16} aria-hidden="true" />
    </Button>
  );
  const add = (variant?: "primary") => (
    <div className="flex flex-wrap gap-2">
      <Button variant={variant} onClick={() => setAsked({ action: "download" })}>
        <Download size={16} aria-hidden="true" />
        {t("pve.im.download")}
      </Button>
      <Button onClick={() => setAsked({ action: "upload" })}>
        <Upload size={16} aria-hidden="true" />
        {t("pve.fl.upload")}
      </Button>
    </div>
  );
  const close = (changed: boolean) => {
    setAsked(undefined);
    if (changed) onChanged();
  };
  const reason = failureKey(failureKind(failure));
  const titleId = `sv-pve-images-${connection}`;

  return (
    <>
      <Panel aria-labelledby={titleId} style={enter(order)} className="enter-rise h-auto min-w-0">
        <PanelHeader id={titleId} title={several ? label : t("pve.im.title")} icon={Disc3}>
          {images.length ? add() : null}
        </PanelHeader>
        <div className={resource.data ? undefined : "p-4"}>
          <RegionState
            loading={resource.loading}
            failed={resource.failed}
            ready={resource.data !== undefined}
            empty={!images.length}
            skeleton={
              <div className="flex flex-col gap-3">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-6 w-full" />
                ))}
              </div>
            }
            error={t(reason)}
            errorHint={t(`${reason}.fix`)}
            onRetry={resource.reload}
            whenEmpty={<EmptyNote framed={false} className="p-4" icon={Disc3} title={t("pve.im.none")} body={t("pve.im.noneBody")} action={add("primary")} />}
          >
            {phone ? (
              <ul aria-label={label} className="mt-3 flex flex-col border-t border-rule">
                {images.map((image) => (
                  <li key={imageId(image)} className="flex items-start gap-2 border-b border-rule py-3 pr-2 pl-4 last:border-b-0">
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="font-medium wrap-anywhere">{image.name}</span>
                      <Meta className="text-sm" items={[kind(image), <span className="num">{size(image)}</span>]} />
                      <Meta className="text-sm text-ink-2" items={[image.storage, image.node]} />
                    </div>
                    <div className="shrink-0">{actions(image)}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <DataGrid<ProxmoxImage> flush label={label} columns={columns} rows={images} rowId={imageId} actionsLabel={t("mod.actions")} actions={actions} />
            )}
          </RegionState>
        </div>
      </Panel>
      {asked?.action === "download" ? <ImageDownloadDialog connection={connection} places={places} onClose={close} /> : null}
      {asked?.action === "upload" ? <ImageUploadDialog connection={connection} places={places} onClose={close} /> : null}
      {asked?.action === "template" ? <ImageTemplateDialog connection={connection} image={asked.image} places={places} onClose={close} /> : null}
      {asked?.action === "remove" ? <ImageRemoveDialog connection={connection} image={asked.image} guests={places.guests} onClose={close} /> : null}
    </>
  );
}
