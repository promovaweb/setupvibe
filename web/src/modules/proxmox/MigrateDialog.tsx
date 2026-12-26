/**
 * Migration of a guest to another node of the cluster (spec 0092, T038): the
 * online nodes, how the guest moves and, on a VM whose disks only exist on
 * this node, the acceptance to copy them. How it moves and which disks are
 * local come from a dry run of the same command for the chosen node, which
 * is also where Proxmox refuses a node.
 */
import { useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Select } from "../../components/ui/field.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { bytes } from "../../lib/format.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { plan } from "../../lib/operations.ts";
import type { OperationRequest, OperationView, ProxmoxGuest } from "../../lib/types.ts";
import { cloneStorages, focusField, migrateRequest, migrationTargets, planField, taskData, taskLines, type MigrateValues, type Places } from "./model.ts";

interface LocalDisk {
  volid: string;
  sizeBytes: number | null;
}

/** What the dry run tells about one node. */
interface Conditions {
  target: string;
  /** Why Proxmox does not take the guest there. */
  refused?: string;
  mode?: "online" | "restart" | "offline";
  /** Disks that have to be copied; empty when there is none. */
  disks: LocalDisk[];
}

interface MigrateDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuest, "vmid" | "name" | "type" | "node">;
  places: Pick<Places, "nodes" | "storage">;
  onClose(changed: boolean): void;
  /** The dry run that tells the conditions of a node; the stories give their own. */
  readPlan?(request: OperationRequest): Promise<OperationView>;
}

export function MigrateDialog({ connection, guest, places, onClose, readPlan = plan }: MigrateDialogProps) {
  const { t, language } = useI18n();
  const formId = useId();
  const { vmid, name, type, node } = guest;
  const targets = migrationTargets(places.nodes, node);
  const [values, setValues] = useState<MigrateValues>({ target: targets.length === 1 ? targets[0]! : "", localDisks: false, storage: "" });
  const [error, setError] = useState<"target" | "disks">();
  const [planned, setPlanned] = useState<MigrateValues>();
  const { target } = values;
  const reading = useResource(async (): Promise<Conditions | undefined> => {
    if (!target) return undefined;
    const view = await readPlan(migrateRequest(connection, vmid, { target, localDisks: false, storage: "" }));
    const refused = view.result?.error?.message;
    if (refused) return { target, refused, disks: [] };
    const disks = planField(view, "localDisks");
    return { target, mode: planField(view, "mode") as Conditions["mode"], disks: planField(view, "needsLocalDisks") === true && Array.isArray(disks) ? disks : [] };
  }, [connection, vmid, target]);
  // The answer of the node chosen before is not the one of this node.
  const conditions = reading.data?.target === target ? reading.data : undefined;
  const checking = reading.loading && Boolean(target);
  const disks = conditions?.disks ?? [];
  const mode = conditions?.mode;
  const moves = mode === "restart" ? t("pve.mg.restart", { node, target }) : mode === "online" || mode === "offline" ? t(`pve.mg.${mode}`) : undefined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (checking) return;
    if (!target || conditions?.refused) {
      setError("target");
      return focusField(event.currentTarget, "target");
    }
    if (disks.length && !values.localDisks) return setError("disks");
    setPlanned({ ...values, localDisks: disks.length > 0 && values.localDisks });
  };

  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    return {
      title: t("pve.mg.planTitle", { name, target: planned.target }),
      request: migrateRequest(connection, vmid, planned),
      warning: mode === "restart" ? moves : undefined,
      done: t("pve.mg.done"),
      summary: (view) => {
        const now = taskData(view)?.node;
        // Under high availability Proxmox only takes the request: the guest may still be where it was.
        return [...(now ? [now === planned.target ? t("pve.mg.now", { node: now }) : t("pve.mg.still", { node: now })] : []), ...taskLines(view, t)];
      },
    };
  }, [planned, connection, vmid, name, mode, moves, t]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }
  return (
    <Dialog
      title={t("pve.mg.title", { name, id: vmid })}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" busy={checking}>
            {checking ? null : <ListChecks size={16} aria-hidden="true" />}
            {t("pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        <Field
          label={t("pve.mg.target")}
          help={checking ? t("pve.mg.checking", { node: target }) : (moves ?? t(target ? "pve.mg.unchecked" : "pve.mg.targetHelp", { node }))}
          error={conditions?.refused ? t("pve.e.migrateRefused", { reason: conditions.refused }) : error === "target" && !target ? t("pve.e.migrateTarget") : undefined}
        >
          {(tie) => (
            <Select
              {...tie}
              name="target"
              value={target}
              onChange={(event) => {
                setValues({ target: event.target.value, localDisks: false, storage: "" });
                setError(undefined);
              }}
            >
              {targets.length === 1 ? null : <option value="">{t("pve.choose")}</option>}
              {targets.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {disks.length ? (
          <div className="flex flex-col gap-2 rounded-md border border-rule bg-paper-2 px-3 py-2.5">
            <SwitchRow
              label={t("pve.mg.copy")}
              help={t("pve.mg.copyHelp", { node, target })}
              checked={values.localDisks}
              onCheckedChange={(localDisks) => {
                setValues({ ...values, localDisks });
                setError(undefined);
              }}
            />
            <ul className="flex flex-col gap-1 text-sm">
              {disks.map((disk) => (
                <li key={disk.volid} className="flex flex-wrap justify-between gap-x-4">
                  <span className="min-w-0 wrap-anywhere">{disk.volid}</span>
                  {disk.sizeBytes === null ? null : <span className="num text-ink-2">{bytes(disk.sizeBytes, language)}</span>}
                </li>
              ))}
            </ul>
            {error === "disks" ? (
              <p role="alert" className="text-sm text-error">
                {t("pve.e.migrateDisks")}
              </p>
            ) : null}
          </div>
        ) : null}
        <Field label={t("pve.mg.storage")} help={t("pve.mg.storageHelp")}>
          {(tie) => (
            <Select {...tie} disabled={!target} value={values.storage} onChange={(event) => setValues({ ...values, storage: event.target.value })}>
              <option value="">{t("pve.mg.sameStorage")}</option>
              {cloneStorages(places.storage, target, type).map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </form>
    </Dialog>
  );
}
