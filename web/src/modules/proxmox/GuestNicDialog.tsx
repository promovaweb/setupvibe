/**
 * Network cards of a VM or container (spec 0095, T039). The same form adds a
 * card and changes one: changing opens with the present values, waits for a
 * difference and sends only it, so the MAC address and the rest stay. Removing
 * asks a plain confirmation and says when the machine is left without a
 * network. On a guest that is not off, all of them may cut the way in.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { ListChecks, TriangleAlert } from "lucide-react";
import { OperationDialog, type OperationAsk } from "../../components/operation/OperationDialog.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Button } from "../../components/ui/button.tsx";
import { Dialog } from "../../components/ui/dialog.tsx";
import { Field, Input, Select } from "../../components/ui/field.tsx";
import { ErrorNote, Segmented } from "../../components/ui/misc.tsx";
import { SwitchRow } from "../../components/ui/switch.tsx";
import { api } from "../../lib/api.ts";
import { useI18n } from "../../lib/i18n.tsx";
import type { ProxmoxBridgesData, ProxmoxGuestDetail } from "../../lib/types.ts";
import { failureKey, failureKind, focusField, NIC_FIELDS, NIC_MODELS, nicAddRequest, nicRemoveRequest, nicSetRequest, nicValues, taskData, taskLines, validateNic, type GuestNic, type NicErrors, type NicValues } from "./model.ts";
import { useNodeRead } from "./useNodeRead.ts";

interface GuestNicDialogProps {
  connection: string;
  guest: Pick<ProxmoxGuestDetail, "vmid" | "name" | "type" | "node" | "status" | "networks">;
  mode: "add" | "edit" | "remove";
  /** The card to change or take out. */
  nic?: GuestNic;
  onClose(changed: boolean): void;
  loadBridges?(connection: string, node: string): Promise<ProxmoxBridgesData>;
  /** Values the form opens with, over the defaults or the present ones. */
  initial?: Partial<NicValues>;
}

export function GuestNicDialog({ mode, nic, ...common }: GuestNicDialogProps) {
  return mode === "remove" && nic ? <NicRemove {...common} nic={nic} /> : <NicForm {...common} nic={mode === "edit" ? nic : undefined} />;
}

function NicRemove({ connection, guest, nic, onClose }: Pick<GuestNicDialogProps, "connection" | "guest" | "onClose"> & { nic: GuestNic }) {
  const { t } = useI18n();
  const { vmid, name, status } = guest;
  const only = guest.networks.length === 1;
  const ask = useMemo<OperationAsk>(
    () => ({
      title: t("pve.nc.removeOf", { nic: nic.id, name }),
      request: nicRemoveRequest(connection, vmid, nic.id),
      warning: [t("pve.nc.removeLoss"), ...(only ? [t("pve.nc.only")] : []), ...(status === "stopped" ? [] : [t("pve.nc.cutWarn")])].join(" "),
      destructive: true,
      done: t("pve.nc.removed", { nic: nic.id }),
      summary: (view) => taskLines(view, t),
    }),
    [connection, vmid, name, status, nic.id, only, t],
  );
  return (
    <div className="contents wrap-anywhere">
      <OperationDialog ask={ask} onClose={(changed) => onClose(changed)} />
    </div>
  );
}

