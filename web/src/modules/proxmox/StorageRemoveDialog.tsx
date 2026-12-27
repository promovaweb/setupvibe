/** Removal of a defined storage (spec 0100, T031): the plan says that only the definition goes, and what loses sight of its data or its destination. Disks of machines keep it from being removed. */
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxStorageDefinition, ProxmoxStorageDetail } from "../../lib/types.ts";
import { PlanWarning } from "./NetworkOperation.tsx";
import { removalLines, removalRefusal, storageRemoveRequest } from "./storage.ts";
import { StorageFacts } from "./StorageList.tsx";
import { StorageOperation } from "./StorageOperation.tsx";

/** What the person reads before confirming. */
export function RemovalBody({ row, storage }: { row: ProxmoxStorageDefinition; storage?: ProxmoxStorageDetail }) {
  const { t } = useI18n();
  return (
    <>
      <p>{t("pve.sg.onlyDefinition")}</p>
      {storage ? removalLines(storage, t).map((line) => <PlanWarning key={line}>{line}</PlanWarning>) : null}
      <StorageFacts row={storage ?? row} />
    </>
  );
}

/** Why the plan was refused, with the machines when they are the reason. */
export function RemovalRefusal({ name, message }: { name: string; message: string }) {
  const { t } = useI18n();
  const why = removalRefusal(message);
  if (!why?.guests?.length) return <p>{why?.unread ? t("pve.sg.refusedUnread", { ids: why.unread, name }) : message}</p>;
  return (
    <>
      <p>{t("pve.sg.refusedDisks", { name })}</p>
      <ul className="flex list-disc flex-col gap-1 pl-5">
        {why.guests.map((guest) => (
          <li key={guest}>{guest}</li>
        ))}
      </ul>
    </>
  );
}

interface StorageRemoveDialogProps {
  connection: string;
  row: ProxmoxStorageDefinition;
  onClose(changed: boolean): void;
}

export function StorageRemoveDialog({ connection, row, onClose }: StorageRemoveDialogProps) {
  const { t } = useI18n();
  const { name } = row;
  return (
    <StorageOperation
      title={t("pve.sg.removeOf", { name })}
      connection={connection}
      name={name}
      destructive
      request={storageRemoveRequest(connection, name)}
      body={({ storage }) => <RemovalBody row={row} storage={storage} />}
      refusal={(message) => <RemovalRefusal name={name} message={message} />}
      done={t("pve.sg.removed", { name })}
      onEnd={(end) => onClose(end !== "cancelled")}
    />
  );
}
