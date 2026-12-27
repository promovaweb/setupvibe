/**
 * Removal of an ISO, a container template (spec 0095, T038) or a disk image (spec 0104, T031), confirmed by
 * its volume typed. The VMs that have the ISO in the CD drive and the templates made from the disk image come from a dry
 * run of the same request, because the operation dialog does not hand its plan
 * over; until it answers, and if it fails, the loss is told without them.
 */
import { useMemo } from "react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { plan } from "../../lib/operations.ts";
import type { OperationRequest, OperationView, ProxmoxGuest, ProxmoxImage } from "../../lib/types.ts";
import { imageUse } from "./files.ts";
import { guestNames, imageRemoveRequest, taskLines } from "./model.ts";

interface ImageRemoveDialogProps {
  connection: string;
  image: Pick<ProxmoxImage, "volume" | "name" | "node">;
  /** Guests of the server, which give the name to the ones that use the image. */
  guests: readonly Pick<ProxmoxGuest, "vmid" | "name">[];
  onClose(changed: boolean): void;
  /** The dry run that tells who uses the image; the stories give their own. */
  readPlan?(request: OperationRequest): Promise<OperationView>;
}

export function ImageRemoveDialog({ connection, image, guests, onClose, readPlan = plan }: ImageRemoveDialogProps) {
  const { t } = useI18n();
  const { volume, name, node } = image;
  const use = useResource(async () => {
    const view = await readPlan(imageRemoveRequest(connection, { volume, node }));
    return imageUse(view);
  }, [connection, volume, node]).data;
  const names = (ids: readonly number[] = []) => guestNames(ids.map((vmid) => ({ vmid, name: guests.find((guest) => guest.vmid === vmid)?.name ?? null })), t);
  const usedBy = names(use?.usedBy);
  const templates = names(use?.templates);
  const unchecked = names(use?.unchecked);
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.im.remove"),
      request: imageRemoveRequest(connection, { volume, node }),
      warning: [t("pve.im.removeLoss", { name, node }), ...(usedBy ? [t("pve.im.usedBy", { names: usedBy })] : []), ...(templates ? [t("pve.fl.existsTemplates", { names: templates })] : []), ...(unchecked ? [t("pve.im.unchecked", { names: unchecked })] : [])].join(" "),
      destructive: true,
      confirmName: { expected: volume, label: t("pve.im.type"), help: t("pve.im.typeHelp", { volume }) },
      done: t("pve.im.removed"),
      summary: (view) => taskLines(view, t),
    }),
    [connection, volume, name, node, usedBy, templates, unchecked, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}
