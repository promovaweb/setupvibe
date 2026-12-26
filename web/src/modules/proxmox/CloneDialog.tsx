/**
 * Clone of a VM, a container or a template (spec 0091, T035): name, id, kind
 * of clone, node and storage, with the rules of the command. The next free
 * id comes from a dry run of the same command, and the nodes and storages
 * from the read of the module; a failure of either leaves the default, which
 * Proxmox resolves. The form leads to the plan, and leaving the plan brings
 * it back as it was.
 */
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ListChecks } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { useResource } from "../../features/dashboard/useResource.ts";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { plan } from "../../lib/operations.ts";
import type { OperationRequest, OperationView, ProxmoxData, ProxmoxGuest } from "../../lib/types.ts";
import { cloneRequest, cloneStorages, nextIdRequest, planField, taskData, taskLines, validateClone, type CloneErrors, type CloneValues } from "./model.ts";

interface CloneDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuest, "vmid" | "name" | "type" | "node" | "template">;
  /** `created` is the new guest of a clone that ended well. */
  onClose(changed: boolean, created?: { vmid: number; name: string }): void;
  /** The dry run that tells the next free id and the read of the places; the stories give their own. */
  readPlan?(request: OperationRequest): Promise<OperationView>;
  load?(): Promise<ProxmoxData>;
}

const MODES = ["full", "linked"] as const;

export function CloneDialog({ connection, guest, onClose, readPlan = plan, load = api.proxmox }: CloneDialogProps) {
  const { t } = useI18n();
  const formId = useId();
  const modeName = useId();
  const nameField = useRef<HTMLInputElement>(null);
  const idField = useRef<HTMLInputElement>(null);
  const { vmid, template } = guest;
  const [values, setValues] = useState<CloneValues>({ name: "", newid: "", mode: template ? "linked" : "full", target: "", storage: "" });
  const [errors, setErrors] = useState<CloneErrors>({});
  const [planned, setPlanned] = useState<CloneValues>();
  const next = useResource(async () => {
    const id = planField(await readPlan(nextIdRequest(connection, vmid)), "newid");
    if (typeof id !== "number") throw new Error("The plan has no next id.");
    return String(id);
  }, [connection, vmid]);
  const places = useResource(async () => {
    const found = (await load()).connections.find((entry) => entry.name === connection);
    if (!found || found.error) throw new Error("The server could not be read.");
    return found;
  }, [connection]);

  // The free id fills the field once, and never over what the person typed.
  const idTouched = useRef(false);
  useEffect(() => {
    if (next.data && !idTouched.current) setValues((current) => ({ ...current, newid: next.data! }));
  }, [next.data]);

  const set = (change: Partial<CloneValues>) => {
    setValues((current) => ({ ...current, ...change }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in change))));
  };
  const storages = cloneStorages(places.data?.storage ?? [], values.target || guest.node, guest.type);
  const nodes = (places.data?.nodes ?? []).filter((node) => node.status === "online");
  const moveTo = (target: string) => {
    const kept = cloneStorages(places.data?.storage ?? [], target || guest.node, guest.type).includes(values.storage);
    set({ target, ...(kept ? {} : { storage: "" }) });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateClone(values, (places.data?.guests ?? []).map((entry) => entry.vmid));
    setErrors(found);
    if (found.name) return nameField.current?.focus();
    if (found.newid) return idField.current?.focus();
    setPlanned(values);
  };

  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    const target = planned.name.trim();
    return {
      title: t("pve.cl.planTitle", { name: guest.name, target }),
      request: cloneRequest(connection, vmid, planned),
      done: t("pve.cl.done", { name: target }),
      summary: (view) => taskLines(view, t),
    };
  }, [planned, connection, vmid, guest.name, t]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog
          ask={ask}
          onClose={(changed, view) => {
            if (!changed) return setPlanned(undefined);
            onClose(true, view?.status === "succeeded" ? taskData(view)?.guest : undefined);
          }}
        />
      </div>
    );
  }

  const linked = values.mode === "linked";
  return (
    <Dialog
      title={t("pve.cl.title", { name: guest.name, id: vmid })}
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
        <Field label={t("pve.f.name")} help={t("pve.cl.nameHelp")} error={errors.name ? t(errors.name) : undefined}>
          {(tie) => <Input {...tie} ref={nameField} autoComplete="off" autoCapitalize="none" spellCheck={false} value={values.name} onChange={(event) => set({ name: event.target.value })} />}
        </Field>
        <Field
          label={t("pve.cl.id")}
          help={t(next.failed ? "pve.cl.idFailed" : next.loading ? "pve.cl.idReading" : "pve.cl.idHelp")}
          error={errors.newid ? t(errors.newid, { id: values.newid.trim() }) : undefined}
        >
          {(tie) => (
            <Input
              {...tie}
              ref={idField}
              className="num"
              inputMode="numeric"
              autoComplete="off"
              value={values.newid}
              onChange={(event) => {
                idTouched.current = true;
                set({ newid: event.target.value });
              }}
            />
          )}
        </Field>
        <fieldset role="radiogroup" aria-label={t("pve.cl.mode")} className="flex flex-col gap-2 pb-2">
          <legend className="mb-1 text-sm font-medium">{t("pve.cl.mode")}</legend>
          {MODES.map((mode) => {
            const unavailable = mode === "linked" && !template;
            return (
              <label
                key={mode}
                className="flex cursor-pointer items-start gap-2.5 rounded-md border border-rule-strong px-3 py-2 text-sm transition-colors duration-(--dur-micro) hover:bg-well has-checked:border-accent-fill has-checked:bg-accent-soft has-disabled:cursor-not-allowed has-disabled:border-rule has-disabled:hover:bg-transparent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
              >
                <input type="radio" name={modeName} value={mode} checked={values.mode === mode} disabled={unavailable} onChange={() => set({ mode, ...(mode === "linked" ? { storage: "" } : {}) })} className="mt-1 size-4 min-h-0! shrink-0 appearance-none rounded-full border border-rule-strong bg-paper checked:border-5 checked:border-accent-fill disabled:border-rule focus-visible:outline-none" />
                <span className="flex min-w-0 flex-col">
                  <span className={unavailable ? "font-medium text-ink-2" : "font-medium"}>{t(`pve.cl.${mode}`)}</span>
                  <span className="text-ink-2">{t(unavailable ? "pve.cl.linkedOnly" : `pve.cl.${mode}Help`)}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label={t("pve.node")}>
            {(tie) => (
              <Select {...tie} value={values.target} onChange={(event) => moveTo(event.target.value)}>
                <option value="">{t("pve.cl.sameNode", { node: guest.node })}</option>
                {nodes.map((node) => (
                  <option key={node.name} value={node.name}>
                    {node.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t("pve.storage")} help={t(linked ? "pve.cl.storageLinked" : "pve.cl.storageHelp")}>
            {(tie) => (
              <Select {...tie} value={values.storage} disabled={linked} onChange={(event) => set({ storage: event.target.value })}>
                <option value="">{t("pve.cl.sameStorage")}</option>
                {storages.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        {places.failed ? (
          <p role="status" className="text-sm text-ink-2">
            {t("pve.cl.placesFailed")}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