function NicForm({ connection, guest, nic, onClose, loadBridges = api.proxmoxBridges, initial }: Omit<GuestNicDialogProps, "mode">) {
  const { t } = useI18n();
  const formId = useId();
  const vm = guest.type === "vm";
  const before = useMemo(() => (nic ? nicValues(nic) : undefined), [nic]);
  const [typed, setTyped] = useState<NicValues>(() => ({ ...nicValues(nic), ...initial }));
  const [errors, setErrors] = useState<NicErrors>({});
  const [planned, setPlanned] = useState<NicValues>();
  const bridges = useNodeRead(connection, guest.node, async () => (await loadBridges(connection, guest.node)).bridges);

  // The bridge a card already has stays on offer, even when the node does not list it.
  const kept = before?.bridge && !bridges.value?.some((entry) => entry.name === before.bridge) ? before.bridge : undefined;
  const names = [...(kept ? [kept] : []), ...(bridges.value ?? []).map((entry) => entry.name)];
  const bridge = names.find((name) => name === typed.bridge) ?? (!before && names.length === 1 ? names[0]! : "");
  const values: NicValues = { ...typed, bridge };
  const change = before && nicSetRequest(connection, guest, nic!.id, before, values);
  const blocked = before ? !change : !bridges.value;

  const set = (next: Partial<NicValues>) => {
    setTyped((current) => ({ ...current, ...next }));
    const touched = new Set<string>("address" in next ? ["ip", "gateway"] : Object.keys(next));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !touched.has(field))));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (blocked) return;
    const found = validateNic(guest.type, values, before);
    setErrors(found);
    const first = NIC_FIELDS.find((field) => found[field]);
    if (first) return focusField(event.currentTarget, first);
    setPlanned(values);
  };
  const cut = guest.status === "stopped" ? undefined : t("pve.nc.cutWarn");
  const ask = useMemo<OperationAsk | undefined>(() => {
    if (!planned) return undefined;
    const about = { nic: nic?.id ?? "", name: guest.name };
    return {
      title: t(nic ? "pve.nc.updateOf" : "pve.nc.addTo", about),
      request: (before && nicSetRequest(connection, guest, about.nic, before, planned)) ?? nicAddRequest(connection, guest, planned),
      warning: cut,
      done: t(nic ? "pve.nc.updated" : "pve.nc.added", about),
      summary: (view) => {
        const id = nic ? undefined : taskData(view)?.nic?.id;
        return [...(id ? [t("pve.nc.id", { id })] : []), ...taskLines(view, t)];
      },
    };
  }, [planned, before, nic, connection, guest, cut, t]);

  const editing = !ask;
  useEffect(() => {
    if (editing) focusField(document.getElementById(formId), "vlan");
  }, [editing, formId]);

  if (ask) {
    return (
      <div className="contents wrap-anywhere">
        <OperationDialog ask={ask} onClose={(changed) => (changed ? onClose(true) : setPlanned(undefined))} />
      </div>
    );
  }

  const message = (field: keyof NicErrors) => (errors[field] ? t(errors[field]) : undefined);
  const reason = failureKey(failureKind(bridges.cause));
  const text = (field: "vlan" | "ip" | "gateway", label: string, help: string, placeholder?: string) => (
    <Field label={label} help={help} error={message(field)}>
      {(tie) => <Input {...tie} name={field} className="num" autoComplete="off" autoCapitalize="none" spellCheck={false} inputMode={field === "vlan" ? "numeric" : undefined} placeholder={placeholder} value={values[field]} onChange={(event) => set({ [field]: event.target.value })} />}
    </Field>
  );
  const models = before?.model && !(NIC_MODELS as readonly string[]).includes(before.model) ? [before.model, ...NIC_MODELS] : NIC_MODELS;
  return (
    <Dialog
      title={t(nic ? "pve.nc.editOf" : "pve.nc.addTo", { nic: nic?.id ?? "", name: guest.name })}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("op.cancel")}</Button>
          <Button type="submit" form={formId} variant="primary" disabled={blocked}>
            <ListChecks size={16} aria-hidden="true" />
            {t(nic ? "pve.update" : "pve.f.plan")}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-3">
        {bridges.failed ? <ErrorNote message={t("pve.cr.bridgeError")} hint={`${t(reason)} ${t(`${reason}.fix`)}`} retryLabel={t("app.retry")} onRetry={bridges.reload} className="py-2" /> : null}
        <div className="grid gap-x-4 gap-y-3 sm:grid-cols-[2fr_1fr]">
          {bridges.failed && !before ? null : (
            <Field label={t("pve.cr.bridge")} help={bridges.reading ? t("pve.cr.reading") : t(names.length ? "pve.cr.bridgeHelp" : "pve.cr.noBridge")} error={message("bridge")}>
              {(tie) => (
                <Select {...tie} name="bridge" aria-busy={bridges.reading || undefined} disabled={!names.length} value={bridge} onChange={(event) => set({ bridge: event.target.value })}>
                  {bridge ? null : <option value="">{t("pve.choose")}</option>}
                  {names.map((name) => {
                    const entry = bridges.value?.find((item) => item.name === name);
                    const about = entry?.comment ?? entry?.address;
                    return (
                      <option key={name} value={name}>
                        {about ? `${name} (${about})` : name}
                      </option>
                    );
                  })}
                </Select>
              )}
            </Field>
          )}
          {text("vlan", t("pve.nc.vlan"), t("pve.nc.vlanHelp"))}
        </div>
        {vm ? (
          <Field label={t("pve.nc.model")} help={t("pve.nc.modelHelp")}>
            {(tie) => (
              <Select {...tie} value={values.model} onChange={(event) => set({ model: event.target.value })}>
                {values.model ? null : <option value="">{t("pve.choose")}</option>}
                {models.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        ) : (
          <>
            <div className="flex flex-col gap-1.5 pb-1">
              <span aria-hidden="true" className="text-sm font-medium">
                {t("pve.cr.address")}
              </span>
              <Segmented
                label={t("pve.cr.address")}
                value={values.address}
                onChange={(address) => set({ address })}
                options={[...(before?.address === "none" ? [{ value: "none" as const, label: t("pve.nc.noAddress") }] : []), { value: "dhcp" as const, label: "DHCP" }, { value: "fixed" as const, label: t("pve.cr.fixed") }]}
              />
            </div>
            {values.address === "fixed" ? (
              <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
                {text("ip", t("pve.cr.ip"), t("pve.cr.ipHelp"), "192.168.1.50/24")}
                {text("gateway", t("pve.cr.gateway"), t("pve.cr.gatewayHelp"), "192.168.1.1")}
              </div>
            ) : null}
          </>
        )}
        <SwitchRow label={t("pve.nc.firewall")} help={t("pve.nc.firewallHelp")} checked={values.firewall} onCheckedChange={(firewall) => set({ firewall })} />
        {cut ? (
          <Alert variant="warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>{cut}</AlertDescription>
          </Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
